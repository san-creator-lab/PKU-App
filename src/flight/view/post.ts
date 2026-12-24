import {
  ClampToEdgeWrapping,
  Color,
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three'

export interface PostOptions {
  bloom: boolean
  fxaa: boolean
  samples: number
}

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`

/**
 * The print press: ink lines from the depth buffer, glow, speed lines,
 * misregistered colour at high speed and a final paper grade.
 */
export class PostPipeline {
  readonly settings = {
    /** 0..1 radial speed lines + print misregistration. */
    speed: 0,
    /** 0..1 white-out when flying through a cloud. */
    cloud: 0,
    /** 0..1 slow-motion / super power look. */
    focus: 0,
    /** 0..1 fade to ink. */
    fade: 0,
    /** Hit flash in the accent colour. */
    flash: 0,
    flashColor: new Color(0xffd60a),
    ink: 1,
    /** Photo filters: 0 none, 1 manga, 2 warm print, 3 blueprint, 4 pop-art. */
    filter: 0,
    time: 0,
    center: new Vector2(0.5, 0.5),
  }

  private scene = new Scene()
  private camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private quad: Mesh
  private main: WebGLRenderTarget
  private mips: WebGLRenderTarget[] = []
  private final: WebGLRenderTarget
  private down: ShaderMaterial
  private up: ShaderMaterial
  private composite: ShaderMaterial
  private fxaa: ShaderMaterial
  private size = new Vector2(1, 1)
  private options: PostOptions

  constructor(options: PostOptions) {
    this.options = options
    this.quad = new Mesh(new PlaneGeometry(2, 2))
    this.quad.frustumCulled = false
    this.scene.add(this.quad)

    this.main = this.createMain()
    this.final = new WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter })
    for (let i = 0; i < 4; i++) {
      this.mips.push(new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }))
    }

    this.down = new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { tSrc: { value: null }, uTexel: { value: new Vector2() }, uFirst: { value: 0 } },
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D tSrc;
        uniform vec2 uTexel;
        uniform float uFirst;
        vec3 pick(vec2 o) {
          vec3 c = texture2D(tSrc, vUv + o * uTexel).rgb;
          if (uFirst > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(1.0, 1.4, l); c = min(c, vec3(2.5)); }
          return c;
        }
        void main() {
          vec3 c = pick(vec2(0.)) * 4.;
          c += pick(vec2(1., 1.)) + pick(vec2(-1., 1.)) + pick(vec2(1., -1.)) + pick(vec2(-1., -1.));
          gl_FragColor = vec4(c / 8., 1.);
        }`,
    })
    this.up = new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: 2, // additive
      uniforms: { tSrc: { value: null }, uTexel: { value: new Vector2() }, uGain: { value: 1 } },
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D tSrc;
        uniform vec2 uTexel;
        uniform float uGain;
        void main() {
          vec3 c = vec3(0.);
          c += texture2D(tSrc, vUv + uTexel * vec2(-1., 0.)).rgb * 2.;
          c += texture2D(tSrc, vUv + uTexel * vec2(1., 0.)).rgb * 2.;
          c += texture2D(tSrc, vUv + uTexel * vec2(0., -1.)).rgb * 2.;
          c += texture2D(tSrc, vUv + uTexel * vec2(0., 1.)).rgb * 2.;
          c += texture2D(tSrc, vUv + uTexel * vec2(1., 1.)).rgb;
          c += texture2D(tSrc, vUv + uTexel * vec2(-1., 1.)).rgb;
          c += texture2D(tSrc, vUv + uTexel * vec2(1., -1.)).rgb;
          c += texture2D(tSrc, vUv + uTexel * vec2(-1., -1.)).rgb;
          gl_FragColor = vec4(c / 12. * uGain, 1.);
        }`,
    })
    this.composite = new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      defines: options.bloom ? { BLOOM: 1 } : {},
      uniforms: {
        tColor: { value: null },
        tDepth: { value: null },
        tBloom: { value: null },
        uTexel: { value: new Vector2() },
        uNear: { value: 0.1 },
        uFar: { value: 1 },
        uProj: { value: new Vector2(1, 1) },
        uSpeed: { value: 0 },
        uCloud: { value: 0 },
        uFocus: { value: 0 },
        uFade: { value: 0 },
        uFlash: { value: 0 },
        uFlashColor: { value: this.settings.flashColor },
        uInk: { value: 1 },
        uFilter: { value: 0 },
        uTime: { value: 0 },
        uCenter: { value: this.settings.center },
        uAspect: { value: 1 },
        uDot: { value: 5 },
      },
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D tColor;
        uniform sampler2D tDepth;
        uniform sampler2D tBloom;
        uniform vec2 uTexel;
        uniform float uNear, uFar, uSpeed, uCloud, uFocus, uFade, uFlash, uInk, uTime, uAspect, uDot;
        uniform int uFilter;
        uniform vec2 uProj;
        uniform vec2 uCenter;
        uniform vec3 uFlashColor;

        float hash(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
        float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

        float viewZ(vec2 uv) {
          float d = texture2D(tDepth, uv).r;
          return (uNear * uFar) / (uFar - d * (uFar - uNear));
        }
        vec3 viewPos(vec2 uv, float z) { return vec3((uv * 2. - 1.) * uProj * z, z); }

        // Ink where the surface breaks away from the plane through this pixel.
        float inkLine(vec2 uv) {
          float z = viewZ(uv);
          if (z > uFar * .92) return 0.;
          vec2 t = uTexel * mix(1.25, .8, smoothstep(60., 700., z));
          float l = viewZ(uv - vec2(t.x, 0.));
          float r = viewZ(uv + vec2(t.x, 0.));
          float d = viewZ(uv - vec2(0., t.y));
          float u = viewZ(uv + vec2(0., t.y));
          // 1/z is linear across a plane in screen space: a flat wall gives zero
          float iz = 1. / z;
          float lap = abs(1. / l + 1. / r - 2. * iz) + abs(1. / d + 1. / u - 2. * iz);
          float e = lap * z;
          float fade = mix(1., .0, smoothstep(500., 1700., z));
          float line = smoothstep(.012, .034, e);
          return line * fade;
        }

        void main() {
          vec2 uv = vUv;
          vec2 dir = uv - uCenter;
          float r = length(dir * vec2(uAspect, 1.));
          float pull = uSpeed * smoothstep(.18, .95, r);

          // print misregistration: red and blue plates drift apart with speed
          vec2 off = dir * pull * .012 + dir * uFocus * .010;
          vec3 col;
          col.r = texture2D(tColor, uv - off).r;
          col.g = texture2D(tColor, uv).g;
          col.b = texture2D(tColor, uv + off).b;
          if (uSpeed > .05) {
            vec3 b = vec3(0.);
            for (int i = 1; i <= 4; i++) b += texture2D(tColor, uv - dir * pull * .014 * float(i)).rgb;
            col = mix(col, b / 4., clamp(pull * 1.1, 0., .72));
          }

          float ink = inkLine(uv) * uInk;
          col = mix(col, vec3(.078, .078, .10), ink * .92);

          #ifdef BLOOM
          col += texture2D(tBloom, uv).rgb * .42;
          #endif

          // radial speed lines, redrawn 12x per second like animation on twos
          if (uSpeed > .02) {
            float a = atan(dir.y, dir.x * uAspect);
            float frame = floor(uTime * 12.);
            float n = 0.;
            for (int i = 0; i < 2; i++) {
              float slots = i == 0 ? 90. : 150.;
              float s = floor((a / 6.28318 + .5) * slots);
              float h = hash(s * 7.13 + frame * 3.7 + float(i) * 91.);
              float w = abs(fract((a / 6.28318 + .5) * slots) - .5);
              float start = mix(.95, .46, uSpeed) + h * .5;
              n = max(n, step(.70, h) * smoothstep(.5, .1, w + .28 * (1. - smoothstep(start, start + .5, r))) * smoothstep(start, start + .16, r));
            }
            col = mix(col, vec3(1., .99, .94), n * clamp(uSpeed * .9, 0., .8));
          }

          if (uFocus > .01) {
            float g = dot(col, vec3(.3, .55, .15));
            vec3 duo = mix(vec3(.11, .14, .30), vec3(1., .90, .36), smoothstep(.12, .85, g));
            col = mix(col, duo, uFocus * smoothstep(.12, .75, r) * .85);
          }

          // vignette made of dots instead of a blur
          vec2 fr = mat2(.7071, -.7071, .7071, .7071) * gl_FragCoord.xy / (uDot * 1.5);
          float dotv = length(fract(fr) - .5);
          float vig = smoothstep(.78, 1.35, r);
          col = mix(col, col * vec3(.36, .36, .52), step(dotv, vig * .62) * .55);

          col = mix(col, vec3(1., 1., .985), clamp(uCloud, 0., 1.) * .86);
          col = mix(col, uFlashColor, clamp(uFlash, 0., 1.) * .5);

          if (uFilter == 1) {
            float g = dot(col, vec3(.3, .59, .11));
            vec2 f2 = mat2(.7071, -.7071, .7071, .7071) * gl_FragCoord.xy / (uDot * .9);
            float d2 = length(fract(f2) - .5);
            float tone = smoothstep(.75, .25, g);
            col = vec3(g > .72 ? 1. : g < .2 ? .07 : mix(.98, .10, step(d2, sqrt(tone) * .62)));
            col = mix(col, vec3(.05), ink);
          } else if (uFilter == 2) {
            col = pow(col, vec3(.92, 1., 1.12)) * vec3(1.06, .99, .84) + vec3(.03, .015, 0.);
            col *= .97 + .05 * hash2(floor(gl_FragCoord.xy / 2.));
          } else if (uFilter == 3) {
            float g = dot(col, vec3(.3, .59, .11));
            col = mix(vec3(.05, .16, .42), vec3(.16, .36, .78), smoothstep(.1, .9, g));
            col = mix(col, vec3(.90, .97, 1.), ink);
            vec2 gr = abs(fract(gl_FragCoord.xy / (uDot * 8.)) - .5);
            col += step(.485, max(gr.x, gr.y)) * .10;
          } else if (uFilter == 4) {
            col = floor(col * 4. + .5) / 4.;
            float g = dot(col, vec3(.3, .59, .11));
            col = mix(vec3(g), col, 1.75);
          }

          col = mix(col, vec3(.078), clamp(uFade, 0., 1.));
          gl_FragColor = vec4(clamp(col, 0., 1.), 1.);
        }`,
    })
    this.fxaa = new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { tSrc: { value: null }, uTexel: { value: new Vector2() } },
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D tSrc;
        uniform vec2 uTexel;
        float luma(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
        void main() {
          vec3 m = texture2D(tSrc, vUv).rgb;
          float nw = luma(texture2D(tSrc, vUv + vec2(-1., -1.) * uTexel).rgb);
          float ne = luma(texture2D(tSrc, vUv + vec2(1., -1.) * uTexel).rgb);
          float sw = luma(texture2D(tSrc, vUv + vec2(-1., 1.) * uTexel).rgb);
          float se = luma(texture2D(tSrc, vUv + vec2(1., 1.) * uTexel).rgb);
          float lm = luma(m);
          float lo = min(lm, min(min(nw, ne), min(sw, se)));
          float hi = max(lm, max(max(nw, ne), max(sw, se)));
          vec2 dir = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se));
          float reduce = max((nw + ne + sw + se) * .03125, .0078125);
          float inv = 1. / (min(abs(dir.x), abs(dir.y)) + reduce);
          dir = clamp(dir * inv, -8., 8.) * uTexel;
          vec3 a = .5 * (texture2D(tSrc, vUv + dir * (1. / 3. - .5)).rgb + texture2D(tSrc, vUv + dir * (2. / 3. - .5)).rgb);
          vec3 b = a * .5 + .25 * (texture2D(tSrc, vUv - dir * .5).rgb + texture2D(tSrc, vUv + dir * .5).rgb);
          float lb = luma(b);
          gl_FragColor = vec4((lb < lo || lb > hi) ? a : b, 1.);
        }`,
    })
  }

  private createMain(): WebGLRenderTarget {
    const target = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      samples: this.options.samples,
    })
    target.texture.wrapS = target.texture.wrapT = ClampToEdgeWrapping
    const depth = new DepthTexture(1, 1, UnsignedIntType)
    depth.minFilter = depth.magFilter = NearestFilter
    target.depthTexture = depth
    return target
  }

  configure(options: PostOptions): void {
    const rebuild = options.samples !== this.options.samples
    this.options = options
    if (options.bloom) this.composite.defines.BLOOM = 1
    else delete this.composite.defines.BLOOM
    this.composite.needsUpdate = true
    if (rebuild) {
      this.main.dispose()
      this.main = this.createMain()
    }
    this.setSize(this.size.x, this.size.y)
  }

  setSize(width: number, height: number): void {
    this.size.set(width, height)
    this.main.setSize(width, height)
    this.final.setSize(width, height)
    let w = width
    let h = height
    for (const mip of this.mips) {
      w = Math.max(2, Math.floor(w / 2))
      h = Math.max(2, Math.floor(h / 2))
      mip.setSize(w, h)
    }
  }

  private pass(renderer: WebGLRenderer, material: ShaderMaterial, target: WebGLRenderTarget | null, clear = true): void {
    this.quad.material = material
    renderer.setRenderTarget(target)
    renderer.autoClear = clear
    renderer.render(this.scene, this.camera)
  }

  render(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, dot: number): void {
    renderer.setRenderTarget(this.main)
    renderer.autoClear = true
    renderer.render(scene, camera)
    const shadowUpdate = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false

    if (this.options.bloom) {
      let src = this.main.texture
      this.mips.forEach((mip, i) => {
        this.down.uniforms.tSrc.value = src
        this.down.uniforms.uTexel.value.set(0.5 / mip.width, 0.5 / mip.height)
        this.down.uniforms.uFirst.value = i === 0 ? 1 : 0
        this.pass(renderer, this.down, mip)
        src = mip.texture
      })
      for (let i = this.mips.length - 1; i > 0; i--) {
        this.up.uniforms.tSrc.value = this.mips[i].texture
        this.up.uniforms.uTexel.value.set(1 / this.mips[i].width, 1 / this.mips[i].height)
        this.up.uniforms.uGain.value = 0.9
        this.pass(renderer, this.up, this.mips[i - 1], false)
      }
    }

    const u = this.composite.uniforms
    const s = this.settings
    u.tColor.value = this.main.texture
    u.tDepth.value = this.main.depthTexture
    u.tBloom.value = this.mips[0].texture
    u.uTexel.value.set(1 / this.size.x, 1 / this.size.y)
    u.uNear.value = camera.near
    u.uFar.value = camera.far
    const tan = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom
    u.uProj.value.set(tan * camera.aspect, tan)
    u.uSpeed.value = s.speed
    u.uCloud.value = s.cloud
    u.uFocus.value = s.focus
    u.uFade.value = s.fade
    u.uFlash.value = s.flash
    u.uInk.value = s.ink
    u.uFilter.value = s.filter
    u.uTime.value = s.time
    u.uAspect.value = camera.aspect
    u.uDot.value = dot

    if (this.options.fxaa) {
      this.pass(renderer, this.composite, this.final)
      this.fxaa.uniforms.tSrc.value = this.final.texture
      this.fxaa.uniforms.uTexel.value.set(1 / this.size.x, 1 / this.size.y)
      this.pass(renderer, this.fxaa, null)
    } else {
      this.pass(renderer, this.composite, null)
    }
    renderer.shadowMap.autoUpdate = shadowUpdate
  }

  dispose(): void {
    this.main.dispose()
    this.final.dispose()
    this.mips.forEach((mip) => mip.dispose())
    ;[this.down, this.up, this.composite, this.fxaa].forEach((mat) => mat.dispose())
    this.quad.geometry.dispose()
  }
}

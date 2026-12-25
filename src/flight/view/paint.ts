import {
  Color,
  DoubleSide,
  FrontSide,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  type IUniform,
  type Side,
} from 'three'
import { env } from './env'
import { FRAGMENT_COMMON, VERTEX_COMMON, VERTEX_PROJECT } from './glsl'

export interface PaintOptions {
  color?: number
  /** Per-vertex `color` + `glow` attributes (merged landmark meshes). */
  vertexPaint?: boolean
  side?: Side
  /** Constant self-light, survives the night and feeds the bloom. */
  glow?: number
  /** Fresnel edge light for characters. */
  rim?: number
  /** 0..1 lifts the printed shade so faces and hair stay warm. */
  soft?: number
  transparent?: boolean
  opacity?: number
  /** GLSL run before projection; may edit `transformed` / `objectNormal`. */
  vertexCode?: string
  vertexPars?: string
  /** GLSL run after `base`/`glow` are known; may edit both. */
  surfaceCode?: string
  fragmentPars?: string
  uniforms?: Record<string, IUniform>
  fog?: boolean
}

/** Lit comic surface: flat paint, printed shade, fog and optional glow. */
export function paint(options: PaintOptions = {}): ShaderMaterial {
  const uniforms: Record<string, IUniform> = {
    ...UniformsUtils.clone(UniformsLib.lights),
    ...env,
    uColor: { value: new Color(options.color ?? 0xffffff) },
    uGlow: { value: options.glow ?? 0 },
    uRim: { value: options.rim ?? 0 },
    uSoft: { value: options.soft ?? 0 },
    uOpacity: { value: options.opacity ?? 1 },
    ...options.uniforms,
  }
  return new ShaderMaterial({
    lights: true,
    transparent: options.transparent ?? false,
    depthWrite: !(options.transparent ?? false),
    side: options.side ?? FrontSide,
    defines: {
      ...(options.vertexPaint ? { VERTEX_PAINT: 1 } : {}),
      ...(options.fog === false ? { NO_FOG: 1 } : {}),
      ...(options.side === DoubleSide ? { TWO_SIDED: 1 } : {}),
    },
    uniforms,
    vertexShader: /* glsl */ `
      ${VERTEX_COMMON}
      #ifdef VERTEX_PAINT
      attribute vec3 paintColor;
      attribute float glow;
      varying vec3 vPaint;
      varying float vGlow;
      #endif
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif
      varying vec3 vLocal;
      varying vec2 vUvP;
      uniform float uTime;
      ${options.vertexPars ?? ''}
      void main() {
        vec3 transformed = position;
        vec3 objectNormal = normal;
        vLocal = position;
        vUvP = uv;
        #ifdef VERTEX_PAINT
        vPaint = paintColor;
        vGlow = glow;
        #endif
        #ifdef USE_INSTANCING_COLOR
        vInstanceColor = instanceColor;
        #endif
        ${options.vertexCode ?? ''}
        ${VERTEX_PROJECT}
      }`,
    fragmentShader: /* glsl */ `
      ${FRAGMENT_COMMON}
      uniform vec3 uColor;
      uniform float uGlow;
      uniform float uRim;
      uniform float uSoft;
      uniform float uOpacity;
      #ifdef VERTEX_PAINT
      varying vec3 vPaint;
      varying float vGlow;
      #endif
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif
      varying vec3 vLocal;
      varying vec2 vUvP;
      ${options.fragmentPars ?? ''}
      void main() {
        vec3 n = normalize(vNormalW);
        #ifdef TWO_SIDED
        if (!gl_FrontFacing) n = -n;
        #endif
        vec3 base = uColor;
        float glowAmount = uGlow;
        float alpha = uOpacity;
        float occlusion = 1.;
        #ifdef VERTEX_PAINT
        base *= vPaint;
        glowAmount += vGlow;
        #endif
        #ifdef USE_INSTANCING_COLOR
        base *= vInstanceColor;
        #endif
        ${options.surfaceCode ?? ''}
        float shadow = getShadowMask();
        vec3 col = paintLight(base, n, shadow, occlusion);
        col = mix(col, base * mix(vec3(1.), uLight, .8) * mix(1., .62, uNight), uSoft);
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float fres = pow(1. - max(dot(n, viewDir), 0.), 3.);
        col += uRim * smoothstep(.35, .6, fres) * mix(uHorizon, uSun, .5);
        col = mix(col, base * (1. + glowAmount), clamp(glowAmount, 0., 1.));
        #ifndef NO_FOG
        col = applyFog(col, vWorld, cameraPosition);
        #endif
        gl_FragColor = vec4(col, alpha);
      }`,
  })
}

/** Solid ink shell for the thick outline around characters. */
export function inkShell(width: number, color = 0x141414): ShaderMaterial {
  return new ShaderMaterial({
    side: 1, // BackSide
    uniforms: { ...env, uWidth: { value: width }, uInk: { value: new Color(color) } },
    vertexShader: /* glsl */ `
      uniform float uWidth;
      varying vec3 vWorld;
      #include <common>
      void main() {
        vec3 n = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.);
        float d = length(cameraPosition - w.xyz);
        w.xyz += n * uWidth * clamp(d * .085, .55, 3.);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk;
      void main() { gl_FragColor = vec4(uInk, 1.); }`,
  })
}

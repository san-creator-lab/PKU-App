/** Shared GLSL: the ink-and-dots look used by every surface in the city. */

export const PAINT_PARS = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSun;
uniform vec3 uLight;
uniform vec3 uShade;
uniform vec3 uFog;
uniform vec3 uTop;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform float uNight;
uniform float uStorm;
uniform float uFlash;
uniform vec4 uFogRange;
uniform float uDot;
uniform float uDistrictLight[6];
uniform sampler2D uNoise;

float hash11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

// Printed dots at 45 degrees; v = share of the cell that is inked (0..1).
float printDots(float v) {
  vec2 f = mat2(.7071, -.7071, .7071, .7071) * gl_FragCoord.xy / uDot;
  float d = length(fract(f) - .5);
  float r = sqrt(clamp(v, 0., 1.)) * .72;
  float aa = .9 / uDot;
  return smoothstep(r + aa, r - aa, d) * step(.001, v);
}

vec3 skyColor(vec3 dir) {
  float h = clamp(dir.y, -1., 1.);
  vec3 c = mix(uHorizon, uMid, smoothstep(0., .22, h));
  return mix(c, uTop, smoothstep(.16, .72, h));
}

// Two-tone comic light. Between lit and shaded the ink turns into dots.
vec3 paintLight(vec3 base, vec3 n, float shadow, float occlusion) {
  float ndl = dot(n, uSunDir);
  float tone = smoothstep(-.12, .42, ndl) * shadow;
  tone *= occlusion;
  float inked = 1. - tone;
  float dots = printDots(inked * 1.04 - .02);
  float solid = smoothstep(.70, .92, inked);
  float k = max(dots * smoothstep(.06, .22, inked), solid);
  vec3 lit = base * uLight;
  vec3 dark = base * uShade * (.82 + .18 * n.y);
  return mix(lit, dark, k) + base * uFlash * .55;
}

vec3 applyFog(vec3 col, vec3 world, vec3 cam) {
  vec3 ray = world - cam;
  float d = length(ray);
  float f = smoothstep(uFogRange.x, uFogRange.y, d);
  f = 1. - pow(1. - f, 1.35);
  float low = exp(-max(world.y, 0.) * uFogRange.z * 4.);
  f *= mix(.62, 1., low) * uFogRange.w;
  vec3 dir = ray / max(d, .001);
  vec3 air = mix(uFog, uSun, pow(max(dot(dir, uSunDir), 0.), 6.) * .35 * (1. - uStorm));
  return mix(col, air, clamp(f, 0., .96));
}
`

export const VERTEX_COMMON = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
varying vec3 vWorld;
varying vec3 vNormalW;
`

/** Expects `transformed` and `objectNormal`; finishes a lit, shadowed vertex. */
export const VERTEX_PROJECT = /* glsl */ `
#ifdef USE_INSTANCING
  mat4 im = modelMatrix * instanceMatrix;
#else
  mat4 im = modelMatrix;
#endif
  vec4 worldPosition = im * vec4(transformed, 1.);
  // normals under non-uniform scale: divide by the squared axis lengths
  mat3 m3 = mat3(im);
  vec3 s2 = vec3(dot(m3[0], m3[0]), dot(m3[1], m3[1]), dot(m3[2], m3[2]));
  vNormalW = normalize(m3 * (objectNormal / s2));
  vWorld = worldPosition.xyz;
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  vec3 transformedNormal = mat3(viewMatrix) * vNormalW;
  #include <shadowmap_vertex>
`

export const FRAGMENT_COMMON = /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec3 vWorld;
varying vec3 vNormalW;
${PAINT_PARS}
`

// Les shaders (petits programmes de la carte graphique) de la vue : points, lueur, cortex,
// liens de la plongée, anneau de sélection.

import * as THREE from 'three';

export const POINT_VERT = /* glsl */ `
uniform float uTime;
uniform float uSize;
uniform float uScale;
uniform float uBreath;
uniform float uSearch;
uniform float uSearchFloor;
uniform float uAlpha;
uniform float uDrift;
uniform float uBody;
uniform float uRecord;
uniform float uSkel;
uniform float uMaxPx;
uniform float uOcc;
uniform float uCenterDist;
uniform float uStarSize;
uniform float uTwinkle;
uniform float uNrmAmt;
uniform float uPulse;
uniform vec3 uTint;
uniform float uTintAmt;
attribute float aFresh;
attribute vec3 aColor;
attribute float aSize;
attribute vec3 aNrm;
attribute float aPhase;
attribute float aMatch;
attribute float aBody;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float ph = aPhase * 6.2831853;
  vec3 p = position + vec3(sin(uTime * 0.7 + ph), cos(uTime * 0.6 + ph * 1.3), sin(uTime * 0.65 + ph * 0.7)) * uDrift;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float pulse = 1.0 + uBreath * 0.45 * sin(uTime * 1.5 + ph);
  // Notes vivantes (modifiées depuis moins de 24 h) : elles battent doucement, plus fort si toutes fraîches.
  pulse *= 1.0 + uPulse * aFresh * 0.55 * (0.5 + 0.5 * sin(uTime * 2.4 + ph * 2.0));
  // Notes allumées plus grosses (moins sur le cerveau : des étoiles fines).
  float hit = mix(1.0, mix(0.8, mix(2.2, 1.3, uStarSize), aMatch), uSearch);
  // aBody : 0 = normal, 1 = silhouette du corps, 2 = moelle, 3 = squelette et nerfs.
  float isBody = step(0.5, aBody) * (1.0 - step(1.5, aBody));
  float isRec = step(1.5, aBody) * (1.0 - step(2.5, aBody));
  float isSkel = step(2.5, aBody);
  float a = mix(1.0, mix(uSearchFloor, 1.3, aMatch), uSearch) * mix(1.0, uBody, isBody) * mix(1.0, uRecord, isRec) * mix(1.0, uSkel, isSkel);
  float dist = max(-mv.z, 0.001);
  // Forme Cerveau : les étoiles de l'autre côté du cerveau s'assombrissent (on le lit comme un volume).
  a *= mix(1.0, mix(1.0, 0.14, smoothstep(-4.0, 14.0, dist - uCenterDist)), uOcc);
  // Forme Cerveau : une étoile vue de profil (au bord d'une courbe du cortex) s'efface, sinon les
  // bords des grandes régions s'empilent en un anneau blanc.
  float hasN = step(0.25, dot(aNrm, aNrm));
  vec3 nv = normalize(normalMatrix * aNrm + vec3(0.0, 0.0, 1e-5));
  a *= mix(1.0, mix(0.22, 1.0, smoothstep(-0.05, 0.5, dot(nv, normalize(-mv.xyz)))), uNrmAmt * hasN);
  // Forme Cerveau : les étoiles scintillent doucement, chacune à son rythme.
  a *= 1.0 - uTwinkle * uStarSize * 0.38 * (0.5 + 0.5 * sin(uTime * (0.9 + 1.8 * fract(aPhase * 17.0)) + ph * 3.0));
  // Forme Cerveau : les notes très liées deviennent de grosses étoiles, les autres restent fines.
  float sk = aSize / 2.6;
  float px = mix(sk, sk * sk * sk, uStarSize) * 2.6 * uSize * pulse * hit * uScale / dist;
  vAlpha = a * uAlpha * smoothstep(6.0, 60.0, dist) * clamp(px / 1.5, 0.2, 1.0);
  gl_PointSize = clamp(px, 1.0, uMaxPx);
  // Galaxie : tout prend une teinte bleu glacé (on garde la clarté de chaque couleur).
  vColor = mix(aColor, uTint * (0.38 + 0.95 * dot(aColor, vec3(0.3, 0.55, 0.15))), uTintAmt);
  gl_Position = projectionMatrix * mv;
}`;

export const POINT_FRAG = /* glsl */ `
uniform float uStar;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float d2 = dot(c, c) * 4.0;
  if (d2 > 1.0) discard;
  // uStar (forme Cerveau) : des étoiles, cœur plus fin et blanc, halo de la couleur de la note.
  float core = exp(-d2 * mix(9.0, 20.0, uStar));
  float halo = exp(-d2 * mix(2.6, 3.4, uStar)) * mix(0.3, 0.34, uStar);
  vec3 col = mix(vColor, vec3(1.0), core * 0.82 * uStar);
  gl_FragColor = vec4(col, (core + halo) * vAlpha);
}`;

/** Lueur : un grand disque très doux autour de chaque note (donne du volume au cerveau). */
export const GLOW_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float d2 = dot(c, c) * 4.0;
  if (d2 > 1.0) discard;
  gl_FragColor = vec4(vColor, exp(-d2 * 3.2) * (1.0 - d2) * vAlpha);
}`;

/**
 * Le cortex : ~170 000 grains posés sur la surface du cerveau. Ils arrivent de loin quand la forme
 * Cerveau s'affiche (uMorph), la face cachée s'efface, une lumière douce et un liseré donnent le
 * relief, et une région (un dossier) peut être survolée ou choisie (plongée).
 */
export const CORTEX_VERT = /* glsl */ `
uniform float uTime;
uniform float uSize;
uniform float uScale;
uniform float uAlpha;
uniform float uDrift;
uniform float uMaxPx;
uniform float uMorph;
uniform float uSearch;
uniform float uSearchFloor;
uniform float uFocus;
uniform float uFocusAmt;
uniform float uHover;
uniform float uHoverAmt;
uniform float uBack;
uniform float uCenterDist;
uniform float uBehind;
uniform float uFocusIn;
attribute vec3 aNormal;
attribute vec3 aColor;
attribute float aShade;
attribute float aPhase;
attribute float aMatch;
attribute float aRegion;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float ph = aPhase * 6.2831853;
  float m = clamp(uMorph * 1.5 - fract(aPhase * 37.0) * 0.5, 0.0, 1.0);
  m = m * m * (3.0 - 2.0 * m);
  vec3 dir = normalize(vec3(sin(ph * 3.0 + 1.0), cos(ph * 5.0 + 2.0), sin(ph * 7.0 + 0.5)) + aNormal * 0.8);
  vec3 p = position + dir * (1.0 - m) * (90.0 + 160.0 * fract(aPhase * 13.0));
  p += vec3(sin(uTime * 0.7 + ph), cos(uTime * 0.6 + ph * 1.3), sin(uTime * 0.65 + ph * 0.7)) * uDrift;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec3 n = normalize(normalMatrix * aNormal);
  vec3 v = normalize(-mv.xyz);
  float facing = dot(n, v);
  float front = mix(uBack, 1.0, smoothstep(-0.1, 0.45, facing));
  float lit = 0.62 + 0.5 * max(dot(n, normalize(vec3(-0.45, 0.75, 0.5))), 0.0);
  float rim = 1.0 + 0.2 * pow(1.0 - abs(facing), 3.0);
  // Vus de côté, les grains s'empilent et dessinent un contour trop net : on les allège.
  float graze = mix(0.5, 1.0, smoothstep(0.0, 0.5, abs(facing)));
  // Ce qui est derrière le milieu du cerveau s'assombrit : on le lit comme un volume plein.
  float behind = mix(1.0, uBehind, smoothstep(-4.0, 14.0, -mv.z - uCenterDist));
  // Le tronc (région -1) est sous le cerveau, pas derrière : il garde presque toute sa lumière.
  behind = mix(behind, 1.0, 0.85 * step(aRegion, -0.5));
  float hit = mix(1.0, mix(uSearchFloor, 1.35, aMatch), uSearch);
  float inF = 1.0 - step(0.5, abs(aRegion - uFocus));
  // Plongée : la région choisie s'efface en une poussière légère (les étoiles et les liens passent devant),
  // le reste du cerveau disparaît presque.
  float focus = mix(1.0, mix(0.012, uFocusIn, inF), uFocusAmt);
  float inH = (1.0 - step(0.5, abs(aRegion - uHover))) * uHoverAmt;
  float dist = max(-mv.z, 0.001);
  float px = (0.55 + 0.6 * aShade) * uSize * uScale / dist;
  vAlpha = uAlpha * aShade * front * behind * lit * rim * graze * hit * focus * (1.0 + 0.9 * inH) * m * smoothstep(3.0, 30.0, dist) * clamp(px / 1.1, 0.3, 1.0);
  gl_PointSize = clamp(px, 1.0, uMaxPx);
  vColor = aColor * (1.0 + 0.35 * inH);
  gl_Position = projectionMatrix * mv;
}`;

export const CORTEX_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float d2 = dot(c, c) * 4.0;
  if (d2 > 1.0) discard;
  gl_FragColor = vec4(vColor, (exp(-d2 * 5.0) + exp(-d2 * 1.6) * 0.18) * vAlpha);
}`;

/** Liens de la plongée : chaque courbe se déroule depuis sa note centre (aT : 0 au départ, 1 à l'arrivée). */
export const DIVE_LINE_VERT = /* glsl */ `
attribute vec3 aColor;
attribute float aT;
varying vec3 vColor;
varying float vT;
void main() {
  vColor = aColor;
  vT = aT;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
export const DIVE_LINE_FRAG = /* glsl */ `
uniform float uOpacity;
uniform float uGrow;
varying vec3 vColor;
varying float vT;
void main() {
  float a = 1.0 - smoothstep(uGrow - 0.12, uGrow, vT);
  gl_FragColor = vec4(vColor, a * uOpacity);
}`;

export const RING_VERT = /* glsl */ `
uniform float uPx;
void main() {
  gl_PointSize = uPx;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
export const RING_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
void main() {
  float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
  float ring = smoothstep(0.6, 0.7, d) * (1.0 - smoothstep(0.82, 0.96, d));
  gl_FragColor = vec4(uColor, ring * uOpacity);
}`;

export function pointsMaterial(searchFloor, frag = POINT_FRAG) {
  return new THREE.ShaderMaterial({
    vertexShader: POINT_VERT,
    fragmentShader: frag,
    uniforms: {
      uMaxPx: { value: 90 },
      uTime: { value: 0 },
      uSize: { value: 1 },
      uScale: { value: 800 },
      uBreath: { value: 0.5 },
      uSearch: { value: 0 },
      uSearchFloor: { value: searchFloor },
      uAlpha: { value: 1 },
      uDrift: { value: 0.3 },
      uBody: { value: 1 },
      uRecord: { value: 1 },
      uSkel: { value: 1 },
      uStar: { value: 0 },
      uOcc: { value: 0 },
      uCenterDist: { value: 0 },
      uStarSize: { value: 0 },
      uTwinkle: { value: 1 },
      uNrmAmt: { value: 0 },
      uPulse: { value: 1 },
      uTint: { value: new THREE.Vector3(0.72, 0.88, 1.0) },
      uTintAmt: { value: 0 },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/** Onde d'écriture : un anneau qui s'élargit autour de la note qu'on vient de modifier. */
export const WAVE_VERT = /* glsl */ `
uniform float uScale;
attribute float aAge;
attribute vec3 aColor;
varying float vAge;
varying vec3 vColor;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vAge = aAge;
  vColor = aColor;
  gl_PointSize = clamp((6.0 + 70.0 * aAge) * uScale / max(-mv.z, 1.0) * 0.012, 4.0, 220.0);
  gl_Position = projectionMatrix * mv;
}`;
export const WAVE_FRAG = /* glsl */ `
varying float vAge;
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
  float ring = smoothstep(0.62, 0.8, d) * (1.0 - smoothstep(0.86, 1.0, d));
  float a = ring * (1.0 - vAge) * (1.0 - vAge) * step(vAge, 0.999);
  gl_FragColor = vec4(mix(vColor, vec3(1.0), 0.35), a);
}`;

/** Squelette en poussière : grains ivoire à la surface des os, un peu de relief (face tournée vers nous). */
export const BONE_VERT = /* glsl */ `
uniform float uSize;
uniform float uScale;
uniform float uAlpha;
uniform float uMaxPx;
attribute vec3 aNormal;
attribute float aShade;
varying float vAlpha;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 n = normalize(normalMatrix * aNormal);
  float facing = dot(n, normalize(-mv.xyz));
  float dist = max(-mv.z, 0.001);
  float px = (0.7 + 0.5 * aShade) * uSize * uScale / dist;
  vAlpha = uAlpha * aShade * mix(0.35, 1.0, smoothstep(-0.2, 0.6, facing)) * clamp(px / 1.1, 0.3, 1.0);
  gl_PointSize = clamp(px, 1.0, uMaxPx);
  gl_Position = projectionMatrix * mv;
}`;
export const BONE_FRAG = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float d2 = dot(c, c) * 4.0;
  if (d2 > 1.0) discard;
  gl_FragColor = vec4(uColor, (exp(-d2 * 5.0) + exp(-d2 * 1.6) * 0.2) * vAlpha);
}`;

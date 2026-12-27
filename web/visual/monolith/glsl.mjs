// monolith's shaders. Every scene is PRELUDE + its own source + MAIN: the prelude holds the uniforms, the noise, the
// camera and the monolith itself (an exact ray-box, so its edges are straight at any size); a scene supplies
//   float sceneT(vec3 ro, vec3 rd)                    distance to what the ray hits, 1e9 for none
//   vec3  sceneShade(vec3 ro, vec3 rd, float t)       the lit colour there (or the sky), fog included, linear light
//   vec3  fogged(vec3 c, vec3 ro, vec3 rd, float t)   the scene's air over a colour at distance t
//   vec3  camFix(vec3 ro)                             the camera kept out of the ground
// and MAIN composes them, antialiases the monolith's silhouette by coverage, grades and frames the picture.
// Units: the monolith is 4 wide (x), 9 tall (y), 1 deep (z), standing on y = 0 at the origin, times uMono.w.
// Hashes are sine-free, so every GPU draws the same stars and stones.
import { ENVS, GROUND, BODIES } from './ground.mjs';
import { PLANET, STATION } from './cosmos.mjs';
import { EYE } from './machine.mjs';
import { GATE, PASSAGE } from './passage.mjs';
import { APES_GLSL } from './apes.mjs';

export const PRELUDE = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime, uFov, uRoll, uExpo, uFade, uFlash, uBars, uDirect; // uDirect: no lens pass behind this one, print the frame here
uniform float uEdge; uniform vec2 uJit; // antialiasing (gl.mjs): uEdge 1 while the extra samples are taken, uJit where in the pixel this one is
#define FRAG (gl_FragCoord.xy+uJit)
uniform sampler2D uPrev; uniform float uPre; // the pre-pass (gl.mjs): uPre 1 while it is being drawn, uPrev its result after
uniform sampler2D uNoise, uTex; // gl.mjs: a 256 lattice of random values; a tileable 512 map (R fbm, G ridges, B cells, A grain) with mips
uniform vec3 uRo, uTa, uSun;
uniform vec4 uMono;   // base centre and scale; scale 0: no monolith
uniform float uYaw, uSink; // uSink: how far the slab goes on down below its base (into water, into ice)
uniform vec4 uP, uQ;  // the scene's own parameters
uniform float uG, uSince; // the passage: how far through the whole of it (0..1), and seconds since this shot began
uniform float uQual;  // the quality setting, 0 low .. 3 ultra: marches take more and finer steps as it rises
uniform int uZ; // never set: loops start at it, so the D3D compiler cannot unroll them (seconds of compile per scene otherwise)
#define ZERO uZ
out vec4 outCol;
#define PI 3.14159265
#define sat(x) clamp(x, 0., 1.)

float hash11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2  hash22(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q, q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float hash13(vec3 q){ q = fract(q*.1031); q += dot(q, q.zyx+31.32); return fract((q.x+q.y)*q.z); }
vec3  hash33(vec3 q){ q = fract(q*vec3(.1031,.1030,.0973)); q += dot(q, q.yxz+33.33); return fract((q.xxy+q.yxx)*q.zyx); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*(3.-2.*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), u.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), u.x), u.y); }
float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p), u = f*f*(3.-2.*f);
  return mix(mix(mix(hash13(i), hash13(i+vec3(1,0,0)), u.x), mix(hash13(i+vec3(0,1,0)), hash13(i+vec3(1,1,0)), u.x), u.y),
             mix(mix(hash13(i+vec3(0,0,1)), hash13(i+vec3(1,0,1)), u.x), mix(hash13(i+vec3(0,1,1)), hash13(i+vec3(1,1,1)), u.x), u.y), u.z); }
const mat2 M2 = mat2(1.6, 1.2, -1.2, 1.6);
// the same noises by one fetch each: for cells under about ten units across (the lattice is filtered at 1/256 of a cell,
// which shows as facets on anything bigger), and much the quicker to compile
float tn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return textureLod(uNoise, (i+f+.5)/256., 0.).r; }
float tn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); vec2 rg = textureLod(uNoise, (i.xy+vec2(37., 239.)*i.z+f.xy+.5)/256., 0.).rg; return mix(rg.x, rg.y, f.z); }
float tfbm(vec2 p, int n){ float a = .5, s = 0.; for(int i = ZERO; i < n; i++){ s += a*tn(p); p = M2*p; a *= .5; } return s; }
float tfbm3(vec3 p, int n){ float a = .5, s = 0.; for(int i = ZERO; i < n; i++){ s += a*tn3(p); p = p*2.03+vec3(7.1,3.3,5.7); a *= .5; } return s; }
/** The detail map at p (one repeat per unit of p), filtered for a footprint of w units. */
vec4 detail(vec2 p, float w){ return textureLod(uTex, p, log2(max(w*512., 1.))); }
float fbm(vec2 p, int n){ float a = .5, s = 0.; for(int i = ZERO; i < n; i++){ s += a*vnoise(p); p = M2*p; a *= .5; } return s; }
float fbm3(vec3 p, int n){ float a = .5, s = 0.; for(int i = ZERO; i < n; i++){ s += a*vnoise3(p); p = p*2.03+vec3(7.1,3.3,5.7); a *= .5; } return s; }
float ridged(vec2 p, int n){ float a = .5, s = 0.; for(int i = ZERO; i < n; i++){ float v = 1.-abs(2.*vnoise(p)-1.); s += a*v*v; p = M2*p; a *= .5; } return s; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

vec3 rayDir(vec3 ro, vec2 uv){
  vec3 f = normalize(uTa-ro), r = normalize(cross(f, vec3(0,1,0))), u = cross(r, f);
  uv = rot(uRoll)*uv;
  return normalize(f*uFov + r*uv.x + u*uv.y);
}
float pixAngle(){ return 1./(uFov*uRes.y); } // the angle one pixel spans, at the centre

// ---- the monolith
vec3 monoB(){ return vec3(2., 4.5+.5*uSink, .5)*uMono.w; }
vec3 monoL(vec3 p){ p -= uMono.xyz+vec3(0., (4.5-.5*uSink)*uMono.w, 0.); p.xz = rot(-uYaw)*p.xz; return p; }
vec3 monoLd(vec3 d){ d.xz = rot(-uYaw)*d.xz; return d; }
vec3 monoWd(vec3 d){ d.xz = rot(uYaw)*d.xz; return d; }
/** Entry distance of a ray with the monolith (-1: a miss), its local normal out. */
float monoHit(vec3 ro, vec3 rd, out vec3 n){
  n = vec3(0);
  if(uMono.w <= 0.) return -1.;
  vec3 o = monoL(ro), d = monoLd(rd) + 1e-7, m = 1./d, k = abs(m)*monoB(), t1 = -m*o-k, t2 = -m*o+k;
  float tN = max(max(t1.x, t1.y), t1.z), tF = min(min(t2.x, t2.y), t2.z);
  if(tN > tF || tF < 0. || tN < 0.) return -1.;
  n = -sign(d)*step(t1.yzx, t1.xyz)*step(t1.zxy, t1.xyz);
  return tN;
}
float monoOcc(vec3 o, vec3 d){ d += 1e-7; vec3 m = 1./d, k = abs(m)*monoB(), t1 = -m*o-k, t2 = -m*o+k;
  return (max(max(t1.x, t1.y), t1.z) < min(min(t2.x, t2.y), t2.z) && min(min(t2.x, t2.y), t2.z) > 0.) ? 0. : 1.; }
/** How much of a light in direction l reaches p past the monolith: four taps across the light's disc of angular radius rad. */
float monoShadow(vec3 p, vec3 l, float rad){
  if(uMono.w <= 0.) return 1.;
  vec3 o = monoL(p), d = monoLd(l), a = normalize(cross(d, vec3(.3,1.,.2))), b = cross(d, a);
  return .25*(monoOcc(o, d+rad*a) + monoOcc(o, d-rad*a) + monoOcc(o, d+rad*b) + monoOcc(o, d-rad*b));
}
/** Distance from p (on the ground plane) to the monolith's footprint: the contact shadow under it. */
float monoFoot(vec3 p){ vec3 q = monoL(p), b = monoB(); return length(max(abs(q.xz)-b.xz, 0.)); }

// ---- stars: one pixel wide whatever the lens, in cells of direction space
vec3 starField(vec3 rd, float dens){
  vec3 col = vec3(0);
  float px = pixAngle();
  for(int i = ZERO; i < 3; i++){
    float sc = 70.*exp2(float(i));
    vec3 p = rd*sc, c = floor(p), h = hash33(c+float(i)*17.);
    if(h.z > dens*(.5+.25*float(i))) continue;
    vec3 d = p-(c+.5+(h-.5)*.7);
    float r = max(sc*px*1.1, .004), mag = hash13(c+3.7+float(i));
    vec3 tint = mix(vec3(1., .78, .55), vec3(.65, .8, 1.), hash13(c+9.1));
    col += tint*smoothstep(r, r*.2, length(d))*exp(-mag*7.)*(14./(1.+float(i)))*(1.+.7*uQ.x*step(.5, hash13(c+1.7))); // half of them catch the hats
  }
  return col;
}
vec3 aces(vec3 x){ return sat((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14)); }
`;

// ---- deep space: the monolith known by the stars it hides
export const SPACE = `
vec3 nebula(vec3 rd){
  float a = fbm3(rd*2.2+vec3(3., 1., 7.), 5), b = fbm3(rd*4.5-vec3(2., 9., 4.), 4);
  vec3 c = vec3(.05, .09, .2)*smoothstep(.45, .85, a)+vec3(.16, .05, .09)*smoothstep(.55, .9, b)*smoothstep(.4, .7, a);
  return c*.5;
}
vec3 sky(vec3 rd){ return starField(rd, .16)+nebula(rd)*3.2+vec3(.004, .006, .012); } // enough behind it that a black slab is a shape: it has no light of its own to be seen by
float sceneT(vec3 ro, vec3 rd){ return 1e9; }
vec3 sceneShade(vec3 ro, vec3 rd, float t){ return sky(rd); }
vec3 fogged(vec3 c, vec3 ro, vec3 rd, float t){ return c; }
vec3 camFix(vec3 ro){ return ro; }
`;

export const MAIN = `
// The slab is black: its broad face is exactly 0, 0, 0 in the print. No edge is drawn in light; where a second or
// a third face shows, it is told apart by being a little less black, each by its own fixed amount, whatever the light.
vec3 monoShade(vec3 nl){ vec3 a = abs(nl); return a.z > .5 ? vec3(0) : a.x > .5 ? vec3(.0052) : vec3(.0115, .0115, .0125); }
void main(){
  vec2 uv = (FRAG-.5*uRes)/uRes.y;
  float bar = .5*uRes.x/uRes.y/2.39; // the frame is 2.39:1 inside whatever it is given
  if(abs(uv.y) > bar && uBars > .5){ outCol = vec4(0, 0, 0, 1e5); return; }
  vec3 ro = camFix(uRo), rd = rayDir(ro, uv);
  float cov = 0., mt = 1e9; vec3 mn = vec3(0), mrd = rd;
  if(uMono.w > 0.) for(int i = ZERO; i < 4; i++){
    vec2 o = vec2(i == 0 ? .125 : i == 1 ? -.375 : i == 2 ? .375 : -.125, i == 0 ? .375 : i == 1 ? .125 : i == 2 ? -.125 : -.375);
    vec3 d = rayDir(ro, uv+o/uRes.y), n; float t = monoHit(ro, d, n);
    if(t > 0.){ cov += .25; if(t < mt){ mt = t; mn = n; mrd = d; } }
  }
  float ts = sceneT(ro, rd);
  if(uPre > .5){ outCol = vec4(ts, 0., 0., 1.); return; } // the pre-pass wants only how far
  if(ts < mt) cov = 0.;
  vec3 col = cov < 1. ? sceneShade(ro, rd, ts) : vec3(0);
  if(cov > 0.) col = mix(col, monoShade(mn), cov); // no air over it either: it stays black at any distance
  if(uDirect > .5){ // no lens: the print, here
    col = pow(aces(col*uExpo), vec3(1./2.2))*(1.-.22*dot(uv, uv));
    col += (hash13(vec3(gl_FragCoord.xy, floor(uTime*24.)))-.5)*.014;
    outCol = vec4(mix(col, vec3(1), uFlash)*uFade, 1.); return;
  }
  if(uEdge > .5){ col = max(col, 0.); outCol = vec4(col/(1.+max(col.r, max(col.g, col.b))), 1.); return; } // weighed as the eye will see it, so one bright sample does not own the edge; alpha counts the samples
  outCol = vec4(col, cov > .5 ? -mt : min(min(ts, cov > 0. ? mt : 1e9), 1e5)); // linear light, and how far away it is; negative: this is the slab, which the lens leaves alone
}
`;

/** Every scene's full source by name. */
export const SCENES = {
  ...Object.fromEntries(Object.entries(ENVS).map(([name, env]) => [name, PRELUDE + BODIES + env + GROUND + MAIN])),
  ...Object.fromEntries(Object.entries(ENVS).map(([name, env]) => [name + '~', PRELUDE + '#define LITE\n' + BODIES + env + GROUND + MAIN])), // each world's quick-building stand-in for itself
  space: PRELUDE + BODIES + SPACE + MAIN,
  dawn: PRELUDE + BODIES + ENVS.desert + APES_GLSL + GROUND + MAIN, // the desert with the creatures in it
  station: PRELUDE + BODIES + PLANET + STATION + MAIN,
  eye: PRELUDE + EYE + MAIN,
  gate: PRELUDE + BODIES + GATE + MAIN,
  ...Object.fromEntries(Object.entries(PASSAGE).map(([name, src]) => [name, PRELUDE + src + MAIN])),
};

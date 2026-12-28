// tunnel-spatial's shaders. A place in the tunnel is (angle, share of the way out to the wall, how far along); surf()
// says where the wall stands there and world() bends the whole thing round its path, so the wall, the ribs, the ribbons
// and the sparks all give way together. Lighting is worked out in the straightened tunnel. Colours are linear light.
export { PRINT } from '../permafrost-spatial/shaders.mjs';

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D;
#define TAU 6.2831853
#define sat(x) clamp(x, 0., 1.)
uniform vec3 uEye, uRt, uUp, uFw, uHue, uHot, uField, uFog; uniform vec4 uPath; // uPath: the phases of the path's bends
uniform float uAsp, uFoc, uNear, uPxH, uT, uX0, uTwist, uSides, uSx, uRad, uIris, uDens, uGround; uniform vec2 uWob; // wobble: how much, its phase
uniform vec4 uRib[12]; uniform float uRib0; // how lit each rib is, from index uRib0 on
uniform vec4 uH[10], uHc[10]; uniform int uHn; // hoops of light: how far along, share of the radius, how sharp; colour
uniform vec4 uP[8], uPc[8]; uniform int uPn; // points of light: angle, share, along; colour, and how far it reaches
uniform vec4 uB[6]; uniform int uBn; // where the wall was struck: angle, along, how far it is in now, how hot
uniform sampler3D uN;
const float RO = 1.12; // rib n stands at n+RO
float h11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return textureLod(uN, (i+f+.5)/32., 0.).r; }
float arc(float a){ return mod(a+3.14159265, TAU)-3.14159265; }
float rho(float a, float X){ // the wall's distance from the middle
  float b = a-uTwist*X, r = 1.+uWob.x*sin(3.*b+uWob.y+X*.31+uT*.7);
  if(uSides > 0.){ float k = TAU/uSides; r *= 1.05*cos(k*.5)/cos(mod(b, k)-k*.5); }
  r *= uRad*(1.-uIris*smoothstep(1.5, 14., X-uX0))+.022*uGround*sin(X*1.9-uT*9.); // the bass runs down the wall; a riser closes it ahead
  for(int i = 0; i < uBn; i++){ float da = arc(a-uB[i].x)/.42, dx = (X-uB[i].y)/.72, q = da*da+dx*dx; r -= uB[i].z*exp(-q*q*.8-q*.3); }
  return max(r, .25); }
vec3 surf(float a, float k, float X){ return vec3(vec2(cos(a)*uSx, sin(a))*rho(a, X)*k, X); }
vec3 mid(float X){ return vec3(2.4*sin(X*.11+uPath.x)+.7*sin(X*.19+uPath.y), 1.8*sin(X*.083+uPath.z)+.6*sin(X*.17+uPath.w), X); }
mat3 basis(float X){ vec3 t = normalize(vec3(.264*cos(X*.11+uPath.x)+.133*cos(X*.19+uPath.y), .1494*cos(X*.083+uPath.z)+.102*cos(X*.17+uPath.w), 1.)), r = normalize(cross(vec3(0, 1, 0), t)); return mat3(r, cross(t, r), t); }
vec3 world(vec3 l){ mat3 m = basis(l.z); return mid(l.z)+m[0]*l.x+m[1]*l.y; }
vec4 proj(vec3 p){ vec3 d = p-uEye; float z = dot(d, uFw); return vec4(dot(d, uRt)*2.*uFoc/uAsp, dot(d, uUp)*2.*uFoc, z-2.*uNear, z); }
float ribAt(float n){ int i = int(n-uRib0); return i < 0 || i > 47 ? 0. : uRib[i>>2][i&3]; }
vec3 ribC(float k){ return uHue*k+uHot*max(k-1., 0.)*.8; }
float clear(float D){ return exp(-D*uDens); }
`;
const FS = COMMON + `out vec4 o;
/** What every light in the tunnel does to a point of it: P and N in the straightened tunnel, V toward the eye. */
vec3 lit(vec3 P, vec3 N, vec3 V, vec3 alb, float rough, float f0){
  vec3 dif = vec3(0), spec = vec3(0), R = reflect(-V, N); float n = floor(P.z-RO+.5);
  for(float i = -2.; i < 2.5; i++){ float k = ribAt(n+i), dx = P.z-RO-n-i; dif += ribC(k)*.020/(.016+dx*dx)*(.75+.25*sat(-N.z*sign(dx)+.3)); }
  // the wall is polished: what it shows is the light on the far side of the tunnel, blurred by the way there
  float q = max(dot(R.xy, R.xy), 1e-4), t = clamp(-2.*dot(P.xy, R.xy)/q, 0., 60.), Xh = P.z+R.z*t, w = .022+rough*t*.22, m = floor(Xh-RO+.5), thin = clear(t*.8);
  for(float i = -2.; i < 2.5; i++){ float d = (Xh-RO-m-i)/w; spec += ribC(ribAt(m+i))*exp(-d*d)*min(1., .04/w)*3.4*thin; }
  for(int i = 0; i < uHn; i++){ float dx = P.z-uH[i].x, s = uH[i].z, d = (Xh-uH[i].x)/(w+.1); dif += uHc[i].rgb*s*.22/(.04+dx*dx); spec += uHc[i].rgb*exp(-d*d)*min(1., .12/w)*s*9.*thin; }
  for(int i = 0; i < uPn; i++){ vec3 L = surf(uP[i].x, uP[i].y, uP[i].z)-P; float r2 = dot(L, L), c = length(cross(L, R)); dif += uPc[i].rgb*uPc[i].w*sat(dot(N, L)/sqrt(r2)*.8+.2)/(.03+r2); spec += uPc[i].rgb*uPc[i].w*8.*exp(-c*c/(.003+rough*.35*r2))/(1.+r2)*step(0., dot(L, R)); }
  float F = f0+(1.-f0)*pow(1.-sat(dot(N, V)), 4.)*(1.-rough*.8); return alb*(dif+uFog*.8+uHue*.012)+spec*F; }
vec3 air(vec3 c, float D){ return mix(uFog, c, clear(D)); }
`;

// ---------- the wall: panels between the ribs, some vented, some lit from behind by the bass ----------
export const WALL = [COMMON + `in vec2 aV; out vec3 vL, vN, vW; out vec2 vB; // aV: round, along
void main(){ float X = floor(uX0*4.)*.25-.75+aV.y*50., a = aV.x*TAU+uTwist*X; vL = surf(a, 1., X); vec3 u = surf(a+.012, 1., X)-surf(a-.012, 1., X), v = surf(a, 1., X+.05)-surf(a, 1., X-.05); vN = normalize(cross(v, u)); if(dot(vN.xy, vL.xy) > 0.) vN = -vN;
  vB = vec2(aV.x, X-RO); vW = world(vL); gl_Position = proj(vW); }`,
FS + `uniform float uOpen; in vec3 vL, vN, vW; in vec2 vB;
void main(){ vec3 E = uEye-vW; float D = length(E); mat3 m = basis(vL.z); vec3 V = vec3(dot(E, m[0]), dot(E, m[1]), dot(E, m[2]))/D, N = normalize(vN), ta = normalize(cross(N, vec3(0, 0, 1)));
  float na = uSides > 0. ? uSides*4. : 22.; vec2 g = vec2(vB.x*na, vB.y*2.), wide = fwidth(g); float col = floor(g.x), hc = h11(col+3.); if(hc < .45) g.y *= .5; vec2 size = vec2(6.4/na, hc < .45 ? 1. : .5), id = floor(g), f = fract(g), fw = max(wide*vec2(1., hc < .45 ? .5 : 1.), 1e-4);
  float h = h21(id+17.), h2 = h21(id+91.); vec2 e2 = min(f, 1.-f)*size, px = fw*size; float e = min(e2.x, e2.y), pe = e2.x < e2.y ? px.x : px.y, fine = sat(1.6-max(px.x, px.y)*22.);
  float seam = mix(.8, smoothstep(.002-pe*.5, .006+pe, e), sat(2.-pe*30.)), bev = smoothstep(.030, .006, e)*fine; float side = step(e2.x, e2.y); vec2 way = (step(.5, f)*2.-1.)*vec2(side, 1.-side); // not sign() in a choice: D3D's compiler fails on it, and says so only as a GL error at the draw
  vec3 B = N+(ta*way.x+vec3(0, 0, 1)*way.y)*bev*.32; float slat = 0., in2 = smoothstep(.04, .055, e);
  if(h > .80){ float s = f.y*size.y*26., fs = wide.y*13.; slat = in2*sat(1.5-fs*2.); B.z += slat*.75*cos(s*TAU*.5); seam *= 1.-slat*.55*smoothstep(.1, .9, sin(s*TAU*.5)*.5+.5); }
  float worn = n3(vec3(vB.x*na*2.3, vB.y*4., 2.)), streak = n3(vec3(vB.x*na*13., vB.y*1.1, 7.)); B += (vec3(streak*.3, worn, streak*.3)-vec3(.15, .5, .15))*.035*fine; N = normalize(B);
  vec3 alb = mix(vec3(.15), uHue*.4+.06, .3)*(.35+.95*h2)*(.7+.6*worn)*seam; float rough = .10+.30*h2*h2+.22*worn+slat*.2;
  vec3 c = lit(vL, N, V, alb, rough, .10)*seam;
  float win = step(h, uOpen)*in2; c += mix(uField, uHue, .3)*win*(.05+1.1*uGround)*(.35+.65*smoothstep(.0, .5, min(e2.x, e2.y)/min(size.x, size.y))); // the lit ones
  for(int i = 0; i < uBn; i++){ float da = arc(atan(vL.y, vL.x/uSx)-uB[i].x)/.5, dx = (vL.z-uB[i].y)/.85, q = da*da+dx*dx, crack = smoothstep(.013+pe, .0, e); c += (uHot*1.6+.25)*uB[i].w*exp(-q*1.5)*(crack*3.2+.16); } // struck: light through every seam
  o = vec4(air(c, D), 1.); }`];

// ---------- the ribs: a chamfered frame with a strip of light let into the side that faces us ----------
export const RIB = [COMMON + `in vec3 aV, aM; in vec4 iA; out vec3 vL, vN, vW; flat out float fK; out float vS; // aV: round, along, inward; aM: normal along, normal inward, the strip; iA: which rib
void main(){ float X = iA.x+RO+aV.y, a = aV.x*TAU+uTwist*X; vec3 s = surf(a, 1., X); vec2 n = normalize(cross(surf(a+.012, 1., X)-surf(a-.012, 1., X), vec3(0, 0, 1)).xy); if(dot(n, s.xy) > 0.) n = -n;
  vL = vec3(s.xy*(1.-aV.z/uRad), X); vN = vec3(n*aM.y, aM.x); vS = aM.z; fK = ribAt(iA.x); vW = world(vL); gl_Position = proj(vW); }`,
FS + `in vec3 vL, vN, vW; flat in float fK; in float vS; void main(){ vec3 E = uEye-vW; float D = length(E); mat3 m = basis(vL.z); vec3 V = vec3(dot(E, m[0]), dot(E, m[1]), dot(E, m[2]))/D;
  vec3 c = lit(vL, normalize(vN), V, mix(vec3(.10), uHue*.3, .3), .22, .12); if(vS > .5){ float q = clamp(vS*2.-3., -1., 1.); c = ribC(fK)*(1.3+3.2*(1.-q*q))+vec3(1.)*fK*.9*pow(1.-q*q, 3.)+uHue*.02; } o = vec4(air(c, D), 1.); }`];

// ---------- a hoop of light standing across the tunnel: never thinner than a pixel, it dims instead ----------
export const HOOP = [COMMON + `in vec2 aV; in vec4 iA, iB; out float vX; flat out vec3 vC; // iA: along, share of the radius, half width, how far it may stand in front of what is there; iB colour
void main(){ float a = aV.y*TAU; vec3 s = surf(a, iA.y, iA.x), p = world(s); float z = dot(p-uEye, uFw), px = 1.2*max(z, uNear)/(uFoc*uPxH), w = max(iA.z, px); vX = aV.x*2.-1.; s.xy += normalize(s.xy)*vX*w; p = world(s);
  vC = iB.rgb*iB.w*iA.z/w*clear(z); gl_Position = proj(p); gl_Position.z -= iA.w; }`,
FS + `in float vX; flat in vec3 vC; void main(){ float q = 1.-vX*vX; o = vec4(vC*q*q, 0.); }`];

// ---------- a line along the wall: a ribbon, a spark. Its corners are mitred on the screen, so it does not bead ----------
export const STRAND = [COMMON + `in vec2 aV; in vec4 iA, iB, iC, iD, iE, iF; out float vX; out vec3 vC; // both ends (angle, share, along, half width), the points before and after, a colour at each end; iC.w: how far in front of the wall
vec2 on(vec4 c){ return c.xy/c.w*vec2(uAsp, 1.); }
void main(){ vec3 a = world(surf(iA.x, iA.y, iA.z)), b = world(surf(iB.x, iB.y, iB.z)); float za = dot(a-uEye, uFw), zb = dot(b-uEye, uFw), n = uNear*2.; if(za < n && zb < n){ gl_Position = vec4(0, 0, 2, 1); return; }
  bool cutA = za < n, cutB = zb < n; if(cutA) a = mix(a, b, (n-za)/(zb-za)); else if(cutB) b = mix(b, a, (n-zb)/(za-zb));
  vec4 A = proj(a), B = proj(b), P = proj(world(surf(iC.x, iC.y, iC.z))), Q = proj(world(surf(iD.x, iD.y, iD.z))); vec2 pa = on(A), pb = on(B), d = pb-pa; d = length(d) > 1e-6 ? normalize(d) : vec2(1, 0);
  bool end = aV.y > .5; vec4 c = end ? B : A, o2 = end ? Q : P; vec2 e = d; if(o2.w > n && !(end ? cutB : cutA)){ vec2 k = end ? on(Q)-pb : pa-on(P); if(length(k) > 1e-6) e = normalize(k); }
  vec2 t = d+e; t = length(t) > .3 ? normalize(t) : d; vec2 m = vec2(-t.y, t.x); float w = (end ? iB.w : iA.w)*2.*uFoc/c.w, wide = max(w, 2.2/uPxH), k = min(1./max(dot(m, vec2(-d.y, d.x)), .5), 1.6);
  vX = aV.x*2.-1.; vC = (end ? iF.rgb : iE.rgb)*min(1., w/wide)*clear(c.w); c.xy += m*vX*wide*k/vec2(uAsp, 1.)*c.w; c.z -= iC.w; gl_Position = c; }`,
FS + `in float vX; in vec3 vC; void main(){ float q = 1.-vX*vX; o = vec4(vC*q*q, 0.); }`];

// ---------- things with no edge: a note's glow, a bank of fog ----------
export const PUFF = [COMMON + `in vec2 aV; in vec4 iA, iB, iC; out vec2 vU; flat out vec4 fB; flat out vec2 fC; // iA angle, share, along, size; iB colour, strength; iC kind (0 a glow, 1 fog), seed, how far in front
void main(){ vec3 p = world(surf(iA.x, iA.y, iA.z)); float z = dot(p-uEye, uFw); vU = aV*2.-1.; fB = iB; fC = iC.xy; fB.w *= clear(iC.x > .5 ? z*.5 : z)*(iC.x > .5 ? smoothstep(.3, 2.6, z) : 1.);
  gl_Position = z > uNear*2. ? proj(p+(uRt*vU.x+uUp*vU.y)*iA.w) : vec4(0, 0, 2, 1); gl_Position.z -= iC.z; }`,
FS + `in vec2 vU; flat in vec4 fB; flat in vec2 fC; void main(){ float r = length(vU); if(r > 1.) discard; float e = (1.-r)*(1.-r), k = e*exp(-r*r*3.);
  if(fC.x > .5){ vec3 q = vec3(vU*1.7+fC.y*13., uT*.16+fC.y*7.); k = e*smoothstep(.32, .8, n3(q)*.6+n3(q*2.1+4.)*.3+n3(q*4.3)*.15+.15*(1.-r)); } o = vec4(fB.rgb*fB.w*k, 0.); }`];

// ---------- dust hanging in the air: it stands still, so its streaks are how fast we go ----------
export const MOTE = [COMMON + `in vec2 aV; in vec4 iA; uniform float uPace; out float vX; flat out vec3 vC;
void main(){ float L = 18., X = uX0+mod(iA.z*L-uX0, L), a = iA.x*TAU, k = .92*sqrt(iA.y); vec4 A = proj(world(surf(a, k, X))), B = proj(world(surf(a, k, X+uPace))); if(A.w < uNear*2.){ gl_Position = vec4(0, 0, 2, 1); return; }
  vec2 s = vec2(uAsp, 1.), d = B.xy/B.w*s-A.xy/A.w*s; d = length(d) > 1e-6 ? normalize(d) : vec2(1, 0); vec4 c = aV.y > .5 ? B : A; float w = .0022*(.4+iA.w)*2.*uFoc/c.w, wide = max(w, 1.8/uPxH); vX = aV.x*2.-1.; c.xy += vec2(-d.y, d.x)*vX*wide/s*c.w;
  float z = X-uX0; vC = (uHue*.5+uFog*2.+.10)*min(1., w/wide)*smoothstep(L, L*.6, z)*smoothstep(.1, .8, z); for(int i = 0; i < uHn; i++){ float q = X-uH[i].x; vC += uHc[i].rgb*uH[i].z*1.5*min(1., w/wide)*exp(-q*q*3.); } gl_Position = c; }`,
FS + `in float vX; flat in vec3 vC; void main(){ o = vec4(vC*(1.-vX*vX), 0.); }`];

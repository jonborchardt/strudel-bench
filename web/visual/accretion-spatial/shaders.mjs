// accretion-spatial's shaders. Everything is in the units of accretion.mjs, z up out of the orbital plane. Colours are
// linear light. The luminous bodies are the lights: uL/uLc, each hidden by whatever stands between (uO).
export { PRINT } from '../permafrost-spatial/shaders.mjs';
const FULL = '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D;
uniform vec3 uEye, uRt, uUp, uFw, uWarm, uCool, uField, uSun, uSunC, uAmb;
uniform float uAsp, uFoc, uNear, uPxH, uT, uRes, uTen; // uRes: a voice held; uTen: any held sound
uniform sampler3D uN;
uniform vec4 uL[8], uLc[8]; uniform int uLn; // a light: place, radius; colour, and which of uO it is
uniform vec4 uO[24]; uniform int uOn; // what casts a shadow
uniform vec4 uLens[3]; // the heaviest in view: direction from the eye, and how far (radians) they bend what is behind them
#define sat(x) clamp(x, 0., 1.)
float h11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
vec3 h33(vec3 q){ q = fract(q*vec3(.1031,.1030,.0973)); q += dot(q, q.yxz+33.33); return fract((q.xxy+q.yxx)*q.zyx); }
vec4 proj(vec3 p){ vec3 d = p-uEye; float z = dot(d, uFw); return vec4(dot(d, uRt)*2.*uFoc/uAsp, dot(d, uUp)*2.*uFoc, z-2.*uNear, z); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return textureLod(uN, (i+f+.5)/32., 0.).r; }
float fbm(vec3 p, float foot){ float a = .5, s = 0.; for(int i = 0; i < 6; i++){ s += a*mix(n3(p), .5, sat(foot*2.5-.4)); p = p*2.03+vec3(7.1, 3.7, 5.3); foot *= 2.03; a *= .5; } return s; } // an octave finer than a pixel is its own mean
float shade(vec3 p, vec3 l, float far, float lr, float self, float lamp){ // how much of a light of radius lr (or an angle, for the sun) gets past everything between
  float s = 1.; for(int i = 0; i < uOn; i++){ if(float(i) == self || float(i) == lamp) continue; vec3 d = uO[i].xyz-p; float t = dot(d, l); if(t <= 0. || t >= far) continue;
    float r = uO[i].w, pen = lamp < -1.5 ? t*lr : lr*t/far, b = length(d-l*t); s *= 1.-smoothstep(r+pen, max(r-pen, 0.)-1e-4, b)*min(1., r*r/max(pen*pen, 1e-8)); } return s; }
vec3 lightAt(vec3 p, vec3 n, float wrap, float self){ // wrap 1: lit the same from every side, as dust is
  vec3 s = uSunC*mix(sat(dot(n, uSun)), .5, wrap)*shade(p, uSun, 1e6, .03, self, -2.);
  for(int i = 0; i < uLn; i++){ if(uLc[i].w == self) continue; vec3 d = uL[i].xyz-p; float r = length(d), q = uL[i].w; d /= r; s += uLc[i].rgb*9./(r*r/(q*q)+2.)*mix(sat(dot(n, d)*.9+.1), .5, wrap)*shade(p, d, r, q, self, uLc[i].w); }
  return s; }
vec3 bend(vec3 d, float way){ for(int i = 0; i < 3; i++){ float e = uLens[i].w; if(e <= 0.) continue; vec3 l = uLens[i].xyz, q = d-l*dot(d, l); float a = length(q); if(a < 1e-5 || dot(d, l) < 0.) continue; d = normalize(d+q/a*way*min(e*1.4, e*e/a)); } return d; }
vec3 rotv(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v*c+cross(k, v)*s+k*dot(k, v)*(1.-c); }
vec3 ember(float t){ t = max(t, 0.); return uWarm*(t*t*2.4)+mix(uWarm, vec3(1.), .55)*(t*t*t*t*1.5); } // heat: dark, the warm hue, then white
`;
const FS = COMMON + 'out vec4 o;\n';

// ---------- the sky: gas in a band, dark lanes across it, bent round the heavy bodies ----------
export const SKY = [FULL, FS + `uniform vec2 uSize; uniform float uGlow;
void main(){ vec2 q = (gl_FragCoord.xy/uSize-.5)*vec2(uAsp, 1.)/uFoc; vec3 d = bend(normalize(uFw+uRt*q.x+uUp*q.y), -1.);
  float lat = dot(d, normalize(vec3(.42, -.3, .86)))+.12; vec3 p = d*2.1+4.; vec3 w = vec3(fbm(p, 0.), fbm(p+9.7, 0.), fbm(p+3.1, 0.))-.5;
  float g = fbm(d*2.6+w*2.2+11., 0.), f = fbm(d*6.+w*3.4+2., 0.), band = exp(-lat*lat*9.), dust = smoothstep(.42, .66, fbm(d*4.2+w*2.7+20., 0.));
  float gas = smoothstep(.36, .8, g*.75+f*.25+band*.16); vec3 c = mix(uCool, uField, sat(w.x*3.+.5))*gas*gas*(.12+.75*band);
  c += uWarm*pow(sat(f*g*2.2-.35), 2.)*band*.55; c *= 1.-.82*dust*band; o = vec4(c*uGlow+uCool*.0018, 1.); }`];
// ---------- stars: points of a direction, spread along the ring where they are lensed ----------
export const STAR = [COMMON + `in vec2 aV; in vec4 iA; out vec2 vU; flat out vec3 vC;
void main(){ vec3 d = bend(iA.xyz, 1.); float z = dot(d, uFw); vec4 c = vec4(dot(d, uRt)*2.*uFoc/uAsp, dot(d, uUp)*2.*uFoc, z*.99999, z); float big = iA.w*iA.w, px = uPxH/1080.*(1.7+2.6*pow(big, 6.));
  float seed = h11(iA.x*917.+iA.y*311.); c.xy += (aV*2.-1.)*px*2./vec2(uPxH*uAsp, uPxH)*z; vU = aV*2.-1.; gl_Position = z > .05 ? c : vec4(0., 0., 2., 1.);
  vC = mix(mix(vec3(1.), uCool*2.+.2, .55), uWarm*1.5+.25, step(.8, seed))*(.06+1.5*pow(big, 5.))*(.8+.2*sin(uT*(.5+2.*seed)+seed*40.)); }`,
FS + `in vec2 vU; flat in vec3 vC; void main(){ float r = dot(vU, vU); o = vec4(vC*exp(-r*4.5)*sat(1.-r), 0.); }`];

// ---------- a body: a sphere whose every point stands where the pull, the blow and the bell put it ----------
export const BODY = [COMMON + `in vec3 aV; in vec4 iA, iB, iC, iD, iE, iF, iG;
out vec3 vP, vN, vD; flat out vec4 fA, fB, fE, fF, fG; flat out vec3 fH;
// iA place, radius; iB how much a star, molten, hot, crack; iC the way it is drawn out, how far; iD toward what it falls into, the tongue;
// iE colour, seed; iF where it was struck, the bell; iG axis angle, spin, shadow index, how much of it is there
void main(){ vec3 n = aV, a = iC.xyz, h = iF.xyz; float ca = dot(n, a), ch = dot(n, h), t = max(dot(n, iD.xyz), 0.), t4 = t*t*t*t;
  float f = 1.+iC.w*(1.5*ca*ca-.5)+iF.w*(1.5*ch*ch-.5)+iD.w*t4*t4; vec3 g = 3.*iC.w*ca*(a-n*ca)+3.*iF.w*ch*(h-n*ch)+8.*iD.w*t4*t*t*t*(iD.xyz-n*t);
  float lump = (1.-iB.x)*(1.-iB.x)*.16*(n3(rotv(n, vec3(sin(iG.x), 0., cos(iG.x)), -iG.y)*1.7+iE.w*31.)-.5); f += lump;
  vP = iA.xyz+n*iA.w*f; vN = normalize(n*f-g); vD = n; fA = iA; fB = iB; fE = iE; fF = iF; fG = iG; fH = vec3(sin(iG.x), 0., cos(iG.x)); gl_Position = proj(vP); }`,
FS + `in vec3 vP, vN, vD; flat in vec4 fA, fB, fE, fF, fG; flat in vec3 fH;
// the ground of it: a rock's craters and plains, or a heavy one's crust, split where the heat comes through. x height, y how open the crust is, z what the ground is made of
vec3 land(vec3 q, float foot){ float star = fB.x, sd = fE.w*31.; vec3 p = q*2.2+sd; float a = fbm(p, foot*2.2), rock = 0., open = 0.;
  vec3 w = vec3(a, n3(p*1.3+5.), n3(p*1.3+9.))-.5; float e = 1.-abs(2.*fbm(q*3.1+w*1.3+sd+4., foot*3.1)-1.)*1.35, m = fbm(q*vec3(1.6, 1.6, 4.5)+w*2.+sd, foot*3.);
  if(star < .7){ float s = 2.6, k = 1.; for(int j = 0; j < 3; j++){ vec3 c = q*s+sd*float(j+1), b = floor(c-.5); float hit = 0.; for(int i = 0; i < 8; i++){ vec3 g = b+vec3(i&1, (i>>1)&1, i>>2), h = h33(g); float r = .16+.3*h.x*h.y, d = length(g+.3+.4*h-c)/r; hit += (smoothstep(1.25, .95, d)*.35-smoothstep(1., .35, d))*r; } rock += hit*k*sat(1.6-foot*s*3.); s *= 2.3; k *= .5; } }
  open = sat(mix(e, .4, sat(foot*7.-.5))); return vec3(mix(a*.9+rock*.9, -open*open*.35+m*.25, star), open, m); }
void main(){ float al = fG.w, foot = max(length(fwidth(vD)), 1e-5), r = fA.w; vec3 V = normalize(uEye-vP), ax = fH; float star = fB.x, molten = fB.y, hot = min(fB.z, 1.4), crack = fB.w;
  vec3 q = rotv(normalize(vD), ax, -fG.y), t1 = normalize(abs(q.z) < .9 ? cross(q, vec3(0, 0, 1)) : cross(q, vec3(1, 0, 0))), t2 = cross(q, t1); float e = max(foot*1.2, .003);
  vec3 s0 = vec3(0), sx = s0, sy = s0; for(int i = 0; i < 3; i++){ vec3 s = land(normalize(q+(i == 1 ? t1 : i == 2 ? t2 : vec3(0))*e), foot); if(i == 0) s0 = s; else if(i == 1) sx = s; else sy = s; }
  vec3 bump = rotv(t1*(sx.x-s0.x)+t2*(sy.x-s0.x), ax, fG.y)/e; float ripple = fG.z == 0. ? uRes : 0.; // the voice stands in the surface of the dominant one (the first caster) as waves
  float lat = dot(normalize(vD), ax); bump += ripple*(ax-normalize(vD)*lat)*cos(lat*34.-uT*5.)*.5;
  vec3 N = normalize(vN-bump*mix(.36, .30, star)); float nv = sat(dot(normalize(vN), V)), self = fG.z;
  // where it was struck the crust is gone, and the heat spreads from there
  float at = dot(normalize(vD), fF.xyz)*.5+.5, blow = molten*smoothstep(1.02-molten*1.1, 1.3-molten*.5, at+.25*(s0.z-.4)+.25), split = crack*(.4+.6*at*at);
  blow *= .35+.65*smoothstep(.36, .58, s0.z); float level = .40*star+.50*blow+.30*hot+.50*split+.10*molten, heat = smoothstep(1.02-level*.62, 1.18-level*.18, s0.y)*(.50+.30*star+.34*hot+.15*blow+.5*split)+blow*.34;
  heat = min(heat*(.55+.9*s0.z), 1.25-.35*molten); heat += ripple*.35*pow(.5+.5*sin(lat*34.-uT*5.), 4.)*star;
  vec3 rock = mix(vec3(dot(fE.rgb, vec3(.3, .5, .2))), fE.rgb, .62)*mix(.32, 1.05, smoothstep(.26, .74, s0.z*.7+fbm(q*9.+fE.w*31., foot*9.)*.3))+.015, crust = fE.rgb*mix(.05, .42, smoothstep(.35, .7, s0.z))+.006, alb = mix(rock, crust, star);
  vec3 lit = lightAt(vP+vN*r*.01, N, 0., self); vec3 c = alb*(lit+uAmb*mix(.35, .8, star)*(.6+.4*N.z)); vec3 H = normalize(uSun+V); c += lit*.05*star*pow(sat(dot(N, H)), 24.);
  c += mix(ember(heat), fE.rgb*heat*2.6+ember(heat)*.25, 1.-sat(star*2.+molten*2.+crack)); // a small one lit by a note burns in its own colour, a heavy one shows what is under its crust
  c += fE.rgb*hot*(1.-star)*(.10+.9*pow(1.-nv, 2.));
  float rim = pow(1.-nv, 3.5); c += rim*(fE.rgb*(lit*.7+uAmb*2.)*(.3+star)+ember(.5*molten+.25*hot)*star*.5);
  o = vec4(c, al*(al < .999 ? .6+.8*h33(vec3(gl_FragCoord.xy, 3.)).x : 1.)); }`];

// ---------- the disc of a body: matter on its orbits, a wave through it for every blow, its body's shadow across it ----------
export const DISC = [COMMON + `in vec2 aV; in vec4 iA, iB, iC; uniform vec4 uW[10]; // iA place, radius; iB colour, how much matter; iC tilt, which body, how much a star, pull
out vec3 vP; out vec2 vQ; out float vS; flat out vec4 fA, fB, fC;
void main(){ float u = mix(1.32, 4.1, aV.x), a = aV.y*6.2831853, x = u*iA.w*(1.-.14*iC.w), z = sin(a)*x*(.08+iC.x), s = 0.;
  for(int i = 0; i < 10; i++) if(uW[i].x == iC.y && uW[i].z > 0.){ float d = (x-uW[i].y)/(.3*iA.w); d = exp(-d*d); s += d*uW[i].z; } z += s*iA.w*.34; vS = s;
  vP = iA.xyz+vec3(cos(a)*x, sin(a)*x, z); vQ = vec2(u, a); fA = iA; fB = iB; fC = iC; gl_Position = proj(vP); }`,
FS + `uniform float uTurn, uShiver; in vec3 vP; in vec2 vQ; in float vS; flat in vec4 fA, fB, fC;
float grain(float u, float a, float foot){ return fbm(vec3(cos(a), sin(a), 0.)*u*2.4+vec3(0., 0., u*5.+fC.y), foot*7.); }
void main(){ float u = vQ.x, foot = max(fwidth(vQ.x), 1e-4), ph = uTurn/clamp(1.2*pow(u/3., 1.5), .8, 9.6), sd = fC.y*7.3;
  // it winds up as it turns, so two of it are shown in turn, each unwound while the other is seen
  float k = uTurn*.5, f0 = fract(k), f1 = fract(k+.5), w = abs(2.*f0-1.), om = 6.2831853/clamp(1.2*pow(u/3., 1.5), .8, 9.6)*2.;
  float g = mix(grain(u, vQ.y-om*(f0-.5), foot), grain(u, vQ.y-om*(f1-.5)+2., foot), w);
  float ring = mix(n3(vec3(u*9., sd, .5)), .5, sat(foot*12.))*.55+mix(n3(vec3(u*31., sd, 7.5)), .5, sat(foot*40.))*.45+.5*(mix(n3(vec3(u*83., sd, 3.5)), .5, sat(foot*100.))-.5), gap = smoothstep(.0, .16, abs(u-2.72)-.03);
  float dens = smoothstep(1.32, 1.6, u)*smoothstep(4.1, 2.9, u)*(.25+1.5*ring*ring*2.)*(.35+1.3*smoothstep(.28, .7, g))*mix(.3, 1., gap)*fB.w*(1.+1.4*vS);
  vec3 V = normalize(uEye-vP); float slant = 1./max(abs(V.z), .16), al = 1.-exp(-dens*slant*.55); vec3 lit = lightAt(vP, vec3(0, 0, 1), 1., -1.);
  float near = exp(-(u-1.32)*1.9)*fC.z; vec3 own = mix(vec3(dot(fB.rgb, vec3(.3, .5, .2))), fB.rgb, .7)*(.15+.95*g)*(.35+1.1*ring)+uWarm*.05; vec3 c = own*(lit*1.1+uAmb)+ember(near*(.40+.7*g)+vS*.42)*(.30+.6*near);
  vec3 cell = floor(vec3(u*46., vQ.y*46./6.2831853*8., 1.)); float tw = h33(cell+floor(uT*14.)).x; c += (uCool*2.+.6)*uShiver*step(.985, tw)*1.6*sat(1.5-foot*46.);
  o = vec4(c*al, al); }`];

// ---------- a wave leaving a body (or closing on it): the front stands up out of the plane ----------
export const WAVE = [COMMON + `in vec2 aV; in vec4 iA, iB, iC; out vec2 vQ; flat out vec4 fB; flat out float fI; // iA place, radius; iB colour, strength; iC which way, tilt, how wide
void main(){ float u = aV.x, a = aV.y*6.2831853, x = iA.w*(1.+iC.x*(u-1.)*iC.z), f = u*u*u; vQ = aV; fB = iB; fI = iC.x; gl_Position = proj(iA.xyz+vec3(cos(a)*x, sin(a)*x, sin(a)*x*(.08+iC.y)+iA.w*.07*f*sin(u*3.14159))); }`,
FS + `in vec2 vQ; flat in vec4 fB; flat in float fI; void main(){ float u = vQ.x, n = n3(vec3(cos(vQ.y*6.2831853)*7., sin(vQ.y*6.2831853)*7., u*3.+fB.w)), f = exp(-(1.-u)*(1.-u)*700.)*1.2*smoothstep(1., .985, u)+pow(u, 7.)*.20*(.4+1.2*n); o = vec4(fB.rgb*fB.w*f, 0.); }`];

// ---------- a line in space: an orbit, a trail, a spark with its speed. Never thinner than a pixel: it dims instead ----------
export const LINE = [COMMON + `in vec2 aV; in vec4 iA, iB, iC, iD; out float vX; out vec4 vC; // one end and its half width, the other end and its, a colour at each end
void main(){ vec3 a = iA.xyz, b = iB.xyz; float za = dot(a-uEye, uFw), zb = dot(b-uEye, uFw), n = uNear*1.5; if(za < n && zb < n){ gl_Position = vec4(0., 0., 2., 1.); return; }
  if(za < n) a = mix(a, b, (n-za)/(zb-za)); else if(zb < n) b = mix(b, a, (n-zb)/(za-zb));
  vec4 A = proj(a), B = proj(b); vec2 s = vec2(uPxH*uAsp, uPxH)*.5, p = A.xy/A.w*s, q = B.xy/B.w*s, d = q-p; float l = length(d); d = l > 1e-4 ? d/l : vec2(1, 0); vec2 m = vec2(-d.y, d.x);
  vec4 c = mix(A, B, aV.y); float w = mix(iA.w, iB.w, aV.y)*uFoc*uPxH/c.w, wide = max(w, 1.); vX = aV.x*2.-1.; vC = mix(iC, iD, aV.y)*min(1., w/wide); c.xy += m*vX*(wide+.5)/s*c.w; gl_Position = c; }`,
FS + `in float vX; in vec4 vC; void main(){ o = vC*sat(1.-vX*vX); }`];

// ---------- things with no edge: a corona, gas, a fireball, haze; and the stones ----------
export const PUFF = [COMMON + `in vec2 aV; in vec4 iA, iB, iC; out vec2 vU; flat out vec4 fB, fC; out vec3 vL; // iA place, size; iB colour, strength; iC kind (0 soft, 1 corona, 2 cloud, 3 stone), seed, how far in front, a corona's body as a share of it
void main(){ vec3 to = uEye-iA.xyz; float D = length(to); vec3 p = iA.xyz+to/D*(iC.x > 2.5 ? 0. : min(iC.z, D*.6)); vU = aV*2.-1.; fB = iB; fC = iC; float z = dot(p-uEye, uFw), px = z/(uFoc*uPxH), s = iA.w; vL = vec3(1.);
  if(iC.x > 2.5){ float w = max(s, px*1.1); fB.w *= min(1., s*s/(w*w)); s = w; vL = lightAt(p, vec3(0, 0, 1), 1., -1.)+uAmb; } else fB.w *= smoothstep(.0, 1., (z-uNear)/max(s*.8, uNear)); // gas thins to nothing before the lens is in it
  p += (uRt*vU.x+uUp*vU.y)*s; gl_Position = z > uNear ? proj(p) : vec4(0., 0., 2., 1.); }`,
FS + `in vec2 vU; flat in vec4 fB, fC; in vec3 vL; void main(){ float r = length(vU); if(r > 1.) discard; float e = 1.-r; e *= e;
  if(fC.x > 2.5){ float a = sat((1.-r)*3.); o = vec4((fB.rgb*vL+fB.rgb*fC.z)*a, a)*fB.w; return; }
  float k = e*exp(-r*r*2.2);
  if(fC.x > 1.5){ float n = fbm(vec3(vU*2.1+fC.y*13., uT*.22+fC.y*5.), 0.); k = e*smoothstep(.30, .75, n+.28*(1.-r))*1.5; }
  else if(fC.x > .5){ float b = fC.w, a = max(r-b, 0.)/(1.-b), th = atan(vU.y, vU.x), n = fbm(vec3(cos(th)*2.4, sin(th)*2.4, fC.y*9.-uT*.10+a*.8), 0.); k = exp(-a*7.)*.55+exp(-a*(9.-7.*n))*pow(n*1.5, 3.)*.7; k *= (1.-a)*(1.-a); }
  o = vec4(fB.rgb*k*fB.w, 0.); }`];

// ---------- dust between the lens and everything: hung in space at every scale, so a camera that moves is felt ----------
export const MOTE = [COMMON + `in vec2 aV; in vec4 iA; uniform vec2 uBox; out vec2 vU; flat out vec3 vC; // the box they repeat in, how much of this scale is seen
void main(){ float b = uBox.x; vec3 p = uEye+(fract(iA.xyz-uEye/b)-.5)*b; vec3 d = p-uEye; float z = dot(d, uFw), r = length(d)/b, s = b*.0011*(.5+iA.w), px = z/(uFoc*uPxH), w = max(s, px*.9); vU = aV*2.-1.;
  vC = (uSunC*.35+uAmb*2.+uCool*.12)*uBox.y*min(1., s*s/(w*w))*smoothstep(.5, .3, r)*smoothstep(.02, .10, r); gl_Position = z > uNear ? proj(p+(uRt*vU.x+uUp*vU.y)*w) : vec4(0., 0., 2., 1.); }`,
FS + `in vec2 vU; flat in vec3 vC; void main(){ float r = dot(vU, vU); o = vec4(vC*exp(-r*3.)*sat(1.-r), 0.); }`];

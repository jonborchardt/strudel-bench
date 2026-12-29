// fireworks-spatial's shaders. World units are the flat world's heights (one is about two hundred metres): x along the
// near shore, y up from the water, z toward the crowd, the barge in the middle. What is solid, smoke and lines of light
// are drawn by kaiju-spatial's own shaders, its searchlights and moon shadow left out; here are the stars, the water,
// the land and the sky.
import { COMMON, FS, FULL } from '../kaiju-spatial/shaders.mjs';
export { SOLID, PUFF, LINE, PRINT } from '../kaiju-spatial/shaders.mjs';

// ---------- the sky: stars, thin cloud, and every burst's light in both ----------
export const SKY = [FULL, FS + `uniform vec2 uRes;
void main(){ vec2 q = (gl_FragCoord.xy/uRes-.5)*vec2(uAsp, 1.)/uFoc; vec3 d = normalize(uFw+uRt*q.x+uUp*q.y); d.y *= uMir; float up = max(d.y, 0.); vec2 w = d.xz/(up+.30);
  float a = fbm(vec3(w*1.1+uT*.008, uT*.006)), c = fbm(vec3(w*2.6+a*1.6, 4.+uT*.012)), cl = smoothstep(.36, .74, c*.6+a*.5); vec3 s = mix(airC(0.), uAmb*.25, smoothstep(-.02, .55, d.y));
  for(int i = 0; i < 2; i++){ vec3 g = d*(70.+80.*float(i)), k = floor(g); float h = h21(k.xy+k.z*17.+float(i)*31.); if(h > .045) continue; vec3 j = vec3(h11(h*911.+1.), h11(h*533.+2.), h11(h*277.+3.))-.5; float r = max(1.1*(70.+80.*float(i))/(uFoc*uPxH), .012), m = h11(h*7919.);
    s += vec3(.75, .86, 1.)*smoothstep(r, r*.2, length(g-(k+.5+j*.6)))*(.10+1.3*m*m*m*m)*(1.-.85*cl)*smoothstep(.02, .25, up); }
  vec3 glow = vec3(0); for(int i = 0; i < uLn; i++){ vec3 L = uL[i].xyz*vec3(1., 1., 1.)-uEye*vec3(1., uMir, 1.); float m = max(dot(d, normalize(L)), 0.), x = 1.-m; glow += uLc[i].rgb*uL[i].w*(.030/(1.+x*90.)+.014*exp(-x*3.)); }
  o = vec4(s+glow*(.45+1.1*cl*smoothstep(0., .15, up)), 1.); }`];

// ---------- the land round the bay: woods, dark but for what the bursts throw on it ----------
export const LAND = [COMMON + `in vec3 aP, aN; out vec3 vP, vN; void main(){ vP = aP; vN = aN; gl_Position = proj(aP); }`,
FS + `in vec3 vP, vN; void main(){ if(uMir < 0. && vP.y < 0.) discard; vec3 E = uEye-vP; float D = length(E), fine = exp(-D*.7); vec3 V = E/D;
  float a = n3(vP*34.), b = fbm(vP*9.), g = n3(vP*150.); vec3 N = normalize(vN+(vec3(a, .5, n3(vP*34.+9.))-.5)*1.1*mix(.45, 1., fine)); float grass = smoothstep(.028, .012, vP.y)*step(1.2, vP.z);
  vec3 alb = mix(vec3(.34, .42, .28), vec3(.085, .080, .055), grass)*(.35+1.1*b)*mix(1., .5+g, fine); o = vec4(air(lit(vP, N, V, alb, .06, .02), vP), 1.); }`];

// ---------- the water: the whole display again, broken up by the waves ----------
// A wave finer than a pixel is not drawn as a wave: its slope goes into how far the reflection is drawn out instead.
export const WATER = [COMMON + `in vec2 aV; out vec3 vP; void main(){ vP = vec3((aV.x-.5)*24., 0., (aV.y-.5)*24.); gl_Position = proj(vP); }`,
FS + `in vec3 vP; uniform sampler2D uRefl; uniform vec2 uRes; uniform vec4 uRing[4]; uniform vec3 uRingC; uniform float uHasR;
void main(){ vec3 P = vP, E = uEye-P; float D = length(E); vec3 V = E/D; float foot = D/(uFoc*uPxH)/max(V.y, .03); vec2 g = vec2(0); float lost = 0.;
  for(int i = 0; i < 4; i++){ float f = 13.*exp2(float(i)*1.35), k = exp(-foot*f*1.3), am = .085/(1.+.35*float(i)); vec3 q = vec3(P.xz*vec2(1., 1.5)*f+float(i)*17.3+vec2(uT*.35, uT*.22)*(1.+float(i)*.4), uT*(.55+.35*float(i))); g += (vec2(n3(q), n3(q+vec3(5.3, 9.1, 3.7)))-.5)*am*k*2.; lost += am*(1.-k); }
  vec3 N = normalize(vec3(g.x, 1., g.y)); float F = .13+.87*pow(1.-sat(dot(N, V)), 4.); vec3 c = vec3(.0010, .0030, .0055);
  vec2 along = normalize(uFw.xz), uv = gl_FragCoord.xy/uRes, sh = vec2(dot(g, uRt.xz)*.42, dot(g, along)*1.05); vec3 r = vec3(0); float wt = 0.;
  if(uHasR > .5){ for(int i = 0; i < 11; i++){ float k = float(i)/5.-1., w = 1.-.75*k*k; vec2 at = clamp(uv+sh+vec2(k*sh.x*.5, k*(.010+.30*lost)), .002, .998); r += min(texture(uRefl, at).rgb, 9.)*w; wt += w; } r /= wt; } else r = airC(0.);
  c += r*F*1.15;
  for(int i = 0; i < uLn; i++){ vec3 L = uL[i].xyz-P; float r2 = dot(L, L), k = uL[i].w*uL[i].w; L *= inversesqrt(r2); vec3 H = normalize(L+V), lc = uLc[i].rgb*k/(r2+k*.2); c += lc*(.010*sat(L.y)*vec3(.25, .6, .8)+(.55*pow(sat(dot(normalize(vec3(g.x*2.4, 1., g.y*2.4)), H)), 70.)+.05*pow(sat(H.y), 14.))*(.25+.75*exp(-foot*30.))); }
  for(int i = 0; i < 4; i++){ float R = length(P.xz)-uRing[i].x, s = uRing[i].y; if(s <= 0.) continue; float e = max(R, 0.)*13.+max(-R, 0.)*3.2; c += uRingC*s*exp(-e)*(.35+7.*max(0., dot(g, normalize(P.xz+1e-4))+.03)); }
  o = vec4(air(c, P), 1.); }`];

// ---------- the stars of a burst, the sparks of a fountain: each one flies its own arc, worked out here from its age ----------
// uO: where it started, its age. uK: how far drag lets a star go, the drag, the pull, how many seconds of its flight glow
// behind it. uQ: shape (0 ball, 1 ring with a cloud in it, 2 cone upward, 3 a palm's arms), spread, life, half width.
// uW: two turns, how much of its life it crackles, how bright. A star never thinner than a pixel: it dims instead.
export const STAR = [COMMON + `in vec2 aV; in vec4 iA; uniform vec4 uO, uK, uQ, uW; uniform vec3 uCa, uCb, uTail; out float vX; out vec3 vC;
vec3 path(vec3 d, float t){ float e = 1.-exp(-uK.y*t); return uO.xyz+d*uK.x*e+vec3(.022*t, -(uK.z/uK.y)*(t-e/uK.y), 0.); }
void main(){ float rn = iA.w, r2 = h11(rn*977.+3.), life = uQ.z*(.70+.30*r2), k = uO.w/life; vX = aV.x*2.-1.; vC = vec3(0); gl_Position = vec4(0., 0., 2., 1.); if(k >= 1.) return;
  vec3 d = iA.xyz*(1.-uQ.y*rn); if(uQ.x > .5 && uQ.x < 1.5){ float a = r2*6.2831853; d = mix(d*.62, vec3(cos(a), .10*(rn-.25), sin(a))*(.92+.16*h11(rn*313.)), step(rn, .5)); }
  if(uQ.x > 2.5){ float m = floor(rn*10.), a = m*2.39996, y = .02+.93*fract(m*.618+uW.x), q = sqrt(1.-y*y); d = vec3(cos(a)*q, y, sin(a)*q)*(.55+.45*r2)+iA.xyz*.035; }
  float ca = cos(uW.x), sa = sin(uW.x), cb = cos(uW.y), sb = sin(uW.y);
  if(uQ.x > 1.5 && uQ.x < 2.5){ float t = uQ.y*sqrt(rn), a = atan(iA.z, iA.x)+uW.x; d = vec3(sin(t)*cos(a), cos(t), sin(t)*sin(a))*(.50+.50*r2); }
  else if(uQ.x < 2.5){ d.yz = mat2(cb, sb, -sb, cb)*d.yz; d.xz = mat2(ca, sa, -sa, ca)*d.xz; }
  float t = max(0., uO.w-aV.y*min(uK.w*(.7+.6*r2), uO.w)); vec3 a = path(d, t), b = path(d, t+.012); vec4 A = proj(a), B = proj(b); if(A.w < uNear*2. || B.w < uNear*2.) return;
  vec2 s = vec2(uPxH*uAsp, uPxH)*.5, v = B.xy/B.w*s-A.xy/A.w*s; float l = length(v); v = l > 1e-4 ? v/l : vec2(0., 1.); float w = uQ.w*mix(1., .45, aV.y)*uFoc*uPxH/A.w, wide = max(w, .9);
  float on = pow(1.-k, 1.2)*pow(1.-aV.y, 1.5), blink = step(.55, h11(floor(uT*20.+rn*61.)+rn*313.)); on *= mix(1., blink*1.9, smoothstep(1.-uW.z, 1.-uW.z*.6, k));
  vec3 col = mix(uCa, uCb, smoothstep(.38, .62, k+.10*(r2-.5))); col = mix(col, uTail, smoothstep(.0, .45, aV.y)*step(.001, uTail.r)); col = mix(col, vec3(1., .95, .86)*1.4, (1.-smoothstep(.0, .16, k))*(1.-aV.y)); 
  vC = col*on*uW.w*min(1., w/wide)*exp(-A.w*uFog*.5)*(uMir < 0. ? step(0., a.y) : 1.); gl_Position = A; gl_Position.xy += vec2(-v.y, v.x)*vX*(wide+.5)/s*A.w; }`,
FS + `in float vX; in vec3 vC; void main(){ float q = 1.-vX*vX; o = vec4(vC*q*q, 0.); }`];

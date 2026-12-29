// kaiju-spatial's shaders. World units are the flat world's heights (a storey is .075, so one is about forty metres):
// x along the street, y up from it, z toward the near kerb, the houses' fronts at z = 0. Colours are linear light.
export { PRINT } from '../permafrost-spatial/shaders.mjs';
export const FULL = '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';

export const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow;
#define sat(x) clamp(x, 0., 1.)
uniform vec3 uEye, uRt, uUp, uFw, uMoon, uMoonC, uAmb, uGlowC, uLow; // uGlowC: the burning city's light, from below; uLow: the air near the ground
uniform float uAsp, uFoc, uNear, uPxH, uT, uMir, uCast, uFog; uniform mat4 uShM;
uniform sampler2D uTex; uniform sampler2DShadow uShad; uniform sampler3D uN;
uniform vec4 uL[14], uLc[14]; uniform int uLn; // lights: place, reach; colour
uniform vec4 uS[2], uSd[2]; uniform vec3 uSc, uBk, uBr; // and the shell that stands in their way: its middle, its half size
 // searchlights: lamp, how much of it is on; which way, the cosine of its edge
float h11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return textureLod(uN, (i+f+.5)/32., 0.).r; }
float fbm(vec3 p){ return n3(p)*.5+n3(p*2.03+7.1)*.27+n3(p*4.1+3.7)*.15+n3(p*8.3+1.3)*.08; }
vec4 proj(vec3 p){ p.y *= uMir; vec3 d = p-uEye; float z = dot(d, uFw); return vec4(dot(d, uRt)*2.*uFoc/uAsp, dot(d, uUp)*2.*uFoc, z-2.*uNear, z); }
vec4 place(vec3 p){ return uCast > .5 ? uShM*vec4(p, 1.) : proj(p); }
vec3 airC(float y){ return mix(uLow, uAmb*.35, sat(y*.9)); }
vec3 air(vec3 c, vec3 P){ float D = length(P-uEye); return mix(airC(P.y), c, exp(-D*uFog*exp(-max(P.y, 0.)*.8))); }
`;
export const FS = COMMON + `out vec4 o;
float shade(vec3 P, vec3 N){ vec4 q = uShM*vec4(P+N*.006, 1.); vec3 s = q.xyz*.5+.5; if(max(abs(q.x), abs(q.y)) > .98) return 1.; s.z -= .0007; float t = 0.; for(int i = 0; i < 6; i++){ float a = float(i)*2.4, r = .45*sqrt(float(i)+.4)/1024.; t += texture(uShad, vec3(s.xy+vec2(cos(a), sin(a))*r, s.z)); } return t/6.; }
/** Everything that lights a point: the moon and its shadow, the sky, the fires' glow from below, the lamps and flashes, the searchlights. */
vec3 lit(vec3 P, vec3 N, vec3 V, vec3 alb, float gloss, float f0){
  float m = sat(dot(N, uMoon)), pw = exp2(2.+gloss*8.), sh = m > 0. ? shade(P, N) : 0., F = f0+(1.-f0)*pow(1.-sat(dot(N, V)), 5.); vec3 H = normalize(uMoon+V);
  vec3 d = uMoonC*m*sh+uAmb*(.55+.45*N.y)+uGlowC*(.50-.38*N.y)*exp(-max(P.y, 0.)*1.5), s = uMoonC*sh*m*pow(sat(dot(N, H)), pw)*(pw+4.)*.06;
  for(int i = 0; i < uLn; i++){ vec3 L = uL[i].xyz-P; float r2 = dot(L, L), k = uL[i].w*uL[i].w, w = sat(1.-r2/(k*30.)); L *= inversesqrt(r2); vec3 c = uLc[i].rgb*w*w*k/(r2+k*.12); d += c*sat(dot(N, L)*.85+.15); s += c*pow(sat(dot(N, normalize(L+V))), pw)*(pw+4.)*.05; }
  for(int i = 0; i < 2; i++){ vec3 L = uS[i].xyz-P; float r = length(L); L /= r; float a = dot(-L, uSd[i].xyz), c = smoothstep(uSd[i].w, mix(uSd[i].w, 1., .45), a)*uS[i].w; vec3 e = (uS[i].xyz-uBk)/uBr, g = (P-uS[i].xyz)/uBr; float A = dot(g, g), B = dot(e, g), q = dot(e, e)-B*B/A; if(B < 0. && q < 1. && (-B+sqrt(A*(1.-q)))/A < 1.) c *= smoothstep(.80, 1., q); d += uSc*c*sat(dot(N, L)); s += uSc*c*pow(sat(dot(N, normalize(L+V))), pw)*(pw+4.)*.04; }
  return alb*d+s*F*(.4+gloss)+F*gloss*mix(uGlowC*.5, uAmb*1.6, sat(reflect(-V, N).y*.5+.5)); }
`;

// ---------- a tile of brickwork and grime: r the courses, g each brick's tone, b and a noise, coarse and fine ----------
export const BAKE = [FULL, `#version 300 es
precision highp float; out vec4 o; uniform vec2 uRes;
float h(vec2 p, float n){ p = mod(p, n); vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float v(vec2 p, float n){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i, n), h(i+vec2(1, 0), n), f.x), mix(h(i+vec2(0, 1), n), h(i+1., n), f.x), f.y); }
float fb(vec2 p, float n){ float a = .5, s = 0.; for(int i = 0; i < 5; i++){ s += a*v(p*n, n); n *= 2.; a *= .5; } return s; }
void main(){ vec2 u = gl_FragCoord.xy/uRes, b = u*vec2(12., 24.); float row = floor(b.y); b.x += mod(row, 2.)*.5; vec2 f = fract(b), e = min(f, 1.-f)*vec2(2., 1.);
  o = vec4(smoothstep(.04, .16, min(e.x, e.y)), h(vec2(mod(floor(b.x), 12.), row)+3., 97.), fb(u, 6.), fb(u+.37, 30.)); }`];

// ---------- the sky: the moon, cloud lit from under by the fires ----------
export const SKY = [FULL, FS + `uniform vec2 uRes;
void main(){ vec2 q = (gl_FragCoord.xy/uRes-.5)*vec2(uAsp, 1.)/uFoc; vec3 d = normalize(uFw+uRt*q.x+uUp*q.y); d.y *= uMir; float up = max(d.y, 0.); vec2 w = d.xz/(up+.22);
  float a = fbm(vec3(w*1.3+uT*.012, uT*.01)), c = fbm(vec3(w*2.7+a*1.8, 4.+uT*.02)), cl = smoothstep(.38, .72, c*.6+a*.5), m = dot(d, uMoon); vec3 s = mix(airC(0.), uAmb*.45, smoothstep(-.02, .5, d.y));
  s += uMoonC*(smoothstep(.99955, .9997, m)*5.*(1.-.8*cl)+pow(sat(m), 160.)*.30+pow(sat(m), 14.)*.05); s = mix(s, uAmb*.22+uGlowC*(.32*exp(-up*3.)*(.4+c))+uMoonC*.10*pow(sat(m), 5.)*(1.-c), cl*smoothstep(.0, .16, up)*.85); o = vec4(s, 1.); }`];

// ---------- the road: eight lanes of four metres, with puddles that show the fires, the lights and the monster; cracked wherever a foot has come down ----------
export const GROUND = [COMMON + `in vec2 aV; out vec3 vP; uniform float uX; void main(){ vP = vec3(uX+(aV.x-.5)*30., 0., mix(-14., 8., aV.y)); gl_Position = proj(vP); }`,
FS + `in vec3 vP; uniform sampler2D uRefl; uniform vec2 uRes; uniform vec4 uF[14]; uniform vec4 uRing; uniform float uShake, uHasR;
void main(){ vec3 P = vP, E = uEye-P; float D = length(E); vec3 V = E/D; vec4 t = texture(uTex, P.xz*1.9), t2 = texture(uTex, P.xz*9.+.3); float foot = D*.0016/max(V.y, .02);
  float road = smoothstep(.07, .074, P.z)*smoothstep(.934, .93, P.z), wet = smoothstep(.60, .66, t.b*.45+n3(vec3(P.xz*2.3, 2.))*.6)*road, fine = exp(-foot*60.);
  vec3 alb = mix(vec3(.040, .038, .037), vec3(.030, .030, .031), road)*(.6+.8*t2.a)*(.7+.6*t.b); vec2 sl = abs(fract(P.xz/.036)-.5); alb *= mix(1.-.5*smoothstep(.47, .5, max(sl.x, sl.y))*fine, 1., road);
  float ln = (P.z-.13)/.0925, li = floor(ln+.5), lz = abs(ln-li)*.0925, mid = step(abs(li-4.), .5), edge = step(3.5, abs(li-4.)), wd = .0021+foot*.35, lane = step(abs(li-4.), 4.5)*smoothstep(wd+.0008, wd, abs(lz-mid*.0040))*mix(step(.70, fract(P.x/.285)), 1., max(mid, edge))*min(1., .0042/wd); alb = mix(alb, vec3(.24, .21, .14), road*sat(lane)*(.45+.5*t2.b)*sat(1.4-foot*30.));
  float crack = 0., pit = 0.; for(int i = 0; i < 14; i++){ vec2 d = P.xz-uF[i].xy; float r = length(d), k = uF[i].z; if(k <= 0. || r > .26) continue; float a = atan(d.y, d.x), s = uF[i].w*17., n = 7.+floor(h11(s)*4.), w = a*n/6.2831853+n3(vec3(d*26., s))*1.6, e = abs(fract(w)-.5)/n*6.28*r, len = .07+.13*h11(floor(w)+s);
    crack = max(crack, smoothstep(.0042, .0010, e)*smoothstep(len, len*.5, r)*k); crack = max(crack, smoothstep(.0035, .001, abs(r-.052-.02*n3(vec3(d*22., s+3.))))*k*.9); pit = max(pit, smoothstep(.058, .03, r)*k); }
  alb *= 1.-.75*max(crack, pit*.55)*sat(1.4-foot*40.); wet *= 1.-.8*crack; wet = max(wet, pit*.7);
  vec2 g = (vec2(n3(vec3(P.xz*55., uT*1.5)), n3(vec3(P.xz*55.+9., uT*1.5)))-.5)*(.016+.16*uShake)*exp(-foot*30.)+(t2.ba-.5)*(1.-wet)*.10; vec3 N = normalize(vec3(g.x, 1., g.y)); float F = .03+.97*pow(1.-sat(dot(N, V)), 5.);
  vec3 c = lit(P, N, V, alb, .06+.45*wet, mix(.006, .02, wet)); if(uHasR > .5){ vec2 uv = gl_FragCoord.xy/uRes; vec3 r = vec3(0); for(int i = 0; i < 5; i++){ float k = float(i)/4.-.5; r += min(texture(uRefl, uv+vec2(g.x*.5, g.y*.9)+vec2(0., k*mix(.09, .010, wet))).rgb, 6.); } c += r*.2*min(F*1.8, .75)*wet; }
  float R = length(P.xz-uRing.xy)-uRing.z; c += uGlowC*uRing.w*exp(-R*R*900.)*.9; o = vec4(air(c, P), 1.); }`];

// ---------- a house: brick, its windows rooms you can see into, whatever stands of it with a broken edge ----------
export const HOUSE = [COMMON + `in vec4 aV; in vec3 aN; in vec4 iA, iB, iC, iD; out vec3 vP, vN, vL; flat out vec4 fA, fB, fC, fD; flat out float fR; // iA x, z, width, depth; iB full height, what stands, storeys, seed; iC colour, share of windows lit; iD storeys blown out (bits), the one just going, 0 whole or 1 broken, fire inside
void main(){ float br = iD.z, top = iB.y+(aV.w > .5 ? -.030*br : .045*br); vL = vec3(aV.x*iA.z, aV.y*max(top, .002), aV.z*iA.w); vP = vec3(iA.x, 0., iA.y)+vL; vN = aN; fA = iA; fB = iB; fC = iC; fD = iD; fR = aV.w; gl_Position = place(vP); }`,
FS + `in vec3 vP, vN, vL; flat in vec4 fA, fB, fC, fD; flat in float fR;
void main(){ vec3 N = vN, E = uEye-vP; float D = length(E); vec3 V = E/D; bool side = abs(vN.x) > .5; float u = side ? vL.z : vL.x, wd = side ? fA.w : fA.z, y = vL.y, sd = fB.w*61.;
  float jag = floor(n3(vec3(floor(u/.010)*.7, sd, 3.))*9.)*.007+.022*n3(vec3(u*34., sd, 9.)); if(fD.z > .5 && fR < .5 && y > fB.y-.022+jag) discard;
  if(uCast > .5){ o = vec4(1.); return; } bool in_ = dot(N, V) < 0.; if(in_) N = -N;
  vec4 t = texture(uTex, vec2(u+sd*.13, y)*22.), g = texture(uTex, vec2(u, y)*1.7+sd); float fh = fB.x/fB.z, fl = floor(y/fh), foot = D*.0011; vec3 brick = fC.rgb*(.55+.65*t.g)*mix(.42, 1., mix(.8, t.r, exp(-foot*500.)))*(.55+.8*g.b);
  if(fR > .5){ vec3 q = vec3(vL.xz*(fD.z > .5 ? 46. : 9.), sd); float r = n3(q); N = normalize(vec3(n3(q+3.)-.5, 1.2-fD.z*.5, n3(q+8.)-.5)); vec3 c = lit(vP, N, V, mix(vec3(.035), fC.rgb*(.4+r), fD.z), .15, .03); c += uGlowC*fD.w*smoothstep(.5, .8, fbm(vec3(vL.xz*24., uT*.5+sd)))*2.2; o = vec4(air(c, vP), 1.); return; }
  if(in_){ vec3 alb = mix(vec3(.20, .17, .13), fC.rgb, .4)*(.4+.7*g.b)*mix(.35, 1., smoothstep(.0, .012, abs(y-(fl+.02)*fh)))*mix(.7, 1., step(.5, h21(vec2(floor(u/.07), fl)+sd))); o = vec4(air(lit(vP, N, V, alb, .05, .02)+alb*uGlowC*(.3+2.*fD.w), vP), 1.); return; }
  float n = max(1., floor((wd-.03)/.066)), pad = (wd-n*.066)*.5, k = (u-pad)/.066, i = floor(k); vec2 f = vec2(fract(k)*.066, y-fl*fh), c0 = vec2(.033, fh*.52), hs = vec2(.0165, fh*.30); if(fl < .5){ hs = vec2(.027, fh*.36); c0.y = fh*.44; } vec2 e = abs(f-c0)-hs; float ed = max(e.x, e.y), on = step(0., k)*step(k, n)*step(fl, fB.z-.5);
  float win = on*smoothstep(foot*.7, -foot*.7, ed), rim = on*smoothstep(.0045+foot, .0045, ed)*(1.-win), id = h21(vec2(i+wd*37., fl)+sd), blown = mod(floor(fD.x/exp2(fl)), 2.);
  brick = mix(brick, vec3(.15, .14, .125)*(.6+.7*g.b), sat(rim+smoothstep(.004+foot, .003, abs(y-fl*fh))*.8)); float under = on*smoothstep(-.012, 0., f.y-c0.y+hs.y+.012)*step(f.y, c0.y-hs.y)*step(e.x, .004); brick *= 1.-.45*under-.35*smoothstep(.35, .75, texture(uTex, vec2(u*3., y*.35)+sd).b)*smoothstep(0., .4, y/fB.x);
  float cr = fD.z*smoothstep(.09, .0, fB.y-y); brick *= 1.-.55*cr*g.a; vec3 bump = (vec3(t.r)-.8)*.0+vec3(side ? 0. : (t.a-.5), (t.g-.5)*.6, side ? (t.a-.5) : 0.)*.35*exp(-foot*500.); vec3 c = win < 1. ? lit(vP, normalize(N+bump), V, brick, .12+.25*rim, .03) : vec3(0);
  if(win > 0.){ // the room behind the glass: a box, looked into
    vec3 r = side ? vec3(-V.z, -V.y, -abs(V.x)) : vec3(-V.x, -V.y, -abs(V.z)), p0 = vec3(f.x, f.y, 0.), sz = vec3(.066, fh, .075); vec3 tt = (mix(vec3(0), sz.xyz, step(0., r))-p0*vec3(1, 1, 1))/(r+vec3(1e-5)); tt.z = -sz.z/min(r.z, -1e-4); float tm = min(min(tt.x, tt.y), tt.z); vec3 q = p0+r*tm;
    float wall = tm == tt.z ? .8 : tm == tt.y ? (r.y > 0. ? 1.15 : .45) : .6, lampd = length(q-vec3(.033, fh*.92, -.035)); float lamp = step(id, fC.w)*(1.-blown); vec3 tint = mix(vec3(1., .62, .27), vec3(.75, .85, 1.), step(.8, h11(id*91.)))*(.5+.9*h11(id*37.));
    if(fl < .5) { lamp = step(id, .55)*(1.-blown); tint = mix(tint, mix(vec3(1., .25, .3), vec3(.2, .8, 1.), step(.5, id*2.)), .35); }
    vec3 room = tint*lamp*wall*(.10+.012/(.02+lampd*lampd*40.))*1.5; float mull = smoothstep(.0012+foot, .0012, min(abs(f.x-c0.x), abs(f.y-c0.y-hs.y*.15)))*(1.-blown), blind = step(h11(id*53.), .4)*step(c0.y+hs.y*(1.-1.7*h11(id*17.)), f.y)*(1.-blown); room = mix(room, tint*lamp*.35, blind);
    vec3 R = reflect(-V, N); float F = .05+.95*pow(1.-sat(dot(N, V)), 5.); vec3 glass = room*(1.-F)+(1.-blown*.85)*F*(airC(max(R.y, 0.)*2.)*1.6+uGlowC*.4)+lit(vP, N, V, vec3(.01), .9*(1.-blown), .05)*(1.-blown)*.7;
    glass += uGlowC*blown*(.15+1.3*fD.w)*wall*(.6+.4*sin(uT*9.+id*40.)); if(fl == fD.y) glass = vec3(3.2, 2.6, 1.9); c = mix(c, mix(glass, vec3(.02), mull*.9), win); }
  o = vec4(air(c, vP), 1.); }`];

// ---------- everything else that is solid: stretched and turned boxes, balls, tubes, and the shell ----------
export const SOLID = [COMMON + `in vec3 aV, aN; in vec4 iA, iB, iC, iD, iE; uniform float uMesh; out vec3 vP, vN, vO; flat out vec3 vA; flat out vec4 fC, fK; // iA.xyz, iB.xyz, iC.xyz its three half axes; iA.w what it is made of (0 paint, 1 chitin, 2 light, 3 stone, 4 leaves, 5 a wall with windows); iB.w a tube's other end, or how square a ball is; iC.w heat; iD place, seed; iE colour, light of its own
void main(){ vA = aN; vec3 v = aV, n = aN; if(uMesh > 1.5 && uMesh < 2.5){ vec3 a = max(abs(v), 1e-4); v = sign(v)*pow(a, vec3(iB.w)); n = sign(n)*pow(a, vec3(2.-iB.w)); } if(uMesh > .5 && uMesh < 1.5) v.xz *= mix(1., iB.w, v.y*.5+.5);
  vec3 x = iA.xyz, y = iB.xyz, z = iC.xyz, c = cross(y, z); vP = iD.xyz+x*v.x+y*v.y+z*v.z; vN = normalize(c*n.x+cross(z, x)*n.y+cross(x, y)*n.z)*(dot(x, c) < 0. ? -1. : 1.);
  vO = vec3(v.x*length(x), v.y*length(y), v.z*length(z))+iD.w*7.3; fC = iE; fK = vec4(iA.w, iC.w, iD.w, 0.); gl_Position = place(vP); }`,
FS + `in vec3 vP, vN, vO; flat in vec3 vA; flat in vec4 fC, fK; uniform float uVein;
void main(){ if(uCast > .5){ o = vec4(1.); return; } vec3 N = normalize(vN), V = normalize(uEye-vP), alb = fC.rgb; float k = fK.x, D = length(uEye-vP), fine = exp(-D*.45); if(dot(N, V) < 0. && k < 1.5) N = -N; float gloss = .3, f0 = .04; vec3 glow = vec3(0);
  if(k > 4.5){ // a tower's wall, which may be at any angle: fC.w the share of its windows lit
    vec3 q = vO-fK.z*7.3; float b = fbm(q*30.+fK.z); alb *= .5+.9*b; if(abs(vA.y) > .5) alb *= .7+.5*n3(q*120.);
    else { vec2 f = vec2(abs(vA.x) > .5 ? q.z : q.x, q.y)/vec2(.05, .075)+20., g = fract(f), i = floor(f); float w = step(.18, g.x)*step(g.x, .82)*step(.24, g.y)*step(g.y, .80), id = h21(i+fK.z*31.+vA.x*7.+vA.z*3.); alb = mix(alb, vec3(.012), w); gloss = mix(.12, .8, w); glow = w*step(id, fC.w)*mix(vec3(1., .62, .27), vec3(.75, .85, 1.), step(.8, h11(id*91.)))*(.35+.5*h11(id*37.)); } }
  else if(k > 3.5){ // leaves: a clump eaten into by noise, more at its rim, each leaf its own way up
    float a = n3(vO*260.), b = n3(vO*120.+7.), near = smoothstep(3., .8, D); if(a*.6+b*.4 < mix(.10, .62-.42*abs(dot(N, V)), .35+.65*near)) discard;
    N = normalize(N*.7+(vec3(a, n3(vO*260.+5.), n3(vO*260.+9.))-.5)*2.4*near+vec3(0., .25, 0.)); alb *= (.25+1.3*b*b+.5*a)*(.55+.45*N.y); gloss = .16; }
  else if(k > 2.5){ // masonry: a piece of wall, broken stone
    float a = n3(vO*90.), b = fbm(vO*24.); N = normalize(N+(vec3(a, n3(vO*90.+5.), n3(vO*90.+9.))-.5)*.7); alb *= .45+.9*b; gloss = .08; }
  else if(k > 1.5){ o = vec4(air(fC.rgb*fC.w, vP), 1.); return; }
  else if(k > .5){ // the monster: plates of chitin, scarred, wet, dull in the hollows; heat in the seams between them
    float e = .0016; vec3 q = vO*21.; float w = n3(q*.6); q += w*1.4; float a = fbm(q), ax = fbm(q+vec3(.09, 0, 0)), ay = fbm(q+vec3(0, .09, 0)), az = fbm(q+vec3(0, 0, .09)); float p = n3(vO*95.), scar = smoothstep(.045, .0, abs(n3(vO*vec3(16., 30., 16.)+4.)-.5));
    N = normalize(N-(vec3(ax, ay, az)-a)*4.2*mix(.4, 1., fine)+(vec3(p, n3(vO*95.+3.), n3(vO*95.+6.))-.5)*.30*fine); alb *= (.30+1.5*a*a)*(1.-.35*scar); gloss = .34+.42*a; f0 = .055; float v2 = pow(1.-sat(dot(N, V)), 3.); alb += fC.rgb*v2*.4;
    float vein = smoothstep(.030, .0, abs(fbm(vO*17.+20.)-.47)); glow = uSc*0.+fC.rgb*0.+vec3(1.)*vein*fK.y*(.35+.65*uVein); }
  else { float a = fbm(vO*45.); alb *= .55+.8*a; gloss = .28+.3*a; }
  vec3 c = lit(vP, N, V, alb, gloss, f0)+(k > 4.5 || (k > .5 && k < 1.5) ? glow : alb*fC.w); o = vec4(air(c, vP), 1.); }`];

// ---------- what has no edge: smoke and dust, lit by the moon above and the fires below; and light itself ----------
export const PUFF = [COMMON + `in vec2 aV; in vec4 iA, iB, iC; out vec2 vU; flat out vec4 fB, fC; out vec3 vP; // iA place, size; iB colour, how thick; iC kind (0 smoke, 1 glow, 2 fire), seed, stretch upward, how far in front
void main(){ vU = aV*2.-1.; vec3 up = iC.x > 1.5 ? vec3(0, 1, 0) : uUp*vec3(1., uMir, 1.), rt = uRt; vec3 c = iA.xyz, to = uEye*vec3(1., uMir, 1.)-c; float D = length(to); c += to/D*min(iC.w, D*.5); vP = c+(rt*vU.x+up*vU.y*iC.z)*iA.w; fB = iB; fC = iC; float z = dot(vec3(c.x, c.y*uMir, c.z)-uEye, uFw); fB.w *= smoothstep(uNear, .16+iA.w*.7, z); gl_Position = z > uNear*2. ? proj(vP) : vec4(0, 0, 2, 1); }`,
FS + `in vec2 vU; flat in vec4 fB, fC; in vec3 vP; void main(){ float r = length(vU);
  if(fC.x > 1.5){ vec2 u = vec2(vU.x, vU.y*.5+.5); float s = fC.y*31., n = n3(vec3(u.x*2.6+s, u.y*2.2-uT*2.6, s+uT*.7))*.62+n3(vec3(u.x*6.+s, u.y*5.-uT*4.6, s+uT))*.38, w = (1.-u.y)*(.45+.4*smoothstep(0., .25, u.y)), k = smoothstep(.0, .42, w*1.7-abs(u.x+(n-.5)*.9*u.y)-u.y*.45+(n-.5)*1.1)*smoothstep(0., .07, u.y)*smoothstep(1., .7, abs(u.x)); vec3 c = mix(vec3(1., .16, .02), vec3(1., .55, .14), smoothstep(.2, .7, k)); c = mix(c, vec3(1., .86, .5), smoothstep(.75, 1., k*(1.15-u.y))); o = vec4(c*k*fB.w, k*.25*min(fB.w, 1.)); return; }
  if(r > 1.) discard; if(fC.x > .5){ float e = (1.-r)*(1.-r); o = vec4(fB.rgb*fB.w*e*exp(-r*r*3.), 0.); return; }
  vec3 q = vec3(vU*1.5+fC.y*13., uT*.14+fC.y*7.); float n = n3(q)*.55+n3(q*2.3+4.)*.3+n3(q*5.1)*.15, a = sat((n+.36*(1.-r)-.44)*3.)*smoothstep(1., .45, r)*fB.w; if(a < .004) discard;
  vec3 N = normalize(uRt*vU.x+vec3(0, 1, 0)*vU.y+(uEye-vP)*.0-uFw*sqrt(max(0., 1.-r*r))+(n-.5)*1.3); float m = dot(N, uMoon)*.5+.5; vec3 c = fB.rgb*(uMoonC*m*m*.55+uAmb*.8+uGlowC*(.9-.7*N.y)*exp(-max(vP.y, 0.)*1.6));
  for(int i = 0; i < uLn; i++){ vec3 L = uL[i].xyz-vP; float r2 = dot(L, L), k = uL[i].w*uL[i].w; c += fB.rgb*uLc[i].rgb*k/(r2+k*.3)*.40*sat(1.-r2/(k*30.)); } o = vec4(air(c, vP)*a, a); }`];

// ---------- a line of light: a tracer, a trail, a beam. Never thinner than a pixel: it dims instead ----------
export const LINE = [COMMON + `in vec2 aV; in vec4 iA, iB, iC, iD; out float vX; out vec4 vC; // one end and its half width, the other and its, a colour at each
void main(){ vec3 a = iA.xyz, b = iB.xyz, y = vec3(1., uMir, 1.); float za = dot(a*y-uEye, uFw), zb = dot(b*y-uEye, uFw), n = uNear*2., wa = iA.w, wb = iB.w; if(za < n && zb < n){ gl_Position = vec4(0, 0, 2, 1); return; }
  if(za < n){ float t = (n-za)/(zb-za); a = mix(a, b, t); wa = mix(wa, wb, t); } else if(zb < n){ float t = (n-zb)/(za-zb); b = mix(b, a, t); wb = mix(wb, wa, t); } vec4 A = proj(a), B = proj(b); vec2 s = vec2(uPxH*uAsp, uPxH)*.5, d = B.xy/B.w*s-A.xy/A.w*s; float l = length(d); d = l > 1e-4 ? d/l : vec2(1, 0);
  vec4 c = mix(A, B, aV.y); float w = mix(wa, wb, aV.y)*uFoc*uPxH/c.w, wide = max(w, 1.); vX = aV.x*2.-1.; vC = mix(iC, iD, aV.y)*min(1., w/wide)*exp(-c.w*uFog*.5); c.xy += vec2(-d.y, d.x)*vX*(wide+.5)/s*c.w; gl_Position = c; }`,
FS + `in float vX; in vec4 vC; void main(){ float q = 1.-vX*vX; o = vec4(vC.rgb*q*q, vC.a*q); }`];

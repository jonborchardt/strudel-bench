// permafrost-spatial's shaders. Everything is in metres in the world of permafrost.mjs: x to the right of the walk, z
// along it, y up, the ice at y = 0. `uMir` is -1 while the mirrored scene for the ice's reflection is drawn.
export const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform vec3 uEye, uRt, uUp, uFw, uMoon, uMoonC, uAmb, uFogC;
uniform vec4 uFog; // density per metre, the low fog's density and height, how white the storm is
uniform vec4 uAir; // horizon glow, open sky, snow lying on the lake, flash
uniform float uAsp, uFoc, uMir, uT, uPxH, uCold; // uCold: how much of an old fracture still shows, less the more of them there are
uniform sampler2D uTex, uRefl; uniform sampler2DShadow uShad; uniform mat4 uShM;
uniform vec4 uL[14], uLc[14]; uniform int uLn; // lights: place and reach; colour
uniform vec4 uSk[8]; // shock rings: x, z, radius, strength
uniform vec4 uGu[5]; // gust fronts: x, direction, power
#define sat(x) clamp(x, 0., 1.)
float h11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 h33(vec3 q){ q = fract(q*vec3(.1031,.1030,.0973)); q += dot(q, q.yxz+33.33); return fract((q.xxy+q.yxx)*q.zyx); }
vec4 proj(vec3 p){ p.y *= uMir; vec3 d = p-uEye; float z = dot(d, uFw); return vec4(dot(d, uRt)*2.*uFoc/uAsp, dot(d, uUp)*2.*uFoc, z*1.000316-.600095, z); }
vec3 fogTone(vec3 rd){ float m = max(dot(rd, uMoon), 0.);
  return uFogC*(1.+.5*uAir.w)+uMoonC*(pow(m, 6.)*.1+pow(m, 40.)*.12)*(1.-.8*uFog.w)+vec3(.012,.05,.065)*uAir.x*exp(-abs(rd.y)*9.); }
float thick(vec3 p){ vec3 v = p-uEye; float t = length(v), a = uEye.y/uFog.z, b = max(p.y, 0.)/uFog.z, d = b-a;
  return t*(uFog.x+uFog.y*(abs(d) < .01 ? exp(-a) : (exp(-a)-exp(-b))/d)); }
vec3 airOver(vec3 c, vec3 p){ vec3 v = p-uEye; return mix(fogTone(normalize(v)), c, exp(-thick(p))); }
vec3 lamps(vec3 p, vec3 n, float wrap){ vec3 s = vec3(0); for(int i = 0; i < uLn; i++){ vec3 d = uL[i].xyz-p; float r2 = dot(d, d), k = uL[i].w; s += uLc[i].rgb*sat(dot(n, d)/sqrt(r2+.01)*(1.-wrap)+wrap)/(1.+r2*12./(k*k))*sat(1.5-sqrt(r2)/k); } return s/(1.+.8*max(s.r, max(s.g, s.b))); } // however many there are, they never burn the picture out
float rings(vec2 p){ float s = 0.; for(int i = 0; i < 8; i++){ if(uSk[i].w <= 0.) continue; float d = distance(p, uSk[i].xy)-uSk[i].z, w = .22+uSk[i].z*.028; s += uSk[i].w*(exp(-min(d*d/(w*w), 60.))+(d < 0. ? .25*exp(max(d/(w*4.), -60.)) : 0.)); } return s; }
`;
const FS = COMMON + 'out vec4 o;\n';
const SHADOW = `
float moonlit(vec3 p){ vec4 q = uShM*vec4(p, 1.); vec3 c = q.xyz*.5+.5; vec2 e = abs(q.xy); float edge = sat((1.-max(e.x, e.y))*8.); if(edge <= 0. || c.z > 1.) return 1.;
  float s = 0.; for(int i = 0; i < 9; i++) s += texture(uShad, vec3(c.xy+(vec2(i%3, i/3)-1.)*1.1/2048., c.z-.0012)); return mix(1., s/9., edge); }
`;
const FULL = '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';

// ---------- the sky ----------
export const SKY = [FULL, FS + `uniform vec2 uRes;
vec3 aurora(vec3 rd){ vec3 s = vec3(0); float j = h12(gl_FragCoord.xy)*.04;
  for(int i = 0; i < 26; i++){ float k = float(i)/26., h = 1.+k*1.1+j; vec2 q = rd.xz/(rd.y+.12)*h;
    float a = texture(uTex, q*.05+vec2(uT*.0012, 0.)).r, b = texture(uTex, q*.17+a*.25-vec2(uT*.003, uT*.002)).r, v = 1.-abs(2.*fract(a*3.4+b*.3)-1.);
    float d = pow(v, 7.)*(.25+1.4*b*b)*1.7; s += d*mix(vec3(.05,.95,.55), vec3(.35,.18,.95), smoothstep(.1, .9, k))*exp(-k*2.6)*smoothstep(0., .08, k); }
  return s*smoothstep(.02, .22, rd.y)/11.; }
void main(){ vec2 uv = (gl_FragCoord.xy/uRes*2.-1.)*vec2(uAsp, 1.)/(2.*uFoc); vec3 rd = normalize(uFw+uRt*uv.x+uUp*uv.y); rd.y *= uMir; float up = max(rd.y, 0.);
  vec3 c = mix(vec3(.012,.03,.07), vec3(.002,.005,.018), smoothstep(0., .6, up)); float open = uAir.y*(1.-uFog.w);
  for(int i = 0; i < 2; i++){ float sc = 90.*float(i+1); vec3 q = rd*sc, k = floor(q), h = h33(k+float(i)*31.); if(h.z > .12) continue;
    float r = max(sc*1.2/(uFoc*uPxH), .03), m = h11(h.z*911.+h.x*77.); c += vec3(.75,.87,1.)*smoothstep(r, r*.25, length(q-(k+.5+(h-.5)*.6)))*(.15+2.6*m*m*m*m)*(.75+.25*sin(uT*(1.+3.*h.x)+h.y*40.))*open; }
  float m = dot(rd, uMoon), a = acos(clamp(m, -1., 1.)), tex = texture(uTex, rd.xz*3.1).r;
  float cloud = smoothstep(.42, .8, texture(uTex, rd.xz/(rd.y+.25)*.09+uT*.0006).r)*(1.-.75*uAir.y);
  c = mix(c, vec3(.02,.034,.06)+uMoonC*pow(max(m, 0.), 24.)*.12, cloud*.8);
  c += uMoonC*(smoothstep(.0165, .0145, a)*(6.-2.5*tex)*(1.-.6*cloud)+.09*exp(-a*16.)+.03*exp(-a*4.))*(1.-uFog.w);
  float halo = exp(-pow((a-.30)/.013, 2.)); c += uMoonC*halo*(.018+.05*uAir.x+.035*uAir.y)*(1.-uFog.w);
  float au = uAir.y*.9+uAir.x*.8; if(au > .02 && rd.y > .01) c += aurora(rd)*au*(1.-uFog.w)*(1.-.5*cloud);
  c = mix(fogTone(rd), c, exp(-(uFog.x*55.+uFog.y*uFog.z*.8)/max(up, .004))); o = vec4(c, 1.); }`];

// ---------- the snow-covered land and the mountains ----------
export const LAND = [COMMON + `in vec3 aP, aN; out vec3 vP, vN; void main(){ vP = aP; vN = aN; gl_Position = proj(aP); }`,
  FS + `in vec3 vP, vN;` + SHADOW + `
void main(){ if(uMir < 0. && vP.y < .02) discard; vec3 n = normalize(vN); float dist = length(vP-uEye), near = exp(-dist*.03); bool peak = length(vP.xz-vec2(0., 150.)) > 640.;
  vec2 q = vP.xz; float e = .006; vec2 b = q*.09;
  float a0 = texture(uTex, b).r, ax = texture(uTex, b+vec2(e, 0)).r, az = texture(uTex, b+vec2(0, e)).r; n = normalize(n-vec3(ax-a0, 0, az-a0)*4.5*(.25+near));
  vec2 b2 = q*vec2(.5, .17); float c0 = texture(uTex, b2).r; n = normalize(n-vec3(texture(uTex, b2+vec2(e, 0)).r-c0, 0, texture(uTex, b2+vec2(0, e)).r-c0)*3.*near);
  vec3 al = mix(vec3(.30,.44,.60), vec3(.78,.85,.95), smoothstep(.35, .8, normalize(vN).y)); // the cut face of the bank is packed and blue
  if(peak){ float r = texture(uTex, vP.xz*.0045).r, r2 = texture(uTex, vP.zy*.012+vP.x*.007).r; n = normalize(vN+vec3(r2-.5, 0, r-.5)*1.1); float rock = smoothstep(.86, .70, n.y+(r-.5)*.3-(vP.y*.0002)); al = mix(al, vec3(.055,.07,.1), rock); }
  float sh = peak ? 1. : moonlit(vP), nl = sat(dot(n, uMoon)*.9+.1);
  vec3 L = uMoonC*nl*sh+uAmb*(.15+1.05*pow(sat(dot(n, normalize(vec3(uMoon.x, .75, uMoon.z)))*.5+.5), 2.))*(.72+.56*a0)+lamps(vP, n, .25);
  vec3 c = al*L; vec3 v = normalize(uEye-vP), hh = normalize(v+uMoon);
  vec3 cell = floor(vP*38.); float g = h33(cell).x; c += uMoonC*sh*step(.9965, g)*near*6.*smoothstep(.55, 1., dot(normalize(h33(cell+7.)-.5+n*.7), hh)); // the snow's own glitter
  if(!peak) c += vec3(.2,.5,1.)*rings(vP.xz)*.7;
  o = vec4(airOver(c, vP), 1.); }`];

// ---------- the trees ----------
export const TREE = [COMMON + `in vec4 aV; in vec4 aB; in vec4 iP; in vec4 iQ; uniform mat4 uSun; uniform float uCast;
out vec3 vP, vN; out vec4 vK; out vec2 vR; // aV: place at height 1 and a share across; aB: along the bough, half width, bough's own number, trunk. iP: foot and height; iQ: turn, girth, bare, snow
void main(){ float cs = cos(iQ.x), sn = sin(iQ.x); vec3 p = aV.xyz; vec2 dir = length(p.xz) > 1e-4 ? normalize(p.xz) : vec2(1, 0);
  float w = aB.y*(1.+sat((distance(iP.xyz, uEye)-45.)/160.)*1.6)*(iQ.z > .5 && aB.w < .5 ? .1 : 1.)*aV.w; p.xz = p.xz*iQ.y+vec2(-dir.y, dir.x)*w*iQ.y; p.y -= abs(aV.w)*aB.y*.45*(1.-aB.w); 
  p.xz = mat2(cs, -sn, sn, cs)*p.xz; float hgt = p.y; vec3 g = iP.xyz+p*iP.w; float bend = 0.;
  for(int i = 0; i < 5; i++){ if(uGu[i].z <= 0.) continue; float beh = (uGu[i].x-iP.x)*uGu[i].y; if(beh > 0.) bend += uGu[i].y*uGu[i].z*exp(-beh/22.)*sat(beh/3.)*(1.+.35*sin(beh*.9)); }
  bend += uGu[0].w*(.6+.4*sin(uT*1.7+iP.x*.4+iP.z*.3)); g.x += bend*hgt*hgt*iP.w*.13; g.y += bend*sin(uT*9.+aB.z*30.)*aB.x*.035*iP.w*.1-aB.x*iQ.w*.012*iP.w;
  vP = g; vec3 n = normalize(vec3(dir.x*(.25+aB.w), 1.-aB.w, dir.y*(.25+aB.w))+vec3(-dir.y, 0, dir.x)*aV.w*.75*(1.-aB.w)); n.xz = mat2(cs, -sn, sn, cs)*n.xz; vN = n; vK = vec4(aB.x, aV.w, aB.z, aB.w); vR = iQ.zw;
  gl_Position = uCast > .5 ? uSun*vec4(g, 1.) : proj(g); }`,
  FS + `in vec3 vP, vN; in vec4 vK; in vec2 vR; uniform float uCast;` + SHADOW + `
void main(){ float cov = 1.;
  if(vK.w < .5 && vR.x < .5){ float a = vK.x, u = abs(vK.y), tw = a*15.-u*4.2+vK.z*7.+(texture(uTex, vec2(a*.7+vK.z*9., vK.y*.12)).r-.5)*5., cell = floor(tw), tf = abs(fract(tw)*2.-1.), near = sat(1.4-fwidth(tw)*2.), w = (1.-a*a*.85)*min(a*5.+.3, 1.)*(.7+.3*h11(cell+vK.z*50.));
    float edge = w-u, need = .5+.5*sin(u*95.+cell)*near, twig = .62-u*.25+.3*need*near-tf, stem = .09-u; float d = min(edge, max(mix(edge, twig, near), stem*3.)), fw = fwidth(d)+1e-4; cov = sat(d/fw+.5); } // the bough's edge is needles
  if(uCast > .5){ if(cov < .5) discard; o = vec4(1); return; }
  if(uMir < 0. && vP.y < .02) discard; if(cov < .04) discard;
  vec3 n = normalize(vN), v = normalize(uEye-vP); bool under = dot(n, v) < 0. && vK.w < .5; 
  float tx = texture(uTex, vP.xz*.55+vP.y*.31).r, tb = texture(uTex, vec2(vK.x*.9+vK.z*5., vK.y*.35+vK.z)).r;
  float snow = under ? 0. : smoothstep(.64, .5, tb*.75+tx*.25+(1.-vR.y)*.42+abs(vK.y)*.12)*(1.-vK.w)*(vR.x > .5 ? .5 : 1.); if(vK.w > .5) snow = smoothstep(.55, .75, tx+dot(n, vec3(.5, 0, -.5))*.35)*.2;
  float away = sat((length(vP-uEye)-45.)/90.); snow = mix(snow, .16*vR.y*vR.y, away*(1.-vK.w)); if(vK.w > .5) snow *= 1.-away; n = normalize(mix(n, vec3(n.x*.3, .8, n.z*.3), away)); under = under && away < .5; // far off a tree is one soft shape: its snow and shade even out before they are finer than a pixel and sparkle
  vec3 al = mix(mix(vec3(.022,.05,.05), vec3(.05,.045,.045), max(vK.w, vR.x)), vec3(.74,.83,.95), snow);
  float sh = moonlit(vP+uMoon*.25), nl = under ? .12 : sat(dot(n, uMoon)*.7+.3); 
  float rim = pow(max(dot(-v, uMoon), 0.), 5.)*.5*(snow+.12); // the moon coming through the needles and the snow
  vec3 c = al*(uMoonC*nl*sh+uAmb*(under ? .28 : .55+.35*n.y)*(.45+.55*vK.x+vK.w*.3)+lamps(vP, under ? -n : n, .35))+uMoonC*rim*sh*vec3(.6,.8,1.)*.35;
  o = vec4(airOver(c, vP), cov); }`];

// ---------- the ice ----------
export const ICE = [COMMON + `in vec2 p; out vec3 vP; void main(){ vP = vec3(p.x*2200., 0., 150.+p.y*1500.); gl_Position = proj(vP); }`,
  FS + `in vec3 vP; uniform vec2 uRes; uniform float uHasR; uniform sampler2D uShore;` + SHADOW + `
const vec3 SIG = vec3(1.25,.36,.26);
void main(){ vec3 V = vP-uEye; float dist = length(V); vec3 rd = V/dist; vec2 q = vP.xz;
  float wv = dist*1.2/(uFoc*uPxH), lod = 1./(1.+dist*.02);
  vec2 e = vec2(.004, 0.); float s0 = texture(uTex, q*.045).r; vec2 gr = vec2(texture(uTex, q*.045+e.xy).r-s0, texture(uTex, q*.045+e.yx).r-s0);
  vec3 n = normalize(vec3(-gr.x*.55, 1., -gr.y*.55));
  float nv = max(dot(n, -rd), 0.), fr = .02+.86*pow(1.-nv, 5.);
  vec2 suv = gl_FragCoord.xy/uRes; vec3 mir = uHasR > .5 ? texture(uRefl, suv+n.xz*vec2(.35,.6)/(1.+dist*.03)).rgb : fogTone(reflect(rd, n));
  // into the ice: the ray bends down and passes layer after layer, each lit by the moon from above and by whatever burns inside
  vec3 rr = refract(rd, vec3(0,1,0), 1./1.31); rr.xz += n.xz*.5; vec3 acc = vec3(0), sky = uAmb*.55+uMoonC*.16*moonlit(vP); float d = .02;
  for(int i = 0; i < 9; i++){ vec3 r = vP+rr*(d/-rr.y); vec3 tr = exp(-SIG*d*(1.+1./-rr.y)*.62); float fi = float(i);
    float an = fi*1.9; vec2 u = mat2(cos(an), -sin(an), sin(an), cos(an))*r.xz*(.021+.006*fi)+fi*vec2(.37,.61); vec4 t = texture(uTex, u); 
    float wd = .022+.04*h11(fi+3.), line = smoothstep(wd, wd*.2, t.g)*smoothstep(.5, .68, texture(uTex, u*.43+fi*.31).r), bub = i > 1 ? smoothstep(.5, .9, texture(uTex, r.xz*(.33+.05*fi)+fi*.17).b)*smoothstep(.5, .68, texture(uTex, r.xz*.04+.5).r) : 0., cl = smoothstep(.45, .95, t.r);
    vec3 li = sky+lamps(vec3(r.x, -d, r.z), vec3(0, 1, 0), 1.)*1.25; acc += tr*li*((line*(i == 0 ? .7 : 1.)+bub*.7)*lod+cl*cl*.10+.012)*(.4+.6*lod); d = d*1.55+.09; }
  vec3 c = mix(acc+vec3(.0012,.006,.011), mir, fr);
  c += uMoonC*pow(max(dot(reflect(rd, normalize(n+vec3(gr.x, 0, gr.y)*.5)), uMoon), 0.), 700.)*.15*moonlit(vP);
  float sc = texture(uTex, q*vec2(.35,.9)).r*texture(uTex, q*.012).r; c += (uAmb+uMoonC*.25)*smoothstep(.3, .55, sc)*.09*lod; // hoar and scratches
  // blown snow lying on it, in long low drifts; more of it after the storm
  float m = texture(uTex, q*vec2(.0105,.019)+.3).r*.72+texture(uTex, q*vec2(.05,.11)).r*.28, th = .69-.2*uAir.z, off = q.y-texture(uShore, vec2((q.x+1024.)/2048., .5)).r, sn = smoothstep(th, th+.075, m)*smoothstep(2., 8., off); // the wind keeps the ice under the bank bare
  c *= .3+.7*smoothstep(-.05, 1.1, off);
  if(sn > .001){ vec2 w = q*vec2(.35,.8); float a0 = texture(uTex, w).r; vec3 nn = normalize(vec3((a0-texture(uTex, w+e.xy).r)*3.*lod-dFdx(sn)*0., 1., (a0-texture(uTex, w+e.yx).r)*3.*lod));
    vec3 sc3 = vec3(.78,.86,.96)*(uMoonC*sat(dot(nn, uMoon)*.9+.1)*moonlit(vP)+uAmb+lamps(vP+vec3(0,.05,0), nn, .45)); c = mix(c, sc3, sn*.92); }
  c += vec3(.16,.62,1.)*rings(q)*.7;
  o = vec4(airOver(c, vP), 1.); }`];

// ---------- fractures: sheets standing in the ice, seen through its surface ----------
// Every point of a sheet is put where the eye finds it through the surface: the place on the ice where a ray from the
// eye bends down to it (Snell, by bisection), so the walls lean and foreshorten as real ones do.
export const SHEET = [COMMON + `in vec2 aV; in vec4 iA, iB, iC; out vec4 vK; out vec3 vP, vS;
void main(){ float dep = mix(iC.y, iC.z, aV.x)*aV.y*aV.y; vec2 top = mix(iA.xy, iA.zw, aV.x), b = top+mix(iB.xy, iB.zw, aV.x)*dep; vec2 h = b-uEye.xz; float R = max(length(h), .01), H = max(uEye.y, .05);
  float lo = 0., hi = R; for(int i = 0; i < 14; i++){ float r = .5*(lo+hi), a = r/sqrt(r*r+H*H), c = (R-r)/sqrt((R-r)*(R-r)+dep*dep+1e-6); if(a > 1.31*c) hi = r; else lo = r; }
  vec2 s = uEye.xz+h*(lo/R); vP = vec3(b.x, -dep, b.y); vS = vec3(s.x, 0., s.y); vK = vec4(iC.w+aV.x*length(iA.zw-iA.xy), dep, iC.x, aV.y);
  gl_Position = proj(vS); gl_Position.z -= .0004*gl_Position.w; }`,
  FS + `in vec4 vK; in vec3 vP, vS;
void main(){ float dep = max(vK.y, 0.); /* a sample just off a sliver's edge reads outside it */ vec3 rd = normalize(vS-uEye); float fr = .02+.86*pow(1.-max(-rd.y, 0.), 5.); vec3 rr = refract(rd, vec3(0,1,0), 1./1.31);
  float a = texture(uTex, vec2(vK.x*.16, vK.y*.21)).r, f = texture(uTex, vec2(vK.x*.5+vK.y*.35, vK.y*.12)).r, g = smoothstep(.3, .75, a*.6+f*.5);
  vec3 tr = exp(-vec3(1.25,.36,.26)*dep*(1.+1./-rr.y)*.5); float hot = vK.z;
  vec3 c = (uAmb*1.1+uMoonC*.28+lamps(vP, vec3(0,1,0), 1.)*.9)*(.10+.5*g)*uCold+vec3(.12,.85,1.)*sat(hot)*(.7+2.6*g)*(.35+.65*uCold);
  float fade = pow(sat(1.-vK.w), .9)*exp(-thick(vS)); o = vec4(c*tr*(1.-fr)*fade*.62, 0.); }`];
/** The same cracks where they meet the air: a thin line of broken ice. Never under a pixel wide: farther off it thins in brightness instead. */
export const SEAM = [COMMON + `in vec2 aV; in vec4 iA, iB, iC; out vec4 vK; out vec3 vP; void main(){ vec2 d = normalize(iA.zw-iA.xy+1e-5), n = vec2(-d.y, d.x), q = mix(iA.xy, iA.zw, aV.x); float t = distance(vec3(q.x, 0, q.y), uEye), px = t*t/(uFoc*uPxH*max(uEye.y, .5))*.55, w = .010+.008*mix(iC.y, iC.z, aV.x)+.022*iC.x, W = max(w, min(px, .5));
  q += n*(aV.y*2.-1.)*W; vP = vec3(q.x, 0., q.y); vK = vec4(iC.w+aV.x*length(iA.zw-iA.xy), aV.y*2.-1., iC.x, w/W); gl_Position = proj(vP); gl_Position.z -= .0006*gl_Position.w; }`,
  FS + `in vec4 vK; in vec3 vP; void main(){ float j = texture(uTex, vec2(vK.x*.7, vK.y*.05)).r, k = smoothstep(1., .3, abs(vK.y)+(j-.5)*.7)*vK.w; vec3 c = (uAmb+uMoonC*.4)*.75*uCold+vec3(.35,.95,1.)*vK.z*2.4*(.4+.6*uCold)+lamps(vP, vec3(0,1,0), .6)*.5; o = vec4(c*k*exp(-thick(vP)), k*.35*exp(-thick(vP))); }`];

// ---------- frost: a fern of ice left where a shaft of light stood ----------
export const FROST = [COMMON + `in vec2 aV; in vec4 iA, iB; out vec2 vU; out vec4 vK; out vec3 vP; void main(){ vec2 u = aV*2.-1.; float c = cos(iB.x), s = sin(iB.x); vec2 q = iA.xy+mat2(c, s, -s, c)*u*iA.z; vU = u; vK = vec4(iA.w, iB.yzw); vP = vec3(q.x, 0, q.y); gl_Position = proj(vP); gl_Position.z -= .0008*gl_Position.w; }`,
  FS + `in vec2 vU; in vec4 vK; in vec3 vP; void main(){ vec2 U = vU+(vec2(texture(uTex, vP.xz*.31).r, texture(uTex, vP.zx*.31+.4).r)-.5)*.75; float r = length(U), n = vK.y, a = atan(U.y, U.x), k = 6.2832/n; a = abs(mod(a+k*.5, k)-k*.5); vec2 p = r*vec2(cos(a), sin(a)); float grow = vK.x*.95;
  float w = .012+fwidth(r)*.7, stem = smoothstep(w*1.6, w*.4, p.y), x = p.x-p.y*.62, f = abs(fract(x*11.)-.5)/11., len = (1.-p.x)*.42*(.6+.4*h11(floor(x*11.)+vK.z)), twig = smoothstep(w, w*.2, f*1.1)*step(p.y, len);
  float hz = texture(uTex, vP.xz*.8).r, v = (max(stem*.6, twig*.7)*smoothstep(.3, .6, hz)+.0)*smoothstep(grow, grow-.5, r)+.38*hz*hz*smoothstep(grow, 0., r); vec3 c = vec3(.75,.92,1.)*(uAmb*1.2+uMoonC*.45+lamps(vP, vec3(0,1,0), .7)*.7+vec3(.3,.7,.8)*vK.w);
  float al = v*.6*exp(-thick(vP)); o = vec4(c*al, al); }`];

// ---------- light standing in the air ----------
export const SHAFT = [COMMON + `in vec2 aV; in vec4 iA, iB; out vec4 vK; out vec3 vP; void main(){ vec3 ax = normalize(vec3(uMoon.x*.25, 1., uMoon.z*.25)), b = iA.xyz, c = b+ax*aV.y*aV.y*90., s = normalize(cross(ax, c-uEye)); float w = iA.w*(1.6+aV.y*3.); vP = c+s*(aV.x*2.-1.)*w*1.8; vK = vec4(aV.x*2.-1., aV.y*aV.y*90., iB.x, iB.y); gl_Position = proj(vP); }`,
  FS + `in vec4 vK; in vec3 vP; void main(){ float t = texture(uTex, vec2(vK.x*.10+vK.w, vK.y*.012-uT*.012)).r, t2 = texture(uTex, vec2(vK.x*.3+vK.w*3., vK.y*.05-uT*.05)).r; float x2 = vK.x*vK.x, k = (exp(-x2*42.)*.75+exp(-x2*5.)*.3)*smoothstep(1., .7, abs(vK.x))*exp(-vK.y*.055)*(.25+.9*t+.7*t2*t2);
  o = vec4(vec3(.30,.58,1.)*k*vK.z*exp(-thick(vP)*.7), 0.); }`];

// ---------- snow in the air ----------
export const FLAKE = [COMMON + `in vec2 aV; in vec4 iA; uniform vec4 uSn; uniform vec3 uVel; out vec4 vK; // uSn: blown, fallen, how hard it blows, size
void main(){ vec3 box = vec3(40., 20., 40.), q = iA.xyz*box+vec3(uSn.x, -uSn.y, 0.)*(.75+.5*iA.w); q += vec3(sin(uT*(.5+iA.w)+iA.x*40.), 0., cos(uT*(.6+iA.y)+iA.z*40.))*.35; vec3 r = mod(q-uEye+box*.5, box)-box*.5, c = uEye+r; 
  for(int i = 0; i < 5; i++){ if(uGu[i].z <= 0.) continue; float f = (uGu[i].x-c.x)*uGu[i].y; if(f > 0. && f < 14.) c += vec3(uGu[i].y*2., sin(f*.8+iA.w*6.)*1.2, 0.)*uGu[i].z*(1.-f/14.); }
  float z = length(r), px = z/(uFoc*uPxH), sz = uSn.w*(.6+.9*iA.w), S = max(sz, px*.75); vec3 vel = uVel*(.75+.5*iA.w), t = normalize(c-uEye), a = vel-t*dot(vel, t); float l = length(a); a = l > 1e-4 ? a/l : uUp; vec3 b = normalize(cross(t, a)); 
  vec2 u = aV*2.-1.; c += a*u.y*(S+l*.012)+b*u.x*S; float fade = smoothstep(1.4, 3.6, z)*smoothstep(20., 13., max(abs(r.x), abs(r.z)))*step(.02, c.y); vK = vec4(u, fade*(sz*sz)/(S*S)*S/(S+l*.006), exp(-thick(c)*.6)); gl_Position = proj(c); if(fade <= 0.) gl_Position = vec4(2,2,2,1); }`,
  FS + `in vec4 vK; void main(){ float a = sat(1.-dot(vK.xy, vK.xy)); a = a*a*(3.-2.*a)*vK.z*vK.w; vec3 c = uAmb*1.6+uMoonC*.55+vec3(.5)*uFog.w*uAir.w; o = vec4(c*a, a*.8); }`];
/** Fog off a tree letting its snow go (iA: place and half width, iB.x: how thick), and the hats' glints (iB.w 1): a cross of light. */
export const PUFF = [COMMON + `in vec2 aV; in vec4 iA, iB; out vec4 vK; out vec3 vP; void main(){ vec2 u = aV*2.-1.; vP = iA.xyz+(uRt*u.x+uUp*u.y)*iA.w; vK = vec4(u, iB.x*(iB.w > .5 ? 1. : smoothstep(1.5, 6., distance(iA.xyz, uEye))), iB.w); gl_Position = proj(vP); }`,
  FS + `in vec4 vK; in vec3 vP; void main(){ float r2 = dot(vK.xy, vK.xy); if(vK.w > .5){ vec2 a = abs(vK.xy); float k = exp(-r2*60.)*2.+(exp(-a.x*42.)*exp(-a.y*5.)+exp(-a.y*42.)*exp(-a.x*5.))*smoothstep(1., .5, max(a.x, a.y))+.07*exp(-r2*7.); o = vec4(vec3(.75,.93,1.)*k*vK.z*2.2, 0.); return; }
  float t = texture(uTex, vP.xy*.35+vP.z*.2).r, a = sat(1.-r2); a = a*a*vK.z*(.4+t)*exp(-thick(vP)); vec3 c = vec3(.8,.88,1.)*(uAmb*1.2+uMoonC*.55+lamps(vP, vec3(0,1,0), .8)); o = vec4(c*a, a); }`];

// ---------- the detail map: R fbm, G distance to a crack of an old web, B bubbles, A grain; tileable, with mips ----------
export const BAKE = [FULL, FS + `uniform vec2 uRes; vec2 h2(vec2 p){ return h33(vec3(p, 3.)).xy; }
float pn(vec2 p, float per){ vec2 i = floor(p), f = fract(p), u = f*f*(3.-2.*f); return mix(mix(h12(mod(i, per)), h12(mod(i+vec2(1,0), per)), u.x), mix(h12(mod(i+vec2(0,1), per)), h12(mod(i+vec2(1,1), per)), u.x), u.y); }
void main(){ vec2 uv = gl_FragCoord.xy/uRes; float a = .52, f = 0., per = 6.; for(int i = 0; i < 7; i++){ f += a*pn(uv*per+float(i)*7.3*0.+float(i), per); a *= .5; per *= 2.; }
  vec2 w = uv*6.+(vec2(pn(uv*18., 18.), pn(uv*18.+5., 18.))-.5)*.35+(vec2(pn(uv*60., 60.), pn(uv*60.+9., 60.))-.5)*.1, c = floor(w), mr = vec2(0), mg = vec2(0); float md = 9.;
  for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){ vec2 g = vec2(x, y), r = g+h2(mod(c+g, 6.))-fract(w); float d = dot(r, r); if(d < md){ md = d; mr = r; mg = g; } }
  float ed = 9.; for(int y = -2; y <= 2; y++) for(int x = -2; x <= 2; x++){ vec2 g = mg+vec2(x, y), r = g+h2(mod(c+g, 6.))-fract(w); if(dot(mr-r, mr-r) > 1e-5) ed = min(ed, dot(.5*(mr+r), normalize(r-mr))); }
  vec2 q = uv*22., k = floor(q); float b = 0.; for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){ vec2 g = k+vec2(x, y); vec3 h = h33(vec3(mod(g, 22.), 9.)); float r = .06+.3*h.z*h.z, d = length(g+h.xy-q)/r; b = max(b, smoothstep(1., .75, d)*(.65+.35*smoothstep(.4, .95, d))); }
  o = vec4(f, sat(ed*4.), b, h12(gl_FragCoord.xy)); }`];
export const PRINT = [FULL, `#version 300 es
precision highp float; out vec4 o; uniform vec2 uRes; uniform float uT, uExpo; uniform sampler2D uSrc, uBloomA, uBloomB;
float h13(vec3 q){ q = fract(q*.1031); q += dot(q, q.zyx+31.32); return fract((q.x+q.y)*q.z); }
void main(){ vec2 uv = gl_FragCoord.xy/uRes, q = uv-.5; vec3 c = texture(uSrc, uv).rgb+texture(uBloomA, uv).rgb*.4+texture(uBloomB, uv).rgb*.5; c *= uExpo*(1.-.55*dot(q, q));
  c = clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14), 0., 1.); c = pow(c, vec3(1./2.2)); c += (h13(vec3(gl_FragCoord.xy, floor(uT*24.)))-.5)*.016; o = vec4(c, 1.); }`];

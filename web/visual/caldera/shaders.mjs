// caldera's shaders, over glkit.mjs. Metres, linear light, colours multiplied by their own cover where they blend. What
// holds the picture together is in COMMON: one air for everything. Fog lies low and thins with height; what lights it is
// the moon, and every fire and the lava as lights standing in it (airlight worked out along the ray), so fire glows in
// the mist and the mountain burns through the trees without anything being painted over the picture.
const HEAD = '#version 300 es\nprecision highp float; precision highp int;\n';
const COMMON = `
uniform vec3 uEye, uRt, uUp, uFw, uMoon, uMoonC, uAmb, uFogC; uniform float uAsp, uFoc, uMir, uT, uPxH, uNear;
uniform vec4 uAir;    // fog at the ground, the height it thins over, fog everywhere, how light a flash of lightning is now
uniform vec4 uL[10], uLc[10]; uniform int uLn; // lights: where, how big; colour, how much of it hangs in the air
uniform vec4 uLava;   // how bright the lava burns, how fast it runs, the front of light on its way down (km), how strong
uniform vec4 uWind;   // where to (x, z), how hard, the moment of it
uniform vec4 uShock[4]; // a blow through the forest: centre x, z, how far out it has got, how hard
uniform vec4 uWake;   // something going through the trees: x, z, how wide, how strong
uniform sampler2D uMa, uMb, uTex; uniform highp sampler3D uN3;
#define sat(x) clamp(x, 0., 1.)
float h11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n3(vec3 p){ vec3 i = floor(p), f = p-i; return texture(uN3, (i+f*f*(3.-2.*f)+.5)/32.).r; }
float f3(vec3 p){ return .5*n3(p)+.27*n3(p*2.03+3.1)+.15*n3(p*4.1+7.7)+.08*n3(p*8.3+1.3); }
vec2 muv(vec2 p){ return p/2600.+.5; }
vec4 proj(vec3 p){ p.y *= uMir; vec3 d = p-uEye; float z = dot(d, uFw); return vec4(dot(d, uRt)*uFoc*2./uAsp, dot(d, uUp)*uFoc*2., z-2.*uNear, z); }
float thick(vec3 p){ vec3 d = p-uEye; float l = length(d), k = d.y/uAir.y, a = exp(-max(uEye.y, 0.)/uAir.y); float g = abs(k) < 1e-3 ? 1. : (1.-exp(-clamp(k, -30., 30.)))/k; return l*(uAir.z+uAir.x*a*g); }
/** The air between the eye and p: its light in rgb, how much gets through in a. */
vec4 air(vec3 p){
  vec3 d = p-uEye; float l = length(d); vec3 r = d/max(l, 1e-3); float T = exp(-min(thick(p), 40.)), mu = max(dot(r, uMoon), 0.);
  vec3 c = (uFogC*(1.+.5*r.y)+uMoonC*(.02+.10*pow(mu, 8.))+vec3(.55,.62,.85)*uAir.w*.22)*(1.-T);
  for(int i = 0; i < 10; i++){ if(i >= uLn) break; vec3 o = uL[i].xyz-uEye; float b = dot(o, r), h = sqrt(max(dot(o, o)-b*b, 0.)+uL[i].w*uL[i].w), k = (atan((l-b)/h)+atan(b/h))/h; float dens = uAir.z+uAir.x*exp(-max(uL[i].y, 0.)/uAir.y); c += uLc[i].rgb*uLc[i].a*k*dens*exp(-dens*.6*max(min(b, l), 0.)); }
  return vec4(c, T);
}
/** What the fires and the lava give a surface. */
vec3 lamps(vec3 p, vec3 n, float wrap){ vec3 c = vec3(0); for(int i = 0; i < 10; i++){ if(i >= uLn) break; vec3 d = uL[i].xyz-p; float r2 = dot(d, d)+uL[i].w*uL[i].w; c += uLc[i].rgb*sat((dot(n, d)/sqrt(r2)+wrap)/(1.+wrap))/r2; } return c; }
uniform vec4 uFig[10], uFc; // the figures: x, z, how tall; the fire they stand round: x, y, z, how dark their shadows are
/** The shadows the figures throw outward from the pit: on the floor, and up the faces of the stones. */
float thrown(vec3 p){
  vec2 q = p.xz-uFc.xz; float r = length(q), s = 0.; if(uFc.w <= 0. || r > 46.) return 0.;
  for(int i = 0; i < 10; i++){ float h = uFig[i].z; if(h <= 0.) continue; vec2 f = uFig[i].xy-uFc.xz; float R = length(f); vec2 d = f/R; float k = dot(q, d)/R, kk = max(k, .3), side = abs(dot(q, vec2(-d.y, d.x)))/kk, y = (p.y-uFc.y-1.1)/kk+1.1, w = h*(.105-.075*smoothstep(.78, .97, y/h)), soft = .05+.07*kk;
    s = max(s, smoothstep(w+soft, w-soft, side)*smoothstep(h, h*.9, y)*smoothstep(.9, 1.05, k)*exp(-max(k-1., 0.)*.22)); s = max(s, .85*smoothstep(.95, .2, distance(p.xz, uFig[i].xy))*smoothstep(1.5, .3, p.y-uFc.y)); }
  return s*uFc.w*smoothstep(46., 28., r);
}
float surge(float s){ return uLava.w*exp(-pow((s-uLava.z)/.055, 2.)); }
const vec3 LAVA = vec3(1., .19, .028);
vec3 hot(float t){ t = max(t, 0.); return vec3(1.7*t, .42*t*t, .055*t*t*t)*t; } // the colour of a thing that hot
vec3 lavaGlow(vec3 p, vec3 n){ vec4 b = texture(uMb, muv(p.xz)); float up = .55+.45*n.y; return LAVA*b.g*b.g*(uLava.x*1.5+2.5*surge(b.r))*up; }
/** Wind, a blow and whatever is passing, for something \`give\` loose at p, standing \`y\` over the ground. */
vec3 sway(vec3 p, float y, float give, float own){
  float k = uWind.z*y, ph = uWind.w*1.3+dot(p.xz, uWind.xy)*.06+own*2.; vec3 d = vec3(uWind.x, -.15, uWind.y)*(sin(ph)*.6+.5)*k*.030;
  d += vec3(sin(uWind.w*4.1+own*40.+p.y), sin(uWind.w*3.3+own*70.), cos(uWind.w*3.7+own*55.))*give*(.035+.12*uWind.z);
  for(int i = 0; i < 4; i++){ if(uShock[i].w <= .001) continue; vec2 o = p.xz-uShock[i].xy; float r = length(o), f = uShock[i].z-r, q = f > 0. ? exp(-f*.035)*sin(f*.16) : 0.; d += vec3(o.x/max(r, 1.), -.2, o.y/max(r, 1.))*q*uShock[i].w*y*.13; }
  vec2 w = p.xz-uWake.xy; float f = exp(-dot(w, w)/(uWake.z*uWake.z))*uWake.w; d += vec3(sin(uT*7.+own*9.), .3*sin(uT*9.+own*5.), cos(uT*6.+own*7.))*f*y*.075;
  return d;
}`;
const VS = HEAD + COMMON, FS = HEAD + 'out vec4 o;\n' + COMMON;
const FULL = '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';

// ---------- the sky: stars, a moon, cloud lit from under by the mountain and from inside by lightning, far ranges ----------
export const SKY = [HEAD + 'in vec2 p; void main(){ gl_Position = vec4(p, .99999, 1.); }', FS + `uniform vec2 uRes; uniform vec4 uSky; // cloud, the moon's own light, where the lightning is (bearing), the seed
void main(){
  vec2 q = (gl_FragCoord.xy-.5*uRes)/uRes.y; vec3 r = normalize(uFw*uFoc+uRt*q.x+uUp*q.y); r.y *= uMir; float up = max(r.y, 0.), az = atan(r.z, r.x), mu = dot(r, uMoon);
  vec3 c = mix(uFogC*1.3, uFogC*.35+vec3(.0012,.0018,.0036), pow(up, .4));
  vec3 s = r*170., k = floor(s); float st = step(.9965, h12(k.xy+k.z*37.)); c += vec3(.5,.6,.8)*st*smoothstep(.5, .1, length(fract(s)-.5))*.25*smoothstep(.05, .4, up);
  float disc = smoothstep(.99955, .99966, mu); c += uMoonC*(disc*(1.8+1.6*(n3(r*900.)-.5))+.10*pow(max(mu, 0.), 220.)+.025*pow(max(mu, 0.), 18.));
  vec2 w = r.xz/(up+.16); float t = uT*.006, d = f3(vec3(w*5.+vec2(t*22., 0.), t*9.+uSky.w)), d2 = f3(vec3(w*13.+vec2(t*40., 3.), t*14.)), cl = smoothstep(.62-.32*uSky.x, .80-.2*uSky.x, d*.8+d2*.24);
  vec3 toV = normalize(vec3(-uEye.x, 480.-uEye.y, -uEye.z)); float v = max(dot(r, toV), 0.), fl = uAir.w*(.35+1.6*pow(max(cos(az-uSky.z), 0.), 6.));
  vec3 cc = uFogC*.8+uMoonC*(.012+.09*pow(max(mu, 0.), 10.))*(1.-.6*d2)+LAVA*uLava.x*(.002+.060*pow(v, 14.)+.013*pow(v, 4.))*(1.4-d2)+vec3(.62,.70,1.)*fl*(.10+.55*d2*d2);
  c = mix(c, cc, cl*smoothstep(-.02, .12, up)*.94);
  for(int i = 0; i < 3; i++){ float f = float(i), hg = (.13-.028*f)*(.35+1.1*f3(vec3(cos(az)*(9.+6.*f)+f*9., sin(az)*(9.+6.*f), uSky.w+f*4.))); c = mix(c, uFogC*(1.05-.22*f)+vec3(.5,.6,.9)*uAir.w*.03, smoothstep(hg+.0015, hg-.0015, r.y)*(1.-.12*f)); }
  vec4 a = air(uEye+r*2600.); o = vec4(c*mix(1., a.a, .55*smoothstep(.35, .0, up))+a.rgb*smoothstep(.55, -.05, r.y), 1.); }`];

// ---------- the ground, and the lava in it ----------
export const LAND = [VS + `in vec3 aP; out vec3 vP; void main(){ vP = aP; gl_Position = proj(aP); }`, FS + `in vec3 vP; uniform vec4 uRing; uniform float uDeep, uWet, uMark; // uRing: the clearing: x, z, radius, how hot the pit burns
/** Molten rock at p running along d: how hot. Plates of crust, broken where it runs, with the heat in the seams. */
float molten(vec2 p, vec2 d, float edge, float px, out float crust){
  float sp = uLava.y*2.2, a = fract(uT*sp*.09), b = fract(a+.5), wa = 1.-abs(2.*a-1.); vec2 D = d*11.; float hA = 0., hB = 0., cA = 0., cB = 0.;
  for(int i = 0; i < 2; i++){ float f = i == 0 ? a : b; vec2 q = p-D*(f-.5)+(i == 0 ? vec2(0) : vec2(17.3, 9.1)), wv = (vec2(n3(vec3(q*.55, 1.)), n3(vec3(q*.55, 9.)))-.5)*2.6; vec4 t = texture(uTex, (q+wv)*.040), u = texture(uTex, (q+wv*.4)*.21+.3), g = texture(uTex, q*.9);
    float seam = smoothstep(.20, .0, t.g)*.85+smoothstep(.16, .0, u.g)*.30*(1.-smoothstep(.02, .2, px)), plate = .5*t.r+.3*u.r+.2*g.r; if(i == 0){ hA = seam; cA = plate; } else { hB = seam; cB = plate; } }
  float seam = mix(hB, hA, wa), plate = mix(cB, cA, wa), mid = smoothstep(0., -7., edge), open = smoothstep(.45, .27, plate+.20*(1.-mid)-.07*uLava.x); crust = plate;
  return max(seam*(.40+.42*mid), open*(.62+.35*seam))+.06*smoothstep(.6, .3, plate);
}
float bump(vec3 p, float steep, float cone, float fine){ float a = texture(uTex, p.xz*.19).r*.5+texture(uTex, p.xz*1.1).r*.14*fine; vec2 w = vec2(p.x*.83+p.z*.56, p.y*1.7+p.z*.31-p.x*.22)*.045; return mix(a, texture(uTex, w).r*1.1+texture(uTex, w*3.9+.3).r*.5, steep)*(.9+2.2*steep+1.3*cone); }
void main(){
  if(uMir < 0. && vP.y < -.05) discard;
  float l = distance(vP, uEye), px = l/(uFoc*uPxH); vec4 A = texture(uMa, muv(vP.xz)), B = texture(uMb, muv(vP.xz)); bool far = max(abs(vP.x), abs(vP.z)) > 1290.; if(far){ A = vec4(normalize(cross(dFdx(vP), dFdy(vP))).xz*0., 60., 1.); B = vec4(0); }
  float edge = A.z; vec3 n = normalize(vec3(A.x, sqrt(max(1.-dot(A.xy, A.xy), .01)), A.y)), g0 = n; vec2 rq = vP.xz-uRing.xy; float rr = length(rq);
  vec4 t1 = texture(uTex, vP.xz*.031), t2 = texture(uTex, vP.xz*.19), t3 = texture(uTex, vP.xz*1.1); float steep = smoothstep(.86, .62, n.y); vec4 tw = mix(texture(uTex, vec2(vP.x*.83+vP.z*.56, vP.y*1.7+vP.z*.31-vP.x*.22)*.045), vec4(f3(vP*.05)), smoothstep(60., 260., l)), tx = mix(texture(uTex, vec2(vP.x*.6-vP.z*.8, vP.y*2.3+vP.x*.4)*.17), vec4(.45), smoothstep(40., 160., l));
  float cone = smoothstep(620., 330., length(vP.xz))*(1.-A.w); float st = max(.06, px*1.5), fine = smoothstep(.06, .0, px); vec3 ta = normalize(cross(n, vec3(0, 0, 1))), tb = cross(ta, n); float b0 = bump(vP, steep, cone, fine);
  n = normalize(n-(ta*(bump(vP+ta*st, steep, cone, fine)-b0)+tb*(bump(vP+tb*st, steep, cone, fine)-b0))/st*.9*smoothstep(240., 30., l));
  vec3 soil = mix(vec3(.030,.021,.013), vec3(.052,.040,.024), t1.r), moss = vec3(.016,.030,.011)*(.6+.9*t2.r), rock = mix(vec3(.034,.033,.033), vec3(.072,.066,.060), tw.r*tx.r*2.), ash = vec3(.020,.019,.020)*(.6+t1.r);
  vec3 al = mix(mix(soil, moss, sat(A.w*.9+.3*t1.r)), ash, cone*.9); al = mix(al, rock*mix(1., .5, cone), steep); al *= .45+.9*t2.r;
  float wet = sat(uWet*(1.-cone)+smoothstep(2.2, .2, vP.y))*smoothstep(.12, .01, px), stone = smoothstep(uRing.z+3.5, uRing.z+2., rr)*smoothstep(2.4, 2.9, rr), groove = 0., pit = smoothstep(2.75, 2.45, rr);
  if(rr < uRing.z+4.){ // the floor of the ring: worn slabs in courses round a pit, with lines cut across them
    float a = atan(rq.y, rq.x), course = floor(rr/2.3), cnt = 5.+course*5., f = abs(fract(a/6.2832*cnt+course*.37)-.5)/cnt*6.2832*rr, gap = min(f, abs(fract(rr/2.3)-.5)*-2.3+1.15); float w = max(px*1.2, .05); float j = smoothstep(w, w*2.2, gap+.09*(t3.r-.5));
    float id = h12(vec2(course, floor(a/6.2832*cnt+course*.37))); al = mix(al, vec3(.050,.047,.043)*(.45+.8*id)*(.6+.8*t2.r)*mix(.35, 1., j), stone*(.55+.45*smoothstep(.25, .5, t1.r+.1)));
    groove = stone*smoothstep(max(.055, px), max(.02, px*.3), abs(rr-(7.6+1.5*sin(a*3.+1.)+.5*sin(a*7.))))+stone*smoothstep(max(.05, px), .015, abs(rr-11.3))*step(.35, fract(a*13./6.2832*2.))+stone*smoothstep(max(.05, px), .015, abs(rr-4.4)); groove = sat(groove); al *= 1.-.7*groove; }
  float fr = pow(1.-sat(dot(n, normalize(uEye-vP))), 5.), shade = 1.-.90*A.w*smoothstep(.25, .6, texture(uTex, vP.xz*.043+uWind.xy*.004*sin(uWind.w)).r+.18), open = 1.-.72*A.w, cs = rr < 46. ? 1.-thrown(vP) : 1.;
  vec3 lam = lamps(vP, n, .12), glow = lavaGlow(vP, n), li = uMoonC*max(dot(n, uMoon), 0.)*shade+uAmb*open*(.5+.5*n.y)+lam+glow+vec3(.62,.70,1.)*uAir.w*(.5+.5*n.y)*open*1.1;
  li *= cs; vec3 c = al*li, V = normalize(uEye-vP), H = normalize(V+uMoon); c += cs*wet*(uMoonC*shade*pow(max(dot(n, H), 0.), 28.)*.32+(lam+glow)*.10*(.04+fr)+uAmb*fr*.7*open);
  c += LAVA*groove*uMark*.75*smoothstep(.38, .62, t1.r*.6+t2.r*.5)*(.6+.4*sin(uT*1.7+rr*2.)); c = mix(c, hot(.25+.75*smoothstep(2.6, .0, rr)*uRing.w)*uRing.w*(.35+.65*t3.r), pit);
  if(edge < 9.){ float crust, m = molten(vP.xz, B.ba, edge, px, crust), pool = smoothstep(195., 230., vP.y)*step(length(vP.xz), 80.), th = m*(.62+.50*uLava.x)+.8*surge(B.r)*(.25+m)+pool*.04*uLava.x, on = smoothstep(.5+px, -.5-px, edge+1.4*(t2.r-.5)); vec3 lv = hot(th)*2.1+vec3(.010,.009,.009)*crust+uMoonC*max(n.y, 0.)*.012*crust; 
    float bank = smoothstep(9., .5, edge); c *= 1.-.55*bank; float cr = smoothstep(.13, .0, texture(uTex, vP.xz*.10).g)*smoothstep(8., 1., edge+3.*t1.r); c += hot(cr*(.35+.35*uLava.x+.8*surge(B.r)))*1.2; c = mix(c, lv, on); }
  else { float R = length(vP.xz), an = atan(vP.z, vP.x), run = 0.; // thin runs of it down the outside of the cone
    for(int i = 0; i < 8; i++){ float f = float(i), h = (f+.8*h11(f+uRing.x))/8., len = mix(190., 430., h11(f*3.1+uRing.x))*(.75+.5*uLava.x), of = an-(h*6.2832-3.1416)-.16*(n3(vec3(R*.022, f*7., 2.))-.5)-.05*(n3(vec3(R*.09, f*5., 6.))-.5); of = abs(fract(of/6.2832+.5)-.5)*6.2832*R; float w = mix(3.4, 1.1, sat(R/len)); run = max(run, smoothstep(w+px, w*.3, of)*smoothstep(len, len*.7, R)*smoothstep(97., 106., R)*(.65+.5*n3(vec3(vP.xz*.35-uT*.4*normalize(vP.xz), 3.)))); c += LAVA*uLava.x*.10*exp(-of*.09)*smoothstep(len, len*.6, R)*al*9.; }
    { float cr = texture(uTex, vP.xz*.12).g, br = n3(vec3(vP.xz*.10, 5.)); run *= smoothstep(.22, .5, br+.35*uLava.x*(1.-R/480.)); c = mix(c, hot((.30+.55*uLava.x)*(.45+.9*smoothstep(.35, .0, cr))*(1.25-R/420.))*1.5, run); } float up = smoothstep(560., 130., length(vP.xz))*(1.-A.w), fis = smoothstep(.05, .0, texture(uTex, vP.xz*.009).g+px*.03)*smoothstep(.50, .66, texture(uTex, vP.xz*.0061).b+.10*up)*up; c += hot(fis*(.45+.5*uLava.x+uLava.w*.5))*1.1; } // cracks in the cone
  vec4 a = air(vP); o = vec4(max(c, 0.)*a.a+a.rgb, 1.); }`];

// ---------- trees and plants ----------
export const PLANT = [VS + `in vec4 aV, aB, aC, aD, iP, iQ; uniform vec4 uLod; // full to here, gone by there, 1 for what grows on the floor, 1 where only the shape is wanted
out vec3 vP, vC; out vec4 vD; out vec3 vN; out vec2 vK;
void main(){
  float c = cos(iQ.x), s = sin(iQ.x), D = distance(iP.xyz, uEye), grow = uLod.y > 0. ? smoothstep(uLod.y, uLod.x, D+iQ.w*uLod.x*.25) : 1.; vec3 sc = vec3(iQ.y, iP.w, iQ.y); if(uLod.z > .5) sc = vec3(iP.w);
  vec3 q = (aB.xyz+(aV.xyz-aB.xyz)*(aV.w > .5 && aV.w < 1.5 && uLod.z < .5 ? grow : 1.))*sc; if(uLod.z > .5) q *= grow; if(aV.w < .5 && uLod.y > 0. && uLod.z < .5) q = mix(aB.xyz*sc, q, grow);
  q.xz = mat2(c, s, -s, c)*q.xz; vec3 n = aC.xyz; n.xz = mat2(c, s, -s, c)*n.xz; vec3 p = iP.xyz+q; p += sway(iP.xyz, max(q.y, 0.), aD.w*(uLod.z > .5 ? .5 : 1.), aB.w+iQ.w);
  float lens = distance(p, uEye); if(aV.w > .5) p = mix(iP.xyz+aB.xyz*sc, p, smoothstep(.35, 1.1, lens)); // nothing touches the glass
  vP = p; vN = n; vD = vec4(aD.xyz, aV.w); vec2 w = muv(iP.xz); float woods = texture(uMa, w).a, hgt = sat(q.y/max(iP.w, 1.)), open = uLod.z > .5 ? 1.-.80*woods : mix(1.-.88*woods, 1., smoothstep(.30, .85, hgt)); open *= 1.-.55*aC.w;
  vec3 L = uMoonC*open*(sat(dot(n, uMoon)*.75+.25)+.55*sat(-dot(n, uMoon))*step(.5, aV.w)*step(aV.w, 1.5))+uAmb*open*(.6+.4*n.y)+vec3(.62,.70,1.)*uAir.w*open*(.55+.45*n.y);
  float lf = step(.5, aV.w); L += (lamps(p, n, mix(.25, .8, lf))+lavaGlow(vec3(p.x, 0., p.z), vec3(0, 1, 0))*exp(-max(q.y-6., 0.)*.05)*(.55+.45*lf))*(1.-.35*aC.w); vC = L; vK = vec2(aB.w, iQ.z); gl_Position = proj(p); if(grow <= .002) gl_Position = vec4(2, 2, 2, 1); }`,
  FS + `in vec3 vP, vC, vN; in vec4 vD; in vec2 vK; uniform sampler2D uLeaf; uniform vec4 uLod; uniform float uWet;
void main(){
  if(uMir < 0. && vP.y < .05) discard;
  vec3 al; float a = 1., lit = 1.; vec3 tint = mix(vec3(.021,.041,.014), vec3(.046,.058,.020), vK.y)*mix(vec3(1), vec3(1.25,.95,.8), step(.86, vK.y));
  if(vD.w > 1.5){ float px = distance(vP, uEye)/(uFoc*uPxH), k = f3(vP*2.6), k2 = n3(vP*7.); lit = mix(.62, mix(.16, 1.25, smoothstep(.36, .62, k))*mix(1., .6+.8*k2, smoothstep(.09, .02, px)), smoothstep(.75, .10, px)); lit *= .55+.9*smoothstep(.3, .7, n3(vP*.75)); al = tint; }
  else if(vD.w > .5){ vec2 uv = vec2((clamp(vD.x, .01, .99)+floor(vD.z+.5))/5., vD.y); vec4 t = texture(uLeaf, uv); vec2 d = fwidth(uv)*vec2(2560., 512.); float mip = max(0., .5*log2(max(dot(d, d), 1e-4)));
    a = t.a*(1.+mip*.28); a = sat((a-.5)/max(fwidth(a), .04)+.5); if(a < .02) discard; float fold = abs(vD.x-.5)*2., mot = n3(vP*9.)*.5+n3(vP*31.)*.5; al = tint*(.30+1.5*t.r/max(t.a, .2))*(.55+.7*vK.x)*(.55+.9*mot)*(1.-.35*fold*step(.5, vD.z)); al *= mix(1., .45+.75*vD.y, step(.5, vD.z)); al += vec3(.012,.016,.004)*smoothstep(.75, 1., t.g/max(t.a, .2)); lit = 1.; }
  else { al = vec3(.030,.024,.018)*(.4+1.1*texture(uTex, vec2(vD.x*1.5, vP.y*.10)).r); al = mix(al, vec3(.014,.028,.010), .5*smoothstep(.4, .6, n3(vP*1.3))); }
  vec3 V = normalize(uEye-vP); float rim = pow(1.-abs(dot(normalize(vN), V)), 3.); vec3 c = al*vC*lit*3.2+uWet*.05*vC*rim*(vD.w > .5 ? 1. : .4);
  vec4 q = air(vP); o = vec4(c*q.a+q.rgb, a); }`];

// ---------- worked stone ----------
export const STONE = [VS + `in vec3 aV, aN; in vec4 iA, iB, iC; out vec3 vP, vL, vN; flat out vec4 vK; // vK is flat: the marks are picked by a hash of it, and a value that wavers in its last bits picks others from pixel to pixel. iA: foot, how tall; iB: half width, half depth, turn, tilt; iC: a number of its own, its marks' light, 1 for a plain block
void main(){ float k = iC.x*50.; vec3 v = aV; float w = 1.-.20*(v.y*.5+.5)*(1.-iC.z); vec3 e = 1.-.10*pow(abs(v.yzx), vec3(6))-.10*pow(abs(v.zxy), vec3(6)); v *= e; v.xz *= w; v += (vec3(n3(v*3.+k), n3(v*3.+k+9.), n3(v*3.+k+20.))-.5)*vec3(.34,.10,.34)*(1.-.5*iC.z);
  vec3 q = vec3(v.x*iB.x, (v.y*.5+.5)*(iA.w+.7)-1.1, v.z*iB.y); q.x += q.y*iB.w; float c = cos(iB.z), s = sin(iB.z); q.xz = mat2(c, s, -s, c)*q.xz; vec3 n = normalize(aN+.35*aV*pow(abs(aV), vec3(5))); n.xz = mat2(c, s, -s, c)*n.xz; vP = iA.xyz+q; vN = n; vL = vec3(aN.x*aV.z*iB.y+aN.z*aV.x*iB.x+aN.y*aV.x*iB.x, aN.y*aV.z*iB.y+(1.-abs(aN.y))*(aV.y*.5+.5)*iA.w, abs(aN.y)); vK = vec4(iC.xyz, iA.w); gl_Position = proj(vP); }`,
  FS + `in vec3 vP, vL, vN; flat in vec4 vK; uniform float uWet;
/** The marks: rows of cells, each an arc, a pair of strokes, a dot or a hook, by the stone's own number. How far from a cut line. */
float marks(vec2 p, float k){ vec2 q = p/.95; vec2 c = floor(q), f = fract(q)-.5; float h = h12(c+k*91.), h2 = h12(c+k*37.+5.), d = 9.; if(h2 > .5) f = vec2(-f.y, f.x); if(h2 > .75) f.x = -f.x;
  if(h < .22) d = abs(length(f-vec2(-.1,0))-.26); else if(h < .42) d = min(abs(f.x+.13), abs(f.x-.13))+max(abs(f.y)-.33, 0.); else if(h < .55) d = abs(length(f)-.09); else if(h < .72) d = min(abs(length(f-vec2(0,.12))-.18)+max(f.y-.12, 0.)*2., max(abs(f.x-.18), abs(f.y+.12)-.22)); else if(h < .84) d = min(abs(length(f)-.32), abs(length(f)-.15)); return h2*1.7-floor(h2*1.7) < .42 || abs(c.x) > 1.5 ? 9. : d*.95; }
void main(){
  if(uMir < 0. && vP.y < .03) discard; float l = distance(vP, uEye), px = l/(uFoc*uPxH); vec3 n = normalize(vN); vec3 b = abs(n)/dot(abs(n), vec3(1)); vec4 t = texture(uTex, vP.zy*.22)*b.x+texture(uTex, vP.xz*.22)*b.y+texture(uTex, vP.xy*.22)*b.z, u = texture(uTex, vP.zy*1.1)*b.x+texture(uTex, vP.xz*1.1)*b.y+texture(uTex, vP.xy*1.1)*b.z;
  float hh = t.r*.10+u.r*.030*smoothstep(.03, .0, px)+.05*smoothstep(.10, .0, t.g), face = (1.-vK.z)*step(vL.z, .5)*smoothstep(1.1, 1.5, vL.y)*smoothstep(vK.w-.5, vK.w-1.1, vL.y), d = marks(vL.xy+vec2(.47, 0.), vK.x), wd = max(.026, px*.8), cut = face*smoothstep(wd*1.7, wd*.5, d+.02*(u.r-.5))*smoothstep(.10, .03, px)*smoothstep(.25, .5, t.r+.15); hh -= cut*.03;
  vec3 dX = dFdx(vP), dY = dFdy(vP), R1 = cross(dY, n), R2 = cross(n, dX); float det = dot(dX, R1); n = normalize(abs(det)*n-sign(det)*(dFdx(hh)*R1+dFdy(hh)*R2)*1.2);
  float moss = smoothstep(.42, .62, t.r+.35*n.y+.1*(1.-vL.y/vK.w)), foot = smoothstep(0., 1.6, vL.y+.4); vec3 al = mix(vec3(.058,.054,.050)*(.35+1.2*t.r*u.r*2.), vec3(.014,.027,.010), moss*.75)*mix(.45, 1., foot); al *= 1.-.65*cut;
  vec3 V = normalize(uEye-vP), H = normalize(V+uMoon), lam = lamps(vP, n, .06), li = uMoonC*max(dot(n, uMoon), 0.)*.8+uAmb*(.55+.45*n.y)*.9+lam+lavaGlow(vP, n)+vec3(.62,.70,1.)*uAir.w*(.6+.4*n.y); li *= 1.-thrown(vP); vec3 c = al*li*1.5+uWet*(uMoonC*pow(max(dot(n, H), 0.), 40.)*.35+lam*.02);
  c += LAVA*cut*vK.y*1.5*smoothstep(.22, .70, n3(vec3(vL.xy*.7+vK.x*40., uT*.12))); vec4 a = air(vP); o = vec4(c*a.a+a.rgb, 1.); }`];

// ---------- the lake ----------
export const WATER = [VS + `in vec2 p; out vec3 vP; void main(){ vP = vec3(760.+p.x*300., 0., p.y*300.); gl_Position = proj(vP); }`, FS + `in vec3 vP; uniform sampler2D uRefl; uniform vec2 uRes; uniform vec4 uDrop[10]; uniform float uHasR, uRain; uniform vec4 uFall;
void main(){
  float l = distance(vP, uEye), px = l/(uFoc*uPxH), fine = smoothstep(.35, .0, px); vec2 p = vP.xz, g = vec2(0); float am = .012+.05*uWind.z;
  vec2 a = texture(uTex, p*.021+uWind.xy*uWind.w*.004).rb-.5, e = .05*vec2(1, 0); 
  float h0 = texture(uTex, p*.09+uT*vec2(.006,.004)).r, hx = texture(uTex, (p+vec2(.4, 0))*.09+uT*vec2(.006,.004)).r, hz = texture(uTex, (p+vec2(0, .4))*.09+uT*vec2(.006,.004)).r, k0 = texture(uTex, p*.31-uT*vec2(.011,.013)).r, kx = texture(uTex, (p+vec2(.12, 0))*.31-uT*vec2(.011,.013)).r, kz = texture(uTex, (p+vec2(0, .12))*.31-uT*vec2(.011,.013)).r;
  g += vec2(hx-h0, hz-h0)*am*7.+vec2(kx-k0, kz-k0)*am*6.*fine;
  for(int i = 0; i < 10; i++){ if(uDrop[i].w <= .001) continue; vec2 d = p-uDrop[i].xy; float r = length(d), f = uDrop[i].z*2.1-r, big = 1.+uDrop[i].z*.35, w = exp(-f*f/(big*big*1.2))*cos(f*5.2/big); g += d/max(r, .05)*w*uDrop[i].w*exp(-uDrop[i].z*.55)*.42*smoothstep(.55, .08, px); } // rings opening on it
  { vec2 q = p-uFall.xy; float r = length(q); g += q/max(r, 1.)*sin(r*1.7-uT*5.)*.05*exp(-r*.05); }
  if(uRain > 0.) for(int i = 0; i < 2; i++){ vec2 q = p*(1.3+float(i)*.6)+float(i)*7., c = floor(q); float ph = fract(uT*1.4+h12(c)*7.), id = h12(c+floor(uT*1.4+h12(c)*7.)*3.1); vec2 d = fract(q)-.3-.4*vec2(id, fract(id*7.)); float r = length(d), f = ph*.45-r; g += d/max(r, .02)*sin(f*46.)*exp(-f*f*260.)*(1.-ph)*.5*uRain*fine; }
  vec3 n = normalize(vec3(-g.x, 1., -g.y)), V = (uEye-vP)/l; float nv = sat(dot(n, V)), F = .022+.978*pow(1.-nv, 5.); F = min(F, .92); vec2 uv = gl_FragCoord.xy/uRes, off = vec2(dot(vec3(n.x, 0., n.z), uRt), dot(vec3(n.x, 0., n.z), uFw)*-1.)*vec2(.55/uAsp, .9)*uFoc*min(1., 9./l+.35);
  vec3 r = uHasR > .5 ? min(texture(uRefl, clamp(uv+off, .002, .998)).rgb, vec3(24.)) : uFogC*1.3; vec3 H = normalize(V+uMoon); float sh = pow(max(dot(n, H), 0.), 420.);
  float foam = exp(-length(p-uFall.xy)*.13)*smoothstep(.42, .6, texture(uTex, p*.12-uT*.02).r+.10);
  vec3 c = r*F+vec3(.0016,.0040,.0042)*(uMoonC*3.+uAmb*3.+lamps(vP, n, .9)*2.+vec3(.62,.70,1.)*uAir.w*2.)*(1.-F)+uMoonC*sh*1.6+foam*.14*(uMoonC*.6+uAmb+vec3(.5,.6,.9)*uAir.w); vec4 q = air(vP); o = vec4(c*q.a+q.rgb, 1.); }`];

// ---------- falling water: a sheet down the rock's own outline ----------
export const FALL = [VS + `in vec2 aV; uniform vec4 uDropP[32]; uniform float uDn; uniform vec4 uFall; out vec3 vP; out vec2 vU; void main(){ float k = aV.y*(uDn-1.); int i = int(floor(k)); vec4 a = uDropP[i], b = uDropP[min(i+1, int(uDn)-1)]; vec2 q = mix(a.xy, b.xy, fract(k)); float w = mix(9.5, 5.5, aV.y); vP = vec3(q.x+.5*(1.-pow(abs(aV.x*2.-1.), 2.))+.5, q.y, uFall.y+(aV.x*2.-1.)*w); vU = vec2(aV.x*2.-1., q.y); gl_Position = proj(vP); }`,
  FS + `in vec3 vP; in vec2 vU; void main(){ if(uMir < 0. && vP.y < .03) discard; float y = sqrt(max(46.-vU.y, 0.))*3.1-uT*2.6, a = texture(uTex, vec2(vP.z*.11, y*.045)).r, b = texture(uTex, vec2(vP.z*.37, y*.11)).r, d = smoothstep(1., .25, abs(vU.x)+(a-.5)*1.1)*(.12+1.0*smoothstep(.38, .66, a*.55+b*.5)); vec3 n = normalize(vec3(1., .3, (b-.5)*2.)), li = uMoonC*(.35+.5*sat(dot(n, uMoon)))+uAmb*1.4+lamps(vP, n, .5)+vec3(.62,.70,1.)*uAir.w*1.2; vec4 q = air(vP); float k = d*.62; o = vec4((li*.34*q.a+q.rgb)*k, k); }`];

// ---------- fire ----------
export const FLAME = [VS + `in vec2 aV; in vec4 iA, iB; out vec2 vU; out vec4 vK; out vec3 vP; void main(){ vec3 f = normalize(vec3(uEye.x-iA.x, 0., uEye.z-iA.z)), r = vec3(f.z, 0., -f.x); vec2 u = vec2(aV.x*2.-1., aV.y); vP = iA.xyz+r*u.x*iA.w*.95+vec3(0, 1, 0)*(u.y*2.7*iB.y-.18)*iA.w; vU = u; vK = vec4(iB.x, iB.y, iB.z, iA.w); gl_Position = proj(vP); }`,
  FS + `in vec2 vU; in vec4 vK; in vec3 vP; void main(){ if(uMir < 0. && vP.y < .03) discard; float t = uT*1.0+vK.z*31., y = vU.y; vec2 u = vU; u.x += (n3(vec3(u.x*1.5, y*3.2-t*3.4, t*.8))-.5)*1.15*y+uWind.x*0.+.10*sin(t*2.+y*3.)*y; 
  float a = n3(vec3(u.x*4.5, y*5.-t*6.2, vK.z*20.+t*.7)), b = n3(vec3(u.x*11., y*10.-t*10.5, t*1.3+4.)), w = .50*pow(max(1.-y, 0.), .75)*smoothstep(-.03, .16, y)+.02, d = (w-abs(u.x))/max(w, .05); float f = d*1.15+(a-.5)*2.1*(.30+y)+(b-.5)*.8-y*.75+.26; float k = smoothstep(.0, .55, f), core = smoothstep(.45, 1.25, f);
  float edge = smoothstep(1., .8, y)*smoothstep(1., .75, abs(vU.x)); vec3 c = (mix(vec3(.95,.15,.016), vec3(1.4,.52,.09), core)*k*(.75+1.5*core)+vec3(.02,.05,.20)*smoothstep(.22, .0, y)*k)*vK.x*edge; float T = exp(-thick(vP)); o = vec4(c*2.7*T, k*edge*.42*T*sat(vK.x)); }`];

// ---------- smoke, mist, steam, glow: soft round things ----------
export const PUFF = [VS + `in vec2 aV; in vec4 iA, iB, iC; out vec2 vU; out vec4 vK; out vec3 vP; flat out vec3 vC; out float vO; void main(){ vec2 u = aV*2.-1.; float c = cos(iB.y), s = sin(iB.y); vec2 q = mat2(c, s, -s, c)*u; vP = iA.xyz+(uRt*u.x+uUp*u.y)*iA.w; if(iC.w > .5) vP = iA.xyz+(uRt*u.x*2.6+vec3(0,1,0)*u.y*.55)*iA.w; float D = distance(iA.xyz, uEye); vU = u; vK = vec4(q, iB.x, iB.z); vC = iC.rgb; vO = iB.w; float near = iC.w > .5 ? smoothstep(iA.w*.6, iA.w*2.2, D) : smoothstep(iA.w*.25, iA.w*1.1, D); vK.z *= iB.w > 1.5 ? 1. : near; gl_Position = proj(vP); if(vK.z < .004) gl_Position = vec4(2, 2, 2, 1); }`,
  FS + `in vec2 vU; in vec4 vK; in vec3 vP; flat in vec3 vC; in float vO; // vO: 0 smoke, 1 mist, 2 bare light
void main(){ if(uMir < 0. && vP.y < .03) discard; float r2 = dot(vU, vU); if(r2 > 1.) discard; float e = (1.-r2)*(1.-r2); if(vO > 1.5){ o = vec4(vC*vK.z*(pow(e, 2.2)+.25*pow(e, 6.))*exp(-.7*thick(vP)), 0.); return; }
  float d = f3(vec3(vK.xy*3.6, vK.w*9.+uT*.10)), d2 = n3(vec3(vK.xy*10., vK.w*7.+uT*.16)); 
  if(vO < .5){ float a = sat((e*1.5-.12)+(d-.5)*2.+(d2-.5)*.18)*e; a = smoothstep(.04, .62, a)*vK.z; vec3 n = normalize(vec3(vU, sqrt(max(1.-r2, .02)))+vec3(d-.5, d2-.5, 0.)*.9), w = uRt*n.x+uUp*n.y-uFw*n.z; float under = sat(.35-.75*w.y); vec3 c = vec3(.030,.028,.029)*(uMoonC*sat(dot(w, uMoon)*.7+.35)*1.1+uAmb*1.6+vec3(.7,.75,1.)*uAir.w*(.6+2.4*d2*d2))+vC*under*(.55+.8*d)*.55; vec4 q = air(vP); o = vec4((c*q.a+q.rgb)*a, a); return; }
  float a = e*smoothstep(.30, .72, d*.8+.25*e+.1)*vK.z; vec3 c = uFogC*1.5+uMoonC*.055+uAmb*.10+lamps(vP, vec3(0, 1, 0), 1.)*.10+vec3(.6,.68,.95)*uAir.w*.12+vC; float T = exp(-thick(vP)); o = vec4(c*a*T, a*T); }`];

// ---------- a burst: molten rock thrown up, sparks off a fire, water thrown: many points, each its own throw ----------
export const SPRAY = [VS + `in vec2 aV; in vec4 iR; uniform vec4 uBp, uBq, uBd, uBe; uniform float uBl; uniform vec3 uBc; out vec4 vK; // uBd: its lean (x, z), which way it is flat, how flat; uBe: its own number, how many jets it is, how long it goes on, 1 for a crown; uBl: how long a crack it comes out of (rock), how it turns (sparks)
// uBp: from, how old; uBq: how fast, how wide, size, what (0 rock, 1 sparks, 2 water)
void main(){ float kind = uBq.w, num = uBe.x; vec4 R = fract(iR+num*vec4(3.7, 7.9, 5.3, 9.1)); float jet = floor(R.w*uBe.y)+num*57., j1 = h11(jet*1.7+3.), j2 = h11(jet*2.3+11.), j3 = h11(jet*3.1+29.), bit = h11(R.x*91.+R.z*37.+num*13.);
  float a = R.x*6.2832, ja = j1*6.2832, lot = step(uBe.y, 24.), late = mix(R.z, .75*j3+.25*R.z, lot)*uBe.z, t = uBp.w-late, g = kind < .5 ? 11. : kind < 1.5 ? -1.2 : 9.8, drag = kind < 1.5 && kind > .5 ? 1.6 : .0, sp = uBq.x*mix(.35+.75*R.y, (.62+.38*R.y)*(.55+.65*j2), lot);
  vec2 dir = vec2(cos(ja), sin(ja))*uBq.y*mix(sqrt(j2), .8+.35*j2, uBe.w)+vec2(cos(a), sin(a))*uBq.y*mix(.55, .13, lot)*sqrt(bit); float cf = cos(uBd.z), sf = sin(uBd.z); vec2 al = vec2(cf, sf), ac = vec2(-sf, cf); dir = al*dot(dir, al)+ac*dot(dir, ac)*(1.-uBd.w)+uBd.xy;
  vec3 v0 = normalize(vec3(dir.x, 1., dir.y))*sp, p; float T = drag > 0. ? (1.-exp(-drag*t))/drag : t; p = uBp.xyz+v0*T-vec3(0, .5*g*t*t, 0); if(kind < .5) p.xz += al*(j1+.2*R.x-.6)*uBl; vec3 vel = v0*exp(-drag*t)-vec3(0, g*t, 0);
  if(kind > .5 && kind < 1.5){ float th = uBl*t+a, rr = .25+.35*t; p.xz += vec2(cos(th), sin(th))*rr*min(abs(uBl), 1.)+uWind.xy*uWind.z*1.6*t*t; vel.xz += vec2(-sin(th), cos(th))*rr*uBl+uWind.xy*uWind.z*3.*t; p += vec3(sin(t*5.+iR.x*30.), 0., cos(t*4.3+iR.w*30.))*.25*t; }
  float life = kind < .5 ? 5.5 : kind < 1.5 ? 1.0+1.7*bit : 1.6, cool = exp(-t*(kind < .5 ? .42 : 1.2)), z = distance(p, uEye), px = z/(uFoc*uPxH), sz = uBq.z*(.25+1.3*bit*bit*bit), S = min(max(sz, px*.8), z*.0065); vec3 w = normalize(p-uEye), ax = vel-w*dot(vel, w); float l = length(ax); ax = l > 1e-3 ? ax/l : uUp; vec3 sd = normalize(cross(w, ax)); vec2 u = aV*2.-1.; p += ax*u.y*(S+l*(kind < .5 ? .034 : .022))+sd*u.x*S;
  float on = step(0., t)*step(t, life)*smoothstep(life, life*.6, t)*(kind > 1.5 ? step(0., p.y) : 1.); vK = vec4(u, on*cool*min(1., sz/S), kind); gl_Position = proj(p); if(on <= 0.) gl_Position = vec4(2, 2, 2, 1); }`,
  FS + `in vec4 vK; uniform vec3 uBc; void main(){ float a = sat(1.-dot(vK.xy, vK.xy)); a = a*a*(3.-2.*a); if(vK.w > 1.5){ o = vec4((uBc+uMoonC*.5+uAmb+vec3(.6,.7,1.)*uAir.w)*a*vK.z*.5, a*vK.z*.3); return; } o = vec4(mix(hot(.35+.75*vK.z)*1.7, vec3(2.2,.75,.14), vK.w)*uBc*a*min(1., vK.z*1.6), a*.4*min(1., vK.z*2.)); }`];

// ---------- lightning: a line as wide as asked, never thinner than a pixel ----------
export const BOLT = [VS + `in vec2 aV; in vec4 iA, iB; out vec2 vU; out float vK; void main(){ vec3 a = iA.xyz, b = iB.xyz, c = mix(a, b, aV.y), s = normalize(cross(b-a, c-uEye)); float w = iA.w, px = distance(c, uEye)/(uFoc*uPxH), W = max(w, px*.9)*7.; vU = vec2(aV.x*2.-1., aV.y); vK = iB.w*min(1., w/(px*.9)); gl_Position = proj(c+s*vU.x*W); }`,
  FS + `in vec2 vU; in float vK; void main(){ float x = abs(vU.x)*7.; o = vec4((vec3(1.)*exp(-x*x*1.4)*7.+vec3(.45,.55,1.)*exp(-x*.8)*.7)*vK*smoothstep(1., .7, abs(vU.x)), 0.); }`];

// ---------- what hangs in the air by the eye: ash, embers, rain ----------
export const MOTE = [VS + `in vec2 aV; in vec4 iA; uniform vec4 uMo; uniform vec3 uVel; out vec4 vK; out vec3 vP; // uMo: what (0 ash, 1 embers, 2 rain), how it has fallen, blown, how light; or 3, fireflies, and how light each third of them is
void main(){ float what = uMo.x; if(what > 2.5){ vec3 box = vec3(30., 7., 30.), q = iA.xyz*box+vec3(sin(uT*.31+iA.w*40.), .4*sin(uT*.53+iA.x*50.), cos(uT*.27+iA.y*40.))*1.6, r = mod(q-uEye+box*.5, box)-box*.5; vec3 c = uEye+r; float z = length(r), S = min(max(.030, z/(uFoc*uPxH)*1.1), z*.006); float k = iA.w*3.; vec2 u = aV*2.-1.; float f = smoothstep(1.5, 4., z)*smoothstep(15., 9., length(r.xz))*smoothstep(3.5, 2.5, abs(r.y))*step(.1, c.y); vK = vec4(u, f, k < 1. ? uMo.y : k < 2. ? uMo.z : uMo.w); vP = c; c += (uRt*u.x+uUp*u.y)*S*2.2; gl_Position = proj(c); if(f*vK.w < .01) gl_Position = vec4(2, 2, 2, 1); return; } vec3 box = what > 1.5 ? vec3(26., 18., 26.) : vec3(38., 22., 38.), q = iA.xyz*box+vec3(uWind.x*uMo.z, -uMo.y*(what > 1.5 ? 1. : .7+.6*iA.w), uWind.y*uMo.z); if(what < 1.5) q += vec3(sin(uT*(.6+iA.w)+iA.x*40.), sin(uT*.9+iA.y*30.)*.5, cos(uT*(.7+iA.y)+iA.z*40.))*(.5+what); vec3 r = mod(q-uEye+box*.5, box)-box*.5, c = uEye+r; float z = length(r), px = z/(uFoc*uPxH), sz = what > 1.5 ? .0035 : what > .5 ? .012+.02*iA.w*iA.w : .012+.022*iA.w, S = min(max(sz, px*.7), z*.004); 
  vec3 vel = what > 1.5 ? vec3(uWind.x*2.5, -13., uWind.y*2.5) : uVel*0.+vec3(0, -.3, 0), w = r/max(z, .01); vel -= uVel*.5; vec3 ax = vel-w*dot(vel, w); float l = length(ax); ax = l > 1e-3 ? ax/l : uUp; vec3 sd = normalize(cross(w, ax)); vec2 u = aV*2.-1.; float len = S+min(l*.018, z*.03); c += ax*u.y*len+sd*u.x*S; vP = c; float f = smoothstep(.5, 2., z)*smoothstep(box.x*.5, box.x*.3, max(abs(r.x), abs(r.z)))*smoothstep(box.y*.5, box.y*.3, abs(r.y))*step(.02, c.y); vK = vec4(u, f*min(1., (sz*sz)/(S*S))*(what > 1.5 ? .5 : S/(S+l*.009)), what > .5 && what < 1.5 ? .6+.6*sin(uT*(3.+5.*iA.w)+iA.x*50.) : 1.); gl_Position = proj(c); if(f <= 0.) gl_Position = vec4(2, 2, 2, 1); }`,
  FS + `in vec4 vK; in vec3 vP; uniform vec4 uMo; void main(){ float a = sat(1.-dot(vK.xy, vK.xy)); if(uMo.x > 2.5){ o = vec4((vec3(.42,1.,.16)*pow(a, 5.)*4.+vec3(.10,.34,.05)*a*a)*vK.z*vK.w, 0.); return; } a = a*a*(3.-2.*a)*vK.z*uMo.w; if(uMo.x > .5 && uMo.x < 1.5){ o = vec4(vec3(1.9,.42,.05)*2.4*vK.w*a, 0.); return; } vec3 li = uMoonC*.5+uAmb*1.2+lamps(vP, vec3(0, 1, 0), 1.)+vec3(.62,.70,1.)*uAir.w*1.6; o = vec4(li*(uMo.x > 1.5 ? .5 : .13)*a, a*(uMo.x > 1.5 ? .12 : .75)); }`];

// ---------- the figures: a shadow that is standing up. No face, no surface, nothing lit: what is behind them is not seen ----------
export const FIGURE = [VS + `in vec2 aV; in vec4 iA, iB, iC; out vec2 vU; out vec3 vP; flat out vec4 vA, vB; // iA: foot, how tall; iB: how far side on (-1..1), left arm, right arm, the stride; iC: a number of its own, how far bent, how broad, how much of it is there
void main(){ vec3 f = normalize(vec3(uEye.x-iA.x, 0., uEye.z-iA.z)), r = vec3(f.z, 0., -f.x); vU = vec2((aV.x-.5)*1.3, aV.y*1.36-.06); float down = smoothstep(.70, .97, normalize(uEye-iA.xyz).y); vec3 up = normalize(mix(vec3(0, 1, 0), uUp*vec3(1, 0, 1)+vec3(0, .35, 0), down)); r = normalize(mix(r, uRt, down)); vP = iA.xyz+(r*vU.x+up*vU.y)*iA.w; /* from straight above it lies along the floor, as a shadow does */ vA = iB; vB = iC; gl_Position = proj(vP); if(iC.w < .01) gl_Position = vec4(2, 2, 2, 1); }`,
  FS + `in vec2 vU; in vec3 vP; flat in vec4 vA, vB; uniform float uHalo; // the dark that hangs about them, drawn apart: 1
float smin(float a, float b, float k){ float h = max(k-abs(a-b), 0.)/k; return min(a, b)-h*h*k*.25; }
float cap(vec2 p, vec2 a, vec2 b, float r, float q){ vec2 d = b-a; float h = sat(dot(p-a, d)/dot(d, d)); return length(p-a-d*h)-mix(r, q, h); }
float arm(vec2 p, vec2 s, float o, float up){ vec2 e = s+mix(vec2(o*.030, -.23), vec2(o*.105, .10), up), h = e+mix(vec2(o*.022+.04*vA.x, -.27), vec2(o*.030, .27), up); return smin(cap(p, s, e, .026, .017), cap(p, e, h, .017, .004), .02); }
void main(){
  if(uMir < 0. && vP.y < .03) discard; float own = vB.x*40.; vec2 p = vU; float turn = abs(vA.x), face = sqrt(max(1.-turn*turn, 0.)), t = uT*.55; float w = n3(vec3(p.x*7.+own, p.y*5.-t*1.6, t+own)), w2 = n3(vec3(p.x*19.+own, p.y*11.-t*3.4, t*1.7+own)), low = smoothstep(.50, .0, p.y), top = smoothstep(.70, 1.0, p.y);
  p.x += (w-.5)*(.020+.045*low+.05*top); p.x /= vB.z; float bend = vB.y, st0 = sin(vA.w), lx = vA.x*(.02+.17*bend); vec2 hip = vec2(-.02*vA.x*bend, .50-.02*abs(st0)), neck = vec2(hip.x+lx, .84-.13*bend), head = neck+vec2(vA.x*(.025+.07*bend), .085-.085*bend); float sw = .078*(.45+.55*face);
  float sd = .13*turn*st0, leg = .030*face; float d = smin(cap(p, hip+vec2(leg, 0), vec2(leg*1.4+sd, -.02), .046, .016), cap(p, hip-vec2(leg, 0), vec2(-leg*1.4-sd, -.02), .046, .016), .07);
  d = smin(d, cap(p, hip, neck-vec2(0, .05), .046, .058*(.75+.25*face)), .06); d = smin(d, cap(p, neck+vec2(sw, -.025), neck-vec2(sw, .025), .024, .024), .08); d = smin(d, cap(p, neck, head+vec2(0, .035), .030, .012), .07); // no head: where one would be it comes to a point and smokes
  d = smin(d, arm(p, neck+vec2(sw, -.02), 1., vA.y), .03); d = smin(d, arm(p, neck-vec2(sw, .02), -1., vA.z), .03);
  d += (w2-.5)*(.014+.040*low+.05*top)+(w-.5)*.014; float near = smoothstep(1.2, 3.6, distance(vP, uEye))*vB.w, a = smoothstep(.007, -.009, d)*near; vec4 q = air(vP);
  if(uHalo > .5){ float k = exp(-max(d, 0.)*15.)*smoothstep(.38, .66, w*.7+w2*.4+.06+.12*low)*smoothstep(.65, .45, abs(vU.x))*smoothstep(1.3, 1.1, vU.y)*smoothstep(-.06, .0, vU.y)*near*.62; o = vec4(q.rgb*k*.8, k); return; }
  if(a < .02) discard; o = vec4(vec3(.0008, .0008, .0011)*q.a+q.rgb*.8, a); }`];

// ---------- birds, far off, white in the moon: a line bent in the middle ----------
export const BIRD = [VS + `in vec2 aV; in vec4 iA, iB; out vec2 vU; out vec3 vP; flat out vec2 vK; void main(){ vec2 u = aV*2.-1.; float c = cos(iB.y), s = sin(iB.y); u = u*vec2(1., .7); vU = u; float z = distance(iA.xyz, uEye); vP = iA.xyz+(uRt*(u.x*c-u.y*s)+uUp*(u.x*s+u.y*c))*iA.w; vK = vec2(iB.x, iB.z); gl_Position = proj(vP); if(iB.z < .01 || z < 9.) gl_Position = vec4(2, 2, 2, 1); }`,
  FS + `in vec2 vU; in vec3 vP; flat in vec2 vK; void main(){ if(uMir < 0. && vP.y < .03) discard; float x = abs(vU.x), y = vU.y-vK.x*(x*1.1-x*x*.55-.12), th = .15*(1.-x)+.015+.10*exp(-x*x*60.), px = max(fwidth(vU.y), .001), a = smoothstep(px, -px, abs(y)-th)*smoothstep(1., .93, x)*vK.y; vec4 q = air(vP); o = vec4(((uMoonC*.32+uAmb*1.5+vec3(.5,.6,.9)*uAir.w)*(.55+.45*vU.y)*q.a+q.rgb)*a, a); }`];

// ---------- the detail map: R fbm, G distance to a crack of a web of plates, B a coarser fbm, A grain; tileable, with mips ----------
export const BAKE = [FULL, HEAD + `out vec4 o; uniform vec2 uRes; float h12(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); } vec2 h2(vec2 p){ return vec2(h12(p), h12(p+57.3)); }
float pn(vec2 p, float per){ vec2 i = floor(p), f = fract(p), u = f*f*(3.-2.*f); return mix(mix(h12(mod(i, per)), h12(mod(i+vec2(1,0), per)), u.x), mix(h12(mod(i+vec2(0,1), per)), h12(mod(i+vec2(1,1), per)), u.x), u.y); }
void main(){ vec2 uv = gl_FragCoord.xy/uRes; float a = .52, f = 0., b = 0., per = 6.; for(int i = 0; i < 7; i++){ f += a*pn(uv*per+float(i), per); if(i < 3) b += a*1.15*pn(uv*per+float(i)*3.+11., per); a *= .5; per *= 2.; }
  vec2 w = uv*7.+(vec2(pn(uv*21., 21.), pn(uv*21.+5., 21.))-.5)*.4+(vec2(pn(uv*70., 70.), pn(uv*70.+9., 70.))-.5)*.12, c = floor(w), mr = vec2(0), mg = vec2(0); float md = 9.;
  for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){ vec2 g = vec2(x, y), r = g+h2(mod(c+g, 7.))-fract(w); float d = dot(r, r); if(d < md){ md = d; mr = r; mg = g; } }
  float ed = 9.; for(int y = -2; y <= 2; y++) for(int x = -2; x <= 2; x++){ vec2 g = mg+vec2(x, y), r = g+h2(mod(c+g, 7.))-fract(w); if(dot(mr-r, mr-r) > 1e-5) ed = min(ed, dot(.5*(mr+r), normalize(r-mr))); }
  o = vec4(f, min(ed*2.6, 1.), b, h12(gl_FragCoord.xy)); }`];
export const PRINT = [FULL, HEAD + `out vec4 o; uniform vec2 uRes; uniform float uT, uExpo, uClose; uniform sampler2D uSrc, uBloomA, uBloomB;
float h13(vec3 q){ q = fract(q*.1031); q += dot(q, q.zyx+31.32); return fract((q.x+q.y)*q.z); }
void main(){ vec2 uv = gl_FragCoord.xy/uRes, q = uv-.5; vec3 c = max(texture(uSrc, uv).rgb, 0.)+texture(uBloomA, uv).rgb*.30+texture(uBloomB, uv).rgb*.42; c *= uExpo*(1.-(.7+.9*uClose)*dot(q, q));
  float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l)*vec3(.72,.92,1.18), c, smoothstep(.0, .05, l)*.35+.65); // the eye loses colour in the dark
  c = clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14), 0., 1.); c = pow(c, vec3(1./2.2)); c = max(c-.012, 0.)*1.012; c += (h13(vec3(gl_FragCoord.xy, floor(uT*24.)))-.5)*.020*(1.-.6*min(l, 1.)); o = vec4(c, 1.); }`];

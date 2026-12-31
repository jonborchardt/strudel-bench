// growth-spatial's shaders, over glkit.mjs. Metres, linear light. Everything alive is worked out here from uG, how much
// of the tree has grown: tree.mjs hands over still lists. The colour target's alpha is the distance from the eye, which
// the shafts of light need (AIR); what blends leaves it alone.
export { PRINT } from '../permafrost-spatial/shaders.mjs';
const HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler3D;\n';
const COMMON = `
uniform vec3 uEye, uRt, uUp, uFw, uKey, uKeyC, uAmb, uFogC, uSap, uBud; // uKey: toward the light; uSap: the colour of what runs in the wood, and the fireflies'; uBud: the blossom's
uniform float uAsp, uFoc, uT, uPxH, uG, uTall, uP, uFog, uBloom, uFall, uCast; // uP: the longest way up the wood; uFall: how far the leaves are coming down
uniform vec4 uWind;      // which way (x, z), how hard, how far it has blown
uniform vec4 uLean;      // where the tune pulls the crown (x, z), 0, 0
uniform vec4 uBeat[6], uBass[6]; // age, how hard
uniform vec4 uHit[6];    // a snare: the fork a few leaves come from, how long ago; uHitK how hard
uniform float uHitK[6];
uniform vec4 uWave;      // the ring that crosses the clearing on a new section: how far out, how strong
uniform sampler3D uN3; uniform sampler2DShadow uShad; uniform mat4 uShM;
#define sat(x) clamp(x, 0., 1.)
float h11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n3(vec3 p){ vec3 i = floor(p), f = p-i; return texture(uN3, (i+f*f*(3.-2.*f)+.5)/32.).r; }
float f3(vec3 p){ return .55*n3(p)+.29*n3(p*2.03+3.1)+.16*n3(p*4.1+7.7); }
vec4 proj(vec3 p){ if(uCast > .5) return uShM*vec4(p, 1.); vec3 d = p-uEye; float z = dot(d, uFw); return vec4(dot(d, uRt)*uFoc*2./uAsp, dot(d, uUp)*uFoc*2., z-.1, z); }
/** How far the whole crown is lifted by the last kicks. */
float lift(){ float s = 0.; for(int i = 0; i < 6; i++) s += uBeat[i].y*min(1., uBeat[i].x*12.)*exp(-uBeat[i].x*5.); return min(s, 1.5); }
/** Where the wind, the tune and a blow have moved whatever is at p. Only where it is counts, so wood and leaf go together. */
vec3 sway(vec3 p){
  float y = max(p.y, 0.), up = y*y/(y+4.), gust = .5+.5*sin(uWind.w-dot(p.xz, uWind.xy)*.22); vec3 d = vec3(uWind.x, 0, uWind.y)*uWind.z*up*.055*(.35+gust)+vec3(uLean.x, 0, uLean.y)*up*.045;
  d.xz += vec2(sin(uT*.9+y*.4), cos(uT*.74+y*.5))*up*.0065;
  for(int i = 0; i < 6; i++){ float k = uHitK[i], a = uHit[i].w; if(k > 0.) d.xz += normalize(uHit[i].xz+vec2(.01, .02))*k*up*.085*sin(a*9.)*exp(-a*2.4); }
  d += vec3(p.x*.055, up*.018, p.z*.055)*lift()*smoothstep(0., .6, y);
  return d;
}
/** The pulse a kick sends up, at a place x (0 the ground, 1 the last twig) of the way: it comes and goes softly, never a flash. */
float sap(float x){ float s = 0.; for(int i = 0; i < 6; i++){ if(uBeat[i].y <= 0.) continue; float f = uBeat[i].x/.5-x; if(f > 0.) s += uBeat[i].y*exp(-f*2.4)*smoothstep(0., .35, f); } return s; }
/** The same for a bass note, by the metres from the trunk. */
float low(float r){ float s = 0.; for(int i = 0; i < 6; i++){ if(uBass[i].y <= 0.) continue; float f = uBass[i].x*11.-r; s += uBass[i].y*(f > 0. ? exp(-f*.55) : exp(-f*f*5.))*exp(-r*.10); } return s; }
float ringAt(float r){ float f = (uWave.x-r)/1.3; return uWave.y*exp(-min(f*f, 40.)); }
float lit(vec3 p){ vec4 q = uShM*vec4(p, 1.); vec3 c = q.xyz*.5+.5; float e = sat((1.-max(abs(q.x), abs(q.y)))*10.); if(e <= 0. || c.z >= 1.) return 1.; return mix(1., texture(uShad, vec3(c.xy, c.z-.0016)), e); }
float soft(vec3 p){ vec4 q = uShM*vec4(p, 1.); vec3 c = q.xyz*.5+.5; float e = sat((1.-max(abs(q.x), abs(q.y)))*10.); if(e <= 0. || c.z >= 1.) return 1.; float s = 0.; for(int i = 0; i < 9; i++) s += texture(uShad, vec3(c.xy+(vec2(i%3, i/3)-1.)*1.2/2048., c.z-.0016)); return mix(1., s/9., e); }
vec3 airOf(vec3 rd){ float m = max(dot(rd, uKey), 0.); return uFogC*(1.-.45*sat(rd.y*1.6))+uKeyC*(pow(m, 5.)*.030+pow(m, 40.)*.05); }
vec3 fogged(vec3 c, vec3 p){ vec3 v = p-uEye; float l = length(v), t = l*uFog*(1.+1.3*exp(-max(p.y, 0.)*.45)); return mix(airOf(v/l), c, exp(-t)); }
`;
const VS = HEAD + COMMON, FS = HEAD + 'out vec4 o;\n' + COMMON, FULL = HEAD + 'in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';

// ---------- wood: a tube bent between two places; kind 0 the tree, 1 its roots, 2 the forest, 3 a side shoot ----------
export const WOOD = [VS + `in vec2 aV; in vec4 iA, iB, iC, iD, iE; out vec3 vP, vN, vQ; out vec2 vK; flat out float vF;
float thick(float sub, float b){ float g = b < 0. ? 1. : pow(sat((uG-b)/(1.02-b)), 1.15); return .0245*(sub+.22)*g+.0045*min(1., uTall*.4); }
void main(){
  float kind = iE.y, b0 = iA.w, b1 = iB.w, grown = b0 < 0. ? 1. : sat((uG-b0)/max(b1-b0, 1e-4)), u = aV.y*grown, l = distance(iA.xyz, iB.xyz);
  vec3 m0 = iC.xyz*l, m1 = iD.xyz*l; float u2 = u*u, u3 = u2*u; vec3 c = (2.*u3-3.*u2+1.)*iA.xyz+(u3-2.*u2+u)*m0+(3.*u2-2.*u3)*iB.xyz+(u3-u2)*m1, t = normalize(mix(iC.xyz, iD.xyz, u));
  float path = mix(iE.x, iE.z, u), r = thick(mix(iC.w, iD.w, u), b0 < 0. ? -1. : mix(b0, b1, u)), a = aV.x*6.28318; if(kind == 1.) r *= .55; if(kind == 3.) r = .012*(iC.w*(1.-u)+.35)*(1.-smoothstep(iE.w-.04, iE.w, uG)); if(grown <= 0.) r = 0.;
  vec3 s = normalize(cross(t, vec3(.13, .05, .99))), n = normalize(s*cos(a)+cross(s, t)*sin(a));
  if(kind != 1.){ float foot = kind == 0. ? exp(-path*1.9) : exp(-path*.8)*.7; r *= 1.+foot*(.55+.5*sin(a*5.+iE.w*(kind == 2. ? 9. : 0.))); }
  if(kind == 0.) r *= 1.+.10*sap(path/max(uP*uG, .4));
  vec3 p = c+n*r; if(kind == 1.) p.y += .16*low(length(c.xz))*step(.05, r)+.05*low(length(c.xz)); if(kind != 2.) p += sway(c);
  vP = p; vN = n; vQ = vec3(cos(a)*max(r, .03)*7., path*1.1+iE.w*(kind == 2. ? 60. : 0.), sin(a)*max(r, .03)*7.); vK = vec2(path, r); vF = kind; gl_Position = proj(p); }`,
FS + `in vec3 vP, vN, vQ; in vec2 vK; flat in float vF;
float rough(vec3 q){ return abs(n3(q*vec3(2.1, .7, 2.1))-.5)*1.3+.35*n3(q*vec3(6., 2.3, 6.)); }
void main(){ if(uCast > .5){ o = vec4(1); return; }
  float d = distance(vP, uEye), fine = exp(-d*.07); vec3 n = normalize(vN), q = vQ+.35*n3(vQ*.8); float b = rough(q); vec3 g = vec3(rough(q+vec3(.09, 0, 0))-b, (rough(q+vec3(0, .14, 0))-b)*.6, rough(q+vec3(0, 0, .09))-b); n = normalize(n-g*3.2*fine*smoothstep(.01, .06, vK.y));
  vec3 al = mix(vec3(.036,.026,.019), vec3(.155,.115,.082), sat(b*1.5)); if(vF == 2.) al *= .7;
  float moss = sat(n.y*.8+.35-vK.x*.055+.7*(n3(vP*1.7)-.5))*smoothstep(.02, .12, vK.y); if(vF == 2.) moss = sat(.5-vK.x*.09+n3(vP*.9)-.5); al = mix(al, vec3(.040,.066,.016)*(.6+.8*n3(vP*9.)), moss*.8);
  float sh = vF == 2. ? .55 : soft(vP+n*.03), ao = vF == 1. ? .7 : .55+.45*sat(vP.y*.5); vec3 L = uKeyC*sat(dot(n, uKey))*sh+uAmb*(.55+.45*n.y)*ao;
  vec3 c = al*L; if(vF == 0. || vF == 3.) c += uSap*min(sap(vK.x/max(uP*uG, .4)), 1.2)*(.10+.42*smoothstep(.42, .06, b)*smoothstep(.02, .10, vK.y)+.30*smoothstep(.06, .012, vK.y)); if(vF == 1.) c += uSap*min(low(length(vP.xz)), 1.2)*(.08+.42*smoothstep(.42, .06, b));
  float rim = pow(1.-abs(dot(n, normalize(uEye-vP))), 3.); c += uKeyC*rim*sh*.05*pow(max(dot(normalize(vP-uEye), uKey), 0.), 2.);
  o = vec4(fogged(c, vP), d); }`];

// ---------- leaves, blossom and ferns: one mesh on many twigs. uKind: 0 the tree's, 1 its blossom, 2 the forest's, 3 ferns ----------
export const LEAF = [VS + `in vec4 aV, aN; in vec4 iA, iB, iC; uniform int uKind; out vec3 vP, vN; out vec4 vK; flat out vec2 vO;
void main(){
  float own = iB.w, on = iC.x < 0. ? 1. : smoothstep(iC.x, iC.x+.045, uG), s = iA.w*(uKind < 2 ? .55+.45*smoothstep(1.5, 10., uTall) : 1.); if(iC.y < 5.) on *= 1.-smoothstep(iC.y-.03, iC.y, uG);
  float x = iC.z/max(uP*uG, .4), go = uKind == 0 ? sap(x) : 0., mine = h11(own*91.7+3.1);
  if(uKind == 0){ on *= 1.-.92*smoothstep(mine-.08, mine+.08, uFall*.62); s *= (1.+.24*min(go, 1.2)+.16*lift())*(1.-.22*uBloom); }
  if(uKind == 1){ on *= iC.w > .2 || iC.x < 0. ? smoothstep(mine*.82, mine*.82+.16, uBloom) : 0.; if(iC.x < 0. || iC.y < 5.) on = 0.; }
  vec3 up = normalize(iB.xyz), a = normalize(cross(up, vec3(.31, .12, .94))), b = cross(a, up); float t = own*6.28318, ct = cos(t), st = sin(t); vec3 A = a*ct+b*st, B = b*ct-a*st;
  vec3 q = aV.xyz*s*on, p = A*q.x+up*q.y+B*q.z, n = A*aN.x+up*aN.y+B*aN.z; vec3 at = iA.xyz;
  if(uKind == 3){ float near = smoothstep(.9, 2.2, distance(at.xz, uEye.xz)); p *= near; float r = length(at.xz), bend = p.y*p.y; vec2 out2 = at.xz/max(r, .1); p.xz += (uWind.xy*uWind.z*(.5+.5*sin(uWind.w-dot(at.xz, uWind.xy)*.22))*.35+out2*(.8*low(r)+.7*ringAt(r))+.03*sin(uT*1.3+own*30.))*bend; }
  else if(uKind != 2){ float fl = uT*(3.+3.*own)+aN.w*40.; p += n*sin(fl)*aV.w*(.012+.045*uWind.z)*on; at += sway(at); }
  else at.xz += vec2(sin(uT*.5+own*20.), cos(uT*.43+own*30.))*.05;
  vP = at+p; vN = n; vK = vec4(aV.w, aN.w, iC.w, go); vO = vec2(own, mine); gl_Position = proj(vP); if(on <= .004) gl_Position = vec4(0, 0, -9, 1); }`,
FS + `in vec3 vP, vN; in vec4 vK; flat in vec2 vO; uniform int uKind; uniform vec3 uGreen;
void main(){ if(uCast > .5){ o = vec4(1); return; }
  float d = distance(vP, uEye); vec3 v = (uEye-vP)/d, n = normalize(vN); if(dot(n, v) < 0.) n = -n; float tone = h11(vO.x*57.+floor(vK.y*40.)*.37); vec3 al, th;
  if(uKind == 1){ al = mix(uBud, vec3(1), .08+.34*vK.x)*.85; al = mix(al, uBud*uBud*.8, smoothstep(.22, .02, vK.x)*.8); th = al*.7; }
  else { al = uGreen*(.55+.85*tone); al = mix(al, al.grb*vec3(1.6,.85,.5)+vec3(.02,.01,0), .20*step(.86, tone)); if(uKind == 3) al = vec3(.040,.088,.022)*(.6+.8*tone); if(uKind == 2) al = vec3(.020,.038,.014)*(.6+.8*tone); th = al*vec3(1.9,1.75,.55); }
  float sh = uKind == 2 ? .5 : lit(vP+n*.05), k = dot(n, uKey), deep = uKind == 3 ? .8 : mix(.35, 1., vK.z*vK.z); vec3 L = uKeyC*sh; vec3 c = al*(L*sat(k)+uAmb*(.65+.35*n.y)*deep*1.25)+th*L*sat(-k)*(.55+.9*pow(max(dot(-v, uKey), 0.), 4.));
  vec3 hh = normalize(v+uKey); c += uKeyC*sh*pow(sat(dot(n, hh)), 42.)*.07*(uKind == 1 ? 0. : 1.);
  if(uKind == 0) c += uSap*min(vK.w, 1.2)*(.020+.14*smoothstep(.45, 1., tone));
  if(uKind == 1) c += al*uBud*.055;
  o = vec4(fogged(c, vP), d); }`];

// ---------- the grass ----------
export const GRASS = [VS + `in vec2 aV; in vec4 iA, iB; uniform vec3 uGreen; out vec3 vC; out float vD;
void main(){
  float r = length(iA.xz), own = iA.w, hgt = iB.y*mix(.17, .62, smoothstep(0., .7, uG))*mix(1., smoothstep(.05, .6, r)*.45+.55, smoothstep(.5, 0., uG)), away = distance(iA.xyz, uEye); hgt *= smoothstep(.12, .55, distance(iA.xz, uEye.xz)+max(uEye.y-iA.y-1., 0.))*smoothstep(27., 22., r);
  float t = aV.y, gust = .5+.5*sin(uWind.w-dot(iA.xz, uWind.xy)*.22+own*.7); vec2 dir = vec2(cos(iB.x), sin(iB.x)), side = vec2(-dir.y, dir.x), out2 = iA.xz/max(r, .1); float push = low(r), wv = ringAt(r);
  vec2 bend = dir*(.22+.25*own)+uWind.xy*uWind.z*(.25+1.15*gust)+out2*(1.1*push+1.2*wv)+.06*vec2(sin(uT*1.9+own*40.), cos(uT*1.6+own*50.)); float l = length(bend); bend *= min(l, 1.25)/max(l, .01);
  float w = max(iB.z*(.35+1.3*hgt), away*.75/(uFoc*uPxH))*(1.-t*t); vec3 p = iA.xyz+vec3(bend.x*t*t*hgt+side.x*aV.x*w, hgt*t*(1.-.28*dot(bend, bend)*t), bend.y*t*t*hgt+side.y*aV.x*w);
  vec3 n = normalize(vec3(dir.x*.5-bend.x*.4, 1., dir.y*.5-bend.y*.4)), v = normalize(p-uEye); float sh = lit(iA.xyz+vec3(0, hgt*.6, 0)); vec3 al = mix(uGreen*.75, vec3(.105,.105,.034), iB.w*.55+.25*own)*(.30+.95*t);
  vec3 c = al*(uKeyC*sh*(.45*sat(dot(n, uKey))+.75*t*pow(max(dot(v, uKey), 0.), 3.)+.12)+uAmb*(.45+.7*t));
  vC = fogged(c, p); vD = away; gl_Position = proj(p); }`, HEAD + 'in vec3 vC; in float vD; out vec4 o; void main(){ o = vec4(vC, vD); }'];

export const LAND = [VS + 'in vec3 aP; out vec3 vP; void main(){ vP = aP; gl_Position = proj(aP); }', FS + `in vec3 vP; uniform vec3 uGreen;
void main(){ float d = distance(vP, uEye), r = length(vP.xz), fine = exp(-d*.10), a = f3(vP*.55), b = f3(vP*vec3(5.5)); vec3 n = normalize(vec3((f3(vP*2.6+vec3(.12,0,0))-f3(vP*2.6))*3.*fine, 1., (f3(vP*2.6+vec3(0,0,.12))-f3(vP*2.6))*3.*fine));
  vec3 al = mix(vec3(.024,.019,.013), uGreen*.50, smoothstep(.26, .50, a+.12*b)); al = mix(al, vec3(.075,.046,.022)*(.5+b), smoothstep(.56, .68, f3(vP*3.1+9.))*fine*.8); al *= .55+.9*b;
  float under = 1.-.45*smoothstep(uTall*.55, 0., r); vec3 c = al*(uKeyC*sat(dot(n, uKey))*soft(vP)+uAmb*under); o = vec4(fogged(c, vP), d); }`];

// ---------- the sky, seen between the crowns ----------
export const SKY = [HEAD + 'in vec2 p; void main(){ gl_Position = vec4(p, .99999, 1.); }', FS + `uniform vec2 uRes; uniform vec3 uTop, uLowC; uniform vec4 uSky; // stars, moon (0 the sun, 1 the moon), cloud
void main(){ vec2 q = (gl_FragCoord.xy-.5*uRes)/uRes.y; vec3 r = normalize(uFw*uFoc+uRt*q.x+uUp*q.y); float up = max(r.y, 0.), mu = dot(r, uKey);
  vec3 c = mix(uLowC, uTop, pow(sat(up*1.15), .55)); vec3 s = r*120., k = floor(s); float m = h12(k.xy+k.z*37.), st = step(.988, m), tw = .7+.3*sin(uT*(1.+3.*h11(m*977.))+m*400.); c += vec3(.75,.85,1.)*st*smoothstep(.42, .06, length(fract(s)-.5))*uSky.x*tw*(.3+1.8*pow(h11(m*333.), 5.))*smoothstep(.05, .35, up);
  float cl = smoothstep(.45, .75, f3(vec3(r.xz/(up+.22)*1.7+uT*.004, uT*.003))); c = mix(c, mix(uLowC*1.1, uTop, .35)+uKeyC*(.015+.12*pow(max(mu, 0.), 8.)), cl*uSky.z*smoothstep(.0, .2, up));
  c += uKeyC*(uSky.y*smoothstep(.99935, .99955, mu)*(2.2+1.2*n3(r*70.))+.14*pow(max(mu, 0.), 120.)+.05*pow(max(mu, 0.), 14.)); vec3 a = airOf(r); o = vec4(mix(c, a, exp(-up*3.4)), 90.); }`];

// ---------- light standing in the air: a quarter of the size, marched through the shadow map ----------
export const AIR = [FULL, FS + `uniform sampler2D uSrc; uniform vec2 uRes; uniform float uSteps, uHaze;
void main(){ vec2 uv = gl_FragCoord.xy/uRes, q = (uv-.5)*vec2(uAsp, 1.); vec3 r = normalize(uFw*uFoc+uRt*q.x+uUp*q.y); float far = min(texture(uSrc, uv).a, 34.), dt = far/uSteps, j = h12(gl_FragCoord.xy), s = 0.;
  for(float i = 0.; i < uSteps; i++){ vec3 p = uEye+r*(i+j)*dt; float den = (.35+.9*exp(-max(p.y, 0.)*.16))*(.45+1.1*n3(p*.32+vec3(uT*.10, uT*.02, 0.))); s += lit(p)*den; }
  float mu = max(dot(r, uKey), 0.); o = vec4(uKeyC*s*dt*uHaze*(.16+.9*pow(mu, 3.)+1.3*pow(mu, 14.)), far); }`];
export const OVER = [FULL, HEAD + 'uniform sampler2D uSrc, uFull; uniform vec2 uRes; out vec4 o; void main(){ vec2 uv = gl_FragCoord.xy/uRes, e = vec2(textureSize(uSrc, 0)); float d = min(texture(uFull, uv).a, 34.), w = 1e-4; ivec2 k = ivec2(uv*e); vec3 c = texture(uSrc, uv).rgb*w; for(int i = 0; i < 25; i++){ vec4 s = texelFetch(uSrc, clamp(k+ivec2(i%5, i/5)-2, ivec2(0), ivec2(e)-1), 0); float g = exp(-abs(s.a-d)*(2.5/(.3+.12*d)))*(i == 12 ? 1.5 : 1.); c += s.rgb*g; w += g; } o = vec4(c/w, 0.); }'];

// ---------- small things in the air. uKind: 0 fireflies, 1 leaves and petals coming down, 2 the few leaves a snare shakes loose ----------
export const MOTE = [VS + `in vec2 aV; in vec4 iA; uniform int uKind, uWho; uniform vec4 uHat; uniform vec3 uGreen; out vec2 vU; out vec4 vC; out vec3 vP;
void main(){ vec2 e = aV*2.-1.; vU = e; vec3 p; float s = .02; vC = vec4(0); vec3 X = uRt, Y = uUp; float W = max(uTall*.62, 1.);
  if(uKind == 0){ float a = iA.x*6.283, r = .5+sqrt(iA.y)*(W+3.5), own = iA.w, g = floor(own*4.); p = vec3(cos(a)*r, .25+iA.z*iA.z*max(uTall*.95, 1.4), sin(a)*r); p += vec3(sin(uT*.31+own*50.), .5*sin(uT*.43+own*70.), cos(uT*.27+own*90.))*min(.9, .15+uTall*.08); p.y += uHat.z*uTall*.25*iA.z;
    float hit = g == 0. ? uHat.x : g == 1. ? uHat.y : g == 2. ? uHat.w : max(uHat.x, uHat.y)*.5, blink = pow(.5+.5*sin(uT*(.6+own)+own*60.), 6.); float d = distance(p, uEye); s = max(.030*(1.+.9*hit), d*1.7/(uFoc*uPxH)); vC = vec4(mix(vec3(1.,.78,.25), uSap, .35)*(.12+.55*blink+3.4*hit), 0.)*smoothstep(.3, 1.2, d); s *= 2.6; }
  else if(uKind == 1){ float own = iA.w, sp = .55+.45*iA.z, top = uTall*(.45+.5*iA.x), t = uT*sp/9.+own*7., f = fract(t), k = floor(t); float a = h11(k+own*77.)*6.283, r = sqrt(h11(k*1.7+own*31.))*W*.95; p = vec3(cos(a)*r, top*(1.-f)+.03, sin(a)*r); float w = uT*(1.3+own)+own*40.; p += vec3(sin(w)*.35+uWind.x*uWind.z*3.*f, 0., cos(w*.83)*.35+uWind.y*uWind.z*3.*f); X = normalize(vec3(cos(w*1.4), .5*sin(w*1.9), sin(w*1.4))); Y = normalize(cross(X, vec3(sin(w), .9, .3)));
    bool petal = iA.y < uBloom/(uBloom+uFall+.01); s = (petal ? .045 : .075)*min(1., .25+uTall*.12); vC = vec4(petal ? mix(uBud, vec3(1), .45) : uGreen*1.4, 1.); s *= smoothstep(0., .06, f)*smoothstep(1., .97, f); if(own > max(uFall, .45*uBloom)) s = 0.; }
  else if(uKind == 2){ vec4 h = uHit[uWho]; float t = h.w, a = iA.x*6.283, u = iA.y*2.-1., own = iA.w; vec3 d = vec3(cos(a)*sqrt(1.-u*u), u, sin(a)*sqrt(1.-u*u)); float R = min(1., .25+uTall*.075); p = h.xyz+d*(.3+.9*iA.z)*R; p.y = max(p.y-t*t/(t+.8)*(.7+.6*own), .04); float w = t*(3.+3.*own)+own*40.; p += vec3(sin(w), 0, cos(w))*.16*min(t, 1.); X = normalize(vec3(cos(w*1.3), .5*sin(w*1.7), sin(w*1.3))); Y = normalize(cross(X, vec3(sin(w), .9, .3)));
    s = .085*R*smoothstep(0., .25, t)*smoothstep(4., 3.2, t); vC = vec4(mix(uGreen*1.5, mix(uBud, vec3(1), .3), step(own, uBloom*.6)), 1.); }
  vP = p; gl_Position = proj(p+X*e.x*s*(uKind == 1 || uKind == 2 ? .5 : 1.)+Y*e.y*s); if(s <= 0.) gl_Position = vec4(0, 0, -9, 1); }`,
FS + `in vec2 vU; in vec4 vC; in vec3 vP; uniform int uKind;
void main(){ float r = length(vU); if(uKind == 1 || uKind == 2){ if(abs(vU.x) > 1.-vU.y*vU.y) discard; vec3 L = uKeyC*lit(vP)*.55+uAmb; o = vec4(fogged(vC.rgb*L+vC.rgb*.02, vP), distance(vP, uEye)); return; }
  float k = uKind == 0 ? smoothstep(.32, .10, r)*1.6+.22*pow(max(1.-r, 0.), 2.5) : pow(max(1.-r, 0.), 2.2); o = vec4(vC.rgb*k, 0.); }`];

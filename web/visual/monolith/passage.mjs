// monolith's far end: the slab in deep space as a gate (GATE), and what is on the other side of it (PASSAGE, six
// systems, each its own program so a cut between them is free).
// GATE  uP: x velocity (0..1: the stars draw out into lines from the point ahead), y how hard the slab bends the
//           light that passes it, z 1 to hang moons near it (its size is then astronomical)
// PASSAGE  uP: x intensity (0..1.3), y phase (distance travelled: it only ever grows), z palette (0 white, 1 red,
//              2 violet, 3 cyan, 4 amber, 5 green; fractions blend), w variant (an integer: orientation, layout)
//   lines     walls of fine light running to a vanishing point, in parallax layers: slit-scan
//   frames    luminous rectangular membranes coming at the camera, each opening before it arrives
//   stars     a star field at speed: bunched ahead, blue ahead and red astern, rippled by passing masses
//   aerial    a low flight over terrain in colours no terrain has
//   fluid     vast slow clouds of lit matter, filaments, dark lanes with bright edges
//   halls     chambers repeating past sight, turning against each other, black slabs standing in them

export const GATE = `
vec3 nebula(vec3 rd){
  float a = fbm3(rd*2.2+vec3(3., 1., 7.), 5), b = fbm3(rd*4.5-vec3(2., 9., 4.), 4);
  return (vec3(.05, .09, .2)*smoothstep(.45, .85, a)+vec3(.16, .05, .09)*smoothstep(.55, .9, b)*smoothstep(.4, .7, a))*.5;
}
const vec3 BAND = vec3(.2588, .9330, .25); // the pole of the galaxy's plane
float sceneT(vec3 ro, vec3 rd){ // a moon nearer than the slab, and small against it: that is how big the slab is
  if(uP.z < .5 || uMono.w <= 0.) return 1e9;
  vec3 c = uMono.xyz+vec3(-3.4, 5.6, 6.5)*uMono.w, oc = ro-c; float r = .62*uMono.w, b = dot(oc, rd), h = b*b-dot(oc, oc)+r*r;
  return h > 0. && b < 0. ? -b-sqrt(h) : 1e9;
}
vec3 sky(vec3 rd0){
  vec3 f = normalize(uTa-uRo), rd = rd0;
  if(uMono.w > 0. && uP.y > 0.){ // light bent round the slab: directions near it are pushed outward
    vec3 c = normalize(uMono.xyz+vec3(0., 4.5*uMono.w, 0.)-uRo), perp = rd-c*dot(rd, c); float a = length(perp);
    float size = 5.*uMono.w/length(uMono.xyz+vec3(0., 4.5*uMono.w, 0.)-uRo);
    rd = normalize(rd-perp/max(a, 1e-4)*uP.y*size*size*.12/(a+size*.5));
  }
  vec3 col = vec3(0);
  for(int i = ZERO; i < 8; i++){ // at speed every star is a line from the point ahead
    float k = float(i)/7.; vec3 d = normalize(rd+(rd-f*dot(rd, f))*-k*uP.x*.5);
    col += starField(d, .09+.08*uP.x)*(i == 0 ? 1. : .35*uP.x);
  }
  col *= 1.+2.*uP.x;
  col += nebula(rd)*(1.-uP.x*.6);
  float lat = dot(rd, BAND), band = exp(-lat*lat*26.), dust = tfbm3(rd*5.+2., 5); // the galaxy edge on: a river of unresolved stars, lanes of dust across it
  col += (vec3(.17, .15, .14)*band*smoothstep(.62, .3, dust)+vec3(.3, .2, .12)*exp(-lat*lat*160.)*.5*smoothstep(.7, .35, dust)+starField(rd*1.7, .5)*band*.5)*(1.-uP.x*.5);
  if(uP.z > .5){
    vec4 m = moonIn(rd, normalize(vec3(.5, .16, -.85)), .11, vec3(.5, .47, .44), uSun), m2 = moonIn(rd, normalize(vec3(-.66, -.1, -.74)), .03, vec3(.6, .5, .4), uSun);
    col = mix(col, m.rgb, m.a); col = mix(col, m2.rgb, m2.a);
  }
  return col;
}
vec3 sceneShade(vec3 ro, vec3 rd, float t){
  if(t > 1e8) return sky(rd);
  vec3 c = uMono.xyz+vec3(-3.4, 5.6, 6.5)*uMono.w, n = normalize(ro+rd*t-c);
  float v = tfbm3(n*3.5+4., 5), cr = smoothstep(.55, .45, tfbm3(n*9., 3));
  return vec3(.42, .4, .38)*(.45+.8*v)*(1.-.35*cr)*(sat(dot(n, uSun)*1.2+.02)*2.2+.004);
}
vec3 fogged(vec3 c, vec3 ro, vec3 rd, float t){ return c; }
vec3 camFix(vec3 ro){ return ro; }
`;

const PRE = `
vec3 tone(float x){
  x = mod(x, 6.); float i = floor(x), f = smoothstep(0., 1., fract(x));
  vec3 a = i < .5 ? vec3(1.) : i < 1.5 ? vec3(1., .08, .04) : i < 2.5 ? vec3(.5, .15, 1.) : i < 3.5 ? vec3(.1, .85, 1.) : i < 4.5 ? vec3(1., .6, .1) : vec3(.15, 1., .35);
  vec3 b = i < .5 ? vec3(1., .08, .04) : i < 1.5 ? vec3(.5, .15, 1.) : i < 2.5 ? vec3(.1, .85, 1.) : i < 3.5 ? vec3(1., .6, .1) : i < 4.5 ? vec3(.15, 1., .35) : vec3(1.);
  return mix(a, b, f);
}
vec2 suv(){
  vec2 uv = (FRAG-.5*uRes)/uRes.y*(1.-.45*exp(-uSince*5.));
  uv += uP.x*(.022*sin(uv.yx*5.+uP.y*.9)+.012*sin(uv.yx*13.-uP.y*1.7)); // space itself is not holding still: it bends and rolls, more as it goes
  float r = length(uv); return uv*(1.+uP.x*.12*sin(r*9.-uP.y*2.2)); // rings of swelling going out from the middle
} // each system is entered: the frame is thrown wide and closes on the new one in a fifth of a second
vec3 fogged(vec3 c, vec3 ro, vec3 rd, float t){ return c; }
vec3 camFix(vec3 ro){ return ro; }
`;

const LINES = `
float sceneT(vec3 ro, vec3 rd){ return 1e9; }
vec3 wall(vec2 p, float side, float var){
  // p.y is the distance from the vanishing line; a wall is the plane it stands for
  float y = max(abs(p.y), 1e-3), z = .5/y, x = p.x*z;
  vec3 col = vec3(0);
  for(int l = ZERO; l < 3; l++){
    float fl = float(l), K = (34.+20.*var)*exp2(fl*1.2), id = floor(x*K+side*37.), fx = abs(fract(x*K)-.5);
    float run = vnoise(vec2(id*7.31+fl*3., z*(.6+.5*fl)+uP.y*(1.6+1.1*fl)*(.6+.8*hash11(id+fl))));
    float on = pow(run, 5.+2.*fl)*step(mix(.55, .22, uG), hash11(id*1.7+fl+side)); // few lines at first, far apart in the dark; then a wall of them
    vec3 c = tone(uP.z+hash11(id*.37+side)*1.3*step(.5, uP.x)+fl*.15);
    col += c*on*smoothstep(.45, .1, fx)*(3.5-fl)*smoothstep(0., .04, y)*exp(-z*.035);
  }
  return col*(.5+2.5*smoothstep(.0, .5, y)); // brighter as it passes
}
vec3 sceneShade(vec3 ro, vec3 rd, float t){
  vec2 uv = suv(); float v = mod(floor(uP.w), 5.);
  vec3 col = vec3(0);
  if(v > 3.5){ // radial: the lines are the wall of a shaft
    float a = atan(uv.y, uv.x)/6.2831853, r = length(uv);
    col = wall(vec2(a*2.2*(.5/max(r, 1e-3)), r), 0., 1.);
  } else {
    vec2 p = rot(v < .5 ? 0. : v < 1.5 ? 1.5708 : v < 2.5 ? .6 : -.45)*uv;
    float gap = .008+.05*(.5+.5*sin(uP.y*.23)); // the corridor breathes wider and narrower
    float s = sign(p.y); p.y = max(abs(p.y)-gap, 0.);
    col = wall(p, s, s > 0. ? 0. : mod(floor(uP.w/5.), 2.)); // every so often the two walls are not the same wall
  }
  col += tone(uP.z)*.05/(dot(uv, uv)*40.+.05)*uP.x; // where they all meet
  return col*uP.x*.8;
}
`;

const FRAMES = `
float sceneT(vec3 ro, vec3 rd){ return 1e9; }
float box2(vec2 p, vec2 b){ vec2 q = abs(p)-b; return length(max(q, 0.))+min(max(q.x, q.y), 0.); }
vec3 sceneShade(vec3 ro, vec3 rd, float t){
  vec2 uv = suv(); vec3 col = vec3(0); float v = floor(uP.w);
  for(int i = ZERO; i < 14; i++){
    float fi = float(i), z = fract(fi/14.-uP.y*.06), d = mix(14., .12, z*z); // far to near
    vec2 q = rot(fi*(.26+.2*mod(v, 3.))+z*1.2*sin(v))*uv*d;
    vec2 hole = vec2(1.25, .56)*(1.+3.5*smoothstep(.72, 1., z)); // it opens before it reaches the lens
    float dr = box2(q, hole), outer = box2(q, vec2(7.5, 4.2));
    float fade = smoothstep(0., .15, z)*smoothstep(1., .9, z);
    vec3 c = tone(uP.z+fi*.21);
    float edge = exp(-abs(dr)*40.)+.6*exp(-abs(outer)*30.)+.08*exp(-abs(dr)*3.);
    float skin = step(0., dr)*step(outer, 0.)*(.5+.5*sin(length(q)*22.-uP.y*3.+fi*2.))*(.5+.5*sin(q.x*9.+q.y*5.+fi)); // interference across the membrane
    col += c*(edge*.55+skin*.035)*fade*(.35+.65*z);
  }
  return col*uP.x;
}
`;

const STARS = `
float sceneT(vec3 ro, vec3 rd){ return 1e9; }
vec3 sceneShade(vec3 ro, vec3 rd0, float t){
  vec3 f = normalize(uTa-uRo); float beta = clamp(uP.x*.75, 0., .93);
  vec3 rd = rd0;
  for(int i = ZERO; i < 3; i++){ // masses going by: rings of bent light
    vec3 c = normalize(vec3(sin(float(i)*2.4+uP.y*.11), cos(float(i)*1.7+uP.y*.07)*.6, -1.));
    vec3 perp = rd-c*dot(rd, c); float a = length(perp);
    rd = normalize(rd-perp/max(a, 1e-4)*.012/(a+.04)+perp*.02*sin(a*60.-uP.y*4.)*exp(-a*6.));
  }
  float co = dot(rd, f), cs = (co-beta)/(1.-beta*co); // aberration: the whole sky crowds toward where you are going
  vec3 perp = normalize(rd-f*co+1e-6), src = f*cs+perp*sqrt(max(1.-cs*cs, 0.));
  float dop = sqrt(1.-beta*beta)/(1.-beta*co); // and shifts: blue ahead, red astern
  vec3 col = vec3(0);
  for(int i = ZERO; i < 6; i++){ vec3 d = normalize(src+(src-f*dot(src, f))*-float(i)*.03*uP.x); col += starField(d, .05)*(i == 0 ? 1. : .4); }
  vec3 tint = mix(vec3(1., .35, .2), vec3(.55, .75, 1.), smoothstep(.6, 1.6, dop));
  col = col*mix(vec3(1.), tint*1.4, sat(beta*1.3))*min(dop*dop, 4.)*.8;
  float a = fbm3(src*2.+3., 5);
  return col+tone(uP.z)*vec3(.5, .6, 1.)*.05*smoothstep(.45, .9, a);
}
`;

const AERIAL = `
float th(vec2 p){ float m = vnoise(p*.016); return pow(ridged(p*.045, 5), 1.6)*16.*(.3+m)+m*22.-9.; }
vec3 eye(){ return vec3(18.*sin(uP.y*.13), 15.+3.*sin(uP.y*.2), uP.y*9.); }
float sceneT(vec3 ro0, vec3 rd0){ return 1e9; }
vec3 sceneShade(vec3 ro0, vec3 rd0, float t0){
  vec2 uv = suv(); float v = floor(uP.w);
  vec3 ro = eye(); ro.y = max(ro.y, th(ro.xz)+8.); // never inside a mountain: that is a frame of nothing but haze
  vec3 fw = normalize(vec3(.25*cos(uP.y*.13), -.22, 1.)), rt = normalize(cross(fw, vec3(.12*sin(uP.y*.13), 1., 0.))), up = cross(rt, fw);
  vec3 rd = normalize(fw*1.15+rt*uv.x+up*uv.y), sun = normalize(vec3(.5, .22, .83));
  float t = .5, hit = 0., lo = 0.;
  for(int i = ZERO; i < 150; i++){
    vec3 p = ro+rd*t; float h = max(th(p.xz), -4.), d = p.y-h; // below -4 it is sea
    if(d < .002*t){ hit = 1.; break; }
    lo = t; t += d*.45+.006*t;
    if(t > 900.) break;
  }
  // three colours per variant, none of them a place: shadow, lit, sky
  vec3 A = tone(uP.z+2.), B = tone(uP.z), C = tone(uP.z+4.);
  vec3 skyc = mix(C*.9, A*.12, pow(max(rd.y, 0.), .5))+B*1.5*pow(max(dot(rd, sun), 0.), 30.)+vec3(3.)*smoothstep(.9965, .9975, dot(rd, sun));
  if(hit < .5) return skyc*uP.x*.6;
  vec3 p = ro+rd*t; float e = .02+.004*t, hs = 0.; vec3 n = vec3(0., 2.*e, 0.);
  for(int i = ZERO; i < 4; i++){ vec2 o = vec2(i == 0 ? 1. : i == 1 ? -1. : 0., i == 2 ? 1. : i == 3 ? -1. : 0.); float h = th(p.xz+o*e); n.xz -= o*h; hs += h; }
  float sea = step(hs*.25, -4.); n = normalize(mix(n, vec3(0., 1., 0.), sea));
  float nl = max(dot(n, sun), 0.), band = .5+.5*sin(p.y*1.3+vnoise(p.xz*.05)*6.);
  vec3 c = mix(A*.07, B, nl)*(.55+.45*band)+C*.35*pow(1.-max(dot(-rd, n), 0.), 3.);
  if(sea > .5){ vec3 r = reflect(rd, normalize(n+.03*vec3(sin(p.x*.9+uP.y), 0., sin(p.z*1.1)))); c = mix(A*.03, mix(C*.9, A*.12, pow(max(r.y, 0.), .5))+B*2.*pow(max(dot(r, sun), 0.), 60.), .7); }
  return mix(c, mix(C*.9, B*.5, .3)*.6, 1.-exp(-t*.0035))*uP.x*.7;
}
`;

const FLUID = `
float sceneT(vec3 ro, vec3 rd){ return 1e9; }
vec3 sceneShade(vec3 ro, vec3 rd, float t0){
  vec2 uv = suv(); float t = uP.y*.03, v = floor(uP.w);
  vec2 p = rot(v*1.1)*uv*(1.5+.5*sin(uP.y*.05+v))+vec2(v*3.7, 0.); // it draws in and lets go
  vec2 q = vec2(fbm(p+vec2(0., t), 5), fbm(p+vec2(5.2, 1.3-t), 5));
  vec2 r = vec2(fbm(p+3.6*q+vec2(1.7, 9.2)+t*.7, 5), fbm(p+3.6*q+vec2(8.3, 2.8)-t*.5, 5));
  float f = fbm(p+3.6*r, 6);
  vec3 A = tone(uP.z), B = tone(uP.z+1.6), C = tone(uP.z+3.3);
  vec3 col = mix(vec3(.004, .006, .015), A*.55, sat(f*f*3.2));
  col = mix(col, B*.7, sat(dot(q, q)*.9)*sat(f*2.));
  col = mix(col, C*.6, sat(r.x*r.x*1.4)*sat(f*1.5));
  float lane = smoothstep(.42, .3, f); // dark matter in front of it, lit along its edge
  col = col*(1.-.92*lane)+A*1.4*smoothstep(.05, 0., abs(f-.42))*.5;
  col += vec3(1.)*pow(sat(1.-abs(2.*fbm(p*1.7+2.5*r, 5)-1.)), 14.)*1.8*sat(f*2.); // filaments
  col += starField(rd, .3)*(1.-sat(f*2.5))*.8+B*.6*pow(vnoise(uv*uRes.y*.35+floor(uP.y*2.)), 22.); // what is behind, and dust catching the light
  col = pow(col, vec3(1.8)); // keep the dark dark
  return col*uP.x*.34;
}
`;

const HALLS = `
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p)-b; return length(max(q, 0.))+min(max(q.x, max(q.y, q.z)), 0.); }
float gSlab = 0.;
float map(vec3 p){
  float lay = floor(p.z/10.); p.xy = rot(lay*.35*step(.5, mod(floor(uP.w), 2.))+sin(lay*1.7+uP.y*.02)*.25)*p.xy; // each hall turns on its own
  vec3 c = vec3(10., 7., 10.), q = mod(p+c*.5, c)-c*.5, id = floor((p+c*.5)/c);
  float beams = min(min(sdBox(vec3(abs(q.x)-5., abs(q.y)-3.5, q.z), vec3(.22, .22, 9.)), sdBox(vec3(abs(q.x)-5., q.y, abs(q.z)-5.), vec3(.22, 9., .22))), sdBox(vec3(q.x, abs(q.y)-3.5, abs(q.z)-5.), vec3(9., .22, .22)));
  float slab = hash13(id) > .72 && abs(id.x)+abs(id.y) > .5 ? sdBox(q, vec3(.9, 2.02, .22)) : 1e9; // black forms standing in the light
  gSlab = step(slab, beams);
  return min(beams, slab);
}
float sceneT(vec3 ro0, vec3 rd0){ return 1e9; }
vec3 sceneShade(vec3 ro0, vec3 rd0, float t0){
  vec2 uv = rot(uP.y*.011)*suv();
  vec3 ro = vec3(0., 0., uP.y*2.2), rd = normalize(vec3(uv, 1.05));
  float t = 0., hit = 0., glow = 0.;
  for(int i = ZERO; i < 110; i++){
    float d = map(ro+rd*t);
    glow += exp(-d*7.)*.005*(1.-gSlab); // the beams light the air
    if(d < .002+.0008*t){ hit = 1.; break; }
    t += d*.9;
    if(t > 220.) break;
  }
  vec3 A = tone(uP.z), B = tone(uP.z+2.5);
  vec3 col = mix(A, B, .5+.5*sin(t*.045+uP.y*.05))*glow*exp(-t*.006);
  if(hit > .5 && gSlab < .5){
    vec3 p = ro+rd*t, n = vec3(0);
    for(int i = ZERO; i < 4; i++){ vec3 o = i == 0 ? vec3(1, -1, -1) : i == 1 ? vec3(-1, -1, 1) : i == 2 ? vec3(-1, 1, -1) : vec3(1, 1, 1); n += o*map(p+o*.004); }
    n = normalize(n);
    col += mix(A, B, .5+.5*sin(p.z*.045))*(.03+.5*pow(1.-max(dot(-rd, n), 0.), 3.))*exp(-t*.012);
  }
  return col*uP.x;
}
`;

export const PASSAGE = { lines: PRE + LINES, frames: PRE + FRAMES, stars: PRE + STARS, aerial: PRE + AERIAL, fluid: PRE + FLUID, halls: PRE + HALLS };

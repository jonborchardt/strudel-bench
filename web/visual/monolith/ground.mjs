// monolith's ground worlds: one heightfield marcher (GROUND) under a block per world (ENVS). A world supplies
//   SUNC, FAR, STEPK, MAXH, SHK, FOGD, GROUNDC    the sun's colour, how far and how carefully to march, shadow hardness, haze, the ground's mean colour
//   float terr(vec2)                               the ground the ray meets (may set gMat, a material mask)
//   float terrD(vec2)                              the same with the fine detail only the normal needs
//   vec3 skyBase(vec3) / sky(vec3)                 the air, and the air with the sun's disc and whatever hangs in it
//   vec3 albedo(vec3 p, vec3 n, float t)           the ground's colour
//   vec3 ambient(vec3 n)                           the light that is not the sun
//   vec3 extra(vec3 p, vec3 n, vec3 rd, float lit, vec3 al)   whatever else the surface gives back (a mirror, a glow)
//   vec3 fogCol(vec3 rd)
// The ground is at y = 0 under the slab in every world and low for a long way round it, so the camera of one world
// is the camera of the next: that is what makes a match cut exact.
// Compile time: each textual call of terr() costs about a second on D3D, so GROUND calls it from loops, once each.

/** What the ground worlds and the space scenes share: rocks, and the bodies that hang in a sky. */
export const BODIES = `
float gRock = 0.; // 1 where what was hit is a stone, not the ground
float gFrost = 0.;
float gEdge = 1e3; // how far a march may safely go before the stones must be asked again (the way out of the cell it is in)
float gFoot = 0.; // how much ground one pixel covers where it is being shaded: its width across the view, drawn out along it by how flat the lens looks over the ground. Detail finer than this is filtered away; sized by the width alone it boiled on every distant plain as the camera moved, like light on water
float gGraze = 1.; // how fast the ray was closing on the surface where it met it: near 0 skimming a plain, 1 and more meeting a wall
float gMat = 0., gT = 0.; // a material mask the ground leaves behind; the distance being shaded, for detail that must fade
/** Angular stones standing on ground of height h: one to a cell, a few random faces each, tilted, half buried. An empty
 * cell gives no stone (1e3); either way gEdge takes the way to the cell's edge and a little over, which is never inside a
 * neighbour's stone, so a march stepping by min(distance, gEdge) passes none, and a shadow is not darkened by an edge.
 * No early return and its numbers from the lattice by texel: both are for the D3D compiler, which was taking 40 s over it. */
float rockSD(vec3 p, float h, float cell, float k, float dens, float pw){
  vec2 q = p.xz/cell, c = floor(q), f = q-c;
  vec4 r = texelFetch(uNoise, ivec2(mod(c+k*17., 256.)), 0);
  float border = (.6-max(abs(f.x-.5), abs(f.y-.5)))*cell, s = cell*(.035+.165*pow(r.a, pw));
  vec2 cc = (c+.35+.3*r.xy)*cell;
  vec3 v = p-vec3(cc.x, h-s*.25, cc.y); v.xz = rot(r.x*6.28)*v.xz; v.xy = rot((r.y-.5)*.9)*v.xy;
  v /= s; v.y *= 1.2+.6*r.y;
  float d = length(v)-1.2; // the far corners knocked off
  for(int i = ZERO; i < 7; i++){ vec4 nn = texelFetch(uNoise, ivec2(mod(c*7.+k*31.+vec2(float(i)*13., float(i)*5.), 256.)), 0); d = max(d, dot(v, normalize(nn.xyz-.5))-(.62+.34*nn.a)); }
  gEdge = min(gEdge, p.y-h > cell*.3 ? 1e3 : border); // a ray well above the tallest stone a cell can hold strides on
  return r.b > dens ? 1e3 : d*s*.75;
}
/** A banded giant with rings seen from far off: centre direction c, angular radius R, ring axis rn. Alpha in w. */
vec4 giantIn(vec3 rd, vec3 c, float R, vec3 rn, vec3 ta, vec3 tb, vec3 sun){
  float D = 1./sin(R); vec3 C = c*D;
  float b = dot(rd, C), disc = b*b-(D*D-1.), ts = disc > 0. ? b-sqrt(disc) : 1e9;
  vec4 col = vec4(0);
  if(disc > 0.){
    vec3 n = rd*ts-C; float lat = dot(n, rn);
    float w = fbm3(n*3.+vec3(0., lat*4., 0.), 4), bands = vnoise(vec2(lat*11.+w*1.6, 2.5)), fine = vnoise(vec2(lat*47.+w*3., 7.));
    vec3 al = mix(ta, tb, smoothstep(.25, .75, bands))*(.8+.4*fine);
    vec3 e = normalize(cross(rn, vec3(.3, .1, 1.))); float st = length(n-normalize(rn*.42+e))*3.2; // one great storm
    al = mix(al, tb*1.25+.08, smoothstep(1., .5, st)*.7);
    float l = sat(dot(n, sun)*1.25+.06), sr = -dot(n, rn)/(dot(sun, rn)+1e-5); // the rings' shadow across it
    if(sr > 0.){ float rr = length(n+sun*sr); l *= 1.-.75*smoothstep(1.3, 1.4, rr)*smoothstep(2.3, 2.2, rr)*(.5+.5*vnoise(vec2(rr*30., 1.))); }
    float rim = 1.-sat(dot(-rd, n));
    col = vec4(al*l*(1.-.5*rim*rim)+ta*.25*pow(rim, 5.)*l, 1.);
  }
  float tr = dot(C, rn)/(dot(rd, rn)+1e-6);
  if(tr > 0. && tr < ts){
    vec3 q = rd*tr-C; float r = length(q);
    float dens = smoothstep(1.28, 1.34, r)*smoothstep(2.32, 2.24, r)*(.25+.75*vnoise(vec2(r*38., 3.)))*(.55+.45*vnoise(vec2(r*190., 9.)))*(1.-.85*smoothstep(.03, 0., abs(r-1.9))); // many bands, one gap
    float bq = dot(q, sun), sh = (bq < 0. && dot(q, q)-bq*bq < 1.) ? .04 : 1.; // the planet's shadow on them
    vec3 rc = mix(tb, vec3(.85, .8, .72), .6)*sh*(.5+.7*abs(dot(sun, rn)));
    col = vec4(mix(col.rgb, rc, dens), max(col.a, dens));
  }
  return col;
}
/** A small airless body: centre direction c, angular radius R. Alpha in w. */
vec4 moonIn(vec3 rd, vec3 c, float R, vec3 tint, vec3 sun){
  float d = dot(rd, c); if(d < cos(R*1.02)) return vec4(0);
  vec3 q = (rd-c*d)/sin(R); float r2 = dot(q, q); if(r2 >= 1.) return vec4(0);
  vec3 n = normalize(q+c*-sqrt(1.-r2));
  float v = fbm3(n*3.+c*9., 5);
  return vec4(tint*(.5+.9*v)*sat(dot(n, sun)*1.3+.02)*(1.-.3*r2), smoothstep(1., .96, r2));
}
`;

export const ENVS = {
  // ancient desert: a basin of ochre sediment with a dry riverbed through it, stones of every size, banded mesas beyond
  desert: `
#define ROCKS
#define ROCKTOP 4.
const vec3 SUNC = vec3(2.7, 2.05, 1.35), GROUNDC = vec3(.3, .19, .11);
const float FAR = 2400., STEPK = .42, MAXH = 130., SHK = 22., FOGD = .00042;
float wadi(vec2 p){ float c = p.x-34.-22.*sin(p.y*.012+1.)-9.*sin(p.y*.041); return smoothstep(14., 3., abs(c)); }
float relief(vec2 p){
  float r = length(p);
  float h = 2.2*(1.-exp(-r*r/3000.));
  h += (fbm(p*.009+3.1, 3)-.5)*14.*smoothstep(20., 170., r);
  h -= 1.7*wadi(p)*smoothstep(12., 30., r);
  float m = fbm(p*.0019+11., 4);
  float top = smoothstep(.47, .6, m)*78.+smoothstep(.36, .5, m)*16.;
  top += 2.4*sin(top*.55)*smoothstep(4., 20., top); // ledges
  return h+top*smoothstep(190., 520., r);
}
float terr(vec2 p){ gMat = 0.; return relief(p); }
float ROCKD(vec3 p){ return .04*tn3(p*4.)+.02*tn3(p*15.); } // weathered faces
float rocks(vec3 p, float h){ // angular blocks fallen from the mesas, scattered thin; a few great ones well out from the slab
  float r = length(p.xz), keep = smoothstep(4.5, 9., r)*smoothstep(170., 140., r), d = 1e3;
  for(int g = ZERO; g < 2; g++){ float b = float(g); d = min(d, rockSD(p+vec3(3.1, 0., 7.7)*b, h, mix(2.7, 14., b), 4.+5.*b, mix(.45, .3*smoothstep(30., 50., r), b)*keep, mix(6., 3.5, b))); }
  gEdge = mix(1e3, gEdge, step(r, 172.));
  return mix(1e3, d, step(r, 172.));
}
float terrD(vec2 p){
  float h = terr(p), wd = wadi(p), w = 1.-wd, fw = gFoot;
  vec4 d = detail(p*.23, fw*.23), e = detail(p*2.1+.4, fw*2.1);
  h += .016*(d.r-.5)+.02*smoothstep(.16, .04, d.b)*w+.014*(e.r-.5)+.01*smoothstep(.1, 0., e.b)+.004*(e.a-.5); // desert pavement: hard and nearly level, with cobbles, grit and pebbles on it. Broad soft lumps here read as water
  h -= .05*wd*smoothstep(.72, .9, d.g); // the riverbed's silt has dried and cracked
  return h;
}
vec3 skyBase(vec3 rd){
  float h = max(rd.y, 0.), mu = max(dot(rd, uSun), 0.), low = 1.-smoothstep(0., .5, uSun.y);
  vec3 zen = mix(vec3(.1, .27, .7), vec3(.07, .11, .32), low), hor = mix(vec3(.62, .66, .68), vec3(1., .47, .18), low);
  vec3 c = mix(hor, zen, pow(h, .5));
  c += mix(vec3(1., .85, .6), vec3(1.3, .5, .14), low)*(pow(mu, 8.)*.3+pow(mu, 80.)*.9);
  return c;
}
vec3 fogCol(vec3 rd){ float low = 1.-smoothstep(0., .5, uSun.y); return mix(vec3(.66, .62, .55), vec3(.86, .44, .2), low)*(.75+.7*pow(max(dot(rd, uSun), 0.), 4.)); }
vec3 sky(vec3 rd){
  vec3 c = skyBase(rd);
  float mu = max(dot(rd, uSun), 0.);
  float ci = fbm(rd.xz/(rd.y+.14)*vec2(1.1, 3.6)+vec2(uTime*.003, 0.), 5); // high cirrus, drifting
  c += vec3(.55, .5, .46)*smoothstep(.5, .82, ci)*smoothstep(0., .22, rd.y)*(.45+1.2*pow(mu, 3.));
  c += SUNC*14.*smoothstep(.99988, .99996, dot(rd, uSun));
  float az = atan(rd.x, rd.z); // the far ranges: profiles fixed by bearing, three depths into the haze
  for(int i = ZERO; i < 3; i++){
    float f = float(i), hgt = (.012+.022*f)*(.3+ridged(vec2(az*(6.-1.5*f)+f*13., f), 5));
    c = mix(c, mix(fogCol(rd), vec3(.3, .17, .1)*(.4+.8*uSun.y), .16+.2*f), smoothstep(hgt+.0012, hgt-.0012, rd.y));
  }
  return c;
}
vec3 albedo(vec3 p, vec3 n, float t){
  float v = fbm(p.xz*.3, 4), slope = 1.-n.y;
  float band = vnoise(vec2(p.y*.8+fbm(p.xz*.02, 3)*5., 3.));
  vec3 c = mix(vec3(.46, .25, .12), vec3(.62, .41, .22), v);
  c = mix(c, mix(vec3(.3, .13, .07), vec3(.7, .5, .32), band), smoothstep(.12, .4, slope)*smoothstep(6., 18., p.y)); // strata on the cliffs
  float fw = gFoot; vec4 d = detail(p.xz*.23, fw*.23), e = detail(p.xz*2.1+.4, fw*2.1);
  c *= .8+.4*d.r; c = mix(c, c*vec3(.62, .55, .5), smoothstep(.16, .04, d.b)*.7); // cobbles carry a darker varnish
  c = mix(c, vec3(.7, .58, .4), wadi(p.xz)*.55); // the riverbed's pale silt
  c *= 1.-.45*wadi(p.xz)*smoothstep(.72, .9, d.g); // and its cracks
  c *= .9+.2*e.a;
  if(gRock > .5) c = mix(vec3(.3, .17, .1), vec3(.14, .085, .06), tn3(p*1.1))*(.75+.5*tn3(p*8.)); // stones are darker than what they lie in, with paler breaks
  return c;
}
vec3 ambient(vec3 n){ return skyBase(vec3(0, 1, 0))*.26*(.5+.5*n.y)+GROUNDC*SUNC*.1*sat(uSun.y*2.+.2)*(1.-.5*n.y); }
vec3 extra(vec3 p, vec3 n, vec3 rd, float lit, vec3 al){ return vec3(0); }
`,

  // airless moon: powder and impact. Craters at every size (sharp young ones, worn old ones), angular blocks thrown
  // out of them and half buried, a black sky, no air at all between the lens and the far rim, the home world low
  moon: `
#define ROCKS
#define ROCKTOP 5.
const vec3 SUNC = vec3(4.2, 4.05, 3.8), GROUNDC = vec3(.11);
const float FAR = 3200., STEPK = .45, MAXH = 90., SHK = 90., FOGD = 0.;
const vec3 HOME = vec3(.3162, .1265, -.9402); // where the home world hangs: low, ahead and to the right of a camera looking down -z
/** One crater per cell: a bowl with a floor, a raised rim that falls away outside, fresh (sharp) or old (soft). */
float crater(vec2 p, float cell, float k, float dens){
  vec2 q = p/cell, c = floor(q), o = hash22(c+k);
  if(hash12(c+k+2.) > dens) return 0.;
  float rad = cell*(.07+.14*o.x*o.x), d = length(q-c-.3-.4*o)*cell/rad, age = hash12(c+k+5.); // small enough that rim and all stay inside the cell: a crater cut off at its cell's edge is a straight cliff
  float rim = mix(11., 4.5, age), lip = exp(-(d-1.)*(d-1.)*rim); // old rims are low and wide
  float bowl = (smoothstep(.25, 1., d)-1.)*step(d, 1.); // a floor, then the wall
  return rad*(.26*bowl*mix(1., .55, age)+.09*lip*mix(1., .5, age)*(.7+.6*tn(p*2.2/rad+k)));
}
float gEj = 0.; // how much bright ejecta lies here
float terr(vec2 p){
  float r = length(p);
  // the slab stands on the floor of a great crater: its wall is the far ground, terraced where it slumped
  float wall = smoothstep(190., 300., r), slump = .5+.5*sin(r*.11+3.*vnoise(p*.01));
  float h = 38.*wall*(1.-.12*slump*(1.-wall))*exp(-max(r-310., 0.)*.006)+(fbm(p*.004, 4)-.5)*34.*smoothstep(110., 400., r);
  h += (fbm(p*.02+5., 3)-.5)*2.4*smoothstep(15., 80., r); // the floor is not a table
  float ang = atan(p.y, p.x); // the wall is cut by chutes running down it and benches along it, and strewn with what fell
  if(wall > 0.) h += wall*(1.-wall*.6)*(ridged(vec2(ang*38., r*.035), 4)*5.5-1.5)+wall*tfbm(p*.11, 4)*3.2;
  float keep = smoothstep(9., 22., r);
  float c1 = 0., c2 = 0., c3 = 0.; // four sizes of crater from one call in a loop: each textual call of it is seconds of compile, times every place the ground is asked
  for(int g = (r < 150. ? ZERO : 2); g < 4; g++){
    float c = crater(p+(g == 0 ? 0. : g == 1 ? 13. : g == 2 ? 31. : -70.), g == 0 ? 7. : g == 1 ? 19. : g == 2 ? 55. : 190., g == 0 ? 0. : g == 1 ? 11. : g == 2 ? 3. : 7., g < 2 ? .6 : .7);
    if(g < 2) c1 += c; else if(g == 2) c2 = c; else c3 = c*smoothstep(60., 140., r);
  }
  gEj = sat((c1+c2*.5)*4.); gMat = 0.;
  return h+(c1+c2+c3)*keep+.5*(tn(p*.09)-.5)*keep;
}
float ROCKD(vec3 p){ return .05*tn3(p*5.)+.02*tn3(p*17.); } // a stone's own broken faces
float rocks(vec3 p, float h){
  float r = length(p.xz), keep = smoothstep(7., 13., r)*smoothstep(170., 140., r); // stones only where a lens can get near them: far off they are the texture's
  float d = 1e3;
  for(int g = ZERO; g < 2; g++){ float b = float(g); d = min(d, rockSD(p+vec3(5.3, 0., 2.9)*b, h, mix(3.1, 17., b), 2.+7.*b, mix(.5, .35, b)*keep, mix(5., 3., b))); } // scattered blocks, and a few great ones
  gEdge = mix(1e3, gEdge, step(r, 172.)); // past the stones a march strides freely
  return mix(1e3, d, step(r, 172.));
}
float terrD(vec2 p){
  float h = terr(p), w = gFoot;
  vec4 d = detail(p*.19, w*.19), e = detail(p*1.7+.37, w*1.7);
  h += .045*(d.r-.5)-.03*smoothstep(.2, .05, d.b)*smoothstep(.45, .6, d.g)+.012*(e.r-.5)+.012*smoothstep(.1, .0, e.b)*step(.55, e.g); // powder; small pits; grit; pebbles
  return h;
}
float gHome = 0.; // how much of this direction the home world covers: its night side hides the stars as surely as its day side
vec3 home(vec3 rd){ // the blue-white world it came from, part lit, its air a thin bright line
  float R = .078, d = dot(rd, HOME); gHome = 0.;
  if(d < cos(R*1.3)) return vec3(0);
  vec3 ex = normalize(cross(HOME, vec3(0, 1, 0))), ey = cross(ex, HOME);
  vec3 q = (rd-HOME*d)/sin(R); float r2 = dot(q, q), r = sqrt(r2);
  vec3 sunv = uSun;
  float lim = sat(dot(normalize(q), normalize(sunv-HOME*dot(sunv, HOME)))*.5+.6);
  float aa = pixAngle()/sin(R)*1.5, disc = smoothstep(1.+aa, 1.-aa, r); gHome = disc; // the limb, a pixel and a half soft
  vec3 col = vec3(.25, .5, 1.)*(.7*exp(-max(r-1., 0.)*90.)+.03*exp(-max(r-1., 0.)*20.))*lim*(1.-disc); // the air outside the limb
  if(r2 < 1.+2.*aa){ r2 = min(r2, .9999);
    vec3 n = normalize(q-HOME*sqrt(1.-r2)), sp = vec3(dot(q, ex), dot(q, ey), sqrt(1.-r2));
    vec3 w = sp*2.2+vec3(4., 1., 2.);
    float land = smoothstep(.5, .56, tfbm3(w*1.1, 6)), dry = tfbm3(w*3.+7., 4);
    vec3 cw = sp*3.+.9*vec3(tfbm3(sp*2.+2., 3), 0., tfbm3(sp*2.+9., 3)); cw.y *= 2.4;
    float cl = smoothstep(.36, .64, tfbm3(cw+vec3(uTime*.002, 0., 0.), 6)), fine = tfbm3(cw*4.+3., 4);
    cl = sat(cl*(.55+.9*fine)); // weather with structure in it: bands, fronts, clear air between
    float day = dot(n, sunv), l = smoothstep(-.12, .5, day), rim = pow(r2, 2.5);
    l *= l;
    vec3 al = mix(vec3(.006, .018, .05), mix(vec3(.035, .06, .025), vec3(.2, .15, .09), dry), land);
    al = mix(al, vec3(.62, .64, .68), cl);
    vec3 c = al*l*2.2+(1.-land)*(1.-cl)*vec3(1.)*pow(max(dot(reflect(rd, n), sunv), 0.), 40.)*l*.6;
    c = mix(c, vec3(.22, .4, .8)*l*1.1, rim*.7); // the air thickens to the limb
    c += vec3(1., .45, .2)*smoothstep(.1, 0., abs(day-.08))*.02*(1.-rim);
    col = mix(col, c, disc);
  }
  return col;
}
vec3 skyBase(vec3 rd){ return vec3(0); }
vec3 fogCol(vec3 rd){ return vec3(0); }
vec3 sky(vec3 rd){
  vec3 h = home(rd);
  return starField(rd, .035)*.25*(1.-gHome)+h+SUNC*30.*smoothstep(.99985, .99995, dot(rd, uSun))+SUNC*.03*pow(max(dot(rd, uSun), 0.), 300.);
}
vec3 albedo(vec3 p, vec3 n, float t){
  float w = gFoot; vec4 d = detail(p.xz*.19, w*.19), e = detail(p.xz*1.7+.37, w*1.7);
  float mare = fbm(p.xz*.006+5., 4);
  vec3 c = mix(vec3(.075, .073, .07), vec3(.17, .165, .155), smoothstep(.35, .65, mare)); // dark plains, paler uplands
  c *= .75+.5*d.r;
  c = mix(c, vec3(.3, .29, .27), gEj*.6+.25*smoothstep(.45, .8, 1.-n.y)); // what the impacts threw out is brighter; so are fresh slopes
  c *= .88+.24*e.a;
  if(gRock > .5) c = mix(vec3(.2, .195, .19), vec3(.1, .1, .105), tn3(p*1.3))*(.8+.4*tn3(p*9.)); // stone: darker faces, lighter breaks
  return c;
}
vec3 ambient(vec3 n){ return vec3(.01, .014, .024)*sat(dot(n, HOME)+.6)+GROUNDC*SUNC*.045*(1.-.55*n.y)*sat(uSun.y*4.); } // the home world's light, and what the lit ground throws back
vec3 extra(vec3 p, vec3 n, vec3 rd, float lit, vec3 al){ return al*SUNC*lit*.7*pow(sat(dot(-rd, uSun)), 5.); } // powder glares back toward the sun
`,

  // frozen moon: blue-white ice to the horizon, fractures, pressure ridges, a ringed giant filling the sky
  ice: `
#define ROCKS
#define ROCKTOP 4.
const vec3 SUNC = vec3(1.7, 1.8, 2.1), GROUNDC = vec3(.22, .3, .42);
const float FAR = 3000., STEPK = .45, MAXH = 90., SHK = 30., FOGD = .00022;
const vec3 GC = vec3(-.5038, .3023, -.8092), GN = vec3(.342, .9063, .2462);
float gPlate = 0.; // which sheet of ice this is, as a height: the sheets have ridden up over one another
float crack(vec2 p){
  vec2 w = p+3.*vec2(vnoise(p*.07), vnoise(p*.07+5.));
  float q = vnoise(w*.045)*7., f = fract(q); gPlate = floor(q);
  return max(smoothstep(.07, 0., min(f, 1.-f)), .6*smoothstep(.03, 0., abs(vnoise(w*.17+7.)-.5))); // the breaks between sheets, and the finer fractures across them
}
float ROCKD(vec3 p){ return .03*tn3(p*6.); }
float rocks(vec3 p, float h){ // slabs and shards of broken ice
  float r = length(p.xz), keep = smoothstep(6., 11., r)*smoothstep(170., 140., r), d = 1e3;
  for(int g = ZERO; g < 2; g++){ float b = float(g); d = min(d, rockSD(p+vec3(4.1, 0., 6.3)*b, h, mix(3.4, 15., b), 6.+3.*b, mix(.4, .3, b)*keep, mix(5., 3., b))); }
  gEdge = mix(1e3, gEdge, step(r, 172.));
  return mix(1e3, d, step(r, 172.));
}
float terr(vec2 p){
  float r = length(p);
  float h = (fbm(p*.005, 4)-.5)*30.*smoothstep(80., 400., r);
  h += pow(ridged(p*.011+2., 4), 3.)*30.*smoothstep(30., 150., r); // pressure ridges
  float ck = crack(p); gMat = ck;
  float far = smoothstep(4., 9., r);
  h += (gPlate-3.)*.28*far-ck*1.5*far;
  vec2 f = abs(rot(-uYaw)*p)-vec2(2., .5);
  h += 1.2*smoothstep(4.5, .3, length(max(f, 0.)))*(.35+vnoise(p*1.1)); // ice heaved up where the slab went in
  return h+.3*(vnoise(p*.21)-.5);
}
float terrD(vec2 p){
  float h = terr(p), m = gMat, fw = gFoot; vec4 d = detail(p*.17, fw*.17), e = detail(p*1.9+.3, fw*1.9);
  gMat = m;
  return h+.035*(d.r-.5)-.02*smoothstep(.8, .95, d.g)+.008*(e.r-.5)-.006*smoothstep(.85, 1., e.g); // wind-scour, hairline fractures
}
vec3 skyBase(vec3 rd){ return mix(vec3(.05, .09, .2), vec3(.004, .007, .02), pow(max(rd.y, 0.), .35)); }
vec3 fogCol(vec3 rd){ return vec3(.2, .28, .42)*(.7+pow(max(dot(rd, uSun), 0.), 6.)); }
vec3 sky(vec3 rd){
  vec4 g = giantIn(rd, GC, .46, GN, vec3(.62, .5, .36), vec3(.34, .25, .22), uSun);
  vec3 c = skyBase(rd)+starField(rd, .08)*.7;
  c = mix(c, g.rgb*1.4, g.a);
  return c+SUNC*40.*smoothstep(.999955, .99998, dot(rd, uSun))+SUNC*.5*pow(max(dot(rd, uSun), 0.), 900.);
}
vec3 albedo(vec3 p, vec3 n, float t){
  float fw = gFoot; vec4 d = detail(p.xz*.17, fw*.17);
  float frost = smoothstep(.5, .68, d.r+.5*(vnoise(p.xz*.03)-.3)); gFrost = frost; // broad windows of bare ice among the frost
  vec3 c = mix(vec3(.05, .13, .22), vec3(.8, .88, .96), frost); // clear ice is dark; where frost has settled it is white
  c = mix(c, vec3(.3, .62, .85), smoothstep(.3, .7, 1.-n.y)*.6); // the ridges' flanks are blue
  c = mix(c, vec3(.03, .2, .34), smoothstep(.8, .95, d.g)*.5); // hairlines
  if(gRock > .5) c = mix(vec3(.5, .75, .9), vec3(.85, .93, 1.), tn3(p*2.));
  return mix(c, vec3(.015, .09, .2), gMat);
}
vec3 ambient(vec3 n){ return vec3(.06, .08, .13)*(.5+.5*n.y)+vec3(.1, .08, .06)*sat(dot(n, GC)+.3); } // the giant lights the night side
vec3 extra(vec3 p, vec3 n, vec3 rd, float lit, vec3 al){
  float gloss = (1.-.75*gFrost)*(1.-gMat), F = .04+.96*pow(1.-sat(dot(-rd, n)), 5.);
  vec3 m = normalize(mix(n, vec3(0, 1, 0), .6)), r = reflect(rd, m); r.y = abs(r.y);
  return sky(r)*F*gloss*monoShadow(p, r, .012)+al*SUNC*.35*pow(sat(dot(rd, uSun)), 3.)*smoothstep(.2, .6, 1.-n.y)+vec3(.0, .05, .09)*gMat; // polished floes mirror the sky; thin ridges pass the light
}
`,

  // volcanic: black basalt, jagged ranges, fissures alight, ash in an orange dark
  lava: `
const vec3 SUNC = vec3(1.25, .45, .16), GROUNDC = vec3(.05, .03, .025);
const float FAR = 2200., STEPK = .38, MAXH = 260., SHK = 14., FOGD = .001;
float fiss(vec2 p){
  vec2 w = p+5.*vec2(vnoise(p*.05), vnoise(p*.05+5.));
  return smoothstep(.028, 0., abs(vnoise(w*.03)-.5))*smoothstep(.3, .55, vnoise(p*.007+2.)+.2);
}
float terr(vec2 p){
  float r = length(p);
  float h = pow(ridged(p*.0055+1., 5), 2.)*150.*smoothstep(110., 560., r);
  h += ridged(p*.045, 4)*4.5*smoothstep(11., 70., r)+.6*vnoise(p*.35)*smoothstep(6., 14., r); // clinker
  float f = fiss(p)*smoothstep(5., 10., r); gMat = f;
  return h-f*1.3;
}
float terrD(vec2 p){ return terr(p)+.12*ridged(p*.8, 3)+.03*vnoise(p*6.); }
vec3 skyBase(vec3 rd){
  float h = max(rd.y, 0.);
  vec3 c = mix(vec3(.5, .19, .06), vec3(.06, .028, .02), pow(h, .45));
  return c+vec3(1.2, .4, .1)*pow(max(dot(rd, uSun), 0.), 12.)*.5;
}
vec3 fogCol(vec3 rd){ return vec3(.42, .15, .05)*(.7+.9*pow(max(dot(rd, uSun), 0.), 3.)); }
vec3 sky(vec3 rd){
  vec3 c = skyBase(rd);
  vec2 q = rd.xz/(rd.y+.1);
  float cl = fbm(q*.9+vec2(uTime*.006, 0.), 5), slot = floor(uTime*2.5), on = step(.86, hash11(slot));
  vec2 fc = (hash22(vec2(slot, 3.))-.5)*5.;
  c = mix(c, vec3(.05, .025, .02), smoothstep(.42, .7, cl)*.8); // ash cloud
  c += vec3(1., .7, .55)*on*smoothstep(.4, .7, cl)*exp(-dot(q-fc, q-fc)*.9)*1.6*fract(uTime*2.5); // lit from inside, now and then
  c += vec3(2.4, .7, .2)*smoothstep(.9994, .9998, dot(rd, uSun)); // the sun, a dull coin
  float az = atan(rd.x, rd.z);
  for(int i = ZERO; i < 2; i++){
    float f = float(i), hgt = (.02+.035*f)*(.2+pow(ridged(vec2(az*(4.-f)+f*9., f), 5), 1.5));
    float lavaf = smoothstep(.007, 0., abs(vnoise(vec2(az*40.+f*5., rd.y*30.))-.5))*smoothstep(hgt, hgt*.3, rd.y)*smoothstep(.5, .8, vnoise(vec2(az*3.+f, 1.)));
    c = mix(c, mix(fogCol(rd), vec3(.03, .015, .012), .5+.25*f)+vec3(1.9, .32, .04)*lavaf*(.35+.3*f), smoothstep(hgt+.0015, hgt-.0015, rd.y));
  }
  return c;
}
vec3 albedo(vec3 p, vec3 n, float t){ return mix(vec3(.03, .029, .03), vec3(.12, .05, .03), fbm(p.xz*.15, 4))*(.7+.6*vnoise(p.xz*3.)); }
vec3 ambient(vec3 n){ return vec3(.2, .07, .025)*(.5+.5*n.y); }
vec3 extra(vec3 p, vec3 n, vec3 rd, float lit, vec3 al){
  float fl = .6+.6*vnoise(p.xz*.4-uTime*.06);
  return vec3(3.4, .75, .08)*pow(gMat, 2.5)*fl*3.+vec3(1.1, .25, .04)*pow(gMat, .6)*.12; // the melt, and its light on the lip
}
`,

  // ocean world: no land, a dark swell under an overcast, the slab standing in it
  ocean: `
const vec3 SUNC = vec3(1.25, 1.3, 1.35), GROUNDC = vec3(.03, .05, .07);
const float FAR = 3200., STEPK = .55, MAXH = 5., SHK = 8., FOGD = .0008;
float waves(vec2 p, int n){
  float h = 0., a = .5, f = .05; vec2 d = normalize(vec2(.8, .6));
  for(int i = ZERO; i < n; i++){
    float w = exp(sin(dot(p, d)*f+uTime*sqrt(f)*1.5+6.*hash11(float(i)))*1.4-1.4); // crests sharper than troughs
    h += a*w; p += d*w*a*.6; d = rot(1.9+.3*float(i))*d; f *= 1.62; a *= .63;
  }
  return h;
}
float foot(vec2 p){ vec2 f = abs(rot(-uYaw)*p)-vec2(2., .5); return length(max(f, 0.)); }
float terr(vec2 p){ float h = waves(p, 5)*5.-2.1; gMat = h; return h+.5*exp(-foot(p)*.7)*sin(uTime*1.3+foot(p)*1.5); }
float terrD(vec2 p){ float h = terr(p), m = gMat; h += waves(p*3.1+7., 6)*.5-.3; gMat = m; return h; }
vec3 skyBase(vec3 rd){
  float h = max(rd.y, 0.);
  vec3 c = mix(vec3(.3, .33, .37), vec3(.09, .11, .15), pow(h, .5));
  float open = smoothstep(.35, .7, vnoise(vec2(uTime*.05, 3.))); // the sun finds a gap, loses it
  return c+SUNC*(pow(max(dot(rd, uSun), 0.), 40.)*1.6+pow(max(dot(rd, uSun), 0.), 700.)*14.)*open;
}
vec3 fogCol(vec3 rd){ return vec3(.24, .27, .3); }
vec3 sky(vec3 rd){
  float cl = fbm(rd.xz/(rd.y+.09)*.8+vec2(uTime*.012, 0.), 5);
  return skyBase(rd)*(.25+1.5*cl*cl*2.);
}
vec3 albedo(vec3 p, vec3 n, float t){
  float crest = smoothstep(.9, 2.4, gMat)*smoothstep(.45, .7, vnoise(p.xz*.6+uTime*.1));
  float f = foot(p.xz), wash = smoothstep(2.4, .2, f)*(.4+.6*vnoise(p.xz*1.7+vec2(0., uTime*.8)))*step(.02, f);
  gMat = sat(max(crest*vnoise(p.xz*5.), wash));
  return mix(vec3(.004, .012, .02), vec3(.72, .76, .78), gMat); // foam
}
vec3 ambient(vec3 n){ return vec3(.22, .25, .28); }
vec3 extra(vec3 p, vec3 n, vec3 rd, float lit, vec3 al){
  float F = .02+.98*pow(1.-sat(dot(-rd, n)), 5.);
  vec3 r = reflect(rd, n); r.y = abs(r.y);
  return sky(r)*F*(1.-gMat)*monoShadow(p, r, .01)+vec3(.01, .05, .06)*sat(p.y*.5+.4)*(1.-gMat); // the sky, less where the slab stands in it; green in the lifted crests
}
`,

  // alien grassland: fine growth in emerald and violet, wind crossing it in waves, a low gold sun and two moons
  grass: `
const vec3 SUNC = vec3(2.8, 1.95, 1.), GROUNDC = vec3(.08, .15, .07);
const float FAR = 4200., STEPK = .42, MAXH = 100., SHK = 10., FOGD = .0006;
float wind(vec2 p){ return vnoise(vec2(p.x*.05-uTime*.42, p.y*.022+.4*sin(p.x*.011)))*.65+vnoise(vec2(p.x*.16-uTime*.9, p.y*.09))*.35; }
float terr(vec2 p){
  float r = length(p);
  float h = (fbm(p*.0055, 4)-.5)*46.*smoothstep(25., 220., r)+(fbm(p*.028, 3)-.5)*3.2*smoothstep(8., 45., r);
  float w = wind(p); gMat = w;
  return h+.7*smoothstep(3.5, 8., r)*(.45+.55*vnoise(p*.33))*(.72+.28*w);
}
float terrD(vec2 p){ float h = terr(p), m = gMat; float lod = 1./(1.+gT*.04); h += (.16*vnoise(p*11.)+.2*vnoise(vec2(p.x*.7+p.y*.3, p.y*7.-p.x*3.)))*lod; gMat = m; return h; } // the blades, as a nap combed one way
vec3 skyBase(vec3 rd){
  float h = max(rd.y, 0.), mu = max(dot(rd, uSun), 0.);
  vec3 c = mix(vec3(.9, .5, .2), vec3(.08, .14, .34), pow(h, .42));
  return c+vec3(1.3, .8, .3)*(pow(mu, 6.)*.45+pow(mu, 60.)*1.2);
}
vec3 fogCol(vec3 rd){ return vec3(.5, .33, .18)*(.7+.8*pow(max(dot(rd, uSun), 0.), 4.)); }
vec3 sky(vec3 rd){
  vec3 c = skyBase(rd);
  vec4 a = moonIn(rd, normalize(vec3(.55, .42, -.72)), .09, vec3(.9, .8, .75), uSun), b = moonIn(rd, normalize(vec3(.2, .26, -.94)), .028, vec3(.6, .75, .9), uSun);
  c = mix(c, c*.6+a.rgb*1.3, a.a); c = mix(c, c*.6+b.rgb*1.5, b.a); // seen through the air
  float ci = fbm(rd.xz/(rd.y+.12)*vec2(.9, 2.6)+vec2(uTime*.004, 0.), 5);
  c += vec3(1., .7, .45)*smoothstep(.5, .8, ci)*smoothstep(0., .2, rd.y)*(.35+pow(max(dot(rd, uSun), 0.), 3.));
  return c+SUNC*14.*smoothstep(.9998, .99992, dot(rd, uSun));
}
vec3 albedo(vec3 p, vec3 n, float t){
  vec3 c = mix(vec3(.02, .13, .055), vec3(.11, .04, .17), smoothstep(.42, .66, fbm(p.xz*.012+4., 4)));
  c = mix(c, vec3(.45, .4, .16), gMat*gMat*.5); // bent over, the pale undersides show
  return c*(.7+.6*vnoise(p.xz*2.));
}
vec3 ambient(vec3 n){ return skyBase(vec3(0, 1, 0))*.22*(.5+.5*n.y)+vec3(.05, .035, .012); }
vec3 extra(vec3 p, vec3 n, vec3 rd, float lit, vec3 al){ return al*SUNC*.4*pow(sat(dot(rd, uSun)), 3.)+SUNC*.06*pow(gMat, 5.)*lit; } // lit through from behind; a sheen on the gust
`,

  // gas giant: the slab hangs over the cloud tops, far too big, storms turning under it
  giant: `
const vec3 SUNC = vec3(2.5, 2.15, 1.7), GROUNDC = vec3(.4, .3, .22);
#define WRAP .8
const float K = 300., FAR = 900000., STEPK = .5, MAXH = -1200., SHK = 1.2, FOGD = .0000035; // the slab is 2700 tall here: as tall as a storm
vec2 flow(vec2 p){
  vec2 w = p*(.03/K)+vec2(uTime*.0015, 0.);
  vec2 d = w-vec2(.6, -.9); w = vec2(.6, -.9)+rot(2.6*exp(-dot(d, d)*5.)+uTime*.004)*d; // one great storm, turning
  return w+.3*vec2(fbm(w*2.+1., 3), fbm(w*2.+7., 3));
}
float terr(vec2 p){
  vec2 w = flow(p); float c = fbm(w*3., 5); gMat = c;
  return K*(-14.+9.*c*c*1.6+1.1*(1.-abs(2.*vnoise(p*.4/K)-1.))); // billows, not ridges
}
float terrD(vec2 p){ float h = terr(p), m = gMat; h += K*.35*fbm(p*1.6/K, 4); gMat = m; return h; }
vec3 skyBase(vec3 rd){
  float h = max(rd.y, 0.);
  return mix(vec3(.78, .56, .36), vec3(.015, .025, .07), pow(h, .3))+vec3(1., .7, .4)*pow(max(dot(rd, uSun), 0.), 10.)*.35;
}
vec3 fogCol(vec3 rd){ return vec3(.7, .5, .33)*(.75+.6*pow(max(dot(rd, uSun), 0.), 4.)); }
vec3 sky(vec3 rd){
  vec4 a = moonIn(rd, normalize(vec3(-.6, .34, -.73)), .05, vec3(.8, .75, .7), uSun);
  vec3 c = skyBase(rd)+starField(rd, .07)*smoothstep(.15, .6, rd.y)*.5;
  return mix(c, a.rgb*1.4, a.a)+SUNC*20.*smoothstep(.99992, .99997, dot(rd, uSun));
}
vec3 albedo(vec3 p, vec3 n, float t){
  vec2 w = flow(p.xz);
  vec3 c = mix(vec3(.82, .7, .55), vec3(.55, .26, .14), smoothstep(.3, .7, vnoise(vec2(w.y*9.+gMat*2.5, 1.))));
  return mix(c, vec3(.2, .17, .3), smoothstep(-7.*K, -13.*K, p.y)); // the deeper decks, where the gaps open
}
vec3 ambient(vec3 n){ return vec3(.5, .4, .34)*(.7+.3*n.y); }
vec3 extra(vec3 p, vec3 n, vec3 rd, float lit, vec3 al){
  vec2 c = floor(p.xz/(K*18.)); float slot = floor(uTime*3.), on = step(.9, hash13(vec3(c, slot)));
  vec2 d = (p.xz/(K*18.)-c-.5); // lightning under the tops, a cell at a time
  return vec3(.75, .85, 1.)*on*exp(-dot(d, d)*14.)*2.5*(1.-fract(uTime*3.))+al*SUNC*.25*pow(sat(dot(rd, uSun)), 2.);
}
`,
};

export const GROUND = `
#ifdef LITE // the same world, quick to build: no stones, no shadows but the slab's, no sky-occlusion. What is on screen while the full one compiles
#undef ROCKS
#endif
#ifndef WRAP
#define WRAP 0. // how far light wraps round a surface: 0 for rock, more for cloud
#endif
/** How far p is above everything: the ground at the marcher's own detail, and the stones standing on it. */
float above(vec3 p){
  float h = terr(p.xz), d = p.y-h;
#ifdef ROCKS
  gEdge = 1e3; gRock = 0.;
  if(d < ROCKTOP){ float r = rocks(p, h); gRock = step(r, d); d = min(d, r); } // no stone stands taller than this: above it they are not asked
#endif
  return d;
}
/** The pre-pass (uPre): the same march at a quarter of the lines, stopping as soon as anything comes inside the cone its
 * pixel and its neighbours cover, and giving the last distance known to be clear. The full pass starts each ray from the
 * nearest of the four pre-pass rays round it, or, where all four saw only sky, does not march at all. */
float sceneT(vec3 ro, vec3 rd){
  float t = .02, lo = 0., hi = -1., dlo = 0., dhi = 0.; gGraze = 1.; int nr = 0; bool skyOnly = false, left = false;
  if(uPre < .5){
    ivec2 sz = textureSize(uPrev, 0), b = ivec2(floor(gl_FragCoord.xy/uRes*vec2(sz)-.5)); float m = 1e9;
    for(int j = ZERO; j < 4; j++) m = min(m, texelFetch(uPrev, clamp(b+ivec2(j&1, j>>1), ivec2(0), sz-1), 0).r);
    skyOnly = m > 1e8; t = max(.02, m); lo = t;
  }
  // A hit is a crossing, never a near thing, and the least step is about a pixel or two of the ray's height over the ground.
  // Both matter only in motion: a march that calls close enough a hit, or strides over the top of a ridge, finds the
  // ground somewhere else each time its steps fall differently, and every edge and plain crawls like water as the lens moves.
  bool pre = uPre > .5; int N = pre ? 900 : 700+int(uQual)*250; float grow = pre ? .0004 : .006*exp2(-.75*uQual), cone = pre ? 2.*pixAngle() : 0., sk = STEPK;
  if(skyOnly) N = 0;
  for(int i = ZERO; i < N; i++){
    vec3 p = ro+rd*t; float d = above(p);
    if(hi < 0.){
      if(pre ? min(d, gEdge) < cone*t : d < 0.){ hi = t; dhi = d; gGraze = (dlo-dhi)/max(hi-lo, 1e-5); if(pre){ t = lo; break; } t = .5*(lo+hi); }
      else { lo = t; dlo = d; t += min(d, gEdge)*sk+grow*t;
        if(t > FAR || (p.y > MAXH && rd.y > 0.)){ left = true; break; } }
    } else { if(d < 0.){ hi = t; dhi = d; } else { lo = t; dlo = d; } t = .5*(lo+hi); if(++nr > 8) break; } // closing on the surface, so a steep rock has no rings
  }
  float T = hi > 0. || (!left && !skyOnly) ? t : 1e9; // out of steps without leaving the world: the ground is about here, not sky
  if(uPre > .5) return T;
#ifdef APES
  gApeT = apeT(ro, rd, T); if(gApeT < T) return gApeT;
#endif
  return T;
}
float terrShadow(vec3 p){
#ifdef LITE
  return 1.;
#endif
  float s = 1., t = .06*max(1., uMono.w*.2);
  int N = 44+int(uQual)*10; float g = .07-.01*uQual; // more and finer steps as quality rises; the reach is the same, so a far ridge shades the same ground at every setting
  for(int i = ZERO; i < N; i++){
    vec3 q = p+uSun*t; float d = above(q);
    s = min(s, SHK*d/t);
    if(s < .01 || q.y > MAXH) break;
    t += max(min(d, gEdge)*.7, .04+g*t);
  }
  return sat(s);
}
vec3 fogged(vec3 c, vec3 ro, vec3 rd, float t){
  if(FOGD <= 0.) return c;
  float f = 1.-exp(-t*FOGD*exp(-max(ro.y+rd.y*t*.5, 0.)*.006/max(1., uMono.w)));
  return mix(c, fogCol(rd), f);
}
/** The same surface with the fine detail only shading needs. */
float fine(vec3 p){
  float h = terrD(p.xz), d = p.y-h;
#ifdef ROCKS
  float r = rocks(p, h)-ROCKD(p); gRock = step(r, d); d = min(d, r);
#endif
  return d;
}
vec3 sceneShade(vec3 ro, vec3 rd, float t){
  if(t > 1e8) return sky(rd);
#ifdef APES
  if(t == gApeT) return fogged(apeShade(ro, rd, t), ro, rd, t);
#endif
  gT = t; gFoot = t*pixAngle()/clamp(gGraze, .06, 1.);
  vec3 p = ro+rd*t, n = vec3(0); float e = max(.004, min(gFoot*.7, t*.02)), rk = 0., occ = 0.; // the normal is taken across a pixel's own footprint
  // one loop asks the surface everything: four taps for the normal, then the point itself (its material), then three
  // further out along the normal for how much sky it can see
#ifdef LITE
  const int TAPS = 5;
#else
  const int TAPS = 8;
#endif
  for(int i = ZERO; i < TAPS; i++){
    vec3 o = i == 0 ? vec3(1, -1, -1) : i == 1 ? vec3(-1, -1, 1) : i == 2 ? vec3(-1, 1, -1) : i == 3 ? vec3(1, 1, 1) : vec3(0);
    if(i < 4){ n += o*fine(p+o*e); }
    else if(i == 4){ fine(p); rk = gRock; }
    else { float r = i == 5 ? .35 : i == 6 ? 1.6 : 7.; occ += sat(1.-fine(p+normalize(n)*r*max(1., uMono.w*.05))/(r*max(1., uMono.w*.05)))*(i == 5 ? .5 : .3); }
  }
  n = normalize(n); gRock = rk;
  vec3 al = albedo(p, n, t); float mat = gMat; // the shadow march below asks the ground again
  float nl = sat((dot(n, uSun)+WRAP)/(1.+WRAP)), sh = nl > 0. ? terrShadow(p+n*(.02+.0015*t))*monoShadow(p+n*.02, uSun, .005) : 0.;
#ifdef APES
  if(sh > 0. && length(p.xz) < 80.) sh *= apeShadow(p+vec3(0., .04, 0.), uSun);
#endif
  float ao = (1.-.85*sat(occ))*(uMono.w > 0. ? .25+.75*smoothstep(0., 1.8*uMono.w, monoFoot(p)+max(p.y-uMono.y, 0.)) : 1.); // the hollows, and the contact under the slab
  gMat = mat; gRock = rk;
  vec3 c = al*(SUNC*nl*sh+ambient(n)*ao)+extra(p, n, rd, nl*sh, al);
  return fogged(c, ro, rd, t);
}
vec3 camFix(vec3 ro){ ro.y = max(ro.y, terr(ro.xz)+.25); return ro; }
`;

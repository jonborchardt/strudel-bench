// monolith's sensor: an optical instrument set in a matte black panel: a machined retaining ring, stepped barrels going
// down into a dark cavity, an iris, a glass front element that mirrors the room, and a red source at the bottom whose
// light is what you see on everything inside. It does not look about and it does not pulse. The film cuts to it for a
// second at a time; it has no scene of its own to explore.
//   uP: x the source's brightness (about 1), y the iris opening (.2 .. .8), z how far the inner element has racked
//       (focus), w what the glass mirrors (0 strip lights, 1 a turning wheel: the station outside)

export const EYE = `
float sdCyl(vec3 p, float r, float h){ vec2 d = abs(vec2(length(p.xy), p.z))-vec2(r, h); return min(max(d.x, d.y), 0.)+length(max(d, 0.)); }
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p)-b; return length(max(q, 0.))+min(max(q.x, max(q.y, q.z)), 0.); }
float annulus(vec3 p, float rm, float hw, float zc, float hz){ vec2 d = abs(vec2(length(p.xy)-rm, p.z-zc))-vec2(hw, hz); return min(max(d.x, d.y), 0.)+length(max(d, 0.)); }
vec2 U(vec2 a, float d, float m){ return d < a.x ? vec2(d, m) : a; }
vec3 polarRep(vec3 p, float n, float R){ float seg = 6.2831853/n, a = mod(atan(p.y, p.x)+seg*.5, seg)-seg*.5, r = length(p.xy); return vec3(r*cos(a)-R, r*sin(a), p.z); }
const vec3 CORE = vec3(0., 0., -1.62);
/** 1 the matte panel, 2 the brushed plate, 3 turned metal, 4 the black barrel, 5 iris blades, 6 screws. */
vec2 map(vec3 p){
  vec2 d = vec2(1e9, 0.);
  d = U(d, max(p.z, -sdCyl(p-vec3(0, 0, -.6), 1., 1.1)), 4.);                       // the wall, bored out
  d = U(d, max(sdBox(p-vec3(0, 0, .0), vec3(40., 40., .001)), -sdBox(p, vec3(1.95, 3.05, 1.))), 1.);
  d = U(d, max(sdBox(p-vec3(0, 0, .03), vec3(1.95, 3.05, .03))-.01, -sdCyl(p, 1.02, 1.)), 2.); // the plate it is mounted in
  d = U(d, annulus(p, 1.17, .17, .1, .1)-.012, 3.);                                  // the retaining ring
  d = U(d, annulus(p, 1.4, .012, .065, .01), 4.);                                    // a gasket line round it
  d = U(d, annulus(p, .9, .1, -.26, .05), 3.);                                       // barrels, stepping down
  d = U(d, annulus(p, .74, .08, -.62-uP.z, .06), 3.);
  d = U(d, annulus(p, .56, .1, -1.02, .04), 4.);
  d = U(d, annulus(p, (1.+uP.y*.62)*.5, (1.-uP.y*.62)*.5, -.44, .008), 5.);          // the iris
  vec3 s = vec3(abs(p.x)-1.6, abs(p.y)-2.7, p.z-.07);
  d = U(d, sdCyl(s, .085, .025)-.006, 6.);
  vec3 s2 = polarRep(p, 6., 1.17); d = U(d, sdCyl(s2-vec3(0, 0, .2), .028, .012), 6.); // six small heads on the ring
  return d;
}
/** What the glass and the metal mirror: a dark room with two strips of cold light and a band of window, or a wheel turning. */
vec3 room(vec3 r){
  vec3 c = vec3(.004, .005, .007);
  if(r.z > 0.){
    vec2 q = r.xy/(r.z+.15);
    c += vec3(.75, .85, 1.)*.9*smoothstep(.08, .03, abs(abs(q.x)-.85))*smoothstep(1.5, .9, abs(q.y))*(1.-uP.w);
    c += vec3(.5, .62, .9)*.25*smoothstep(.2, .05, abs(q.y-1.25))*smoothstep(1.4, .6, abs(q.x));
    float a = atan(q.y-.25, q.x-.35)+uTime*.07, rr = length(q-vec2(.35, .25)); // the station's ring, seen in the glass
    float wheel = smoothstep(.05, .02, abs(rr-.55))+smoothstep(.02, .008, abs(sin(a*3.))*rr)*step(rr, .55)+smoothstep(.07, .05, rr);
    c += vec3(.9, .92, 1.)*wheel*.3*uP.w;
  }
  return c;
}
float sceneT(vec3 ro, vec3 rd){
  float t = 0.;
  for(int i = ZERO; i < 110; i++){
    float d = map(ro+rd*t).x;
    if(d < .0004*t+.0002) return t;
    t += d*.9;
    if(t > 200.) break;
  }
  return 1e9;
}
vec3 fogged(vec3 c, vec3 ro, vec3 rd, float t){ return c; }
vec3 sceneShade(vec3 ro, vec3 rd, float t){
  vec3 col = vec3(0);
  if(t < 1e8){
    vec3 p = ro+rd*t, n = vec3(0); float e = .0008+.0004*t;
    for(int i = ZERO; i < 4; i++){ vec3 o = i == 0 ? vec3(1, -1, -1) : i == 1 ? vec3(-1, -1, 1) : i == 2 ? vec3(-1, 1, -1) : vec3(1, 1, 1); n += o*map(p+o*e).x; }
    n = normalize(n);
    float m = map(p).y, r = length(p.xy), ang = atan(p.y, p.x);
    float ao = 1.; for(int i = ZERO; i < 4; i++){ float hh = .03+.07*float(i); ao -= (hh-map(p+n*hh).x)*.9/float(i+1); }
    ao = sat(ao);
    vec3 al = m == 1. ? vec3(.006) : m == 2. ? vec3(.014, .0145, .016) : m == 3. ? vec3(.11, .115, .125) : m == 4. ? vec3(.004) : m == 5. ? vec3(.012, .012, .014) : vec3(.08);
    float rough = m == 1. ? .9 : m == 2. ? .45 : m == 3. ? .22 : m == 5. ? .35 : .6;
    if(m == 1.){ vec2 g = abs(fract(p.xy/vec2(5.2, 7.)+.5)-.5); al *= 1.-.7*smoothstep(.492, .5, max(g.x, g.y)); al *= .8+.4*vnoise(p.xy*60.); } // panel seams, a fine tooth
    if(m == 2.) al *= .7+.6*vnoise(vec2(p.x*3., p.y*260.)); // brushed along its length
    float turned = m == 3. || m == 6. ? .55+.9*vnoise(vec2(r*520., 1.))*vnoise(vec2(r*90., 4.)) : 1.; // the lathe's rings
    if(m == 6.){ vec3 s = vec3(abs(p.x)-1.6, abs(p.y)-2.7, 0.); al *= 1.-.85*smoothstep(.014, .008, abs(s.x*.7+s.y*.7))*step(length(s.xy), .07); } // a slot
    // the key light: one soft source up and to the left of the lens; turned metal answers it in two fans
    vec3 L = normalize(vec3(-.5, .65, .6)), h = normalize(L-rd);
    float nl = max(dot(n, L), 0.), nh = max(dot(n, h), 0.);
    float aniso = m == 3. ? pow(abs(cos(ang-2.2)), 26.)*4.*step(.5, n.z)+.15 : 1.;
    vec3 c = al*(nl*.9+.05)*ao+vec3(1.)*pow(nh, 2./(rough*rough))*(m == 3. ? .5 : m == 1. ? .0 : m == 2. ? .03 : .12)*aniso*turned*ao;
    c += room(reflect(rd, n))*(m == 3. ? .3 : m == 2. ? .03 : m == 5. ? .08 : .004)*turned*ao;
    // the source lights everything below the glass: red, falling off, strongest on what faces it
    vec3 toC = CORE-p; float dc = length(toC);
    c += vec3(1., .02, .006)*uP.x*(al*2.+.006)*max(dot(n, toC/dc), 0.)/(dc*dc+.25)*step(p.z, .02)*step(CORE.z+.1, p.z)*(m == 3. ? 2.*turned : 1.);
    col = c;
  }
  // the source itself: light from deep in the instrument, seen through the iris
  if(rd.z < 0.){
    float tz = (CORE.z-ro.z)/rd.z; vec3 q = ro+rd*tz-CORE; float rr = length(q.xy);
    float ti = (-.44-ro.z)/rd.z, ri = length((ro+rd*ti).xy), open = smoothstep(uP.y*.62+.02, uP.y*.62-.03, ri); // only what passes the iris
    float tm = (0.-ro.z)/rd.z, rm = length((ro+rd*tm).xy), inlens = smoothstep(1.02, .98, rm);
    if(tz < t+.3) col += uP.x*open*inlens*(vec3(1., .5, .25)*1.6*exp(-rr*rr*700.)+vec3(1., .014, .004)*(.7*exp(-rr*rr*60.)+.16*exp(-rr*rr*9.)+.03*exp(-rr*2.5)));
    col += vec3(1., .02, .006)*uP.x*inlens*.02*exp(-rm*2.); // what scatters in the glass
    // the inner elements' rims catch it: thin red arcs at their own depths
    for(int i = ZERO; i < 3; i++){
      float zi = i == 0 ? -.2 : i == 1 ? -.55-uP.z : -.95, Ri = i == 0 ? .82 : i == 1 ? .68 : .47;
      float tr = (zi-ro.z)/rd.z; vec3 pr = ro+rd*tr; float d = abs(length(pr.xy)-Ri);
      if(tr < t) col += vec3(1., .05, .02)*uP.x*smoothstep(.012, 0., d)*(.15+.85*pow(sat(dot(normalize(pr.xy), normalize(vec2(-.5, .65)))), 3.))*.25*inlens;
    }
    // the front element: a shallow dome of glass that mirrors the room
    vec3 sc = vec3(0., 0., -1.75); float sr = 2.02; vec3 oc = ro-sc; float b = dot(oc, rd), hh = b*b-dot(oc, oc)+sr*sr;
    if(hh > 0.){
      float tg = -b-sqrt(hh); vec3 pg = ro+rd*tg;
      if(tg > 0. && tg < t && length(pg.xy) < 1.0 && pg.z > 0.){
        vec3 ng = normalize(pg-sc); float F = .04+.96*pow(1.-max(dot(-rd, ng), 0.), 5.);
        col = col*(1.-F)*vec3(.93, .95, .97)+room(reflect(rd, ng))*F*1.4+vec3(.02, .022, .03)*pow(1.-max(dot(-rd, ng), 0.), 2.);
      }
    }
  }
  return col;
}
vec3 camFix(vec3 ro){ return ro; }
`;

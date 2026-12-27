// monolith's orbital scenes: a planet seen from low orbit (PLANET) and a station built as a distance field
// (STATION). The station turns about z: two habitat rings at their own rates on spokes, a stepped spine, a docking
// block that does not turn, solar wings, radiators, a truss with a dish, and one small ship coming in on the axis.
// Its fine detail (panel seams, tone from panel to panel, windows, lamps) is in the shading, not the field.
// uP: x the planet's kind (0 blue, 1 amber, 2 violet), y how far out of the planet's shadow (0..1), z the ship's
// distance down the axis, w 1 for a ringed giant behind instead of a planet below.

export const PLANET = `
/** A world with air, from orbit: centre pc, radius pr. Alpha in w (it hides the stars). */
vec4 planetIn(vec3 ro, vec3 rd, vec3 pc, float pr, vec3 sun, float kind){
  vec3 oc = ro-pc; float b = dot(oc, rd), c = dot(oc, oc)-pr*pr, h = b*b-c;
  vec3 atm = kind < .5 ? vec3(.28, .52, 1.) : kind < 1.5 ? vec3(1., .58, .24) : vec3(.6, .4, 1.);
  vec4 col = vec4(0);
  if(b < 0.){ // the air outside the limb
    float dm = sqrt(max(dot(oc, oc)-b*b, 0.)), halo = exp(-max(dm-pr, 0.)/(pr*.011));
    col = vec4(atm*halo*sat(dot(normalize(oc-rd*b), sun)*2.5+.35)*.7, halo*.7);
  }
  if(h > 0. && b < 0.){
    float t = -b-sqrt(h); vec3 n = normalize(oc+rd*t);
    float day = dot(n, sun), l = smoothstep(-.1, .28, day), rim = 1.-max(dot(n, -rd), 0.);
    vec3 w = n*3.+kind*7.;
    float land = smoothstep(.5, .56, fbm3(w*1.3, 6)), tex = fbm3(w*5., 4);
    vec3 sea = kind < .5 ? vec3(.012, .05, .17) : kind < 1.5 ? vec3(.28, .15, .07) : vec3(.09, .05, .18);
    vec3 gnd = kind < .5 ? mix(vec3(.08, .17, .05), vec3(.42, .32, .2), tex) : kind < 1.5 ? mix(vec3(.55, .3, .13), vec3(.8, .62, .42), tex) : mix(vec3(.3, .2, .5), vec3(.7, .6, .8), tex);
    vec3 al = mix(sea, gnd, land);
    vec3 cw = n*4.+.7*vec3(fbm3(n*2.5+2., 3), 0., fbm3(n*2.5+9., 3)); cw.y *= 2.2; // weather, drawn out along the latitudes
    float cl = smoothstep(.46, .72, fbm3(cw+vec3(uTime*.002, 0., 0.), 6)), sh = smoothstep(.46, .72, fbm3(cw+sun*.05+vec3(uTime*.002, 0., 0.), 4));
    al = mix(al*(1.-.5*sh), vec3(.92), cl); // cloud, and its shadow on the ground beside it
    vec3 cc = al*l*vec3(1.6, 1.52, 1.4)+(1.-land)*(1.-cl)*pow(max(dot(reflect(rd, n), sun), 0.), 50.)*l*1.5;
    cc = mix(cc, atm*l*1.3, pow(rim, 2.4)*.9); // the air thickens toward the limb
    cc += vec3(1., .38, .12)*smoothstep(.22, 0., abs(day))*.14*(1.-rim*rim); // the terminator's last light
    if(kind < .5) cc += vec3(1., .72, .38)*step(.62, fbm3(n*16., 3))*step(.7, hash13(floor(n*110.)))*land*(1.-cl)*smoothstep(.03, -.14, day)*.9; // cities on the night side
    col = vec4(cc, 1.);
  }
  return col;
}
`;

export const STATION = `
const vec3 SUNC = vec3(3.2, 3.1, 2.9);
const vec3 PC = vec3(120., -690., -260.); const float PR = 640.;
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p)-b; return length(max(q, 0.))+min(max(q.x, max(q.y, q.z)), 0.); }
float sdCyl(vec3 p, float r, float h){ vec2 d = abs(vec2(length(p.xy), p.z))-vec2(r, h); return min(max(d.x, d.y), 0.)+length(max(d, 0.)); }
float ringSD(vec3 p, float R, float w, float h){ vec2 d = abs(vec2(length(p.xy)-R, p.z))-vec2(h, w); return length(max(d, 0.))+min(max(d.x, d.y), 0.)-.05; }
vec3 polar(vec3 p, float n){ float seg = 6.2831853/n, a = mod(atan(p.y, p.x)+seg*.5, seg)-seg*.5, r = length(p.xy); return vec3(r*cos(a), r*sin(a), p.z); }
vec3 gL = vec3(0); // the hit point in the frame of the part that was hit, so its panels turn with it
vec2 U(vec2 a, float d, float m, vec3 l){ if(d < a.x){ gL = l; return vec2(d, m); } return a; }
/** Distance and material: 1 white ceramic, 2 brushed metal, 3 habitat hull (windows), 4 charcoal, 5 solar cells, 6 radiator, 7 foil. */
vec2 map(vec3 p){
  vec2 d = vec2(1e9, 0.);
  float zr = .55+.16*step(.5, fract(p.z*.31+.2))+.3*smoothstep(1.6, .6, abs(p.z-.5));
  d = U(d, sdCyl(p, zr, 9.6)*.8, 1., p);
  d = U(d, sdCyl(p-vec3(0, 0, -6.6), .95, .7), 7., p);
  vec3 a = p-vec3(0, 0, -2.); a.xy = rot(uTime*.07)*a.xy; // the great ring
  d = U(d, sdCyl(a, 1.6, .95), 2., a);
  d = U(d, ringSD(a, 10., .95, .55), 3., a);
  vec3 as = polar(a, 4.); d = U(d, length(vec3(as.x-clamp(as.x, 1.5, 9.5), as.y, as.z))-.2, 1., a);
  vec3 am = polar(a, 12.); d = U(d, sdBox(am-vec3(10.75, 0, 0), vec3(.22, .95, .6))-.03, 2., a);
  vec3 at = polar(vec3(rot(.7854)*a.xy, a.z), 4.); d = U(d, max(abs(at.y)-.05, max(abs(at.z)-.05, abs(at.x-6.)-3.6)), 4., a); // stays
  vec3 b = p-vec3(0, 0, 3.4); b.xy = rot(-uTime*.11)*b.xy; // the smaller, the other way
  d = U(d, sdCyl(b, 1.25, .7), 2., b);
  d = U(d, ringSD(b, 6.4, .62, .4), 3., b);
  vec3 bs = polar(b, 6.); d = U(d, length(vec3(bs.x-clamp(bs.x, 1.2, 6.1), bs.y, bs.z))-.13, 1., b);
  vec3 k = p-vec3(0, 0, 10.6); // the docking block: it does not turn
  d = U(d, sdBox(k, vec3(1.3, .9, 1.1))-.05, 2., k);
  d = U(d, sdBox(k-vec3(1.75, .5, -.2), vec3(.75, .5, .85))-.03, 4., k);
  d = U(d, sdBox(k-vec3(-1.5, -.6, .3), vec3(.5, .35, .6))-.03, 7., k);
  d = U(d, sdCyl(k-vec3(0, 0, 1.5), .5, .5), 1., k);
  d = U(d, max(sdCyl(k-vec3(0, 0, 2.05), .62, .08), -sdCyl(k-vec3(0, 0, 2.1), .4, .2)), 4., k);
  vec3 w = p-vec3(0, 0, -8.6); w.x = abs(w.x);
  d = U(d, sdBox(w-vec3(6.2, 0, 0), vec3(4.2, .03, 1.7)), 5., w);
  d = U(d, sdBox(w-vec3(1.4, 0, 0), vec3(1., .06, .06)), 4., w);
  vec3 r = p-vec3(0, 0, -5.); r.y = abs(r.y);
  d = U(d, sdBox(r-vec3(0, 2.6, 0), vec3(.03, 1.7, 1.2)), 6., r);
  vec3 t = p-vec3(0, 0, -11.8); float rz = mod(t.z, .8)-.4, inb = max(max(abs(t.x), abs(t.y))-.55, abs(t.z)-2.2); // the truss
  d = U(d, max(min(length(abs(t.xy)-.5)-.04, min(length(vec2(abs(t.x)-.5, rz)), length(vec2(abs(t.y)-.5, rz)))-.03), inb), 4., t);
  vec3 h = p-vec3(0, 1.5, -13.2); h.yz = rot(.5)*h.yz;
  d = U(d, max(abs(length(h-vec3(0, 0, 1.))-1.3)-.02, h.z+.05), 1., h); // the dish
  d = U(d, length(vec3(h.xy, h.z-clamp(h.z, -.3, .9)))-.03, 4., h);
  vec3 s = p-vec3(.0, .0, uP.z); // the ship: a blunt cone, an engine bell
  d = U(d, max(length(s.xy)-.1-.16*smoothstep(.5, -.4, s.z), abs(s.z)-.45), 1., s);
  d = U(d, sdBox(vec3(abs(s.x)-.42, s.y, s.z-.1), vec3(.22, .012, .13)), 5., s);
  return d;
}
vec3 sky(vec3 rd){
  vec3 c = starField(rd, .04)*.6;
  vec4 p = uP.w < .5 ? planetIn(uRo, rd, PC, PR, uSun, uP.x) : giantIn(rd, normalize(vec3(-.5, -.25, -.83)), .62, normalize(vec3(.25, .95, .2)), vec3(.7, .56, .4), vec3(.4, .28, .24), uSun);
  if(uP.w > .5){ vec4 m = moonIn(rd, normalize(vec3(.62, .12, -.77)), .04, vec3(.75, .72, .7), uSun); p = mix(p, vec4(m.rgb, 1.), m.a*(1.-p.a)); p.rgb *= 1.5; }
  c = mix(c, p.rgb, p.a);
  return c+SUNC*40.*smoothstep(.99993, .99998, dot(rd, uSun))+SUNC*.6*pow(max(dot(rd, uSun), 0.), 1500.);
}
float sceneT(vec3 ro, vec3 rd){
  float b = dot(ro, rd), c = dot(ro, ro)-17.*17.; if(c > 0. && (b > 0. || b*b < c)) return 1e9; // outside the sphere that holds it
  float t = c > 0. ? max(-b-sqrt(b*b-c), 0.) : 0.;
  int N = 100+int(uQual)*30;
  for(int i = ZERO; i < N; i++){
    float d = map(ro+rd*t).x;
    if(d < (.0008-.00015*uQual)*t+.0004) return t;
    t += d*.85;
    if(t > 400.) break;
  }
  return 1e9;
}
vec3 fogged(vec3 c, vec3 ro, vec3 rd, float t){ return c; }
vec3 sceneShade(vec3 ro, vec3 rd, float t){
  vec3 col = sky(rd);
  // lamps: red and green at the wing tips, white on the dock, slow blink
  for(int i = ZERO; i < 4; i++){
    vec3 L = i == 0 ? vec3(10.4, 0, -8.6) : i == 1 ? vec3(-10.4, 0, -8.6) : i == 2 ? vec3(0, .95, 11.7) : vec3(0, 1.9, -14.4);
    vec3 lc = i == 0 ? vec3(1., .1, .05) : i == 1 ? vec3(.1, 1., .2) : vec3(1.);
    float tl = dot(L-ro, rd), dd = length(L-ro-rd*tl), on = i < 2 ? 1. : step(.85, fract(uTime*.5+float(i)*.3));
    if(tl > 0. && tl < t) col += lc*on*(.000004/(dd*dd/tl/tl+.000001));
  }
  if(t > 1e8) return col;
  vec3 p = ro+rd*t, n = vec3(0); float e = .0015+.0006*t, mm = 0.;
  for(int i = ZERO; i < 5; i++){ vec3 o = i == 0 ? vec3(1, -1, -1) : i == 1 ? vec3(-1, -1, 1) : i == 2 ? vec3(-1, 1, -1) : i == 3 ? vec3(1, 1, 1) : vec3(0); vec2 h = map(p+o*e); n += o*h.x; mm = h.y; } // the last tap is the point itself: its material, and gL
  n = normalize(n);
  vec3 l = gL; float m = mm;
  // panels: seams where the surface crosses a grid in the part's own frame, and a tone per panel
  vec3 q = l*(m == 5. ? vec3(2.4, 1., 5.) : m == 3. ? vec3(1.3) : vec3(2.1)), cell = floor(q), f = abs(fract(q)-.5);
  float seam = max(max(smoothstep(.465, .5, f.x)*(1.-abs(n.x)), smoothstep(.465, .5, f.y)*(1.-abs(n.y))), smoothstep(.465, .5, f.z)*(1.-abs(n.z)));
  float tone = hash13(cell+m*3.), fine = vnoise3(l*23.);
  vec3 al = m == 1. ? vec3(.74, .73, .7) : m == 2. ? vec3(.42, .43, .45) : m == 3. ? vec3(.68, .68, .66) : m == 4. ? vec3(.05, .052, .058) : m == 5. ? vec3(.015, .025, .07) : m == 6. ? vec3(.8, .8, .82) : vec3(.6, .42, .14);
  al *= (.82+.3*tone)*(.92+.16*fine)*(1.-.75*seam);
  al *= 1.-.35*smoothstep(.55, .8, vnoise3(l*1.7+5.))*step(m, 3.5); // grime where the machinery is worked
  float rough = m == 2. ? .25 : m == 5. ? .08 : m == 7. ? .18 : .6;
  // light: the sun (hard, with the station's own shadow), the planet's glow from below, almost nothing else
  float nl = max(dot(n, uSun), 0.), sh = 1.;
  if(nl > 0.){ float ts = .03; for(int i = ZERO; i < 48; i++){ float d = map(p+n*.01+uSun*ts).x; sh = min(sh, 30.*d/ts); ts += clamp(d, .03, 1.5); if(sh < .02 || ts > 32.) break; } sh = sat(sh); }
  float ao = 1.; for(int i = ZERO; i < 4; i++){ float hh = .06+.14*float(i); ao -= (hh-map(p+n*hh).x)*.5/float(i+1); }
  ao = sat(ao);
  vec3 pdir = uP.w < .5 ? normalize(PC-p) : normalize(vec3(-.5, -.25, -.83));
  vec3 pcol = (uP.w > .5 ? vec3(.6, .45, .3) : uP.x < .5 ? vec3(.3, .5, .9) : uP.x < 1.5 ? vec3(.9, .55, .25) : vec3(.55, .4, .9))*sat(dot(pdir, uSun)+.6);
  vec3 hv = normalize(uSun-rd); float sp = pow(max(dot(n, hv), 0.), 2./(rough*rough))*(.04+.6*(1.-rough))*(m == 5. || m == 2. || m == 7. ? 3. : .5);
  vec3 c = al*(SUNC*nl*sh*uP.y+pcol*.5*sat(dot(n, pdir)*.6+.4)*ao+vec3(.004))+SUNC*sp*nl*sh*uP.y*(m == 7. ? vec3(1., .75, .35) : vec3(1.));
  c += sky(reflect(rd, n))*(m == 5. ? .25 : m == 2. ? .06 : 0.)*ao; // the cells and the bare metal carry the planet
  if(m == 3.){ // windows: small, warm, most of them dark
    vec2 wq = vec2(atan(l.y, l.x)*length(l.xy)*2.6, l.z*4.2), wc = floor(wq), wf = abs(fract(wq)-.5);
    c += vec3(1.6, 1.25, .8)*step(.6, hash12(wc+3.))*step(wf.x, .16)*step(wf.y, .22)*step(abs(n.z), .5)*step(length(l.xy), 20.)*smoothstep(0., .05, length(l.xy)-(length(l.xy) > 8. ? 10.4 : 6.7));
  }
  return c;
}
vec3 camFix(vec3 ro){ return ro; }
`;

// monolith's renderer: one WebGL2 context on an OffscreenCanvas of its own. A frame is three steps:
//   the scene    a fullscreen fragment shader (one program per scene) into a half-float target: linear light in rgb,
//                the distance to what was hit in alpha
//   the lens     bright parts taken down to a quarter and an eighth and blurred (bloom: light that is really there
//                spreading in the optics, never a glow added to a dim thing), and a depth of field from the alpha
//   the print    exposure, the film curve, the 2.39:1 frame, grain, fades
// Every step is a pure function of the uniforms it is handed, so a frame is a function of the world's state: a seek,
// an export and a live play agree. Scenes read two textures made here once: uNoise, a 256 lattice of random values
// (value noise by one bilinear fetch; G is R shifted by (37, 239), so a 3D noise is one fetch too), and uTex, a
// tileable 512 map baked on the GPU with mips: R fbm, G ridges, B cells (pebbles, cracks), A grain.
// No OffscreenCanvas or no WebGL2 (Node, an old browser): createGL returns null and the world paints its plain 2D
// picture. No float targets: the scene prints itself (uDirect) and there is no lens.
const VERT = '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
const HEAD = '#version 300 es\nprecision highp float;\nout vec4 o;\nuniform vec2 uRes;\n';

const BAKE = HEAD + `
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q, q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float pn(vec2 p, float per){ vec2 i = floor(p), f = fract(p), u = f*f*(3.-2.*f);
  return mix(mix(h12(mod(i, per)), h12(mod(i+vec2(1,0), per)), u.x), mix(h12(mod(i+vec2(0,1), per)), h12(mod(i+vec2(1,1), per)), u.x), u.y); }
float cell(vec2 p, float per){ vec2 i = floor(p); float d = 9.;
  for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){ vec2 c = i+vec2(x, y); d = min(d, length(c+h22(mod(c, per))-p)); }
  return d; }
void main(){
  vec2 uv = gl_FragCoord.xy/uRes; float a = .5, f = 0., r = 0., per = 8.;
  for(int i = 0; i < 6; i++){ float n = pn(uv*per+float(i)*7.3, per); f += a*n; float v = 1.-abs(2.*n-1.); r += a*v*v; a *= .5; per *= 2.; }
  float c = min(cell(uv*24., 24.), cell(uv*61.+3., 61.)*.6+.12*pn(uv*128., 128.));
  float g = .5*pn(uv*256., 256.)+.5*h12(floor(gl_FragCoord.xy));
  o = vec4(f, r, clamp(c, 0., 1.), g);
}`;
export const DOWN = HEAD + `uniform sampler2D uSrc; uniform float uThresh;
void main(){ vec2 px = 1./vec2(textureSize(uSrc, 0)), uv = gl_FragCoord.xy/uRes; vec3 c = vec3(0);
  for(int i = 0; i < 4; i++){ vec2 d = vec2(i == 0 || i == 2 ? -1. : 1., i < 2 ? -1. : 1.); vec3 s = min(texture(uSrc, uv+d*px).rgb, vec3(60.)); c += s; }
  c *= .25; float l = max(c.r, max(c.g, c.b)); o = vec4(c*max(l-uThresh, 0.)/max(l, 1e-4), 1.); }`;
export const BLUR = HEAD + `uniform sampler2D uSrc; uniform vec2 uDir;
void main(){ vec2 uv = gl_FragCoord.xy/uRes; vec3 c = texture(uSrc, uv).rgb*.227;
  c += (texture(uSrc, uv+uDir*1.385).rgb+texture(uSrc, uv-uDir*1.385).rgb)*.316;
  c += (texture(uSrc, uv+uDir*3.231).rgb+texture(uSrc, uv-uDir*3.231).rgb)*.07;
  o = vec4(c, 1.); }`;
// antialiasing: where a pixel has an edge in it (it differs from a neighbour in brightness as printed, or one is the slab)...
const EDGES = HEAD + `uniform sampler2D uSrc;
float v(ivec2 p){ vec4 s = texelFetch(uSrc, clamp(p, ivec2(0), ivec2(uRes)-1), 0); float l = dot(max(s.rgb, 0.), vec3(.3, .59, .11)); return sqrt(l/(1.+l)); }
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); float lo = 9., hi = 0.;
  for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){ float a = v(p+ivec2(x, y)); lo = min(lo, a); hi = max(hi, a); }
  if(hi-lo < .07) discard; o = vec4(0); }`; // what is left marks the stencil: a scene is then not run at all where there is no edge (a discard in the scene itself still pays for the whole march)
// ...more samples are taken across it, and this puts them together with the first
const RESOLVE = HEAD + `uniform sampler2D uSrc, uAcc;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec4 s = texelFetch(uSrc, p, 0), a = texelFetch(uAcc, p, 0); vec3 c = max(s.rgb, 0.);
  if(a.a > .5){ c = (c/(1.+max(c.r, max(c.g, c.b)))+a.rgb)/(1.+a.a); c /= max(1.-max(c.r, max(c.g, c.b)), 1e-3); }
  o = vec4(c, s.a); }`;
/** Where in the pixel extra sample i lies, from its middle: a low-discrepancy scatter, the same every frame. */
const jitter = (i) => [((i * 0.7548776662) % 1) - 0.5, ((i * 0.5698402910) % 1) - 0.5];
const PRINT = HEAD + `uniform sampler2D uScene, uBloomA, uBloomB;
uniform float uTime, uExpo, uFade, uFlash, uBars, uFocus, uAperture, uBloom, uSatur;
float h13(vec3 q){ q = fract(q*.1031); q += dot(q, q.zyx+31.32); return fract((q.x+q.y)*q.z); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
float coc(float t){ return min(abs(1./uFocus-1./max(t, 1e-3))*uAperture*uRes.y, .012*uRes.y); } // the blur circle of a thing at t, in pixels
void main(){
  vec2 uv = gl_FragCoord.xy/uRes, q = (gl_FragCoord.xy-.5*uRes)/uRes.y;
  if(abs(q.y) > .5*uRes.x/uRes.y/2.39 && uBars > .5){ o = vec4(0, 0, 0, 1); return; }
  vec4 s = texture(uScene, uv); vec3 col = s.rgb;
  if(s.a < 0.){ o = vec4(mix(pow(aces(col*uExpo), vec3(1./2.2)), vec3(1), uFlash)*uFade, 1.); return; } // the slab: no bloom falls on it, no grain, no blur: black is black
  if(uAperture > 0.){ // depth of field: gather over this pixel's own circle; a sharp thing in front does not smear back
    float r = coc(s.a);
    if(r > .6){ vec3 acc = col; float w = 1.;
      for(int i = 0; i < 24; i++){ float a = float(i)*2.39996, rr = sqrt((float(i)+.5)/24.)*r; vec4 t = texture(uScene, uv+vec2(cos(a), sin(a))*rr/uRes);
        float ta = abs(t.a), k = ta >= s.a-.02*s.a || coc(ta) >= rr ? 1. : 0.; acc += min(t.rgb, vec3(30.))*k; w += k; }
      col = acc/w; }
  }
  col += (texture(uBloomA, uv).rgb*.55+texture(uBloomB, uv).rgb*.45)*uBloom;
  col = aces(col*uExpo);
  col = pow(col, vec3(1./2.2));
  float l = dot(col, vec3(.3, .59, .11)); col = mix(vec3(l), col, uSatur);
  col *= 1.-.2*dot(q, q);
  col += (h13(vec3(gl_FragCoord.xy, floor(uTime*24.)))-.5)*.022*(1.-.6*l); // grain, at film's rate, more of it in the dark
  o = vec4(mix(col, vec3(1), uFlash)*uFade, 1.);
}`;

export function createGL() {
  if (typeof OffscreenCanvas === 'undefined') return null;
  let canvas, gl;
  try { canvas = new OffscreenCanvas(2, 2); gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch { return null; }
  if (!gl) return null;
  const par = gl.getExtension('KHR_parallel_shader_compile'); // with it, compile and link run off-thread and 'done' can be asked without waiting
  const hdr = !!gl.getExtension('EXT_color_buffer_float');
  const vs = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(vs, VERT); gl.compileShader(vs);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const progs = new Map();
  const build = (src) => {
    const fs = gl.createShader(gl.FRAGMENT_SHADER), prog = gl.createProgram();
    gl.shaderSource(fs, src); gl.compileShader(fs);
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog);
    return { prog, fs, ok: undefined, loc: new Map() };
  };
  const ready = (P, name) => {
    if (P.ok === undefined) { P.ok = !!gl.getProgramParameter(P.prog, gl.LINK_STATUS); if (!P.ok) console.error(`[monolith] ${name}: ${gl.getShaderInfoLog(P.fs) || gl.getProgramInfoLog(P.prog)}`); }
    return P.ok;
  };
  const set = (P, uniforms) => {
    for (const k in uniforms) {
      let l = P.loc.get(k);
      if (l === undefined) { l = gl.getUniformLocation(P.prog, k); P.loc.set(k, l); }
      if (l === null) continue;
      const v = uniforms[k];
      if (typeof v === 'number') gl.uniform1f(l, v);
      else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
      else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
      else if (v.length === 4) gl.uniform4f(l, v[0], v[1], v[2], v[3]);
      else gl.uniform4fv(l, v);
    }
  };
  const tex = (unit, P, name, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); let l = P.loc.get(name); if (l === undefined) { l = gl.getUniformLocation(P.prog, name); P.loc.set(name, l); } if (l !== null) gl.uniform1i(l, unit); };
  const quad = () => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const target = (w, h, float) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, float ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };
  const into = (T) => { gl.bindFramebuffer(gl.FRAMEBUFFER, T ? T.f : null); gl.viewport(0, 0, T ? T.w : canvas.width, T ? T.h : canvas.height); };

  // the lattice: random bytes from an integer hash, so every machine has the same one
  const N = 256, data = new Uint8Array(N * N * 4), rnd = (x, y, k) => { let h = Math.imul(x * 374761393 + y * 668265263 + k * 362437, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) & 255; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; data[o] = rnd(x, y, 0); data[o + 1] = rnd((x + 37) % N, (y + 239) % N, 0); data[o + 2] = rnd(x, y, 1); data[o + 3] = rnd(x, y, 2); }
  const noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, noise); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  // the detail map: baked once, here
  const detail = target(512, 512, false), bake = build(BAKE);
  if (ready(bake, 'bake')) { into(detail); gl.useProgram(bake.prog); set(bake, { uRes: [512, 512] }); quad(); }
  gl.bindTexture(gl.TEXTURE_2D, detail.t); gl.generateMipmap(gl.TEXTURE_2D);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const lens = hdr ? { down: build(DOWN), blur: build(BLUR), print: build(PRINT), edges: build(EDGES), resolve: build(RESOLVE) } : null;
  let stencil = null, T = null; // the frame's targets, remade when the size changes

  return {
    canvas, hdr,
    get lost() { return gl.isContextLost(); },
    has: (name) => progs.has(name),
    /** Start compiling a scene; nothing blocks until it is first drawn. */
    start(name, src) { if (!progs.has(name)) progs.set(name, build(src)); },
    /** How many scenes are still building. */
    get building() { let n = 0; for (const [name] of progs) if (!this.done(name)) n++; return n; },
    /** Whether a scene has finished building (without the extension: only once it has been drawn, which waits). */
    done: (name) => { const P = progs.get(name); return !!P && (P.ok !== undefined || !par || !!gl.getProgramParameter(P.prog, par.COMPLETION_STATUS_KHR)); },
    /**
     * Draw scene `name` at w x h. `uniforms`: a number, or an array of 2, 3 or 4; a longer array is a vec4[].
     * `shot`: what the lens and the print take: uExpo, uFade, uFlash, uBars, uFocus, uAperture, uBloom, uSatur.
     * False when the program did not build.
     */
    render(name, w, h, uniforms, shot) {
      const P = progs.get(name);
      if (!P || !ready(P, name)) return false;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      if (lens && (!T || T.scene.w !== w || T.scene.h !== h)) {
        if (T) for (const x of Object.values(T)) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); }
        const q = (d) => [Math.max(2, w >> d), Math.max(2, h >> d)];
        T = { pre: target(...q(2), true), scene: target(w, h, true), acc: target(w, h, true), fin: target(w, h, true), a0: target(...q(2), true), a1: target(...q(2), true), b0: target(...q(3), true), b1: target(...q(3), true) };
        if (stencil) gl.deleteRenderbuffer(stencil);
        stencil = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, stencil); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.acc.f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, stencil);
      }
      const direct = !lens || !Object.entries(lens).every(([k, x]) => ready(x, k));
      gl.useProgram(P.prog); set(P, uniforms); tex(0, P, 'uNoise', noise); tex(1, P, 'uTex', detail.t);
      const pre = !direct && shot.pre; // a scene that marches a long way first finds out, at a quarter of the lines, about how far
      if(pre){ into(T.pre); tex(2, P, 'uPrev', noise); set(P, { uRes: [T.pre.w, T.pre.h], uPre: 1, uDirect: 0, uEdge: 0, uJit: [0, 0] }); quad(); }
      into(direct ? null : T.scene);
      set(P, { uRes: [w, h], uPre: 0, uEdge: 0, uJit: [0, 0], uDirect: direct ? 1 : 0, ...(direct ? shot : {}) });
      if(pre) tex(2, P, 'uPrev', T.pre.t);
      quad();
      if (direct) return true;
      const pass = (prog, dst, src, u) => { into(dst); gl.useProgram(prog.prog); set(prog, { uRes: [dst.w, dst.h], ...u }); tex(0, prog, 'uSrc', src.t); quad(); };
      let scene = T.scene;
      const more = (shot.samples ?? 1) - 1;
      if (more > 0) {
        into(T.acc); gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
        gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
        pass(lens.edges, T.acc, T.scene, {});
        gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(P.prog); tex(0, P, 'uNoise', noise); tex(1, P, 'uTex', detail.t); if (pre) tex(2, P, 'uPrev', T.pre.t);
        for (let i = 1; i <= more; i++) { set(P, { uEdge: 1, uJit: jitter(i) }); quad(); }
        gl.disable(gl.BLEND); gl.disable(gl.STENCIL_TEST); set(P, { uEdge: 0, uJit: [0, 0] });
        into(T.fin); gl.useProgram(lens.resolve.prog); set(lens.resolve, { uRes: [w, h] }); tex(0, lens.resolve, 'uSrc', T.scene.t); tex(1, lens.resolve, 'uAcc', T.acc.t); quad();
        scene = T.fin;
      }
      pass(lens.down, T.a0, scene, { uThresh: 1.1 });
      pass(lens.down, T.b0, T.a0, { uThresh: 0 });
      for (const [x, y] of [[T.a0, T.a1], [T.b0, T.b1]]) { pass(lens.blur, y, x, { uDir: [1 / x.w, 0] }); pass(lens.blur, x, y, { uDir: [0, 1 / x.h] }); }
      into(null); gl.useProgram(lens.print.prog);
      set(lens.print, { uRes: [w, h], uTime: uniforms.uTime ?? 0, ...shot });
      tex(0, lens.print, 'uScene', scene.t); tex(1, lens.print, 'uBloomA', T.a0.t); tex(2, lens.print, 'uBloomB', T.b0.t);
      quad();
      return true;
    },
  };
}

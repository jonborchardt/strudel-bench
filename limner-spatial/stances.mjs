// Ways to stand. Each is a function of the body it goes on, since a hand on a hip is somewhere else on every build, and
// gives a few of a pose's numbers: lay it over `restOf(person)`. `idle` breathes life into any pose.
const HANG = [[0.36, -0.93, 0.02], [0.10, -0.95, 0.28]], HIP = [[0.72, -0.66, -0.16], [-0.62, -0.74, 0.26]], POCKET = [[0.46, -0.87, -0.14], [-0.22, -0.92, 0.32]], UP = [[0.80, -0.42, 0.42], [0.10, 0.94, 0.34]], BODY = [0, 0, -1], US = [0, 0, 1]; // the last two are where a palm faces
const arms = (l, r) => ({ arm: [l[0], r[0]], fore: [l[1], r[1]] }), feet = (l, r) => ({ foot: [l, r].map(([x = 0, z = 0]) => ({ x, y: 0, z, p: 0 })) });
const on = (g, x, y, z, elbow) => ({ on: 'chest', at: [x, g.shoulderY + y * g.T / 49, z], ...(elbow ? { elbow } : {}) }), front = (g, b) => Math.max(b.belly, b.chestDepth + b.bust * 0.8) + 6 + (g.pad ?? 0); // y as on the first man
const face = (g, x, y, z) => ({ on: 'chest', at: g.inHead([x, y, z]) });

/** A hand in a pocket: the wrist where the cloth is, by the hip, the fingers inside it. */
const pocket = (g, b, s) => ({ on: 'chest', at: [s * (b.hips * 0.97 + 0.5 * g.pad + 1), g.hipY + 5, b.hipDepth * 0.16], elbow: [0.6, -0.2, -0.9] }), IN = [-0.42, -0.34, -0.1], SHUT = [0.7, 0.7];
/** A hand on a hip: where the arm falls by itself, or on the outside of a body wider than that. */
const onHip = (g, b, s) => { const S = g.shoulder(s), own = Math.abs(S[0]) + 0.72 * g.UA - 0.62 * g.FA, x = 0.85 * b.waist * (1 + 0.05 * b.sides) + 0.25 * b.hips + 0.5 * g.pad + 2; return x > own + 1 ? { on: 'chest', at: [s * x, S[1] - 0.66 * g.UA - 0.74 * g.FA, 3], elbow: [1, -0.1, -0.5] } : null; };

export const STANCES = {
  plain: () => ({}),
  contrapposto: (g, b) => ({ sway: 3.2, hipRoll: 0.07, lean: -0.08, headRoll: 0.05, ...arms(HANG, POCKET), reach: [null, pocket(g, b, 1)], wrist: [[0, 0, 0], IN], curl: [0, SHUT[1]], ...feet([0], [4, 5]) }),
  'hands on hips': (g, b) => ({ ...arms(HIP, HIP), reach: [onHip(g, b, -1), onHip(g, b, 1)], ...feet([3], [3]), headPitch: -0.05 }),
  swagger: (g, b) => ({ ...arms(HIP, POCKET), reach: [onHip(g, b, -1), pocket(g, b, 1)], wrist: [[0, 0, 0], IN], curl: [0, SHUT[1]], sway: 3, hipRoll: 0.08, lean: -0.11, headRoll: 0.09, headPitch: -0.07, ...feet([2], [6, 4]) }),
  'hands in pockets': (g, b) => ({ ...arms(POCKET, POCKET), reach: [pocket(g, b, -1), pocket(g, b, 1)], wrist: [IN, IN], curl: SHUT, headPitch: 0.05, sway: 1.2, hipRoll: 0.03, lean: -0.03, ...feet([1], [3, 3]) }),
  'arms folded': (g, b) => { const k = Math.min(1, b.arms) ** 2; /* short arms are folded higher and less far: at the same place they were nearly straight, and the hands stuck out */ return { ...arms(HANG, HANG), reach: [on(g, b.chest * 0.34 * k, -26 * k, front(g, b) + 4, [1, -0.5, 0.1]), on(g, -b.chest * 0.3 * k, -22 * k, front(g, b) + 7, [1, -0.5, 0.1])], wrist: [[0, 0.05, -0.75], [0, 0.1, -0.8]], palm: [BODY, BODY], curl: [0.35, 0.35], bow: -0.03, headPitch: 0.06 }; },
  thinking: (g, b) => ({ ...arms(HANG, HANG), reach: [on(g, b.chest * 0.2, -27, front(g, b) + 6), face(g, 3, -23, 15)], wrist: [[0, 0.05, -0.75], [0, 0, 0]], palm: [BODY, null], curl: [0.35, 0], headPitch: 0.12, headRoll: 0.08, gaze: [0.2, 0.15] }),
  'hand on heart': (g, b) => ({ ...arms(HANG, HANG), reach: [on(g, -1, -18, front(g, b) - 2.5), null], wrist: [[0, 0.05, -0.12], [0, 0, 0]], headPitch: 0.1 }),
  waving: () => ({ arm: [HANG[0], [0.86, -0.1, 0.3]], fore: [HANG[1], [0.28, 0.95, 0.12]], palm: [null, US], headRoll: 0.07, lean: 0.03 }),
  'hands up': () => ({ ...arms(UP, UP), palm: [US, US], shrug: [3.5, 3.5], bow: -0.03 }),
  shrug: () => ({ shrug: [4.5, 4.5], arm: [[0.5, -0.82, 0.2], [0.5, -0.82, 0.2]], fore: [[0.72, 0.3, 0.62], [0.72, 0.3, 0.62]], headRoll: 0.14, brow: [2.2, 2.2], smile: -0.4 }),
  pointing: () => ({ arm: [HIP[0], [0.3, -0.12, 0.95]], fore: [HIP[1], [0.05, 0.05, 1]], headYaw: 0.1, bow: 0.05, twist: -0.18 }),
  welcome: () => ({ arm: [[0.8, -0.5, 0.34], [0.8, -0.5, 0.34]], fore: [[0.78, 0.12, 0.62], [0.78, 0.12, 0.62]], headPitch: -0.06, smile: 0.6 }),
  triumph: () => ({ shrug: [3.5, 3.5], arm: [[0.62, 0.76, 0.1], [0.62, 0.76, 0.1]], fore: [[0.2, 0.97, 0.05], [0.2, 0.97, 0.05]], bow: -0.09, headPitch: -0.14, jaw: 0.14, smile: 0.7, ...feet([5], [5]) }),
  guard: (g, b) => ({ ...arms(HANG, HANG), reach: [face(g, -6, -15, 30), face(g, 7, -20, 24)], yaw: 0.35, headYaw: -0.3, bow: 0.12, drop: -6, browTilt: [0.26, 0.24], ...feet([4, 9], [5, -9]) }),
  offering: (g, b) => ({ ...arms(HANG, HANG), reach: [on(g, -8, -29, front(g, b) + 14), on(g, 8, -29, front(g, b) + 14)], headPitch: 0.1, bow: 0.05 }),
  military: () => ({ arm: [[0.2, -0.98, -0.04], [0.2, -0.98, -0.04]], fore: [[0.04, -0.995, 0.06], [0.04, -0.995, 0.06]], bow: -0.07, headPitch: 0.04, drop: -0.6, ...feet([-3], [-3]) }),
  frail: (g, b) => ({ ...arms(HANG, HANG), reach: [on(g, -b.chest * 0.16, -34, front(g, b) + 5), on(g, b.chest * 0.12, -30, front(g, b) + 6)], bow: 0.24, headPitch: 0.02, drop: -7, sway: 1, ...feet([-2], [-1, 5]) }),
  bowing: () => ({ arm: [[0.3, -0.94, -0.1], [0.3, -0.94, -0.1]], bow: 0.62, headPitch: 0.3, drop: -3 }),
  slumped: () => ({ arm: [[0.22, -0.95, 0.2], [0.22, -0.95, 0.2]], fore: [[0, -0.97, 0.24], [0, -0.97, 0.24]], bow: 0.17, headPitch: 0.34, drop: -4.5, open: [0.35, 0.33] }),
  'over the shoulder': () => ({ yaw: 2.3, twist: -0.4, headYaw: -1.05, ...arms(HANG, HIP) }),
  stepping: () => ({ yaw: 0.4, twist: 0.14, hipTwist: -0.1, drop: -5, arm: [[0.3, -0.9, 0.36], [0.3, -0.88, -0.4]], fore: [[0.06, -0.8, 0.6], [0.06, -0.98, 0.1]], foot: [{ x: 0, y: 1.6, z: -20, p: 0.42 }, { x: 0, y: 0, z: 17, p: -0.05 }] }),
};
const near = (g, q) => ({ ...q, foot: q.foot && q.foot.map((f) => ({ ...f, z: f.z * g.hipY / 84 })), drop: q.drop === undefined ? undefined : q.drop });
/** A stance's numbers for this person's rig and build. */
export function stanceOf(name, rig, build) { const f = STANCES[name]; if (!f) throw new Error(`no such stance: ${name}`); const q = near(rig, f(rig, build)); for (const k of Object.keys(q)) if (q[k] === undefined) delete q[k]; return q; }

const wave = (t, a, b) => Math.sin(t * a + b);
/** The same pose at `t` seconds: breath, a shift of weight, a glance and a blink now and then. A function of time alone. */
export function idle(q, t, id = 1) {
  const n = Math.floor(t / 3.1 + id * 0.37), h = (k) => { const x = Math.sin(n * 91.7 + id * 13.1 + k * 47.3) * 43758.5453; return x - Math.floor(x); }, u = (t / 3.1 + id * 0.37 - n) * 3.1 - h(1) * 2.2, blink = Math.max(0, 1 - Math.abs(u - 0.09) / 0.09), look = h(2) > 0.6 ? Math.min(1, Math.max(0, u * 8)) * Math.min(1, Math.max(0, (1.1 - u) * 6)) : 0;
  return { ...q, bow: q.bow + 0.008 * wave(t, 1.7, id), sway: q.sway + 0.5 * wave(t, 0.7, id), headYaw: q.headYaw + 0.035 * wave(t, 0.53, id * 2), headPitch: q.headPitch + 0.012 * wave(t, 0.9, id), headRoll: q.headRoll + 0.012 * wave(t, 0.61, id * 3), gaze: [q.gaze[0] + look * (h(3) - 0.5) * 0.7, q.gaze[1]], blink: Math.max(q.blink, blink) };
}

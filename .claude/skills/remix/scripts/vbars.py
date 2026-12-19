# args: pack, bar seconds, then name=start pairs. Prints the tuning offset (cents) and per bar the sung pitch classes.
import sys, os, numpy as np, soundfile as sf
NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
pack, bar = sys.argv[1], float(sys.argv[2])
cl = [(a.split('=')[0], float(a.split('=')[1])) for a in sys.argv[3:]]
frames = []  # (song time, midi float)
for n, t0 in cl:
    x, sr = sf.read(os.path.join(pack, n + '.wav'))
    if x.ndim > 1: x = x.mean(1)
    hop = int(sr * .02); win = int(sr * .05)
    rms = [np.sqrt(np.mean(x[i:i+win]**2) + 1e-12) for i in range(0, len(x) - win, hop)]
    mx = 20 * np.log10(max(rms))
    for k, i in enumerate(range(0, len(x) - win, hop)):
        if 20 * np.log10(rms[k]) < mx - 20: continue
        fr = x[i:i+win] * np.hanning(win)
        ac = np.correlate(fr, fr, 'full')[win-1:]
        lo, hi = int(sr / 700), int(sr / 70)
        j = np.argmax(ac[lo:hi]) + lo
        if ac[j] < .5 * ac[0]: continue
        # parabolic refine
        if 1 <= j < len(ac) - 1:
            a, b, c = ac[j-1], ac[j], ac[j+1]; d = .5 * (a - c) / (a - 2*b + c + 1e-12); j = j + d
        frames.append((t0 + i / sr, 69 + 12 * np.log2(sr / j / 440)))
m = np.array([f[1] for f in frames])
dev = (m - np.round(m)) * 100
# circular mean of the offset
ang = np.angle(np.mean(np.exp(1j * dev / 100 * 2 * np.pi))) / (2 * np.pi) * 100
print(f'frames {len(m)}  tuning offset {ang:+.0f} cents')
cents = ang / 100
nb = int(max(f[0] for f in frames) / bar) + 1
for b in range(nb):
    sel = [f[1] - cents for f in frames if b * bar <= f[0] < (b + 1) * bar]
    if not sel: continue
    pc = np.bincount(np.round(sel).astype(int) % 12, minlength=12)
    top = ' '.join(f'{NAMES[i]}{pc[i]*100//len(sel)}' for i in np.argsort(-pc)[:4] if pc[i] * 100 // len(sel) >= 8)
    print(f'bar {b:3d} ({b*bar:6.1f}s) n{len(sel):4d}  {top}')

# per clip: first onset (s), voiced pitch median (midi), range, top pitch classes weighted by voiced frames
import sys, os, json, numpy as np, soundfile as sf
NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
pack = sys.argv[1]
files = sorted(f for f in os.listdir(pack) if f.endswith('.wav'))
def nm(m): return NAMES[int(round(m)) % 12] + str(int(round(m)) // 12 - 1)
for f in files:
    x, sr = sf.read(os.path.join(pack, f))
    if x.ndim > 1: x = x.mean(1)
    hop = int(sr * .02); win = int(sr * .05)
    rms = np.array([np.sqrt(np.mean(x[i:i+win]**2) + 1e-12) for i in range(0, len(x) - win, hop)])
    db = 20 * np.log10(rms)
    gate = db.max() - 30
    on = np.argmax(db > gate) * hop / sr
    mids = []
    for k, i in enumerate(range(0, len(x) - win, hop)):
        if db[k] < db.max() - 20: continue
        fr = x[i:i+win] * np.hanning(win)
        ac = np.correlate(fr, fr, 'full')[win-1:]
        lo, hi = int(sr / 700), int(sr / 70)
        seg = ac[lo:hi]
        j = np.argmax(seg) + lo
        if ac[j] < .45 * ac[0]: continue   # unvoiced
        mids.append(69 + 12 * np.log2(sr / j / 440))
    mids = np.array(mids)
    if len(mids) < 3:
        print(f'{f:14s} {len(x)/sr:6.2f}s on {on:5.2f} unvoiced'); continue
    pc = np.bincount(np.round(mids).astype(int) % 12, minlength=12)
    top = ' '.join(f'{NAMES[i]}{pc[i]*100//len(mids)}' for i in np.argsort(-pc)[:5] if pc[i])
    print(f'{f:14s} {len(x)/sr:6.2f}s on {on:5.2f} med {nm(np.median(mids)):4s} {nm(np.percentile(mids,5))}-{nm(np.percentile(mids,95))}  {top}')

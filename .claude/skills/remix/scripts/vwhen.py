# Voice under the mix only while the voice sounds. args: <song stem> <voice part, e.g. raw4> <section> ...  (run from the repo root after npm run measure)
# 100 ms blocks where the voice stem is within 30 dB of its own peak block
import sys, pathlib
import numpy as np, soundfile as sf
stem = sys.argv[1]; part = sys.argv[2] if len(sys.argv) > 2 else 'raw4'
for s in sys.argv[3:]:
    r = pathlib.Path('renders')   # run from the repo root, after npm run measure
    v, sr = sf.read(str(r / f'{stem}.{s}.{part}.wav'), always_2d=True)
    m, _ = sf.read(str(r / f'{stem}.{s}.mix.wav'), always_2d=True)
    h = int(sr * .1); n = min(len(v), len(m)) // h
    e = lambda x: np.array([np.mean(x[i * h:(i + 1) * h] ** 2) for i in range(n)]) + 1e-20
    ev, em = e(v), e(m)
    act = 10 * np.log10(ev) > 10 * np.log10(ev.max()) - 30
    if not act.any(): print(s, 'voice silent'); continue
    vd, md = 10 * np.log10(ev[act].mean()), 10 * np.log10(em[act].mean())
    print(f'{s:8s} voice sounds {act.sum() / 10:5.1f} s: voice {vd:6.1f} dBFS, mix then {md:6.1f} dBFS, voice {vd - md:+5.1f} dB vs mix')

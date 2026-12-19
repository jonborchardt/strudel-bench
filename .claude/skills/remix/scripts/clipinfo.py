# Per clip in a pack folder: length, each channel's rms (a clip that lives in one channel plays from one speaker),
# when it first sounds (-30 dB under its peak) and its heard attack (-6 dB under its peak), in seconds into the clip.
# Place a short hit by its attack, not by its start. args: <pack folder> [name ...]
import sys, os, numpy as np, soundfile as sf
pack, only = sys.argv[1], sys.argv[2:]
for f in sorted(os.listdir(pack)):
    if not f.endswith('.wav') or (only and f[:-4] not in only): continue
    x, sr = sf.read(os.path.join(pack, f), always_2d=True)
    ch = ' / '.join(f'{20 * np.log10(np.sqrt(np.mean(x[:, c] ** 2)) + 1e-12):.1f}' for c in range(x.shape[1]))
    a = np.abs(x).max(1); h = int(sr * .005)
    env = np.array([20 * np.log10(a[i:i + h].max() + 1e-9) for i in range(0, len(a) - h, h)]); m = env.max()
    first, attack = np.argmax(env > m - 30) * .005, np.argmax(env > m - 6) * .005
    lop = x.shape[1] > 1 and abs(20 * np.log10((np.sqrt(np.mean(x[:, 0] ** 2)) + 1e-12) / (np.sqrt(np.mean(x[:, 1] ** 2)) + 1e-12))) > 6
    print(f'{f:16s} {len(x) / sr:6.2f} s  rms L/R {ch} dB{"  ONE-SIDED" if lop else ""}  first sound {first:.3f}  attack {attack:.3f}')

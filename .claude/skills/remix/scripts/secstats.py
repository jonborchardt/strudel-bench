# Whole-song master check: per section rms, peak, share of samples past .8, and the loudest 10 ms blocks with their section and bar
import sys
import numpy as np, soundfile as sf
wav, bars, bpm = sys.argv[1], sys.argv[2], float(sys.argv[3])   # bars: "dust:12,verse:8,..." in the song's own bars; bpm: the song's
x, sr = sf.read(wav, always_2d=True)
BAR = 240 / bpm
secs, b0 = [], 0
for tok in bars.split(','):
    n, k = tok.split(':'); secs.append((n, b0, b0 + int(k))); b0 += int(k)
a = np.abs(x).max(1)
print(f'{wav.split(chr(92))[-1]}: {len(x) / sr:.1f} s, peak {a.max():.3f}, rms {20 * np.log10(np.sqrt(np.mean(x ** 2))):.1f} dBFS, past .8: {np.mean(a > .8) * 100:.4f}%')
for n, s, e in secs:
    seg = x[int(s * BAR * sr):int(e * BAR * sr)]; sa = np.abs(seg).max(1)
    print(f'  {n:8s} rms {20 * np.log10(np.sqrt(np.mean(seg ** 2)) + 1e-12):6.1f} dBFS  peak {sa.max():.3f}  past .8 {np.mean(sa > .8) * 100:.4f}%')
h = int(sr * .01); blk = np.array([a[i:i + h].max() for i in range(0, len(a) - h, h)])
for i in np.argsort(blk)[::-1][:3]:
    t = i * .01; bar = t / BAR; sec = next((n for n, s, e in secs if s <= bar < e), 'tail')
    print(f'  loud block {t:7.2f} s  {blk[i]:.3f}  {sec} bar {bar:.1f}')

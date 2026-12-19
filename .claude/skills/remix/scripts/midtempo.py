# print the tempo map, time signatures and markers of a MIDI file, with times in seconds
import sys, struct
d = open(sys.argv[1], 'rb').read()
fmt, ntrk, div = struct.unpack('>HHH', d[8:14])
pos = 14
events = []
def vlq(b, i):
    v = 0
    while True:
        c = b[i]; i += 1; v = (v << 7) | (c & 0x7f)
        if c < 0x80: return v, i
for _ in range(ntrk):
    ln = struct.unpack('>I', d[pos+4:pos+8])[0]; tr = d[pos+8:pos+8+ln]; pos += 8 + ln
    i = 0; t = 0; run = 0
    while i < len(tr):
        dt, i = vlq(tr, i); t += dt
        st = tr[i]
        if st == 0xff:
            typ = tr[i+1]; l, j = vlq(tr, i + 2); data = tr[j:j+l]; i = j + l
            if typ == 0x51: events.append((t, 'tempo', 60e6 / int.from_bytes(data, 'big')))
            elif typ == 0x58: events.append((t, 'meter', f'{data[0]}/{2**data[1]}'))
            elif typ in (1, 3, 6): events.append((t, 'text', data.decode('latin1')))
        elif st in (0xf0, 0xf7):
            l, j = vlq(tr, i + 1); i = j + l
        else:
            if st & 0x80: run = st; i += 1
            n = 1 if (run & 0xf0) in (0xc0, 0xd0) else 2
            i += n
events.sort(key=lambda e: e[0])
bpm = 120.0; last_t = 0; sec = 0.0
print('division', div)
for t, k, v in events:
    sec += (t - last_t) / div * 60 / bpm; last_t = t
    if k == 'tempo': bpm = v
    print(f'{sec:8.3f}s  beat {t/div:7.2f}  {k:5s} {v if k != "tempo" else round(v, 3)}')

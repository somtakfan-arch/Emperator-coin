# Ноготь большого пальца: в исходной сетке мужской кисти на его месте дыра, сквозь палец видно, что за ним. Закрываем её чуть выпуклой пластиной.
# Запуск после hair.py: python nails.py <папка с people.bin и people.json>. Второй запуск ничего не портит: дыры уже нет
import sys, json, numpy as np

def loops(p, ix):
    """замкнутые кромки: списки (точка, точка) по порядку, с номерами из самой сетки"""
    _, w = np.unique(np.round(p * 8000).astype(np.int64), axis=0, return_inverse=True); w = w.reshape(-1); E = {}
    for a, b, c in ix.reshape(-1, 3):
        for u, v in ((a, b), (b, c), (c, a)): E[(w[u], w[v])] = (int(u), int(v))
    nx = {k[0]: (k[1], *v) for k, v in E.items() if (k[1], k[0]) not in E}; out, seen = [], set()
    for s in list(nx):
        L, x = [], s
        while x in nx and x not in seen: seen.add(x); L.append(nx[x][1:]); x = nx[x][0]
        if len(L) > 2 and x == s: out.append(L)
    return out

def main(d):
    M = json.load(open(f'{d}/people.json')); B = bytearray(open(f'{d}/people.bin', 'rb').read()); done = 0
    for lv, (o, n, k, big) in enumerate(M['parts']['m_hands']['lods']):
        g = lambda t, off, c: np.frombuffer(B, t, c, off).copy(); p4 = g(np.int16, o, n * 4).reshape(-1, 4); nr = g(np.int8, o + n * 8, n * 4).reshape(-1, 4); uv = g(np.uint16, o + n * 12, n * 2).reshape(-1, 2); si = g(np.uint8, o + n * 16, n * 4).reshape(-1, 4); sw = g(np.uint8, o + n * 20, n * 4).reshape(-1, 4); ix = g(np.uint32 if big else np.uint16, o + n * 24, k).astype(np.int64); p = p4[:, :3] / 16000.0
        add = []
        for L in loops(p, ix):
            q = np.array([p[a] for a, _ in L]); c = q.mean(0); r = np.linalg.norm(q - c, axis=1).max()
            if r > 0.02: continue                                  # запястье тоже кромка, её не трогаем
            N = np.sum([np.cross(p[b] - c, p[a] - c) for a, b in L], 0); N /= np.linalg.norm(N); U = uv[[a for a, _ in L]].astype(float); mid = np.median(U, 0); ok = np.abs(U - mid).max(1) < 2600; u = U[ok].mean(0)
            i0 = len(p4) + sum(len(x[0]) for x in add); V = [np.append(np.round((c + N * r * 0.16) * 16000), 0)]; NR = [np.append(np.round(N * 127), 127)]; UV = [u]; a0 = L[0][0]; T = []
            for j, (a, b) in enumerate(L):                          # кромка пластины своя: край ногтя острый, а не заглаженный в кожу
                m = nr[a, :3] / 127.0 * 0.35 + N * 0.65; V.append(p4[a]); NR.append(np.append(np.round(m / np.linalg.norm(m) * 127), 118)); UV.append(uv[a] if ok[j] else u); T += [i0, i0 + 1 + (j + 1) % len(L), i0 + 1 + j]
            add.append((np.array(V), np.array(NR), np.array(UV), np.tile(si[a0], (len(V), 1)), np.tile(sw[a0], (len(V), 1)), T)); done += 1
        if not add: continue
        P, NR, UV, S, W = [np.concatenate([base, *[x[i] for x in add]]) for i, base in enumerate((p4, nr, uv, si, sw))]; I = np.concatenate([ix, *[x[5] for x in add]]); n2 = len(P); big = int(n2 > 65535)
        while len(B) % 4: B.append(0)
        at = len(B); B += P.astype(np.int16).tobytes() + NR.astype(np.int8).tobytes() + UV.astype(np.uint16).tobytes() + S.astype(np.uint8).tobytes() + W.astype(np.uint8).tobytes() + I.astype(np.uint32 if big else np.uint16).tobytes(); M['parts']['m_hands']['lods'][lv] = [at, n2, len(I), big]
    if done:
        while len(B) % 4: B.append(0)
        open(f'{d}/people.bin', 'wb').write(B); json.dump(M, open(f'{d}/people.json', 'w'), separators=(',', ':'))
    print('ногтей поставлено:', done)
if __name__ == '__main__': main(sys.argv[1])

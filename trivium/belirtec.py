"""İki belirteçleyici: bayt düzeyi (Tattiana, Lyra) ve küçük bir BPE (Fira)."""
from __future__ import annotations

import collections
import heapq
import json
import re
from pathlib import Path

DOLGU, SON = 0, 1  # bayt 0 ve 1 metinde geçmez, özel belirteç olarak kullanılır


class Bayt:
    boy = 256

    def kodla(self, s: str) -> list[int]:
        return list(s.encode())

    def coz(self, ids) -> str:
        return bytes(i for i in ids if i > SON).decode("utf-8", errors="replace")


class BPE:
    """Bayt tabanlı BPE. Eğitim kelime sıklıkları üzerinden yürür, saf Python'dur."""

    KALIP = re.compile(r" ?[^\W\d_]+| ?\d+| ?[^\s\w]+|\s+|_+")

    def __init__(self, birlesimler: list[tuple[int, int]]):
        self.birlesimler = birlesimler
        self.sira = {c: 256 + i for i, c in enumerate(birlesimler)}
        self.parca = {i: bytes([i]) for i in range(256)}
        for (a, b), i in self.sira.items():
            self.parca[i] = self.parca[a] + self.parca[b]
        self.boy = 256 + len(birlesimler)
        self._bellek: dict[str, list[int]] = {}

    @classmethod
    def egit(cls, metin: str, boy: int) -> "BPE":
        sayim = collections.Counter(cls.KALIP.findall(metin))
        kelimeler = [list(k.encode()) for k in sayim]
        sik = list(sayim.values())
        cift = collections.Counter()
        nerede = collections.defaultdict(set)
        for i, k in enumerate(kelimeler):
            for c in zip(k, k[1:]):
                cift[c] += sik[i]
                nerede[c].add(i)
        yigin = [(-n, c) for c, n in cift.items()]
        heapq.heapify(yigin)
        birlesimler = []
        while len(birlesimler) < boy - 256 and yigin:
            n, c = heapq.heappop(yigin)
            if cift.get(c, 0) != -n or n == 0:  # bayat kayıt
                continue
            yeni = 256 + len(birlesimler)
            birlesimler.append(c)
            degisen = set()
            for i in nerede.pop(c):
                k = kelimeler[i]
                for e in zip(k, k[1:]):
                    cift[e] -= sik[i]
                    degisen.add(e)
                j, y = 0, []
                while j < len(k):
                    if j + 1 < len(k) and (k[j], k[j + 1]) == c:
                        y.append(yeni)
                        j += 2
                    else:
                        y.append(k[j])
                        j += 1
                kelimeler[i] = y
                for e in zip(y, y[1:]):
                    cift[e] += sik[i]
                    nerede[e].add(i)
                    degisen.add(e)
            for e in degisen:
                if cift[e] > 0:
                    heapq.heappush(yigin, (-cift[e], e))
        return cls(birlesimler)

    def _kelime(self, k: str) -> list[int]:
        if k not in self._bellek:
            p = list(k.encode())
            while len(p) > 1:
                en = min(zip(p, p[1:]), key=lambda c: self.sira.get(c, 1 << 30))
                if en not in self.sira:
                    break
                j, y = 0, []
                while j < len(p):
                    if j + 1 < len(p) and (p[j], p[j + 1]) == en:
                        y.append(self.sira[en])
                        j += 2
                    else:
                        y.append(p[j])
                        j += 1
                p = y
            self._bellek[k] = p
        return self._bellek[k]

    def kodla(self, s: str) -> list[int]:
        return [i for k in self.KALIP.findall(s) for i in self._kelime(k)]

    def coz(self, ids) -> str:
        return b"".join(self.parca[i] for i in ids if i > SON).decode("utf-8", errors="replace")

    def kaydet(self, yol: Path):
        yol.write_text(json.dumps(self.birlesimler, separators=(",", ":")) + "\n")

    @classmethod
    def yukle(cls, yol: Path) -> "BPE":
        return cls([tuple(c) for c in json.loads(yol.read_text())])

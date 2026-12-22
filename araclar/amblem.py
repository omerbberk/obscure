"""Üç modelin amblemi. Hepsi (0,0) merkezli, yaklaşık 400 birim yüksekliğinde çizilir."""
from __future__ import annotations

import math
import random

from ciz import KAGIT, MUREKKEP, RENK, Tuval, karistir

HAREKET = """
@media (prefers-reduced-motion: no-preference){
.don{animation:don 48s linear infinite}.don2{animation:don 70s linear infinite reverse}
@keyframes don{to{transform:rotate(360deg)}}
.nabiz{animation:nabiz 2.8s ease-in-out infinite}
@keyframes nabiz{50%{opacity:.35}}
.tel{animation:tel 1.6s ease-in-out infinite alternate}
@keyframes tel{from{transform:scaleX(1)}to{transform:scaleX(-1)}}
.alev{animation:alev 3.4s ease-in-out infinite alternate}
@keyframes alev{from{transform:scale(1,1)}to{transform:scale(.965,1.045)}}
}"""


def _k(r, a):
    return r * math.cos(a), r * math.sin(a)


def _tugla(r1, r2, a1, a2):
    (x1, y1), (x2, y2), (x3, y3), (x4, y4) = _k(r2, a1), _k(r2, a2), _k(r1, a2), _k(r1, a1)
    b = int(a2 - a1 > math.pi)
    return f"M{x1:.1f} {y1:.1f}A{r2} {r2} 0 {b} 1 {x2:.1f} {y2:.1f}L{x3:.1f} {y3:.1f}A{r1} {r1} 0 {b} 0 {x4:.1f} {y4:.1f}Z"


def tattiana(t: Tuval, x, y, o=1.0):
    """Tuğla örülü halkalar: her tuğla bir günlük satırı, koyu olanlar içeri giren iz."""
    r = random.Random(4)
    zemin = RENK["tattiana"]
    t.ek(f'<g transform="translate({x} {y}) scale({o})">')
    halkalar = [(58, 78, 6), (86, 108, 9), (116, 140, 12), (148, 172, 16), (180, 204, 20)]
    iz = -0.62  # izin geldiği açı
    for i, (r1, r2, n) in enumerate(halkalar):
        t.ek(f'<g class="{"don" if i % 2 else "don2"}">')
        kay = r.random() * math.tau
        for j in range(n):
            a1 = kay + j * math.tau / n
            a2 = a1 + math.tau / n - 5 / ((r1 + r2) / 2)
            ton = r.choice([KAGIT, KAGIT, KAGIT, karistir(zemin, KAGIT, 0.72), karistir(zemin, KAGIT, 0.45)])
            t.yol(_tugla(r1, r2, a1, a2), ton)
        t.ek("</g>")
    # iz: dış halkadan merkeze saplanan kama
    (ax, ay), (bx, by) = _k(232, iz - 0.085), _k(232, iz + 0.085)
    t.yol(f"M{ax:.1f} {ay:.1f}L{bx:.1f} {by:.1f}L{30 * math.cos(iz):.1f} {30 * math.sin(iz):.1f}Z", MUREKKEP)
    # göz
    t.daire(0, 0, 46, zemin)
    t.yol("M-42 0Q0 -40 42 0Q0 40 -42 0Z", KAGIT)
    gx, gy = _k(9, iz)
    t.daire(gx, gy, 15, MUREKKEP)
    t.daire(gx + 5, gy - 5, 4, KAGIT, 'class="nabiz"')
    t.ek("</g>")


def lyra(t: Tuval, x, y, o=1.0):
    """Lir: kolları baskı devre yolu, gövdesi çip, telleri 1'den 7'ye duran dalgalar."""
    acik = karistir(RENK["lyra"], KAGIT, 0.42)
    t.ek(f'<g transform="translate({x} {y}) scale({o})">')
    for s in (-1, 1):
        for i, renk in enumerate((KAGIT, acik, KAGIT)):
            d = i * 15
            P = [(s * (64 + d), 96), (s * (110 + d), 50), (s * (110 + d), -40 - d * 0.4), (s * (78 + d), -72 - d * 0.4), (s * (78 + d), -120), (s * (122 + d), -164 - d * 0.0)]
            t.yol("M" + "L".join(f"{a:.1f} {b:.1f}" for a, b in P), "none", renk, 7)
            t.daire(P[-1][0], P[-1][1], 8.5, renk)
            t.daire(P[-1][0], P[-1][1], 3.5, RENK["lyra"])
    t.dik(-118, -132, 236, 15, MUREKKEP, 3)  # boyunduruk
    # teller
    ust, alt = -117, 100
    for n in range(1, 8):
        X = (n - 4) * 19
        gen = 7.2
        N = 90
        p = [(gen * math.sin(math.pi * n * k / N), ust + (alt - ust) * k / N) for k in range(N + 1)]
        t.ek(f'<g transform="translate({X} 0)">')
        t.cizgi(0, ust, 0, alt, acik, 1.2)
        t.yol("M" + "L".join(f"{a:.2f} {b:.1f}" for a, b in p), "none", KAGIT, 2.6, f'class="tel" style="animation-duration:{2.6 - n * 0.22:.2f}s"')
        t.ek("</g>")
        t.dik(X - 5, -139, 10, 29, KAGIT, 2)
    # çip gövde
    for i in range(9):
        p = -88 + i * 22
        t.dik(p - 4, 176, 8, 22, KAGIT, 1.5)
    for s in (-1, 1):
        for i in range(3):
            t.dik(s * 111 - 11, 108 + i * 22, 22, 8, KAGIT, 1.5)
    t.dik(-104, 96, 208, 84, MUREKKEP, 5)
    r = random.Random(12)
    for i in range(14):
        for j in range(4):
            u = r.random()
            t.dik(-90 + i * 13, 110 + j * 15, 9 if u < 0.8 else 22 if i < 13 else 9, 10, [acik, KAGIT, RENK["lyra"]][0 if u < 0.45 else 1 if u < 0.62 else 2], 1)
    t.ek("</g>")


def _dil(h, w, e):
    """Tabanı (0,0), ucu (e,-h) olan, S kıvrımlı alev dili."""
    return (f"M0 0C{-w * 1.1:.1f} {-h * 0.02:.1f} {-w * 1.45:.1f} {-h * 0.26:.1f} {-w * 0.98:.1f} {-h * 0.46:.1f}"
            f"C{-w * 0.62:.1f} {-h * 0.62:.1f} {e * 0.1 - w * 0.25:.1f} {-h * 0.76:.1f} {e:.1f} {-h:.1f}"
            f"C{e * 0.9 + w * 0.42:.1f} {-h * 0.80:.1f} {w * 0.42:.1f} {-h * 0.66:.1f} {w * 0.96:.1f} {-h * 0.44:.1f}"
            f"C{w * 1.38:.1f} {-h * 0.24:.1f} {w * 1.0:.1f} {-h * 0.02:.1f} 0 0Z")


def fira(t: Tuval, x, y, o=1.0):
    """Açık kitaptan yükselen alev; dillerin içinde satır satır yazı."""
    z = RENK["fira"]
    kor = RENK["tattiana"]
    t.ek(f'<g transform="translate({x} {y}) scale({o})">')
    diller = [(-58, -20, 236, 56, 44, MUREKKEP), (62, 19, 214, 54, -40, MUREKKEP), (-34, -9, 292, 62, 34, kor), (38, 9, 262, 60, -30, kor),
              (2, 0, 226, 58, 20, KAGIT)]
    for i, (dx, aci, h, w, e, renk) in enumerate(diller):
        t.ek(f'<g transform="translate({dx} 128) rotate({aci})"><g class="alev" style="animation-delay:-{i * 0.9:.1f}s">')
        kimlik = f"kes{len(t.tanim)}"
        d = _dil(h, w, e)
        t.tanim.append(f'<clipPath id="{kimlik}"><path d="{d}"/></clipPath>')
        t.yol(d, renk)
        r = random.Random(20 + i)
        ic = {MUREKKEP: z, kor: KAGIT, KAGIT: MUREKKEP}[renk]
        t.ek(f'<g clip-path="url(#{kimlik})">')
        y_ = -h * 0.10
        while y_ > -h * 0.74:
            x_ = -w * 1.25
            while x_ < w * 1.3:
                u = r.uniform(7, 24)
                t.dik(x_, y_, u, 3.2, ic, 1.6, 'opacity=".78"')
                x_ += u + 6
            y_ -= 11.5
        t.ek("</g></g></g>")
    # kitap
    for s in (-1, 1):
        t.yol(f"M0 128C{s * 40} 100 {s * 120} 98 {s * 172} 116V176C{s * 120} 158 {s * 40} 162 0 190Z", MUREKKEP)
        t.yol(f"M0 122C{s * 40} 94 {s * 120} 92 {s * 164} 106V160C{s * 120} 146 {s * 40} 150 0 178Z", KAGIT)
        for k in range(4):
            a = 10 + k * 11.5
            t.yol(f"M{s * 16} {118 + a - 3:.1f}C{s * 50} {100 + a:.1f} {s * 110} {96 + a:.1f} {s * 150} {104 + a:.1f}", "none", karistir(MUREKKEP, KAGIT, 0.35), 2.4,
                  f'stroke-dasharray="{26 + k * 9} 6 {14 + k * 5} 6"')
    t.cizgi(0, 122, 0, 190, MUREKKEP, 3)
    t.ek("</g>")


CIZ = {"tattiana": tattiana, "lyra": lyra, "fira": fira}

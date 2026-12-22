"""Lyra-mini verisi: cevabı hesaplanarak üretilen devre ve matematik soruları.

Eğitim ve sınama soruları sorunun özetine göre ayrılır; aynı soru iki tarafta birden bulunamaz.
"""
from __future__ import annotations

import random
import zlib
from math import gcd

GOREVLER = {
    "ohm": "Ohm yasası",
    "guc": "Güç",
    "seri": "Seri direnç",
    "paralel": "Paralel direnç",
    "bolucu": "Gerilim bölücü",
    "mantik": "Mantık kapısı",
    "turev": "Türev",
}

KAPI = {
    "AND": lambda a, b: a & b, "OR": lambda a, b: a | b, "XOR": lambda a, b: a ^ b,
    "NAND": lambda a, b: 1 - (a & b), "NOR": lambda a, b: 1 - (a | b), "XNOR": lambda a, b: 1 - (a ^ b),
}


def _ohm(r):
    d, i = r.randint(2, 60), r.randint(2, 60)
    v, tur = d * i, r.randrange(3)
    if tur == 0:
        return f"V={v}V R={d}ohm I=?", f"{v}/{d}={i}A"
    if tur == 1:
        return f"V={v}V I={i}A R=?", f"{v}/{i}={d}ohm"
    return f"I={i}A R={d}ohm V=?", f"{i}*{d}={v}V"


def _guc(r):
    i, d = r.randint(2, 30), r.randint(2, 30)
    if r.random() < 0.5:
        return f"V={d}V I={i}A P=?", f"{d}*{i}={d * i}W"
    return f"I={i}A R={d}ohm P=?", f"{i}*{i}={i * i};{i * i}*{d}={i * i * d}W"


def _seri(r):
    a, b, c = (r.randint(1, 470) for _ in range(3))
    return f"R1={a} R2={b} R3={c} seri=?", f"{a}+{b}={a + b};{a + b}+{c}={a + b + c}ohm"


def _paralel(r):
    # a*b/(a+b) tam sayı olsun diye a=k*m*(m+n), b=k*n*(m+n) biçiminde kurulur
    while True:
        m, n = r.randint(1, 9), r.randint(1, 9)
        k = r.randint(1, 30)
        if gcd(m, n) == 1:
            a, b = k * m * (m + n), k * n * (m + n)
            if a <= 900 and b <= 900:
                return f"R1={a} R2={b} paralel=?", f"{a}*{b}={a * b};{a}+{b}={a + b};{a * b}/{a + b}={a * b // (a + b)}ohm"


def _bolucu(r):
    while True:
        r1, r2, k = r.randint(1, 40), r.randint(1, 40), r.randint(1, 12)
        v = k * (r1 + r2) // gcd(r1 + r2, r2)
        if v <= 240:
            return f"Vin={v} R1={r1} R2={r2} Vout=?", f"{r1}+{r2}={r1 + r2};{v}*{r2}={v * r2};{v * r2}/{r1 + r2}={v * r2 // (r1 + r2)}V"


def _mantik(r):
    d = [r.randint(0, 1) for _ in range(4)]
    k1, k2, k3 = (r.choice(list(KAPI)) for _ in range(3))
    x, y = KAPI[k1](d[0], d[1]), KAPI[k2](d[2], d[3])
    return (f"A={d[0]} B={d[1]} C={d[2]} D={d[3]} (A {k1} B) {k3} (C {k2} D)=?",
            f"{x} {k3} {y}={KAPI[k3](x, y)}")


def _turev(r):
    us = sorted(r.sample(range(1, 10), 3), reverse=True)
    kat = [r.randint(2, 20) for _ in us]
    f = "+".join(f"{c}x^{u}" if u > 1 else f"{c}x" for c, u in zip(kat, us))
    g = "+".join(f"{c * u}x^{u - 1}" if u > 2 else (f"{c * u}x" if u == 2 else f"{c}") for c, u in zip(kat, us))
    return f"d/dx {f}=?", g


URET = {"ohm": _ohm, "guc": _guc, "seri": _seri, "paralel": _paralel, "bolucu": _bolucu, "mantik": _mantik, "turev": _turev}


def sinama_mi(soru: str) -> bool:
    return zlib.crc32(soru.encode()) % 10 == 0


def ornek(r: random.Random, sinama: bool = False, gorev: str | None = None) -> tuple[str, str, str]:
    """(görev, soru, cevap)"""
    g = gorev or r.choice(list(URET))
    while True:
        s, c = URET[g](r)
        if sinama_mi(s) == sinama:
            return g, s + "\n", c


if __name__ == "__main__":
    r = random.Random(0)
    for g in URET:
        _, s, c = ornek(r, gorev=g)
        print(f"{GOREVLER[g]:<16} {s.strip():<48} {c}")

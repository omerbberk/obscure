"""Mini modellerle konuş.

  python -m trivium.konus lyra "R1=12 R2=6 paralel=?"
  python -m trivium.konus fira "Efendiler,"
  python -m trivium.konus tattiana < gunluk.txt
"""
from __future__ import annotations

import argparse
import sys

import mlx.core as mx

from .ayar import KOK, yukle
from .belirtec import BPE, SON, Bayt
from .model import Model

AGIRLIK = KOK / "agirliklar"


def ac(ad: str):
    a = yukle(f"{ad}-mini")
    m = Model(a)
    m.load_weights(str(AGIRLIK / f"{ad}-mini.safetensors"))
    m.eval()
    return a, m, BPE.yukle(AGIRLIK / "fira-mini.bpe.json") if ad == "fira" else Bayt()


def uret(model, belirtec, istem: str, en_cok: int, sicaklik: float = 0.0, tohum: int = 0, baglam: int = 512, en_iyi: int = 40) -> str:
    anahtar = mx.random.key(tohum)
    ids, yeni = belirtec.kodla(istem), []
    for _ in range(en_cok):
        z = model(mx.array([(ids + yeni)[-baglam:]]))[0, -1].astype(mx.float32)
        if sicaklik > 0:
            esik = mx.sort(z)[-min(en_iyi, z.size)]
            anahtar, alt = mx.random.split(anahtar)
            t = mx.random.categorical(mx.where(z >= esik, z / sicaklik, -mx.inf), key=alt).item()
        else:
            t = mx.argmax(z).item()
        if t == SON:
            break
        yeni.append(t)
    return belirtec.coz(yeni)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("model", choices=["tattiana", "lyra", "fira"])
    p.add_argument("istem", nargs="?", help="yoksa standart girdiden okunur")
    p.add_argument("--uzunluk", type=int, default=160)
    p.add_argument("--sicaklik", type=float, default=0.7, help="yalnızca Fira için")
    p.add_argument("--tohum", type=int, default=1)
    s = p.parse_args()
    istem = (s.istem if s.istem is not None else sys.stdin.read()).strip("\n")
    a, m, b = ac(s.model)
    if s.model == "fira":
        print(istem + uret(m, b, istem, s.uzunluk, s.sicaklik, s.tohum, a.baglam))
        return
    istem += "\n" if s.model == "lyra" else "\nKARAR "
    if len(istem.encode()) > a.baglam - 24:
        sys.exit(f"İstem uzun: en çok {a.baglam - 24} bayt.")
    print(uret(m, b, istem, 80, baglam=a.baglam))


if __name__ == "__main__":
    main()

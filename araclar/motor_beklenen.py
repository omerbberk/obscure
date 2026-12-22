"""Tarayıcı motorunun testinde beklenen değerler: python araclar/motor_beklenen.py

fp32'ye çevrilmiş MLX modelinden, testler/motor.test.mjs'nin okuduğu testler/motor-beklenen.json'u üretir.
"""
from __future__ import annotations

import json
import random
import re

import mlx.core as mx
import numpy as np

from obscure.ayar import KOK
from obscure.konus import uret
from obscure.veri import fira, lyra, tattiana
from olcek_hesapla import katki, tam_ac

EK = {"tattiana": "\nKARAR ", "lyra": "\n", "fira": ""}
FIRA = ["Efendiler,", "Karadır kaşların", "Bir varmış bir yokmuş,", "İstanbul'un 1920 yılı; ağaçların altında",
        "Ey Türk gençliği!\nBirinci vazifen", "a"]
# Belirteçleyicinin köşeleri: boşluk dizileri, birleşik harf, rakam olmayan sayılar, kontrol karakterleri
METIN = ["", " ", "  a  b", "\n\n\t x\n", "__a_ _1", "x²½Ⅷ٣ 12३", "\x1c\x1dz\ufeff y\x85", "e\u0301 İıIi Ğğ Şş", "😀👨\u200d👩\u200d👧 !?…",
         "中文 三", "\x00\x01 a\x01b", "1919 senesi Mayıs'ının 19'uncu günü Samsun'a çıktım."]


def yaz(o) -> str:
    s = json.dumps(o, ensure_ascii=False, separators=(",", ":"))
    return re.sub(r"[\x7f-\x9f\u200b-\u200f\u2028\u2029\ufeff]", lambda k: f"\\u{ord(k[0]):04x}", s)  # görünmezler açık yazılır


def istemler(ad: str) -> list[str]:
    if ad == "fira":
        return FIRA
    r, v = random.Random(77), {"lyra": lyra, "tattiana": tattiana}[ad]
    gorev = lyra.URET if ad == "lyra" else tattiana.KARARLAR
    return [v.ornek(r, True, g)[1].removesuffix(EK[ad]) for g in gorev]


def yuvarla(x, n=5):
    return [round(float(v), n) for v in np.ravel(x)]


def ornek(ad, a, m, b, istem):
    ids = b.kodla(istem + EK[ad])
    n, x = len(ids), mx.array([ids])
    z, k, (dikkat, uzman) = np.array(m(x)[0]), katki(m, ids), m.izle(x)
    secili = sorted({0, 1 % n, n // 3, n // 2, n - 1})
    o = {"istem": istem, "n": n, "cevap": uret(m, b, istem + EK[ad], 40, baglam=a.baglam), "logit": [], "katki": [], "dikkat": []}
    for t in secili:
        en = np.argsort(-z[t])[:6].tolist() + [0, 97, 200]
        o["logit"].append([t, en, yuvarla(z[t][en])])
    for u in k:  # her katmanda son konumun en parlak altı noktası ve bütün konumların toplamı
        en = np.argsort(-u[-1])[:6].tolist()
        o["katki"].append([en, yuvarla(u[-1][en]), round(float(u.sum(dtype=np.float64)), 2)])
    adim = max(1, n // 24)
    o["dikkat"] = [yuvarla(np.array(d[0, :, -1].mean(axis=0))[::adim]) for d in dikkat]
    if uzman:
        o["uzman"] = [yuvarla(u[0, -1]) for u in uzman]
    return o


def main():
    s = {}
    for ad in EK:
        a, m, b = tam_ac(ad)
        s[ad] = [ornek(ad, a, m, b, i) for i in istemler(ad)]
        if ad == "fira":
            s["bpe"] = [[x, b.kodla(x)] for x in FIRA + METIN]
    parca = [x for x in fira.metin()[1].split("\n") if 80 <= len(x) <= 160][::12][:12]
    s["bpe"] += [[x, b.kodla(x)] for x in parca]
    satir = ",\n".join(f'"{k}": [\n' + ",\n".join(yaz(o) for o in v) + "\n]" for k, v in s.items())
    yol = KOK / "testler/motor-beklenen.json"
    yol.write_text(f"{{\n{satir}\n}}\n")
    print(yol, yol.stat().st_size, "bayt", {k: len(v) for k, v in s.items()})


if __name__ == "__main__":
    main()

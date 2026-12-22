"""Eğitilmiş mini modellerin son ölçümleri: python -m obscure.olc [tattiana|lyra|fira]"""
from __future__ import annotations

import json
import lzma
import math
import random
import sys
import time

import mlx.core as mx
import mlx.nn as nn
import numpy as np

from .ayar import KOK
from .egit import OLCUM, sinama_kumesi, tam_dogru, yigin_yap
from .konus import ac, uret
from .veri import fira, lyra, tattiana


def tattiana_olc():
    a, m, b = ac("tattiana")
    kume = sinama_kumesi("tattiana", 200)
    adlar = list(kume)
    karisiklik = np.zeros((6, 6), dtype=int)
    tam = {}
    for i, k in enumerate(adlar):
        tam[k] = float(np.mean(tam_dogru(m, kume[k], a.baglam)))
        for j in range(0, len(kume[k]), 50):
            parca = kume[k][j : j + 50]
            x, _, _ = yigin_yap(parca, a.baglam)
            z = m(x)
            son = mx.array([len(s.encode()) - 1 for s, _ in parca])
            t = mx.argmax(z[mx.arange(len(parca)), son], axis=-1).tolist()
            for h in t:  # altı kararın ilk harfi birbirinden farklı
                es = [n for n, ad in enumerate(adlar) if ord(ad[0]) == h]
                karisiklik[i, es[0]] += 1
    # Bir örnekte, model kaynak adresini yazmaya başlarken nereye bakıyor?
    r = random.Random(41)
    while True:
        k, s, c = tattiana.ornek(r, True, "kaba_kuvvet")
        ip = c.split()[1]
        if s.count("giris tamam") >= 1 and s.count(ip) == 4 and uret(m, b, s, 40) == c:
            break
    ids = b.kodla(s + k + " ")
    dikkat, _ = m.izle(mx.array([ids]))
    satirlar = s.split("\n")[:-1]
    uz = [len(x.encode()) + 1 for x in satirlar]
    bas = np.cumsum([0] + uz)
    harf = np.array([d[0, :, -1].mean(axis=0).tolist() for d in dikkat])  # katman x belirteç
    pay = [[float(h[bas[i] : bas[i + 1]].sum()) for i in range(len(satirlar))] for h in harf]
    hedef = [sum(p for p, x in zip(kp, satirlar) if ip in x) for kp in pay]
    en = int(np.argmax(hedef))
    return {"sinif": adlar, "adet": 200, "genis": tattiana_genis(), "karisiklik": karisiklik.tolist(), "tam_dogru": tam,
            "dikkat": {"katman": en + 1, "satirlar": satirlar, "cevap": c, "ip": ip, "satir_payi": pay[en],
                       "harf": [[round(float(v), 5) for v in harf[en][bas[i] : bas[i + 1] - 1]] for i in range(len(satirlar))]}}


def tattiana_genis(adet=1500):
    """Karar başına `adet` yeni pencere: binde birlik hatayı 1.200 örnek göstermez."""
    a, m, _ = ac("tattiana")
    r = random.Random(12345)
    kume = sorted((tattiana.ornek(r, True, k) for k in tattiana.KARARLAR for _ in range(adet)), key=lambda o: len(o[1]))
    yanlis, tam = {}, 0
    for i in range(0, len(kume), 100):
        parca = kume[i : i + 100]
        x, y, maske = yigin_yap([(s, c) for _, s, c in parca], a.baglam)
        en = mx.argmax(m(x), axis=-1)
        tam += ((en == y) | (maske == 0)).all(axis=1).sum().item()  # karar ve kaynak adresi birlikte
        t = en[mx.arange(len(parca)), mx.array([len(s.encode()) - 1 for _, s, _ in parca])].tolist()
        for (k, _, _), h in zip(parca, t):
            if ord(k[0]) != h:
                es = f"{k}>" + next(q for q in tattiana.KARARLAR if ord(q[0]) == h)
                yanlis[es] = yanlis.get(es, 0) + 1
    return {"adet": len(kume), "dogru": len(kume) - sum(yanlis.values()), "tam": tam, "yanlis": yanlis}


def lyra_olc():
    a, m, b = ac("lyra")
    kume = sinama_kumesi("lyra", 200)
    tam = {g: float(np.mean(tam_dogru(m, o, a.baglam))) for g, o in kume.items()}
    adet = {g: len(o) for g, o in kume.items()}
    pay = np.zeros((a.katman - a.yogun_katman, len(kume), a.uzman))
    for i, o in enumerate(kume.values()):
        x, _, maske = yigin_yap(o, a.baglam)
        _, u = m.izle(x)
        for k, w in enumerate(u):  # yalnız cevap belirteçleri
            pay[k, i] = np.array((w * maske[..., None]).sum(axis=(0, 1)) / maske.sum())
    # Görev ile uzman arasındaki karşılıklı bilgi: hangi katman en çok ayrıştırıyor?
    ort = pay.mean(axis=1, keepdims=True)
    bilgi = (pay * np.log2(np.maximum(pay, 1e-9) / np.maximum(ort, 1e-9))).sum(axis=(1, 2)) / pay.shape[1]
    ornekler = [[g, o[0][0].strip(), o[0][1], uret(m, b, o[0][0], 60)] for g, o in kume.items()]
    return {"gorev": list(kume), "adet": adet, "tam_dogru": tam, "uzman_payi": np.round(pay, 4).tolist(),
            "bilgi_bit": np.round(bilgi, 4).tolist(), "ornekler": ornekler}


def fira_olc():
    a, m, b = ac("fira")
    egitim, ayrilmis = fira.metin()
    sinama = fira.ikiye_ayir(ayrilmis)[1]
    ids, L, top, n = np.array(b.kodla(sinama)), a.baglam, 0.0, 0
    for i in range(0, len(ids) - 1, 16 * L):
        p = [ids[j : j + L + 1] for j in range(i, min(i + 16 * L, len(ids) - L - 1), L)]
        if p:
            p = np.stack(p)
            top += nn.losses.cross_entropy(m(mx.array(p[:, :-1])).astype(mx.float32), mx.array(p[:, 1:]), reduction="sum").item()
            n += p.shape[0] * L
    harf = len(sinama) * n / len(ids)
    bit = lambda s: len(lzma.compress(s.encode(), preset=9 | lzma.PRESET_EXTREME)) * 8
    xz = (bit(egitim + sinama) - bit(egitim)) / len(sinama)  # xz de eğitim metnini görmüş olsun
    sec = [[i, uret(m, b, i, 90, 0.7, t, L)] for i, t in (("Efendiler,", 3), ("Karadır kaşların", 5), ("Kapı açıldı.", 2))]
    return {"sinama_belirtec": n, "kayip": top / n, "bit_harf": top / math.log(2) / harf, "xz_bit_harf": xz,
            "egitim_karakter": len(egitim), "sinama_karakter": len(sinama), "ornekler": sec}


if __name__ == "__main__":
    OLC = {"tattiana": tattiana_olc, "lyra": lyra_olc, "fira": fira_olc}
    for ad in sys.argv[1:] or OLC:
        t = time.time()
        s = OLC[ad]()
        (OLCUM / f"{ad}-sinama.json").write_text(json.dumps(s, ensure_ascii=False, indent=1) + "\n")
        print(ad, f"{time.time() - t:.0f} sn", {k: v for k, v in s.items() if k in ("tam_dogru", "bit_harf", "xz_bit_harf", "karisiklik", "bilgi_bit")})

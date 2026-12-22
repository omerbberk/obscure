"""Mini modelleri eğitir: python -m trivium.egit tattiana|lyra|fira

Ağırlıklar agirliklar/, ölçümler olcumler/ altına yazılır. README'deki "gerçek ölçüm" etiketli
bütün grafikler bu dosyanın çıktısından çizilir.
"""
from __future__ import annotations

import argparse
import json
import math
import platform
import random
import subprocess
import time

import mlx.core as mx
import mlx.nn as nn
import mlx.optimizers as optim
import numpy as np
from mlx.utils import tree_flatten, tree_map

from .ayar import AYARLAR, KOK, yukle
from .belirtec import BPE, DOLGU, SON, Bayt
from .model import Model
from .veri import fira, lyra, tattiana

AGIRLIK, OLCUM = KOK / "agirliklar", KOK / "olcumler"
FIRA_ISTEM = "Efendiler,"
VERI = {"lyra": lyra, "tattiana": tattiana}


def yigin_yap(ornekler, uzunluk: int):
    """[(istem, cevap)] -> girdi, hedef, cevap maskesi. Cevabın sonuna SON konur."""
    x = np.zeros((len(ornekler), uzunluk + 1), dtype=np.int32)
    m = np.zeros((len(ornekler), uzunluk), dtype=np.float32)
    for i, (s, c) in enumerate(ornekler):
        s, c = s.encode(), c.encode()
        dizi = list(s) + list(c) + [SON]
        x[i, : len(dizi)] = dizi
        m[i, len(s) - 1 : len(dizi) - 1] = 1
    return mx.array(x[:, :-1]), mx.array(x[:, 1:]), mx.array(m)


def tam_dogru(model, ornekler, uzunluk: int, yigin: int = 64) -> list[bool]:
    """Açgözlü üretim cevabın tamamını harfi harfine verir mi?

    Doğru önek verildiğinde her adımda en olası belirteç doğruysa açgözlü üretim de aynı cevabı
    yazar; bu yüzden tek ileri geçiş yeterlidir.
    """
    sonuc = []
    for i in range(0, len(ornekler), yigin):
        x, y, m = yigin_yap(ornekler[i : i + yigin], uzunluk)
        dogru = (mx.argmax(model(x), axis=-1) == y) | (m == 0)
        sonuc += dogru.all(axis=1).tolist()
    return sonuc


def sinama_kumesi(ad: str, adet: int) -> dict[str, list[tuple[str, str]]]:
    """Grup başına sabit, tekrarsız sınama örnekleri."""
    r, v, k = random.Random(20261222), VERI[ad], {}
    for g in (lyra.URET if ad == "lyra" else tattiana.KARARLAR):
        d = {}
        for _ in range(adet * 40):
            _, s, c = v.ornek(r, True, g)
            d[s] = c
            if len(d) == adet:
                break
        k[g] = list(d.items())
    return k


def donanim() -> str:
    try:
        return subprocess.check_output(["sysctl", "-n", "machdep.cpu.brand_string"], text=True).strip()
    except Exception:
        return platform.processor() or platform.machine()


def egit(ad: str, adim: int | None = None, kaydet: bool = True):
    a = yukle(f"{ad}-mini")
    e = json.loads((AYARLAR / f"{ad}-mini.json").read_text())["_egitim"]
    adim = adim or e["adim"]
    mx.random.seed(7)
    r, nr = random.Random(7), np.random.default_rng(7)
    model = Model(a)
    mx.eval(model.parameters())
    n = sum(p.size for _, p in tree_flatten(model.parameters()))
    assert n == a.parametre(), (n, a.parametre())
    print(f"{a.ad}: {n:,} parametre, {adim} adım")

    isinma = max(1, min(200, adim // 10))
    plan = optim.join_schedules(
        [optim.linear_schedule(1e-6, e["ogrenme"], isinma), optim.cosine_decay(e["ogrenme"], adim - isinma, e["ogrenme"] * 0.05)],
        [isinma],
    )
    opt = optim.AdamW(learning_rate=plan, betas=[0.9, 0.95], weight_decay=0.1 if ad == "fira" else 0.01)

    if ad == "fira":
        egitim, sinama = fira.metin()
        yol = AGIRLIK / "fira-mini.bpe.json"
        if yol.exists():
            bpe = BPE.yukle(yol)
        else:
            bpe = BPE.egit(egitim, a.sozluk)
            bpe.kaydet(yol)
        ids, sids = (np.array(bpe.kodla(m), dtype=np.int32) for m in (egitim, fira.ikiye_ayir(sinama)[0]))
        print(f"{len(ids):,} eğitim, {len(sids):,} seçim belirteci")

        def getir():
            bas = nr.integers(0, len(ids) - a.baglam - 1, e["yigin"])
            p = np.stack([ids[b : b + a.baglam + 1] for b in bas])
            return mx.array(p[:, :-1]), mx.array(p[:, 1:]), mx.ones((e["yigin"], a.baglam))
    else:
        v, w = VERI[ad], e["istem_agirligi"]
        sabit = sinama_kumesi(ad, 100)

        def getir():
            x, y, m = yigin_yap([v.ornek(r)[1:] for _ in range(e["yigin"])], a.baglam)
            return x, y, mx.maximum(m, w * (y != DOLGU))

    def kayip(p, x, y, m):
        # Ana ağırlıklar fp32 kalır, ileri/geri geçiş bf16 yürür (M4'te ~1,5 kat hızlı)
        model.update(tree_map(lambda t: t.astype(mx.bfloat16), p))
        z, ceza = model(x, ceza_dondur=True)
        ce = nn.losses.cross_entropy(z.astype(mx.float32), y)
        return (ce * m).sum() / m.sum() + 0.01 * ceza, (ce * (m == 1)).sum() / (m == 1).sum()

    durum = [model.state, opt.state]

    def _adim(x, y, m):
        p = model.trainable_parameters()
        (_, asil), g = mx.value_and_grad(kayip)(p, x, y, m)
        model.update(p)
        g, _ = optim.clip_grad_norm(g, 1.0)
        opt.update(model, g)
        return asil

    adimla = mx.compile(_adim, inputs=durum, outputs=durum)

    def sina():
        if ad != "fira":
            return {g: round(float(np.mean(tam_dogru(model, o, a.baglam))), 4) for g, o in sabit.items()}
        t, L = [], a.baglam
        for i in range(0, min(len(sids) - 1, 64 * L) - L, 16 * L):
            p = np.stack([sids[j : j + L + 1] for j in range(i, min(i + 16 * L, len(sids) - L - 1), L)])
            t.append(nn.losses.cross_entropy(model(mx.array(p[:, :-1])), mx.array(p[:, 1:]), reduction="mean").item())
        return {"kayip": round(float(np.mean(t)), 4)}

    ornek_adimlari = {0, 40, 160}
    kayit = {"model": a.ad, "parametre": n, "adim": adim, "yigin": e["yigin"], "baglam": a.baglam,
             "donanim": donanim(), "kayip": [], "sinama": [], "ornekler": []}

    aralik = max(20, adim // 25 // 20 * 20)
    en_iyi = [math.inf, 0, None]  # seçim kaybı, adım, ağırlıklar (yalnız Fira)

    def fotograf(i):
        if i % aralik == 0 or i == adim:
            s = sina()
            if ad == "fira" and s["kayip"] < en_iyi[0]:
                en_iyi[:] = [s["kayip"], i, tree_map(lambda p: p, model.parameters())]
            kayit["sinama"].append([i, s])
            print(f"  adım {i:>5}  sınama {s}", flush=True)
        if ad == "fira" and i in ornek_adimlari:
            from .konus import uret

            kayit["ornekler"].append([i, uret(model, bpe, FIRA_ISTEM, 70, sicaklik=0.7, tohum=11, baglam=a.baglam)])

    fotograf(0)
    bas, birikim, sinama_sn = time.time(), [], 0.0
    for i in range(1, adim + 1):
        birikim.append(adimla(*getir()))
        if i % 20 == 0 or i == adim:
            mx.eval(durum, birikim)
            k = float(np.mean([b.item() for b in birikim]))
            birikim = []
            kayit["kayip"].append([i, round(k, 4)])
            if not math.isfinite(k):
                raise RuntimeError(f"kayıp {k}, adım {i}")
            t = time.time()
            fotograf(i)
            sinama_sn += time.time() - t
        else:
            mx.async_eval(durum, birikim[-1])
    kayit["sure_sn"] = round(time.time() - bas - sinama_sn, 1)
    if ad == "fira":  # ezber başlamadan önceki en iyi an saklanır
        from .konus import uret

        model.update(en_iyi[2])
        kayit["en_iyi_adim"] = en_iyi[1]
        kayit["ornekler"].append([en_iyi[1], uret(model, bpe, FIRA_ISTEM, 70, sicaklik=0.7, tohum=11, baglam=a.baglam)])
    print(f"  bitti: {kayit['sure_sn']} sn, son kayıp {kayit['kayip'][-1][1]}")
    if kaydet:
        yari = tree_map(lambda p: p.astype(mx.float16), model.parameters())
        mx.save_safetensors(str(AGIRLIK / f"{ad}-mini.safetensors"), dict(tree_flatten(yari)))
        (OLCUM / f"{ad}-egitim.json").write_text(json.dumps(kayit, ensure_ascii=False, indent=1) + "\n")
    return kayit


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("model", choices=["tattiana", "lyra", "fira"])
    p.add_argument("--adim", type=int, help="varsayılan: ayar dosyasındaki değer")
    p.add_argument("--deneme", action="store_true", help="sonuçları kaydetme")
    s = p.parse_args()
    egit(s.model, s.adim, not s.deneme)

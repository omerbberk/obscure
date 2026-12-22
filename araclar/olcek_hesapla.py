"""Sayfadaki nöron ışığının ölçeği: python araclar/olcek_hesapla.py

Bir nöronun katkısı |h_j| · ||çıkış_j||'dir (uzmanlı katmanda ayrıca × uzman ağırlığı). Her model eğitimde
görmediği örneklerde çalıştırılır; bir katmanın ölçeği, bütün konum ve nöronlardaki katkıların
99,5. yüzdeliğidir. Sonuç sayfa/motor/olcek.json'a yazılır.
"""
from __future__ import annotations

import json

import mlx.core as mx
import mlx.nn as nn
import numpy as np
from mlx.utils import tree_map

from obscure.ayar import KOK
from obscure.egit import sinama_kumesi
from obscure.konus import ac
from obscure.veri import fira

ADET, PARCA = 56, 200  # model başına örnek; Fira'da bir örneğin belirteç sayısı
YUZDELIK = 99.5


def tam_ac(ad: str):
    """Ağırlıkları fp32'ye çevrilmiş model."""
    a, m, b = ac(ad)
    m.update(tree_map(lambda p: p.astype(mx.float32), m.parameters()))
    return a, m, b


def katki(m, ids) -> list[np.ndarray]:
    """Katman başına (belirteç, nokta) katkı dizisi. Uzmanlı katmanda seçilmeyen uzman 0'dır."""
    x, sonuc = m.gomme(mx.array([ids])), []
    for b in m.bloklar:
        y, f = b.n2(x + b.dikkat(b.n1(x))), b.ileri
        if b.uzmanli:
            h = nn.silu(y @ f.kapi) * (y @ f.ic)  # (uzman, T, ileri)
            k = mx.abs(h) * mx.linalg.norm(f.dis, axis=-1)[:, None] * f.agirlik(y)[0][0].T[..., None]
            k = k.transpose(1, 0, 2).reshape(len(ids), -1)
        else:
            k = mx.abs(nn.silu(f.kapi(y)) * f.ic(y))[0] * mx.linalg.norm(f.dis.weight, axis=0)
        sonuc.append(np.array(k))
        x, _ = b(x)
    return sonuc


def ornekler(ad: str, b) -> list[list[int]]:
    """Eğitim dışı örneklerin belirteçleri, her gruptan eşit sayıda."""
    if ad == "fira":
        ids = b.kodla(fira.ikiye_ayir(fira.metin()[1])[1])
        return [ids[i : i + PARCA] for i in np.linspace(0, len(ids) - PARCA, ADET).astype(int)]
    kume = sinama_kumesi(ad, 10)
    return [b.kodla(s + c) for o in zip(*kume.values()) for s, c in o][:ADET]


def main():
    olcek = {}
    for ad in ("tattiana", "lyra", "fira"):
        _, m, b = tam_ac(ad)
        k = [katki(m, ids) for ids in ornekler(ad, b)]
        olcek[ad] = [round(float(np.percentile(np.concatenate(x), YUZDELIK)), 4) for x in zip(*k)]
        print(ad, len(k), "örnek,", sum(len(x[0]) for x in k), "belirteç", olcek[ad])
    satir = ",\n".join(f'  "{ad}": {json.dumps(o)}' for ad, o in olcek.items())
    (KOK / "sayfa/motor/olcek.json").write_text(f"{{\n{satir}\n}}\n")


if __name__ == "__main__":
    main()

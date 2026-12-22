"""Üç modelin ortak mimarisi: RoPE, gruplu sorgu dikkati, SwiGLU, isteğe bağlı uzman karışımı.

Dev ayarlar da mini ayarlar da bu tek dosyadan kurulur; aradaki fark yalnızca ayarlar/*.json.
"""
from __future__ import annotations

import mlx.core as mx
import mlx.nn as nn

from .ayar import Ayar


class Dikkat(nn.Module):
    def __init__(self, a: Ayar):
        super().__init__()
        self.kafa, self.kv, self.h = a.kafa, a.kv_kafa, a.kafa_boyutu
        self.q = nn.Linear(a.boyut, a.kafa * self.h, bias=False)
        self.k = nn.Linear(a.boyut, a.kv_kafa * self.h, bias=False)
        self.v = nn.Linear(a.boyut, a.kv_kafa * self.h, bias=False)
        self.o = nn.Linear(a.kafa * self.h, a.boyut, bias=False)
        self.rope = nn.RoPE(self.h, traditional=False, base=a.rope_taban)

    def _qkv(self, x):
        B, T, _ = x.shape
        q = self.q(x).reshape(B, T, self.kafa, self.h).transpose(0, 2, 1, 3)
        k = self.k(x).reshape(B, T, self.kv, self.h).transpose(0, 2, 1, 3)
        v = self.v(x).reshape(B, T, self.kv, self.h).transpose(0, 2, 1, 3)
        return self.rope(q), self.rope(k), v

    def __call__(self, x):
        B, T, _ = x.shape
        q, k, v = self._qkv(x)
        y = mx.fast.scaled_dot_product_attention(q, k, v, scale=self.h**-0.5, mask="causal")
        return self.o(y.transpose(0, 2, 1, 3).reshape(B, T, -1))

    def harita(self, x):
        """Görselleştirme için açık dikkat ağırlıkları (B, kafa, T, T)."""
        q, k, _ = self._qkv(x)
        k = mx.repeat(k, self.kafa // self.kv, axis=1)
        s = (q @ k.transpose(0, 1, 3, 2)) * self.h**-0.5
        T = x.shape[1]
        s = mx.where(mx.tril(mx.ones((T, T), dtype=mx.bool_)), s, -mx.inf)
        return mx.softmax(s.astype(mx.float32), axis=-1)


class SwiGLU(nn.Module):
    def __init__(self, boyut: int, ileri: int):
        super().__init__()
        self.kapi = nn.Linear(boyut, ileri, bias=False)
        self.ic = nn.Linear(boyut, ileri, bias=False)
        self.dis = nn.Linear(ileri, boyut, bias=False)

    def __call__(self, x):
        return self.dis(nn.silu(self.kapi(x)) * self.ic(x))


class UzmanKarisimi(nn.Module):
    """Yönlendirici her belirteç için `secilen` kadar uzman seçer.

    Mini modelde bütün uzmanlar hesaplanıp seçilmeyenler sıfırla çarpılır. Doğru sonucu verir ama
    hız kazandırmaz; dev ölçekte seyrek yürütme gerekir ve bu depoda yoktur.
    """

    def __init__(self, a: Ayar):
        super().__init__()
        E, d, f = a.uzman, a.boyut, a.ileri
        o = (1 / d) ** 0.5
        self.secilen = a.secilen
        self.yonlendirici = nn.Linear(d, E, bias=False)
        self.kapi = mx.random.normal((E, d, f), scale=o)
        self.ic = mx.random.normal((E, d, f), scale=o)
        self.dis = mx.random.normal((E, f, d), scale=(1 / f) ** 0.5)
        self.ortak = [SwiGLU(d, f) for _ in range(a.ortak)]

    def agirlik(self, x):
        p = mx.softmax(self.yonlendirici(x), axis=-1)
        esik = mx.sort(p, axis=-1)[..., -self.secilen][..., None]
        w = mx.where(p >= mx.stop_gradient(esik), p, 0.0)
        return w / w.sum(axis=-1, keepdims=True), p

    def __call__(self, x):
        w, p = self.agirlik(x)
        B, T, d = x.shape
        duz = x.reshape(1, B * T, d)
        y = (nn.silu(duz @ self.kapi) * (duz @ self.ic)) @ self.dis  # (E, BT, d)
        y = (y * w.reshape(B * T, -1).T[..., None]).sum(axis=0).reshape(B, T, d)
        for u in self.ortak:
            y = y + u(x)
        # Yük dengesi: ortalama yönlendirme olasılığı düzgün dağılımdan uzaklaşınca ceza
        ort = p.mean(axis=(0, 1))
        return y, (ort * ort).sum() * ort.size - 1.0


class Blok(nn.Module):
    def __init__(self, a: Ayar, i: int):
        super().__init__()
        self.n1, self.n2 = nn.RMSNorm(a.boyut), nn.RMSNorm(a.boyut)
        self.dikkat = Dikkat(a)
        self.uzmanli = bool(a.uzman) and i >= a.yogun_katman
        self.ileri = UzmanKarisimi(a) if self.uzmanli else SwiGLU(a.boyut, a.yogun_ileri if a.uzman else a.ileri)

    def __call__(self, x):
        x = x + self.dikkat(self.n1(x))
        y = self.ileri(self.n2(x))
        y, ceza = y if self.uzmanli else (y, 0.0)
        return x + y, ceza


class Model(nn.Module):
    def __init__(self, a: Ayar):
        super().__init__()
        self.gomme = nn.Embedding(a.sozluk, a.boyut)
        self.bloklar = [Blok(a, i) for i in range(a.katman)]
        self.norm = nn.RMSNorm(a.boyut)
        self.bagli = a.bagli_cikis
        if not self.bagli:
            self.cikis = nn.Linear(a.boyut, a.sozluk, bias=False)

    def __call__(self, belirtecler, ceza_dondur: bool = False):
        x, ceza = self.gomme(belirtecler), 0.0
        for b in self.bloklar:
            x, c = b(x)
            ceza = ceza + c
        x = self.norm(x)
        y = self.gomme.as_linear(x) if self.bagli else self.cikis(x)
        return (y, ceza) if ceza_dondur else y

    def izle(self, belirtecler):
        """Her katmanın dikkat haritası ve (varsa) uzman seçimi."""
        x, dikkat, uzman = self.gomme(belirtecler), [], []
        for b in self.bloklar:
            dikkat.append(b.dikkat.harita(b.n1(x)))
            if b.uzmanli:
                ara = x + b.dikkat(b.n1(x))
                uzman.append(b.ileri.agirlik(b.n2(ara))[0])
            x, _ = b(x)
        return dikkat, uzman

"""python -m unittest discover testler"""
import json
import random
import unittest

import mlx.core as mx
from mlx.utils import tree_flatten

from trivium.ayar import KOK, hepsi, yukle
from trivium.belirtec import BPE, SON
from trivium.model import Model
from trivium.veri import lyra, tattiana


class Parametre(unittest.TestCase):
    def test_sayim_gercek_modelle_ayni(self):
        """Ayardan sayım, gerçekten kurulan modelle aynı olmalı. MLX tembel olduğu için
        trilyon parametrelik model de bellek ayırmadan kurulabilir."""
        for ad, a in hepsi().items():
            with self.subTest(ad):
                n = sum(p.size for _, p in tree_flatten(Model(a).parameters()))
                self.assertEqual(n, a.parametre())


class Mimari(unittest.TestCase):
    def test_gelecege_bakmaz(self):
        for ad in ("tattiana-mini", "lyra-mini"):
            m = Model(yukle(ad))
            x = mx.random.randint(2, 250, (1, 24))
            y = mx.concatenate([x[:, :12], mx.random.randint(2, 250, (1, 12))], axis=1)
            fark = mx.abs(m(x)[:, :12] - m(y)[:, :12]).max().item()
            self.assertLess(fark, 1e-4, ad)

    def test_dikkat_haritasi_hizli_yolla_ayni(self):
        m = Model(yukle("tattiana-mini"))
        d, x = m.bloklar[0].dikkat, mx.random.normal((1, 16, 256))
        _, _, v = d._qkv(x)
        v = mx.repeat(v, d.kafa // d.kv, axis=1)
        y = d.o((d.harita(x) @ v).transpose(0, 2, 1, 3).reshape(1, 16, -1))
        self.assertLess(mx.abs(y - d(x)).max().item(), 1e-4)

    def test_secilen_uzman_sayisi(self):
        a = yukle("lyra-mini")
        _, u = Model(a).izle(mx.random.randint(2, 250, (2, 20)))
        self.assertEqual(len(u), a.katman - a.yogun_katman)
        for w in u:
            self.assertTrue(((w > 0).sum(axis=-1) == a.secilen).all().item())
            self.assertLess(mx.abs(w.sum(axis=-1) - 1).max().item(), 1e-5)


class Veri(unittest.TestCase):
    def test_lyra_cevaplari_dogru(self):
        """Cevaptaki her ara işlem bağımsız olarak yeniden hesaplanır."""
        r = random.Random(5)
        for _ in range(3000):
            g, s, c = lyra.ornek(r)
            if g in ("mantik", "turev"):
                continue
            for adim in c.split(";"):
                sol, sag = adim.split("=")
                sag = int("".join(k for k in sag if k.isdigit()))
                self.assertEqual(eval(sol), sag, (s, c))  # yalnız kendi ürettiğimiz rakam ve işaretler

    def test_turev_sayisal(self):
        r = random.Random(6)
        py = lambda f: f.replace("^", "**").replace("x", "*x")
        for _ in range(200):
            _, s, c = lyra.ornek(r, gorev="turev")
            f, x, h = py(s[5:].split("=")[0]), 1.1, 1e-6
            sayisal = (eval(f, {"x": x + h}) - eval(f, {"x": x - h})) / (2 * h)
            self.assertAlmostEqual(eval(py(c), {"x": x}) / sayisal, 1, places=5)

    def test_egitim_ve_sinama_ayrik(self):
        r = random.Random(8)
        e = {lyra.ornek(r)[1] for _ in range(4000)}
        s = {lyra.ornek(r, sinama=True)[1] for _ in range(4000)}
        self.assertFalse(e & s)

    def test_tattiana_kaynak_pencerede(self):
        r = random.Random(9)
        for _ in range(1000):
            k, s, c = tattiana.ornek(r)
            self.assertEqual(s.count("\n"), tattiana.SATIR)
            self.assertTrue(c == "temiz yok" or f" {c.split()[1]} " in s)
            if k == "kaba_kuvvet":
                self.assertGreaterEqual(s.count(f"{c.split()[1]} giris hata"), 4)

    def test_bpe_gidis_donus(self):
        m = "Efendiler, İstanbul'un ışığı ağaçların üstünde söndü.\n\n1920 yılı; çoğu şey değişti. "
        b = BPE.egit(m * 3, 300)
        self.assertEqual(b.coz(b.kodla(m)), m)
        self.assertNotIn(SON, b.kodla(m))


class Belgeler(unittest.TestCase):
    def test_readme_gorselleri_var(self):
        import re

        for md in [KOK / "README.md", *(KOK / "modeller").glob("*.md"), *(KOK / "belgeler").glob("*.md")]:
            for yol in re.findall(r'(?:src="|\]\()((?!https?:|#)[^")#]+)', md.read_text()):
                self.assertTrue((md.parent / yol).exists(), f"{md.name}: {yol}")

    def test_takvim_ayarlarla_uyumlu(self):
        t = json.loads((KOK / "senaryo" / "takvim.json").read_text())
        adlar = {k["ayar"] for k in t["kusaklar"]}
        self.assertEqual(adlar, {a for a in hepsi() if not a.endswith("mini")})


if __name__ == "__main__":
    unittest.main()

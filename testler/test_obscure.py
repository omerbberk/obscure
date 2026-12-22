"""python -m unittest discover testler"""
import json
import random
import re
import unittest
from xml.etree import ElementTree

import mlx.core as mx
from mlx.utils import tree_flatten

from obscure.ayar import KOK, hepsi, kisalt, yukle
from obscure.belirtec import BPE, SON
from obscure.model import Model
from obscure.veri import fira, lyra, tattiana


def tr(x, hane=0):
    """1234.5 -> 1.234,5"""
    return f"{x:,.{hane}f}".translate(str.maketrans(",.", ".,"))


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


class FiraKorpusu(unittest.TestCase):
    def test_kimin_metni_alinir(self):
        """Telifi sürebilecek metin korpusa girmez: adı belli günümüz ozanı, çeviri, sadeleştirilmiş metin."""
        def sayfa(kim, ek="", alan="esersahibi", kat="Sivas türküleri"):
            return f"{{{{Eser başlığı|başlık=X|{alan}={kim}|bölüm={ek}}}}}\n[[Kategori:{kat}]]"

        for beklenen, baslik, ham in [
            ("halk", "X", sayfa("Anonim")),
            (None, "X", sayfa("Aşık Veysel")),
            (None, "X öyküsü", sayfa("Anonim")),
            (None, "X", sayfa("Anonim", "|bağsızesersahibi=Derleyen: Y")),
            ("yazar", "X", sayfa("Ömer Seyfettin", alan="yazar", kat="Hikâyeler")),
            ("yazar", "X", sayfa("[[Kişi:Fuzûlî|Fuzûlî]]", alan="yazar")),
            (None, "X", sayfa("Yunus Emre", "|çevirmen=Y", alan="yazar")),
            (None, "X", sayfa("", alan="yazar", kat="Antlaşmalar")),
            (None, "X", sayfa("Mustafa Kemal Atatürk", alan="yazar") + " https://www.tbmm.gov.tr/x"),
            ("yazar", "Nutuk/20. bölüm/Vesika 143", sayfa("", alan="yazar")),
        ]:
            with self.subTest(baslik=baslik, ham=ham):
                self.assertEqual(fira._tur(baslik, ham), beklenen)

    def test_temizlik(self):
        self.assertEqual(fira._temizle("<poem>🙝 «Ey» gönül´ün…\n\n\n\n''sesi''</poem>\n[[Kategori:X]]"), "\"Ey\" gönül'ün.\nsesi")


class Belgeler(unittest.TestCase):
    def test_readme_gorselleri_var(self):
        for md in [KOK / "README.md", *(KOK / "modeller").glob("*.md"), *(KOK / "belgeler").glob("*.md")]:
            for yol in re.findall(r'(?:src="|\]\()((?!https?:|#)[^")#]+)', md.read_text()):
                self.assertTrue((md.parent / yol).exists(), f"{md.name}: {yol}")

    def test_svgler_acilir(self):
        """Tek bir geçersiz karakter tarayıcıda bütün görseli kırar."""
        for f in (KOK / "gorseller").glob("*.svg"):
            with self.subTest(f.name):
                ElementTree.parse(f)

    def test_takvim_ayarlarla_uyumlu(self):
        t = json.loads((KOK / "senaryo" / "takvim.json").read_text())
        adlar = {k["ayar"] for k in t["kusaklar"]}
        self.assertEqual(adlar, {a for a in hepsi() if not a.endswith("mini")})


class Sayfa(unittest.TestCase):
    """index.html ve README'deki sayılar elle yazıldı; burada kaynaklarıyla karşılaştırılır."""

    @classmethod
    def setUpClass(cls):
        cls.html, cls.readme = (KOK / "index.html").read_text(), (KOK / "README.md").read_text()
        cls.ayar = hepsi()
        cls.olc = {a: json.loads((KOK / "olcumler" / f"{a}-sinama.json").read_text()) for a in ("tattiana", "lyra", "fira")}
        cls.egitim = {a: json.loads((KOK / "olcumler" / f"{a}-egitim.json").read_text()) for a in cls.olc}

    def ikisinde(self, *parcalar):
        for p in parcalar:
            for ad, metin in (("index.html", self.html), ("README.md", self.readme)):
                self.assertTrue(p in metin, f"{ad} içinde yok: {p}")

    def test_parametre_ve_sure(self):
        for ad, yazi in re.findall(r'data-parametre="([^"]+)">([^<]+)<', self.html):
            self.assertEqual(yazi, kisalt(self.ayar[ad].parametre()), ad)
        for ad, yazi in re.findall(r'data-dakika="([^"]+)">([^<]+)<', self.html):
            self.assertEqual(yazi, f"{self.egitim[ad]['sure_sn'] / 60:.0f}", ad)
            self.assertIn(f"{yazi} dakika", self.readme)
        self.ikisinde(f"{sum(e['sure_sn'] for e in self.egitim.values()) / 60:.0f} dakika")
        for ad in self.olc:
            self.assertIn(tr(self.ayar[f"{ad}-mini"].parametre()), self.readme)
            self.assertIn(tr(self.ayar[f"{ad}-3"].parametre()), self.readme)

    def test_noron_sayisi(self):
        """Camlardaki nokta = SwiGLU iç birimi, uzmanlı katmanda bütün uzmanlar dahil."""
        n = 0
        for ad in self.olc:
            a = self.ayar[f"{ad}-mini"]
            for i in range(a.katman):
                n += a.ileri if not a.uzman else a.yogun_ileri if i < a.yogun_katman else a.uzman * a.ileri
        self.ikisinde(tr(n))

    def test_sinav_sonuclari(self):
        g = self.olc["tattiana"]["genis"]
        self.ikisinde(tr(g["adet"]), f"%{tr(100 * g['dogru'] / g['adet'], 1)}")
        l = self.olc["lyra"]
        dogru = sum(round(l["tam_dogru"][k] * n) for k, n in l["adet"].items())
        self.ikisinde(tr(sum(l["adet"].values())), f"%{100 * dogru / sum(l['adet'].values()):.0f}")
        f = self.olc["fira"]
        self.ikisinde(tr(f["bit_harf"], 2), tr(f["xz_bit_harf"], 2))
        self.assertIn(f"{f['sinama_karakter'] / 1000:.0f} bin harflik", self.html)

    def test_kartlar(self):
        kart = {a: (KOK / "modeller" / f"{a}.md").read_text() for a in self.olc}
        g, l, f = self.olc["tattiana"]["genis"], self.olc["lyra"], self.olc["fira"]
        for k in ("dogru", "tam"):
            self.assertIn(f"{tr(g[k])} / {tr(g['adet'])} (%{tr(100 * g[k] / g['adet'], 1)})", kart["tattiana"])
        self.assertIn(f"{g['adet'] - g['dogru']} yanlışın {g['yanlis']['kaba_kuvvet>temiz']}'u", kart["tattiana"])
        d = self.olc["tattiana"]["dikkat"]
        self.assertIn(f"%{100 * sum(p for p, s in zip(d['satir_payi'], d['satirlar']) if d['ip'] in s):.0f}'si", kart["tattiana"])
        self.assertEqual(d["katman"], 5)
        for (konu, soru, _, cevap) in l["ornekler"]:
            satir = next(s for s in kart["lyra"].splitlines() if f"`{soru}`" in s)
            self.assertIn(f"%{tr(100 * l['tam_dogru'][konu], 1)} | {l['adet'][konu]} |", satir)
            self.assertIn(f"`{cevap}`", satir)
        self.assertIn(tr(sum(round(l["tam_dogru"][k] * n) for k, n in l["adet"].items())), kart["lyra"])
        self.assertIn(f"| {tr(f['bit_harf'], 2)} | {tr(f['xz_bit_harf'], 2)} |", kart["fira"])

    def test_olcek(self):
        kat = self.ayar["lyra-3"].parametre() / self.ayar["lyra-mini"].parametre()
        self.assertIn(f"{tr(kat)} kat", self.html)
        self.assertIn(f"100% / {kat ** 0.5:.1f}", (KOK / "sayfa" / "stil.css").read_text())  # mini kare gerçek ölçekte


if __name__ == "__main__":
    unittest.main()

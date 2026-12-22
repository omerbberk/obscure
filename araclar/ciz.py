"""Küçük SVG çizim takımı. Yazılar vektöre çevrilir, böylece GitHub'da yazı tipi yüklenmeden aynı görünür."""
from __future__ import annotations

import html
from pathlib import Path

import uharfbuzz as hb

KOK = Path(__file__).resolve().parent.parent
GORSEL = KOK / "gorseller"

MUREKKEP, SOLUK, CIZGI, KAGIT = "#16181D", "#5B626D", "#D9DEE3", "#F3F5F6"
RENK = {"tattiana": "#D1402A", "lyra": "#2A56C6", "fira": "#D19A00"}
AD = {"tattiana": "Tattiana", "lyra": "Lyra", "fira": "Fira"}
UZERI = {"tattiana": "#FFFFFF", "lyra": "#FFFFFF", "fira": MUREKKEP}  # renkli zemin üstü yazı

_yuz = {k: hb.Face(hb.Blob.from_file_path(str(KOK / "araclar" / "yazitipi" / v)))
        for k, v in {"a": "Archivo.ttf", "m": "IBMPlexMono-Regular.ttf", "M": "IBMPlexMono-Medium.ttf"}.items()}


def tr(x: float, hane: int = 0) -> str:
    """Türkçe sayı: 1234.5 -> 1.234,5"""
    return f"{x:,.{hane}f}".translate(str.maketrans(",.", ".,"))


def karistir(a: str, b: str, t: float) -> str:
    p = lambda c: [int(c[i : i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x + (y - x) * t):02X}" for x, y in zip(p(a), p(b)))


class Tuval:
    def __init__(self, en: float, boy: float, baslik: str, aciklama: str, zemin: str | None = KAGIT):
        self.en, self.boy, self.baslik, self.aciklama = en, boy, baslik, aciklama
        self.ic: list[str] = []
        self.tanim: list[str] = []
        self.stil = ""
        self._harf: dict[tuple, str] = {}
        self._font: dict[tuple, hb.Font] = {}
        if zemin:
            self.dik(0, 0, en, boy, zemin)

    # --- şekiller
    def ek(self, s: str):
        self.ic.append(s)

    def dik(self, x, y, w, h, renk, r=0.0, ek=""):
        self.ek(f'<rect x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" fill="{renk}"' + (f' rx="{r}"' if r else "") + f"{' ' + ek if ek else ''}/>")

    def yol(self, d, dolgu="none", cizgi=None, kalin=1.0, ek=""):
        self.ek(f'<path d="{d}" fill="{dolgu}"' + (f' stroke="{cizgi}" stroke-width="{kalin}" stroke-linecap="round" stroke-linejoin="round"' if cizgi else "") + f"{' ' + ek if ek else ''}/>")

    def cizgi(self, x1, y1, x2, y2, renk=CIZGI, kalin=1.0, ek=""):
        self.ek(f'<path d="M{x1:.2f} {y1:.2f}L{x2:.2f} {y2:.2f}" stroke="{renk}" stroke-width="{kalin}"{" " + ek if ek else ""}/>')

    def daire(self, x, y, r, renk, ek=""):
        self.ek(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r}" fill="{renk}"{" " + ek if ek else ""}/>')

    def cubuk(self, x, y, w, h, renk, r=4.0):
        """Yatay çubuk: veri ucu yuvarlak, taban düz."""
        r = min(r, w, h / 2)
        self.yol(f"M{x:.2f} {y:.2f}H{x + w - r:.2f}q{r} 0 {r} {r}V{y + h - r:.2f}q0 {r} -{r} {r}H{x:.2f}Z", renk)

    # --- yazı
    def _f(self, tip, agirlik, genislik):
        k = (tip, agirlik, genislik)
        if k not in self._font:
            f = hb.Font(_yuz[tip])
            if tip == "a":
                f.set_variations({"wght": agirlik, "wdth": genislik})
            self._font[k] = f
        return self._font[k]

    def _dizgi(self, s, tip, agirlik, genislik, tablo):
        f = self._f(tip, agirlik, genislik)
        t = hb.Buffer()
        t.add_str(s)
        t.guess_segment_properties()
        hb.shape(f, t, {"kern": True, "liga": tip == "a", "tnum": tablo})
        return f, t

    def genislik(self, s, boy, agirlik=400, genislik=100, tip="a", tablo=False, aralik=0.0):
        f, t = self._dizgi(s, tip, agirlik, genislik, tablo)
        return sum(p.x_advance for p in t.glyph_positions) * boy / f.face.upem + aralik * max(0, len(s) - 1)

    def yaz(self, x, y, s, boy=15, renk=MUREKKEP, agirlik=400, genislik=100, hiza="sol", tip="a", tablo=False, aralik=0.0, ek=""):
        s = str(s)
        if not s:
            return 0.0
        f, t = self._dizgi(s, tip, agirlik, genislik, tablo)
        em = f.face.upem
        w = sum(p.x_advance for p in t.glyph_positions) * boy / em + aralik * max(0, len(s) - 1)
        x -= {"sol": 0, "orta": w / 2, "sag": w}[hiza]
        parca, cx = [], 0.0
        for g, p in zip(t.glyph_infos, t.glyph_positions):
            k = (tip, agirlik, genislik, g.codepoint)
            if k not in self._harf:
                d: list[str] = []
                n = lambda v: f"{v:.0f}"
                ff = hb.DrawFuncs()
                ff.set_move_to_func(lambda X, Y, _: d.append(f"M{n(X)} {n(Y)}"))
                ff.set_line_to_func(lambda X, Y, _: d.append(f"L{n(X)} {n(Y)}"))
                ff.set_quadratic_to_func(lambda a, b, X, Y, _: d.append(f"Q{n(a)} {n(b)} {n(X)} {n(Y)}"))
                ff.set_cubic_to_func(lambda a, b, c, e, X, Y, _: d.append(f"C{n(a)} {n(b)} {n(c)} {n(e)} {n(X)} {n(Y)}"))
                ff.set_close_path_func(lambda _: d.append("Z"))
                f.draw_glyph(g.codepoint, ff)
                self._harf[k] = f"h{len(self._harf)}" if d else ""
                if d:
                    self.tanim.append(f'<path id="{self._harf[k]}" d="{"".join(d)}"/>')
            if self._harf[k]:
                parca.append(f'<use href="#{self._harf[k]}" x="{cx + p.x_offset:.0f}"/>')
            cx += p.x_advance + aralik * em / boy
        o = boy / em
        self.ek(f'<g transform="translate({x:.2f} {y:.2f}) scale({o:.5f} {-o:.5f})" fill="{renk}"{" " + ek if ek else ""}>{"".join(parca)}</g>')
        return w

    def sar(self, x, y, s, en, boy=15, satir=1.4, **k):
        """Satır kaydırarak yazar, son satırın altındaki y'yi döndürür."""
        g = {a: k[a] for a in ("agirlik", "genislik", "tip") if a in k}
        for blok in s.split("\n"):
            su = ""
            for w in blok.split(" "):
                if su and self.genislik(su + " " + w, boy, **g) > en:
                    self.yaz(x, y, su, boy, **k)
                    y, su = y + boy * satir, w
                else:
                    su = f"{su} {w}" if su else w
            self.yaz(x, y, su, boy, **k)
            y += boy * satir
        return y

    # --- şekil başlığı ve kaynak etiketi
    def baslik_yaz(self, baslik, alt, tur, x=40, y=50):
        """tur: 'olcum' (gerçekten ölçüldü) | 'hesap' (ayar dosyasından) | 'senaryo' (kurgu)"""
        self.yaz(x, y, baslik, 24, agirlik=700)
        self.sar(x, y + 26, alt, self.en - 2 * x, 15.5, renk=SOLUK)
        ad = {"olcum": "Gerçek ölçüm", "hesap": "Ayardan hesap", "senaryo": "Senaryo"}[tur]
        w = self.genislik(ad, 14, 600) + 24
        X = self.en - x - w
        if tur == "senaryo":
            self.dik(X + 1, y - 20, w - 2, 26, "none", 13, f'stroke="{MUREKKEP}" stroke-width="1.5" stroke-dasharray="5 4"')
            self.yaz(X + 12, y - 2, ad, 14, agirlik=600)
        else:
            self.dik(X, y - 21, w, 28, MUREKKEP if tur == "olcum" else karistir(MUREKKEP, KAGIT, 0.86), 14)
            self.yaz(X + 12, y - 2, ad, 14, KAGIT if tur == "olcum" else MUREKKEP, 600)

    def kaydet(self, ad: str):
        e = html.escape
        s = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.en:g} {self.boy:g}" width="{self.en:g}" height="{self.boy:g}" role="img" aria-labelledby="b a">'
             f'<title id="b">{e(self.baslik)}</title><desc id="a">{e(self.aciklama)}</desc>'
             + (f"<style>{self.stil}</style>" if self.stil else "")
             + f'<defs>{"".join(self.tanim)}</defs>{"".join(self.ic)}</svg>\n')
        GORSEL.mkdir(exist_ok=True)
        (GORSEL / f"{ad}.svg").write_text(s)
        return len(s)

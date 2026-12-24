"""Küçük SVG çizim takımı. Yazılar vektöre çevrilir, böylece GitHub'da yazı tipi yüklenmeden aynı görünür."""
from __future__ import annotations

import html
from pathlib import Path

import uharfbuzz as hb

KOK = Path(__file__).resolve().parent.parent
GORSEL = KOK / "gorseller"

# sayfanın mürekkebi: grafik levhasının zemini, ışığı ve ikisinin arası
ZEMIN, ISIK, LOS = "#12161D", "#F1F4F2", "#A6AFBA"
IZGARA, KENAR, CAM = "#272D37", "#3C4450", "#1C222B"
PARLAK = {"tattiana": "#4F7BEA", "lyra": "#DB4630", "fira": "#C99400"}  # sayfadaki karelerin renkleri: akşam mavisi, kızıl güneş, altın gök
AD = {"tattiana": "Tattiana", "lyra": "Lyra", "fira": "Fira"}

_yuz = {k: hb.Face(hb.Blob.from_file_path(str(KOK / "araclar" / "yazitipi" / v)))
        for k, v in {"s": "InstrumentSans.ttf", "m": "IBMPlexMono-Regular.ttf", "M": "IBMPlexMono-Medium.ttf"}.items()}
HARFLER = frozenset(map(chr, _yuz["s"].unicodes))  # yazı tipinde olanlar; ötekiler boş kutu çizilir


def tr(x: float, hane: int = 0) -> str:
    """Türkçe sayı: 1234.5 -> 1.234,5"""
    return f"{x:,.{hane}f}".translate(str.maketrans(",.", ".,"))


def karistir(a: str, b: str, t: float) -> str:
    p = lambda c: [int(c[i : i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x + (y - x) * t):02X}" for x, y in zip(p(a), p(b)))


def parlaklik(renk: str) -> float:
    k = [int(renk[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in k)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def uzeri(renk: str) -> str:
    """Renkli yüzeyin üstünde daha okunur olan yazı: ışık ya da zemin."""
    z, a, b = (parlaklik(q) + 0.05 for q in (renk, ISIK, ZEMIN))
    return ISIK if a / z > z / b else ZEMIN


def pozla(renk: str, v: float) -> str:
    """Sıralı ölçek, v 0..1: karanlıktan renge, renkten ışığa."""
    v = min(1.0, max(0.0, v))
    alt = karistir(ZEMIN, renk, 0.13)
    return karistir(alt, renk, v / 0.7) if v < 0.7 else karistir(renk, "#FFFFFF", (v - 0.7) / 0.3 * 0.42)


class Tuval:
    def __init__(self, en: float, boy: float, baslik: str, aciklama: str):
        self.en, self.boy, self.baslik, self.aciklama = en, boy, baslik, aciklama
        self.ic: list[str] = []
        self.tanim: list[str] = []
        self._harf: dict[tuple, str] = {}
        self._font: dict[tuple, hb.Font] = {}
        self._gecis: dict[tuple, str] = {}
        # kenarlıklı levha, köşelerin dışı saydam
        self.dik(1, 1, en - 2, boy - 2, ZEMIN, 18, f'stroke="{KENAR}" stroke-width="2"')

    # --- şekiller
    def ek(self, s: str):
        self.ic.append(s)

    def dik(self, x, y, w, h, renk, r=0.0, ek=""):
        self.ek(f'<rect x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" fill="{renk}"' + (f' rx="{r}"' if r else "") + f"{' ' + ek if ek else ''}/>")

    def yol(self, d, dolgu="none", cizgi=None, kalin=1.0, ek=""):
        self.ek(f'<path d="{d}" fill="{dolgu}"' + (f' stroke="{cizgi}" stroke-width="{kalin}" stroke-linecap="round" stroke-linejoin="round"' if cizgi else "") + f"{' ' + ek if ek else ''}/>")

    def cizgi(self, x1, y1, x2, y2, renk=IZGARA, kalin=1.0, ek=""):
        self.ek(f'<path d="M{x1:.2f} {y1:.2f}L{x2:.2f} {y2:.2f}" stroke="{renk}" stroke-width="{kalin}"{" " + ek if ek else ""}/>')

    def daire(self, x, y, r, renk, ek=""):
        self.ek(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r}" fill="{renk}"{" " + ek if ek else ""}/>')

    def cubuk(self, x, y, w, h, renk, r=4.0):
        """Yatay çubuk: veri ucu yuvarlak, taban düz."""
        r = min(r, w, h / 2)
        self.yol(f"M{x:.2f} {y:.2f}H{x + w - r:.2f}q{r} 0 {r} {r}V{y + h - r:.2f}q0 {r} -{r} {r}H{x:.2f}Z", renk)

    def gecis(self, tur: str, renk: str, *duraklar: tuple[float, float], yon="") -> str:
        """Tek renkli, saydamlığı değişen geçiş. duraklar: (konum, saydamlık)"""
        k = (tur, renk, duraklar, yon)
        if k not in self._gecis:
            self._gecis[k] = f"g{len(self._gecis)}"
            d = "".join(f'<stop offset="{a}" stop-color="{renk}" stop-opacity="{b}"/>' for a, b in duraklar)
            self.tanim.append(f'<{tur}Gradient id="{self._gecis[k]}"{" " + yon if yon else ""}>{d}</{tur}Gradient>')
        return f"url(#{self._gecis[k]})"

    def hale(self, x, y, r, renk, guc=0.55):
        self.daire(x, y, r, self.gecis("radial", renk, (0, guc), (0.35, guc * 0.36), (1, 0)))

    def uc(self, x, y, renk, r=5.0, hale=20):
        """Çizginin ucu: ince ışıma, zemin halkası, renkli nokta, iğne deliği."""
        if hale:
            self.hale(x, y, hale, renk)
        self.daire(x, y, r + 2, ZEMIN)
        self.daire(x, y, r, renk)
        self.daire(x, y, r * 0.36, ISIK)

    def ad(self, x, y, s, renk, boy=18, **k):
        """Renk noktasıyla birlikte model adı; kapladığı eni döndürür."""
        self.daire(x + 5, y - boy * 0.35, 5, renk)
        return 18 + self.yaz(x + 18, y, s, boy, agirlik=700, **k)

    # --- yazı (tip: s Instrument Sans, m/M IBM Plex Mono)
    def _f(self, tip, agirlik):
        k = (tip, agirlik)
        if k not in self._font:
            f = hb.Font(_yuz[tip])
            if tip == "s":
                f.set_variations({"wght": agirlik, "wdth": 100})
            self._font[k] = f
        return self._font[k]

    def _dizgi(self, s, tip, agirlik, tablo):
        f = self._f(tip, agirlik)
        t = hb.Buffer()
        t.add_str(s)
        t.guess_segment_properties()
        hb.shape(f, t, {"kern": True, "liga": tip == "s", "tnum": tablo})
        return f, t

    def genislik(self, s, boy, agirlik=400, tip="s", tablo=False):
        f, t = self._dizgi(s, tip, agirlik, tablo)
        return sum(p.x_advance for p in t.glyph_positions) * boy / f.face.upem

    def yaz(self, x, y, s, boy=16, renk=ISIK, agirlik=400, hiza="sol", tip="s", tablo=False, ek=""):
        s = str(s)
        if not s:
            return 0.0
        f, t = self._dizgi(s, tip, agirlik, tablo)
        em = f.face.upem
        w = sum(p.x_advance for p in t.glyph_positions) * boy / em
        x -= {"sol": 0, "orta": w / 2, "sag": w}[hiza]
        parca, cx = [], 0.0
        for g, p in zip(t.glyph_infos, t.glyph_positions):
            k = (tip, agirlik, g.codepoint)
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
            cx += p.x_advance
        o = boy / em
        self.ek(f'<g transform="translate({x:.2f} {y:.2f}) scale({o:.5f} {-o:.5f})" fill="{renk}"{" " + ek if ek else ""}>{"".join(parca)}</g>')
        return w

    def sar(self, x, y, s, en, boy=16, satir=1.4, **k):
        """Satır kaydırarak yazar, son satırın altındaki y'yi döndürür."""
        g = {a: k[a] for a in ("agirlik", "tip") if a in k}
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
        ad = {"olcum": "Gerçek ölçüm", "hesap": "Ayardan hesap", "senaryo": "Senaryo"}[tur]
        w = self.genislik(ad, 16, 600) + 30
        X = self.en - x - w
        self.yaz(x, y, baslik, 28, agirlik=700)
        self.sar(x, y + 29, alt, self.en - 2 * x, 17, renk=LOS)
        # ölçüm dolu, hesap çizgili, senaryo kesik çizgili
        ek = "" if tur == "olcum" else f'stroke="{ISIK}" stroke-width="1.5"' + (' stroke-dasharray="6 4"' if tur == "senaryo" else "")
        self.dik(X, y - 24, w, 32, ISIK if tur == "olcum" else "none", 16, ek)
        self.yaz(X + 15, y - 2.5, ad, 16, ZEMIN if tur == "olcum" else ISIK, 600)

    def kaydet(self, ad: str):
        e = html.escape
        s = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.en:g} {self.boy:g}" width="{self.en:g}" height="{self.boy:g}" role="img" aria-labelledby="b a">'
             f'<title id="b">{e(self.baslik)}</title><desc id="a">{e(self.aciklama)}</desc>'
             + f'<defs>{"".join(self.tanim)}</defs>{"".join(self.ic)}</svg>\n')
        GORSEL.mkdir(exist_ok=True)
        (GORSEL / f"{ad}.svg").write_text(s)
        return len(s)

"""Sayfadaki gravürlerin ton haritaları: heykel fotoğrafları → sayfa/gravur/*.webp

Haritanın parlaklığı çizginin kalınlığı, saydamlığı heykelin sınırı. Çizginin kendisini sayfa/gravur.js çizer.
Fotoğraflar müzelerden iner (hepsi CC0). Heykeli zeminden araclar/ayir.swift ayırır (macOS 14 ve sonrası).

    uv run --no-project --with pillow,numpy,scikit-image python araclar/gravur.py
"""

import subprocess
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from skimage import exposure
from skimage.filters import gaussian

KOK = Path(__file__).resolve().parent.parent
MET = "https://images.metmuseum.org/CRDImages/"


def lir_kaidesi(x, y):
    """Lyra'nın bastığı yuvarlak kaide kalsın, altındaki gri sehpa gitsin."""
    yay = 0.034 * np.sqrt(np.clip(1 - ((x - 0.5) / 0.226) ** 2, 0, 1))
    return (y < 0.84) | ((np.abs(x - 0.51) < 0.175) & (y < 0.9)) | ((np.abs(x - 0.5) < 0.226) & (y > 0.886 - yay) & (y < 0.918 + yay))


# kirp: sol, üst, sağ, alt (fotoğrafın oranı); boy: haritanın yüksekliği
KAYNAK = {
    # Athena başı, mermer, Roma dönemi. The Met, 12.157
    "tattiana": dict(url=MET + "gr/original/DP119216.jpg", kirp=(0.165, 0.1, 0.845, 0.885), boy=1200),
    # Terpsikhore, lirik şiirin müzü. Antonio Canova, 1816. Cleveland Museum of Art, 1968.212
    "lyra": dict(url="https://openaccess-cdn.clevelandart.org/1968.212/1968.212_print.jpg", kirp=(0.25, 0.1, 0.75, 0.955), boy=1500, kalsin=lir_kaidesi),
    # Elinde tomar tutan kadın, mermer, İstanbul, 400 dolayları. The Met, 66.25
    "fira": dict(url=MET + "cl/original/DP345055.jpg", kirp=(0.235, 0.11, 0.86, 0.914), boy=1200),
}


def al(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()


def kirpilmis(yol, kirp, boy, en=None):
    im = Image.open(yol).convert("L")
    x0, y0, x1, y1 = kirp[0] * im.width, kirp[1] * im.height, kirp[2] * im.width, kirp[3] * im.height
    return np.asarray(im.resize((en or round(boy * (x1 - x0) / (y1 - y0)), boy), Image.LANCZOS, box=(x0, y0, x1, y1)), float) / 255


def ton(l, m):
    """Işığı heykelin kendi aralığına yayar, ayrıntıyı yerel karşıtlıkla öne çıkarır."""
    alt, ust = np.percentile(l[m > 0.5], (0.7, 99.3))
    l = np.clip((l - alt) / (ust - alt), 0, 1)
    return exposure.equalize_adapthist(l, kernel_size=l.shape[1] // 6, clip_limit=0.012)


def yaz(ad, l, m=None):
    l = gaussian(l, 0.8)  # çizgi aralığından ince ayrıntı zaten görünmez
    k = [Image.fromarray((d * 255).round().astype("uint8")) for d in ([l] if m is None else [l, l, l, m])]
    im = k[0] if m is None else Image.merge("RGBA", k)
    yol = KOK / f"sayfa/gravur/{ad}.webp"
    im.save(yol, quality=66, method=6, alpha_quality=70)
    print(yol.relative_to(KOK), im.size, f"{yol.stat().st_size / 1024:.0f} KB")


def heykel(ad, gecici, url, kirp, boy, kalsin=None):
    foto, maske = gecici / f"{ad}.jpg", gecici / f"{ad}.png"
    foto.write_bytes(al(url))
    subprocess.run([gecici / "ayir", foto, maske, "2000"], check=True, stdout=subprocess.DEVNULL)
    l = kirpilmis(foto, kirp, boy)
    m = kirpilmis(maske, kirp, boy, l.shape[1])
    if kalsin:
        h, w = m.shape
        y, x = np.mgrid[0:h, 0:w]
        m = m * kalsin(kirp[0] + (kirp[2] - kirp[0]) * x / w, kirp[1] + (kirp[3] - kirp[1]) * y / h)
    m = np.clip((m - 0.35) / 0.4, 0, 1)  # kenardaki zemin ışıması gitsin
    yaz(ad, ton(l, m), m)


def goz():
    """Göz sayfada zaten duran fotoğraftan (Amanda Dalbjörn, CC0). Gözbebeği tam ortada, kenarlar karanlığa karışır."""
    (x, y), (en, boy) = (0.4187, 0.525), (0.27, 0.26)
    l = ton(l := kirpilmis(KOK / "gorseller/goz-genis.webp", (x - en, y - boy, x + en, y + boy), 760), np.ones_like(l))
    h, w = l.shape
    v, u = np.mgrid[0:h, 0:w]
    uzak = np.hypot(2 * u / w - 1, 2 * v / h - 1)
    k = np.clip((1.12 - uzak) / 0.62, 0, 1)
    yaz("goz", l * k * k * (3 - 2 * k))


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as g, ThreadPoolExecutor(4) as h:
        g = Path(g)
        subprocess.run(["swiftc", "-O", KOK / "araclar/ayir.swift", "-o", g / "ayir"], check=True)
        for s in [h.submit(goz), *(h.submit(heykel, ad, g, **k) for ad, k in KAYNAK.items())]:
            s.result()

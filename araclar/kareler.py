"""Sayfanın film karelerini hazırlar: sayfa/kare/<ad>.webp (geniş), <ad>-dar.webp (telefon), -on (özne maskesi), -d (derinlik).

    uv run --no-project --with numpy,pillow,scipy python araclar/kareler.py FOTO_KLASORU

FOTO_KLASORU'nda film/KAYNAKLAR.md'de yazılı fotoğraflar durur: gundogumu, canak, direk, cocuk, goz2 (.jpg).
Derinlik haritaları (_d.png) Depth Anything V2 Small ile çıkarıldı; haritası olmayan fotoğrafta zemine doğru yaklaşan bir yer düzlemi varsayılır.
"""
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

Image.MAX_IMAGE_PIXELS = None
CIKTI = Path(__file__).resolve().parent.parent / "sayfa" / "kare"
EN = 2560
# ad: (dosya, aynalansın mı, telefon kesiti [sol, üst, en, boy] fotoğrafın oranı olarak, kalite)
KARELER = {
    "goz": ("goz2", False, (0.20, 0.0, 0.44, 1.0), 68),
    "tattiana": ("canak", False, (0.045, 0.0, 0.48, 1.0), 80),
    "lyra": ("direk", True, (0.03, 0.0, 0.46, 1.0), 84),
    "fira": ("cocuk", False, (0.10, 0.0, 0.48, 1.0), 80),
    "safak": ("gundogumu", False, (0.275, 0.0, 0.50, 1.0), 93),
}


def isik(a):
    """Göze görünen parlaklık, 0-1."""
    return (a[..., :3] @ np.array([0.2126, 0.7152, 0.0722])) / 255


def gecis(a, b, x):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


def on_maske(ad, rgb, derinlik):
    """İsmin önünde kalacak şeyler: 1 örter, 0 arkada bırakır."""
    y = isik(rgb)
    h, w = y.shape
    v = np.linspace(0, 1, h)[:, None]
    if ad == "fira":  # siluet neredeyse siyah
        return 1 - gecis(0.05, 0.17, y)
    if ad == "tattiana":  # çanak, arkasındaki gökyüzünden koyu; ağ örgüsünden gökyüzü biraz görünür. Bulutları derinlik ayıklar
        gok = nd.gaussian_filter(nd.grey_closing(nd.zoom(y, 0.125, order=1), size=(41, 41)), 6)
        gok = nd.zoom(gok, (h / gok.shape[0], w / gok.shape[1]), order=1)[:h, :w]
        govde = nd.gaussian_filter(nd.binary_dilation(derinlik > 0.035, iterations=7).astype(np.float32), 3)
        m = gecis(0.18, 0.62, np.clip((gok - y) / np.maximum(gok - 0.20, 0.08), 0, 1)) * govde
        return np.maximum(m, gecis(0.76, 0.80, v))  # yer de öndedir
    if ad == "lyra":  # ince teller: çevresine göre koyu kalan çizgiler. İsim yukarıda durduğu için altı boş
        d, k = nd.gaussian_filter(y, 0.8), round(w / 130)
        zemin = nd.grey_closing(d, size=(k, k))
        m = gecis(0.055, 0.15, (zemin - d) / np.maximum(zemin, 0.05))
        parca, n = nd.label(m > 0.3)
        kutu = nd.find_objects(parca)
        for i in range(n):  # gren ve toz lekesi: uzanmayan küçük parçalar
            if kutu[i][1].stop - kutu[i][1].start < w / 40:
                m[kutu[i]][parca[kutu[i]] == i + 1] = 0
        m[nd.grey_opening(m, size=(8, 1)) > 0.3] = 0  # tel ince olur, kalın leke tel değildir
        return m * (m > 0.12) * (1 - gecis(0.60, 0.64, v))
    return None


def webp(dizi, yol, kalite):
    with tempfile.NamedTemporaryFile(suffix=".png") as g:
        Image.fromarray(dizi).save(g.name)
        subprocess.run(["cwebp", "-quiet", "-q", str(kalite), "-m", "6", "-sharp_yuv", "-metadata", "none", g.name, "-o", str(yol)], check=True)
    return yol.stat().st_size // 1024


def main(klasor):
    CIKTI.mkdir(parents=True, exist_ok=True)
    for ad, (dosya, ayna, (x, y, en, boy), kalite) in KARELER.items():
        foto = Image.open(klasor / f"{dosya}.jpg").convert("RGB")
        if ayna:
            foto = foto.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        foto = foto.resize((EN, round(EN * foto.height / foto.width)), Image.Resampling.LANCZOS)
        w, h = foto.size
        kes = tuple(round(k) for k in (x * w, y * h, (x + en) * w, (y + boy) * h))
        rgb = np.asarray(foto)
        if ad == "safak":  # güneşin yanan ortası pürüzsüz olsun: karanlıkta ilk orası görünür, sıkıştırma izi de
            yanan = nd.gaussian_filter(gecis(0.80, 0.97, rgb.max(2) / 255), 8)[..., None]
            rgb = (rgb * (1 - yanan) + nd.gaussian_filter(rgb.astype(np.float32), (12, 12, 0)) * yanan).round().astype(np.uint8)
            foto = Image.fromarray(rgb)
        if ad == "fira":  # silüetin siyahı yeşile çalıyor
            renk = gecis(0.02, 0.16, isik(rgb.astype(np.float32)))[..., None]
            rgb = (rgb * renk + rgb.mean(2, keepdims=True) * (1 - renk)).round().astype(np.uint8)
            foto = Image.fromarray(rgb)
        harita = klasor / f"{dosya}_d.png"
        if harita.exists():
            d = Image.open(harita).convert("L")
        else:
            d = Image.fromarray((gecis(0.62, 1.05, np.linspace(0, 1, 320)[:, None].repeat(480, 1)) * 255).astype(np.uint8))
        if ayna:
            d = d.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        boyut = [webp(rgb, CIKTI / f"{ad}.webp", kalite), webp(np.asarray(foto.crop(kes)), CIKTI / f"{ad}-dar.webp", kalite)]
        m = on_maske(ad, rgb.astype(np.float32), np.asarray(d.resize((w, h), Image.Resampling.BICUBIC)) / 255)
        if m is not None:
            mi = Image.fromarray((m * 255).round().astype(np.uint8))
            boyut += [webp(np.asarray(mi), CIKTI / f"{ad}-on.webp", 55), webp(np.asarray(mi.crop(kes)), CIKTI / f"{ad}-dar-on.webp", 55)]
        d = d.resize((480, round(480 * h / w)), Image.Resampling.LANCZOS)
        boyut.append(webp(np.asarray(d), CIKTI / f"{ad}-d.webp", 70))
        print(ad, f"{w}x{h}", "KB:", *boyut)


main(Path(sys.argv[1]))

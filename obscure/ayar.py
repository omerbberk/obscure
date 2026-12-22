"""Model ayarları ve ayardan parametre sayımı.

README'deki bütün parametre sayıları buradan gelir. Elle yazılmış sayı yoktur.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
AYARLAR = KOK / "ayarlar"


@dataclass(frozen=True)
class Ayar:
    ad: str
    sozluk: int          # belirteç sözlüğü boyu
    boyut: int           # gizli boyut
    katman: int
    kafa: int            # sorgu kafası
    kv_kafa: int         # anahtar/değer kafası (gruplu sorgu dikkati)
    ileri: int           # SwiGLU iç boyutu (uzmanlıysa uzman başına)
    baglam: int
    uzman: int = 0       # 0: yoğun model, >0: uzman karışımı (MoE)
    secilen: int = 0     # belirteç başına çalışan uzman
    ortak: int = 0       # her belirteçte çalışan ortak uzman
    yogun_katman: int = 0  # MoE modelde baştaki yoğun katman sayısı
    yogun_ileri: int = 0
    rope_taban: float = 10000.0
    bagli_cikis: bool = False

    @property
    def kafa_boyutu(self) -> int:
        return self.boyut // self.kafa

    def _dikkat(self) -> int:
        h = self.kafa_boyutu
        return 2 * self.boyut * self.kafa * h + 2 * self.boyut * self.kv_kafa * h

    def parametre(self, etkin: bool = False) -> int:
        """Toplam parametre. etkin=True ise bir belirteçte gerçekten çalışan kısım."""
        d = self.boyut
        toplam = self.sozluk * d + d  # gömme + son norm
        if not self.bagli_cikis:
            toplam += self.sozluk * d
        for i in range(self.katman):
            toplam += self._dikkat() + 2 * d
            if self.uzman and i >= self.yogun_katman:
                calisan = self.secilen if etkin else self.uzman
                toplam += 3 * d * self.ileri * (calisan + self.ortak) + d * self.uzman
            else:
                toplam += 3 * d * (self.yogun_ileri if self.uzman else self.ileri)
        return toplam


def yukle(ad: str) -> Ayar:
    ham = json.loads((AYARLAR / f"{ad}.json").read_text())
    return Ayar(**{k: v for k, v in ham.items() if not k.startswith("_")})


def hepsi() -> dict[str, Ayar]:
    return {y.stem: yukle(y.stem) for y in sorted(AYARLAR.glob("*.json"))}


def kisalt(n: float) -> str:
    """1_034_000_000_000 -> '1,03 T'"""
    for bol, ek in ((1e12, "T"), (1e9, "B"), (1e6, "M"), (1e3, "K")):
        if n >= bol:
            s = n / bol
            return f"{s:.2f}".replace(".", ",") + f" {ek}" if s < 10 else f"{s:.0f} {ek}"
    return str(int(n))


if __name__ == "__main__":
    for ad, a in hepsi().items():
        t, e = a.parametre(), a.parametre(etkin=True)
        print(f"{ad:<14} {t:>19,}  {kisalt(t):>8}" + (f"   etkin {kisalt(e)}" if a.uzman else ""))

"""Fira-mini verisi: Vikikaynak dökümünden telif süresi dolmuş Türkçe edebiyat ve tarih metinleri.

Kural: yazarı 1955 veya öncesinde ölmüş eserler ile Vikikaynak'ta sahibi "Anonim" diye kayıtlı halk
edebiyatı. Çevirmeni ya da derleyicisi yazılı sayfalar, günümüz Türkçesine aktarılmış metinler ve türkü
öyküleri alınmaz. Metinler depoya konmaz; `python -m obscure.veri.fira` dökümü indirip korpusu kurar.
Ölçümler 1 Aralık 2026 dökümüyle yapıldı. Wikimedia eski dökümleri zamanla siler; başka bir dökümde
korpus ve sayılar biraz değişir.
"""
from __future__ import annotations

import bz2
import html
import random
import re
import unicodedata
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
import zlib
from pathlib import Path

from ..ayar import KOK

HAM = KOK / "veri_ham"
DOKUM = "https://dumps.wikimedia.org/trwikisource/{0}/trwikisource-{0}-pages-articles.xml.bz2"
TARIH = "20261201"  # ölçümlerin yapıldığı döküm
AYRAC = "\x01"  # belirtec.SON ile aynı bayt

YAZARLAR = [
    "Ömer Seyfettin", "Mehmet Âkif Ersoy", "Mehmet Akif Ersoy", "Ziya Gökalp", "Tevfik Fikret", "Ahmet Haşim",
    "Namık Kemal", "Yunus Emre", "Karacaoğlan", "Ahmet Rasim", "Hüseyin Rahmi Gürpınar", "Sabahattin Ali",
    "Halid Ziya Uşaklıgil", "Halit Ziya Uşaklıgil", "Mustafa Kemal Atatürk", "Samipaşazade Sezai",
    "Recaizade Mahmud Ekrem", "Recaizade Mahmut Ekrem", "Mehmed Rauf", "Mehmet Rauf", "Ahmet Mithat", "Ahmed Midhat",
    "Orhan Veli Kanık", "Pir Sultan Abdal", "Fuzûlî", "Fuzuli", "Bâkî", "Nedîm", "Nedim", "Nef'î",
    "Dadaloğlu", "Köroğlu", "Şinasi", "Ziya Paşa", "Muallim Naci", "Cenap Şahabettin", "Cenab Şahabeddin",
    "Mehmet Emin Yurdakul", "Âşık Ömer", "Gevheri", "Erzurumlu Emrah", "Seyranî", "Kaygusuz Abdal", "Hacı Bayram",
    "Eşrefoğlu Rumi", "Süleyman Çelebi", "Şeyh Galip", "Ali Şir Nevai",
]


def _temizle(x: str) -> str:
    x = re.sub(r"<!--.*?-->|<ref[^>/]*/>|<ref.*?</ref>|<math.*?</math>|\{\|.*?\|\}", "", x, flags=re.S)
    onceki = None
    while onceki != x:  # iç içe şablonlar
        onceki, x = x, re.sub(r"\{\{[^{}]*\}\}", "", x)
    x = re.sub(r"\[\[(?:Kategori|Dosya|Resim|File|Image|Category):[^\[\]]*(?:\[\[[^\]]*\]\][^\[\]]*)*\]\]", "", x, flags=re.I)
    x = re.sub(r"\[\[[a-z-]{2,12}:[^\]]*\]\]", "", x)
    x = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", x)
    x = re.sub(r"\[https?:\S+\s*([^\]]*)\]", r"\1", x)
    x = re.sub(r"https?://\S+|__\w+__", "", x)
    x = re.sub(r"<br\s*/?>|</?p[^>]*>|</?poem>", "\n", x, flags=re.I)
    x = html.unescape(re.sub(r"<[^>]+>", "", x)).replace("\xa0", " ")
    x = re.sub(r"'{2,}|^[:*#;=\s]+|=+\s*$|[{}|\[\]]", "", x, flags=re.M)
    x = unicodedata.normalize("NFC", x)
    x = "".join(c for c in x if c == "\n" or unicodedata.category(c)[0] != "C" and unicodedata.category(c) != "So")
    x = x.translate(str.maketrans("“”„‟«»‘’´`–—…", '"' * 6 + "'" * 4 + "--."))
    return re.sub(r"\n{3,}", "\n\n", re.sub(r"[ \t]+", " ", x)).strip()


def _alan(ham: str, ad: str) -> str:
    m = re.search(rf"(?:{ad})\s*=[ \t]*([^|\n}}]*)", ham)
    return m.group(1).strip() if m else ""


def _tur(baslik: str, ham: str) -> str | None:
    """'yazar', 'halk' ya da alınmayacaksa None."""
    if _alan(ham, r"bağsız\w*|çevirmen") or "tbmm.gov.tr" in ham:  # Meclis sitesindeki konuşmalar sadeleştirilmiş
        return None
    kim = re.sub(r"^\[\[(Kişi:)?|\W+$", "", _alan(ham, "yazar|eser ?sahibi"))
    if kim in YAZARLAR or baslik.startswith("Nutuk/"):
        return "yazar"
    halk = re.search(r"\[\[Kategori:[^\]]*(türkü|mani|masal|destan|ninni|bilmece|atasöz|ağıt|koşma|halk)", ham, flags=re.I)
    return "halk" if halk and "nonim" in kim and not re.search("öyküsü|hikâyesi|hikayesi", baslik) else None


def _indir(yol: Path) -> None:
    for tarih in (TARIH, "latest"):
        istek = urllib.request.Request(DOKUM.format(tarih), headers={"User-Agent": "corpus-builder/1.0"})
        try:
            with urllib.request.urlopen(istek, timeout=120) as r:
                yol.write_bytes(r.read())
                return
        except urllib.error.HTTPError as h:
            if h.code != 404 or tarih == "latest":
                raise
            print(f"{TARIH} dökümü artık yok, en yenisi iniyor: ölçümler biraz değişir.")


def kur() -> list[tuple[str, str]]:
    HAM.mkdir(exist_ok=True)
    yol = HAM / "trwikisource.xml.bz2"
    if not yol.exists():
        _indir(yol)
    eserler, gorulen = [], set()
    for _, el in ET.iterparse(bz2.open(yol)):
        if el.tag.split("}")[-1] != "page":
            continue
        baslik = el.find("{*}title").text
        ham = next((e.text or "" for e in el.iter() if e.tag.endswith("}text")), "")
        tur = _tur(baslik, ham) if el.find("{*}ns").text == "0" else None
        if tur:
            t = _temizle(ham)
            if baslik.startswith("Leylâ vü Mecnûn/"):
                t = re.sub(r"^\d+ ", "", t, flags=re.M)  # beyit numaraları
            if tur == "halk" and max(map(len, t.split("\n"))) > 160:  # dize değil, günümüz anlatısı
                t = ""
            harf = sum(c.isalpha() and c < "\u0250" for c in t)
            iz = zlib.crc32(re.sub(r"\W", "", t.lower())[:400].encode())
            if len(t) >= 120 and harf > 0.65 * len(t) and iz not in gorulen:
                gorulen.add(iz)
                eserler.append((baslik, t))
        el.clear()
    return eserler


def ikiye_ayir(sinama: str) -> tuple[str, str]:
    """(seçim, sınama). Eğitimin nerede duracağı seçim yarısıyla belirlenir, sonuç diğer yarıda ölçülür."""
    s = sinama.split(AYRAC)
    return AYRAC.join(s[::2]), AYRAC.join(s[1::2])


def metin() -> tuple[str, str]:
    """(eğitim, ayrılmış). Eserler bölünmez: bir sayfa ya eğitimdedir ya ayrılmış kısımda."""
    e, s = HAM / "fira-egitim.txt", HAM / "fira-sinama.txt"
    if not e.exists():
        eserler = kur()
        random.Random(7).shuffle(eserler)
        sinama = [(b, t) for b, t in eserler if zlib.crc32(b.encode()) % 16 == 0]
        egitim = [(b, t) for b, t in eserler if zlib.crc32(b.encode()) % 16 != 0]
        e.write_text(AYRAC.join(t for _, t in egitim))
        s.write_text(AYRAC.join(t for _, t in sinama))
        (HAM / "fira-eserler.txt").write_text("\n".join(f"{len(t)}\t{b}" for b, t in eserler))
    return e.read_text(), s.read_text()


if __name__ == "__main__":
    e, s = metin()
    print(f"eğitim {len(e):,} karakter / {e.count(AYRAC) + 1} sayfa, sınama {len(s):,} / {s.count(AYRAC) + 1}")

"""Fira-mini verisi: Vikikaynak dökümünden telif süresi dolmuş Türkçe edebiyat ve tarih metinleri.

Kural: yazarı 1955 veya öncesinde ölmüş eserler ve anonim halk edebiyatı. Metinler depoya konmaz;
`python -m trivium.veri.fira` dökümü indirip aynı korpusu yeniden kurar.
"""
from __future__ import annotations

import bz2
import html
import random
import re
import unicodedata
import urllib.request
import xml.etree.ElementTree as ET
import zlib
from pathlib import Path

from ..ayar import KOK

HAM = KOK / "veri_ham"
DOKUM = "https://dumps.wikimedia.org/trwikisource/latest/trwikisource-latest-pages-articles.xml.bz2"
AYRAC = "\x01"  # belirtec.SON ile aynı bayt

YAZARLAR = [
    "Ömer Seyfettin", "Mehmet Âkif Ersoy", "Mehmet Akif Ersoy", "Ziya Gökalp", "Tevfik Fikret", "Ahmet Haşim",
    "Namık Kemal", "Yunus Emre", "Karacaoğlan", "Ahmet Rasim", "Hüseyin Rahmi Gürpınar", "Sabahattin Ali",
    "Halid Ziya Uşaklıgil", "Halit Ziya Uşaklıgil", "Mustafa Kemal Atatürk", "Evliya Çelebi", "Samipaşazade Sezai",
    "Recaizade Mahmud Ekrem", "Recaizade Mahmut Ekrem", "Mehmed Rauf", "Mehmet Rauf", "Ahmet Mithat", "Ahmed Midhat",
    "Kâtip Çelebi", "Orhan Veli Kanık", "Pir Sultan Abdal", "Fuzûlî", "Fuzuli", "Bâkî", "Nedîm", "Nedim", "Nef'î",
    "Dadaloğlu", "Köroğlu", "Şinasi", "Ziya Paşa", "Muallim Naci", "Cenap Şahabettin", "Cenab Şahabeddin",
    "Mehmet Emin Yurdakul", "Âşık Ömer", "Gevheri", "Erzurumlu Emrah", "Seyranî", "Kaygusuz Abdal", "Hacı Bayram",
    "Eşrefoğlu Rumi", "Süleyman Çelebi", "Şeyh Galip", "Ali Şir Nevai",
]
KOKLER = ["Nutuk", "Marifetname", "Leylâ vü Mecnûn", "Dede Korkut", "Kutadgu Bilig", "Mesnevî", "Divân-ı"]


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
    x = "".join(c for c in x if c == "\n" or unicodedata.category(c)[0] != "C")
    x = x.translate(str.maketrans("“”„‘’–—…", "\"\"\"''--.")) if x else x
    return re.sub(r"\n{3,}", "\n\n", re.sub(r"[ \t]+", " ", x)).strip()


def _uygun(baslik: str, ham: str) -> bool:
    m = re.search(r"(?:yazar|esersahibi)\s*=[ \t]*([^|\n}]*)", ham)
    kim = m.group(1) if m else ""
    if any(y in kim for y in YAZARLAR) or any(baslik.startswith(k) for k in KOKLER):
        return True
    halk = re.search(r"\[\[Kategori:[^\]]*(türkü|mani|masal|destan|ninni|bilmece|atasöz|ağıt|koşma|halk)", ham, flags=re.I)
    return bool(halk) and ("nonim" in kim or "Anonim eser" in ham)


def kur() -> list[tuple[str, str]]:
    HAM.mkdir(exist_ok=True)
    yol = HAM / "trwikisource.xml.bz2"
    if not yol.exists():
        istek = urllib.request.Request(DOKUM, headers={"User-Agent": "corpus-builder/1.0"})
        with urllib.request.urlopen(istek, timeout=120) as r:
            yol.write_bytes(r.read())
    eserler, gorulen = [], set()
    for _, el in ET.iterparse(bz2.open(yol)):
        if el.tag.split("}")[-1] != "page":
            continue
        baslik = el.find("{*}title").text
        ham = next((e.text or "" for e in el.iter() if e.tag.endswith("}text")), "")
        if el.find("{*}ns").text == "0" and _uygun(baslik, ham):
            t = _temizle(ham)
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
        sinama = [(b, t) for b, t in eserler if zlib.crc32(b.encode()) % 25 == 0]
        egitim = [(b, t) for b, t in eserler if zlib.crc32(b.encode()) % 25 != 0]
        e.write_text(AYRAC.join(t for _, t in egitim))
        s.write_text(AYRAC.join(t for _, t in sinama))
        (HAM / "fira-eserler.txt").write_text("\n".join(f"{len(t)}\t{b}" for b, t in eserler))
    return e.read_text(), s.read_text()


if __name__ == "__main__":
    e, s = metin()
    print(f"eğitim {len(e):,} karakter / {e.count(AYRAC) + 1} sayfa, sınama {len(s):,} / {s.count(AYRAC) + 1}")

"""Tattiana-mini verisi: yapay sunucu günlükleri ve savunma kararı.

Her örnek yedi satırlık bir pencere, bir karar ve kaynak adresidir. Günlükler tamamen üretilmiştir;
gerçek sistemlerden alınmış satır yoktur. Temiz pencerelerin çoğuna bilerek şüpheli görünen ama
zararsız olaylar konur (iki yanlış parola, büyük iç yedek, "select" geçen arama gibi).
"""
from __future__ import annotations

import random

KARARLAR = {
    "temiz": "Temiz",
    "kaba_kuvvet": "Kaba kuvvet",
    "port_tarama": "Port taraması",
    "sql_enjeksiyon": "SQL enjeksiyonu",
    "dizin_gezinme": "Dizin gezinme",
    "veri_sizintisi": "Veri sızıntısı",
}
SATIR = 7
BELGE_AGLARI = ["192.0.2", "198.51.100", "203.0.113"]  # RFC 5737: belgeleme için ayrılmış, kimseye ait değil
KULLANICI = ["root", "admin", "omer", "deploy", "yedek", "ayse", "web", "test", "postgres"]
SAYFA = ["/", "/urun", "/sepet", "/iletisim", "/hakkinda", "/giris", "/blog", "/api/durum"]
ARAMA = ["kahve", "select+kahve", "union+jack", "kitap", "drop+shot", "or+kan", "tablo"]
SQLI = ["1'+OR+'1'='1", "1+UNION+SELECT+parola", "x';DROP+TABLE+uye", "1+AND+SLEEP(5)", "0'+OR+1=1--", "%27+OR+1=1"]
GEZINME = ["../../etc/passwd", "..%2f..%2fetc%2fshadow", "....//....//.env", "%2e%2e/%2e%2e/id_rsa", "../../../var/log"]


def _ip(r, dis: bool) -> str:
    if dis:
        return f"{r.choice(BELGE_AGLARI)}.{r.randint(1, 254)}"
    return f"10.0.{r.randint(0, 9)}.{r.randint(2, 254)}"


def _sicak(r, ip) -> str:
    """Zararsız arka plan satırı."""
    t = r.random()
    if t < 0.35:
        return f"web {ip} GET {r.choice(SAYFA)} 200"
    if t < 0.45:
        return f"web {ip} GET /ara?q={r.choice(ARAMA)} 200"
    if t < 0.52:
        return f"web {ip} GET /urun?id={r.randint(1, 99)} {r.choice([200, 200, 404])}"
    if t < 0.70:
        return f"ssh {ip} giris tamam {r.choice(KULLANICI)}"
    if t < 0.85:
        return f"ag {ip} baglanti port={r.choice([443, 443, 80, 22])}"
    return f"ag {ip} giden {r.randint(1, 90)}MB hedef={_ip(r, r.random() < 0.5)}"


def _yaniltici(r) -> list[str]:
    ip, t = _ip(r, r.random() < 0.6), r.randrange(4)
    if t == 0:
        k = r.choice(KULLANICI)
        return [f"ssh {ip} giris hata {k}"] * r.randint(1, 2) + [f"ssh {ip} giris tamam {k}"]
    if t == 1:
        return [f"ag {_ip(r, False)} giden {r.randint(600, 4000)}MB hedef=10.0.0.5"]
    if t == 2:
        p = r.choice([443, 80, 22, 8080])
        return [f"ag {ip} baglanti port={p}"] * r.randint(3, 4)
    return [f"web {ip} GET /ara?q={r.choice(ARAMA)} 200" for _ in range(2)]


def _saldiri(r, tur, ip) -> list[str]:
    if tur == "kaba_kuvvet":
        n = r.randint(4, 5)
        tek = r.random() < 0.5
        k = r.choice(KULLANICI)
        return [f"ssh {ip} giris hata {k if tek else r.choice(KULLANICI)}" for _ in range(n)]
    if tur == "port_tarama":
        return [f"ag {ip} baglanti port={p}" for p in r.sample([21, 22, 23, 25, 80, 110, 139, 443, 445, 1433, 3306, 3389, 5432, 6379, 8080], r.randint(4, 5))]
    if tur == "sql_enjeksiyon":
        return [f"web {ip} GET /urun?id={r.choice(SQLI)} {r.choice([200, 500, 403])}" for _ in range(r.randint(1, 3))]
    if tur == "dizin_gezinme":
        return [f"web {ip} GET /indir?d={r.choice(GEZINME)} {r.choice([200, 403, 404])}" for _ in range(r.randint(1, 3))]
    hedef = _ip(r, True)
    return [f"ag {ip} giden {r.randint(600, 4000)}MB hedef={hedef}" for _ in range(r.randint(1, 3))]


def ornek(r: random.Random, sinama: bool = False, karar: str | None = None) -> tuple[str, str, str]:
    """(karar, günlük penceresi, cevap)"""
    k = karar or r.choice(list(KARARLAR))
    ip = _ip(r, k != "veri_sizintisi")
    ana = [] if k == "temiz" else _saldiri(r, k, ip)
    if k == "temiz" or r.random() < 0.4:
        for _ in range(2 if k == "temiz" else 1):
            ek = _yaniltici(r)
            if len(ana) + len(ek) <= SATIR:
                ana += ek
    dolgu = [_ip(r, r.random() < 0.6) for _ in range(3)] + ([ip] if ana and r.random() < 0.3 else [])
    while len(ana) < SATIR:
        ana.append(_sicak(r, r.choice(dolgu)))
    # Satırları karıştır ama her kaynağın kendi iç sırasını koru (hata, hata, tamam bozulmasın)
    kaynak = [s.split()[1] for s in ana]
    r.shuffle(kaynak)
    sira = {}
    for s in ana:
        sira.setdefault(s.split()[1], []).append(s)
    pencere = [sira[k_].pop(0) for k_ in kaynak]
    return k, "\n".join(pencere) + "\nKARAR ", f"{k} {'yok' if k == 'temiz' else ip}"


if __name__ == "__main__":
    r = random.Random(3)
    for k in KARARLAR:
        _, s, c = ornek(r, karar=k)
        print(s + c, end="\n\n")

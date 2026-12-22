"""Ayardan hesaplanan ve senaryo etiketli şekiller."""
from __future__ import annotations

import json
import math
import random

from ciz import AD, CIZGI, KAGIT, KOK, MUREKKEP, RENK, SOLUK, UZERI, Tuval, karistir, tr
from trivium.ayar import kisalt, yukle

SIRA = ["tattiana", "lyra", "fira"]
T = json.loads((KOK / "senaryo" / "takvim.json").read_text())
AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"]


def ay(s):
    y, a = map(int, s.split("-"))
    return (y - 2023) * 12 + a - 12  # Aralık 2023 = 0


def takvim():
    t = Tuval(1200, 690, "Üç yıllık eğitim takvimi (senaryo)", "Aralık 2023'ten Aralık 2026'ya üç modelin üçer kuşağı ve yol boyunca yaşanan sekiz olay. Kurgudur.")
    t.baslik_yaz("Üç yıl, üç kuşak", "Aralık 2023 – Aralık 2026. Dolu çubuk ön eğitim, ince çizgi arada kalan ince ayar ve veri işi.", "senaryo")
    x0, x1, ust = 60, 1150, 128
    X = lambda m: x0 + (x1 - x0) * m / 37
    for m in range(0, 38):
        yil = (m + 11) % 12 == 0
        if yil:
            t.cizgi(X(m), ust, X(m), 660, CIZGI, 1.5)
            if m < 37:
                t.yaz(X(m) + 8, ust + 12, str(2023 + (m + 11) // 12), 17, SOLUK, 600)
        elif m % 3 == 1:
            t.cizgi(X(m), ust + 24, X(m), 660, karistir(CIZGI, KAGIT, 0.45))
    for i, ad in enumerate(SIRA):
        y, r = 204 + i * 168, RENK[ad]
        t.yaz(x0, y - 14, AD[ad], 21, agirlik=750, genislik=110)
        t.cizgi(X(0.2), y + 23, X(37), y + 23, karistir(r, KAGIT, 0.55), 3)
        for k in (k for k in T["kusaklar"] if k["ayar"].startswith(ad)):
            a, b = X(ay(k["bas"])), X(ay(k["son"]) + 1)
            t.dik(a - 2, y, b - a + 4, 46, KAGIT)
            t.dik(a, y, b - a, 46, r, 4)
            p = kisalt(yukle(k["ayar"]).parametre())
            t.yaz(a + 12, y + 20, f"{AD[ad]} {k['ayar'][-1]}", 15.5, UZERI[ad], 700)
            t.yaz(a + 12, y + 38, p, 15, UZERI[ad], 450)
        olay = [o for o in T["olaylar"] if o["model"] == ad or (o["model"] is None and i == 0)]
        for o, sonra in zip(olay, olay[1:] + [None]):
            m = X(ay(o["ay"]) + 0.5)
            w = max(t.genislik(o["kisa"], 15), 60)
            sag = m + w + 14 > x1 + 30
            # etiketi sonrakine değecekse bir kat aşağı iner, böylece çizgiler yazıyı kesmez
            kat = 38 if sonra and m + w + 24 > X(ay(sonra["ay"]) + 0.5) else 0
            t.cizgi(m, y + 23, m, y + 86 + kat, MUREKKEP, 1.5)
            t.daire(m, y + 23, 6.5, KAGIT)
            t.daire(m, y + 23, 4.5, MUREKKEP)
            yy = int(o["ay"][:4]), AYLAR[int(o["ay"][5:]) - 1]
            h, d = ("sag", -9) if sag else ("sol", 9)
            t.yaz(m + d, y + 68 + kat, f"{yy[1]} {yy[0]}", 13.5, SOLUK, 600, hiza=h)
            t.yaz(m + d, y + 86 + kat, o["kisa"], 15, hiza=h)
    return t.kaydet("takvim")


def buyume():
    t = Tuval(1200, 520, "Kuşaktan kuşağa parametre", "Logaritmik ölçekte parametre sayısı. Tattiana 6,21 milyardan 114 milyara, Lyra 12 milyardan 1,01 trilyona, Fira 6,48 milyardan 59 milyara çıkar.")
    t.baslik_yaz("Kuşaktan kuşağa parametre", "Logaritmik ölçek. Lyra ikinci kuşakta uzman karışımına geçtiği için ayrılıyor.", "hesap")
    x0, x1, y0, y1 = 110, 960, 460, 120
    Y = lambda v: y0 + (y1 - y0) * (math.log10(v) - 9.5) / 2.8
    X = lambda k: x0 + 40 + (x1 - x0 - 40) * (k - 1) / 2
    for v, e in ((1e10, "10 B"), (1e11, "100 B"), (1e12, "1 T")):
        t.cizgi(x0, Y(v), x1 + 40, Y(v))
        t.yaz(x0 - 14, Y(v) + 5, e, 15, SOLUK, hiza="sag", tablo=True)
    for k in (1, 2, 3):
        t.yaz(X(k), y0 + 28, f"{k}. kuşak", 15, SOLUK, hiza="orta")
    for ad in SIRA:
        v = [yukle(f"{ad}-{k}").parametre() for k in (1, 2, 3)]
        t.yol("M" + "L".join(f"{X(k + 1):.1f} {Y(q):.1f}" for k, q in enumerate(v)), "none", RENK[ad], 2.5)
        for k, q in enumerate(v):
            t.daire(X(k + 1), Y(q), 7, KAGIT)
            t.daire(X(k + 1), Y(q), 5, RENK[ad])
        w = t.yaz(X(3) + 18, Y(v[2]) + 6, AD[ad], 18, agirlik=700)
        t.yaz(X(3) + 26 + w, Y(v[2]) + 6, kisalt(v[2]), 18, SOLUK)
    t.yaz(X(2), Y(yukle("lyra-2").parametre()) - 16, kisalt(yukle("lyra-2").parametre()), 15.5, SOLUK, hiza="orta")
    return t.kaydet("buyume")


def olcek():
    t = Tuval(1200, 560, "Gerçek ölçekte alan karşılaştırması", "Kare alanları parametre sayısıyla orantılı. Lyra 3'ün karesi 400 birim kenarlı; bu depodaki Lyra-mini aynı ölçekte bir birimlik nokta.")
    t.baslik_yaz("Aynı ölçekte dev ve mini", "Karelerin alanı parametre sayısıyla orantılı. Sağdaki nokta, bu depoda gerçekten eğitilen Lyra-mini.", "hesap")
    kenar, taban, x = 400, 528, 40
    en = yukle("lyra-3").parametre()
    for ad in ("lyra", "tattiana", "fira"):
        n = yukle(f"{ad}-3").parametre()
        s = kenar * math.sqrt(n / en)
        t.dik(x, taban - s, s, s, RENK[ad], 3)
        if s > 200:
            t.yaz(x + 20, taban - s + 40, f"{AD[ad]} 3", 24, UZERI[ad], 750, 110)
            t.yaz(x + 20, taban - s + 66, kisalt(n), 19, UZERI[ad])
        else:
            t.yaz(x, taban - s - 32, f"{AD[ad]} 3", 19, agirlik=700)
            t.yaz(x, taban - s - 11, kisalt(n), 17, SOLUK)
        x += s + 40
    n = yukle("lyra-mini").parametre()
    s = kenar * math.sqrt(n / en)
    X = 900
    t.dik(X, taban - s, s, s, RENK["lyra"])
    t.yol(f"M{X + 6} {taban - 8}C{X + 30} {taban - 60} {X + 20} {taban - 100} {X + 44} {taban - 132}", "none", MUREKKEP, 1.5)
    t.yaz(X + 52, taban - 150, "Lyra-mini", 19, agirlik=700)
    t.yaz(X + 52, taban - 128, kisalt(n), 17, SOLUK)
    t.yaz(X + 52, taban - 106, f"{tr(en / n)} kat küçük", 17, SOLUK)
    return t.kaydet("olcek")


def karisim():
    t = Tuval(1200, 440, "Eğitim verisi karışımı (senaryo)", "; ".join(f"{AD[a]}: " + ", ".join(f"{b} yüzde {v}" for b, v in T["karisim"][a]) for a in SIRA))
    t.baslik_yaz("Her modele kendi kütüphanesi", "Üçüncü kuşak için tasarlanan ön eğitim karışımı, belirteç yüzdesi.", "senaryo")
    x0, en = 40, 1120
    for i, ad in enumerate(SIRA):
        y, x = 140 + i * 100, x0
        t.yaz(x0, y - 10, AD[ad], 18, agirlik=700)
        for j, (b, v) in enumerate(T["karisim"][ad]):
            w = en * v / 100
            genel = j == 3
            renk = karistir(MUREKKEP, KAGIT, 0.72) if genel else karistir(RENK[ad], KAGIT, [0, 0.28, 0.5][j])
            t.dik(x, y, w - 2, 28, renk, 4)
            koyu = genel or ad == "fira" or j == 2
            t.yaz(x + 10, y + 19.5, f"%{v}", 15, MUREKKEP if koyu else "#FFFFFF", 700)
            t.yaz(x, y + 48, b, 15, SOLUK)
            x += w
    return t.kaydet("veri-karisimi")


def egri(son, n, r, sicrama=None):
    """Kurgu kayıp eğrisi: üs yasası + küçük gürültü."""
    bas = 9.6
    y, g = [], 0.0
    for i in range(n):
        u = i / (n - 1)
        g = 0.8 * g + r.gauss(0, 0.012)
        v = son + (bas - son) * (1 + 220 * u) ** -0.92 + g * (1.1 - 0.7 * u)
        if sicrama and i >= sicrama:
            v += 1.5 * math.exp(-(i - sicrama) / 5)
        y.append(v)
    return y


def kayip3():
    t = Tuval(1200, 640, "Üç yıllık kayıp eğrisi (senaryo)", "Dokuz ön eğitimin kurgu kayıp eğrileri. Her kuşak yüksekten başlar ve bir öncekinden daha aşağıda biter. Tattiana 3'te Şubat 2026'da bir sıçrama vardır.")
    t.baslik_yaz("Üç yılın kayıp eğrisi", "Her kuşak sıfırdan başlıyor ve öncekinden aşağıda bitiyor. Eğriler ölçülmedi, senaryo için üretildi.", "senaryo")
    x0, x1 = 100, 1080
    X = lambda m: x0 + (x1 - x0) * m / 37
    for i, ad in enumerate(SIRA):
        ust = 128 + i * 164
        y0, y1 = ust + 128, ust
        Y = lambda v: y0 + (y1 - y0) * (min(v, 5.2) - 1) / 4
        for v in (1, 3, 5):
            t.cizgi(x0, Y(v), x1, Y(v))
            t.yaz(x0 - 12, Y(v) + 5, str(v), 14, SOLUK, hiza="sag", tablo=True)
        t.yaz(x1 + 14, ust + 14, AD[ad], 18, agirlik=700)
        r = random.Random(ad)
        for k in (k for k in T["kusaklar"] if k["ayar"].startswith(ad)):
            a, b = ay(k["bas"]), ay(k["son"]) + 1
            n = int((b - a) * 22)
            s = int(n * (ay("2026-02") + 0.5 - a) / (b - a)) if k["ayar"] == "tattiana-3" else None
            e = egri(k["son_kayip"], n, r, s)
            p = [(X(a + (b - a) * j / (n - 1)), Y(v)) for j, v in enumerate(e) if v <= 5.2]
            t.yol("M" + "L".join(f"{q:.1f} {w:.1f}" for q, w in p), "none", RENK[ad], 2)
            t.daire(*p[-1], 6, KAGIT)
            t.daire(*p[-1], 4, RENK[ad])
            t.yaz(p[-1][0], p[-1][1] - 13, tr(k["son_kayip"], 2), 15, agirlik=600, hiza="orta")
            if s:
                sx, sy = X(ay("2026-02") + 0.5), Y(e[s])
                t.yaz(sx + 4, sy - 12, "Şub 2026: sıçrama", 14, SOLUK, hiza="orta")
    for m in (1, 7, 13, 19, 25, 31):
        t.yaz(X(m), 612, f"{AYLAR[(m + 11) % 12]} {2023 + (m + 11) // 12}", 14, SOLUK, hiza="orta")
    return t.kaydet("kayip-3-yil")


def mimari():
    t = Tuval(1200, 760, "Ortak mimari", "Tek blok şeması: norm, gruplu sorgu dikkati, norm, ileri ağ. Tattiana ve Fira yoğun SwiGLU kullanır; Lyra'da bir yönlendirici her belirteç için birkaç uzman seçer.")
    t.baslik_yaz("Tek mimari, iki ileri ağ", "Bütün modeller trivium/model.py dosyasından kurulur. Tattiana ve Fira yoğun, Lyra uzman karışımı.", "hesap")
    gri = karistir(MUREKKEP, KAGIT, 0.88)

    def kutu(x, y, w, h, s, renk=gri, yazi=MUREKKEP, alt=None):
        t.dik(x, y, w, h, renk, 6)
        t.yaz(x + w / 2, y + h / 2 + (5.5 if not alt else -2), s, 17, yazi, 650, hiza="orta")
        if alt:
            t.yaz(x + w / 2, y + h / 2 + 18, alt, 14, yazi, hiza="orta")

    def ok(x1, y1, x2, y2):
        t.cizgi(x1, y1, x2, y2, MUREKKEP, 1.8)
        a = math.atan2(y2 - y1, x2 - x1)
        t.yol("M" + "L".join(f"{x2 + 9 * math.cos(a + d):.1f} {y2 + 9 * math.sin(a + d):.1f}" for d in (2.6,)) + f"L{x2} {y2}L{x2 + 9 * math.cos(a - 2.6):.1f} {y2 + 9 * math.sin(a - 2.6):.1f}", "none", MUREKKEP, 1.8)

    # gövde, yukarıdan aşağı
    cx, w = 220, 260
    kutu(cx - w / 2, 112, w, 44, "Belirteç gömme")
    ok(cx, 156, cx, 200)
    t.dik(60, 188, 330, 436, "none", 12, f'stroke="{SOLUK}" stroke-width="1.5"')
    t.yaz(378, 214, "× katman", 15, SOLUK, 600, hiza="sag")
    kutu(cx - w / 2, 230, w, 38, "RMSNorm")
    ok(cx, 268, cx, 290)
    kutu(cx - w / 2, 290, w, 66, "Gruplu sorgu dikkati", MUREKKEP, KAGIT, "RoPE, nedensel maske")
    ok(cx, 356, cx, 382)
    kutu(cx - w / 2, 432, w, 38, "RMSNorm")
    ok(cx, 404, cx, 432)
    ok(cx, 470, cx, 494)
    kutu(cx - w / 2, 494, w, 66, "İleri ağ", MUREKKEP, KAGIT, "yoğun ya da uzmanlı")
    ok(cx, 560, cx, 584)
    for y, g in ((393, 216), (595, 418)):  # artık bağlantılar
        t.daire(cx, y, 11, KAGIT, f'stroke="{MUREKKEP}" stroke-width="1.8"')
        t.cizgi(cx - 5.5, y, cx + 5.5, y, MUREKKEP, 1.8)
        t.cizgi(cx, y - 5.5, cx, y + 5.5, MUREKKEP, 1.8)
        t.yol(f"M{cx} {g}H76V{y}H{cx - 12}", "none", MUREKKEP, 1.8)
    ok(cx, 606, cx, 660)
    kutu(cx - w / 2, 660, w, 44, "RMSNorm, çıkış")
    # ileri ağ ayrıntısı
    t.yol(f"M{cx + w / 2 + 4} 527C420 527 410 200 452 200", "none", SOLUK, 1.5)
    t.yol(f"M{cx + w / 2 + 4} 527C420 527 410 500 452 500", "none", SOLUK, 1.5)
    t.yaz(470, 146, "Yoğun", 20, agirlik=700)
    t.yaz(470, 170, "Tattiana ve Fira", 15.5, SOLUK)
    yy = 200
    kutu(470, yy, 150, 40, "kapı, SiLU", RENK["tattiana"], "#FFFFFF")
    kutu(470, yy + 56, 150, 40, "iç", RENK["tattiana"], "#FFFFFF")
    t.daire(668, yy + 48, 14, KAGIT, f'stroke="{MUREKKEP}" stroke-width="1.8"')
    t.yaz(668, yy + 54, "×", 18, agirlik=600, hiza="orta")
    ok(620, yy + 20, 657, yy + 40)
    ok(620, yy + 76, 657, yy + 56)
    ok(682, yy + 48, 720, yy + 48)
    kutu(720, yy + 28, 130, 40, "dış", RENK["tattiana"], "#FFFFFF")
    t.yaz(470, 384, "Uzman karışımı", 20, agirlik=700)
    a = yukle("lyra-mini")
    b = yukle("lyra-3")
    t.yaz(470, 408, f"Lyra. Mini modelde {a.uzman} uzmandan {a.secilen}'si, Lyra 3'te {b.uzman} uzmandan {b.secilen}'i çalışır.", 15.5, SOLUK)
    kutu(470, 482, 130, 52, "Yönlendirici", MUREKKEP, KAGIT)
    for k in range(6):
        yk = 430 + k * 28
        sec = k in (1, 4)
        t.yol(f"M600 508C640 508 650 {yk + 10} 690 {yk + 10}", "none", RENK["lyra"] if sec else CIZGI, 3 if sec else 1.5)
        t.dik(690, yk, 160, 20, RENK["lyra"] if sec else karistir(RENK["lyra"], KAGIT, 0.82), 4)
        t.yaz(770, yk + 15, f"uzman {k + 1}", 13.5, "#FFFFFF" if sec else SOLUK, 600, hiza="orta")
        if sec:
            t.yol(f"M850 {yk + 10}C880 {yk + 10} 880 508 902 508", "none", RENK["lyra"], 3)
    t.daire(916, 508, 14, KAGIT, f'stroke="{MUREKKEP}" stroke-width="1.8"')
    t.cizgi(909, 508, 923, 508, MUREKKEP, 1.8)
    t.cizgi(916, 501, 916, 515, MUREKKEP, 1.8)
    # sayılar
    S = [("", [f"{AD[x]} 3" for x in SIRA])]
    A = [yukle(f"{x}-3") for x in SIRA]
    S += [("Gizli boyut", [tr(q.boyut) for q in A]), ("Kafa / KV", [f"{q.kafa} / {q.kv_kafa}" for q in A]), ("İleri boyut", [tr(q.ileri) for q in A])]
    for i, (h, v) in enumerate(S):
        y = 640 + i * 28
        if i:
            t.cizgi(470, y - 19, 1160, y - 19)
        t.yaz(470, y, h, 15.5, SOLUK)
        for j, q in enumerate(v):
            t.yaz(760 + j * 200, y, q, 15.5, agirlik=700 if not i else 400, hiza="sag", tablo=bool(i))
    return t.kaydet("mimari")


if __name__ == "__main__":
    for f in (takvim, buyume, olcek, karisim, kayip3, mimari):
        print(f.__name__, f())

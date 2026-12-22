"""Ayardan hesaplanan ve senaryo etiketli şekiller."""
from __future__ import annotations

import json
import math
import random

from ciz import AD, CAM, ISIK, IZGARA, KENAR, KOK, LOS, PARLAK, ZEMIN, Tuval, karistir, tr, uzeri
from obscure.ayar import kisalt, yukle

SIRA = ["tattiana", "lyra", "fira"]
T = json.loads((KOK / "senaryo" / "takvim.json").read_text())
AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"]


def ay(s):
    y, a = map(int, s.split("-"))
    return (y - 2023) * 12 + a - 12  # Aralık 2023 = 0


def takvim():
    t = Tuval(1200, 640, "Üç yıllık eğitim takvimi (senaryo)", "Aralık 2023'ten Aralık 2026'ya üç modelin üçer kuşağı ve yol boyunca yaşanan sekiz olay. Kurgudur.")
    t.baslik_yaz("Üç yıl, üç kuşak", "Aralık 2023 – Aralık 2026. Yanan çubuk ön eğitim, sönük çizgi arada kalan ince ayar ve veri işi.", "senaryo")
    t.tanim.append('<filter id="pus" x="-10%" y="-200%" width="120%" height="500%"><feGaussianBlur stdDeviation="8"/></filter>')
    x0, x1, ust, alt = 164, 1160, 122, 608
    X = lambda m: x0 + (x1 - x0) * m / 37
    for m in range(1, 38, 12):
        t.cizgi(X(m), ust, X(m), alt)
        if m < 37:
            t.yaz(X(m) + 9, ust + 13, str(2023 + (m + 11) // 12), 17, LOS, 600)
    for i, ad in enumerate(SIRA):
        y, r = 204 + i * 158, PARLAK[ad]
        t.ad(40, y + 7, AD[ad], r, 21)
        t.cizgi(X(0), y, X(37), y, karistir(r, ZEMIN, 0.62), 2)
        for k in (k for k in T["kusaklar"] if k["ayar"].startswith(ad)):
            a, b = X(ay(k["bas"])), X(ay(k["son"]) + 1)
            ad_k, p = f"{AD[ad]} {k['ayar'][-1]}", kisalt(yukle(k["ayar"]).parametre())
            w = t.genislik(ad_k, 17, 700) + 9
            t.dik(a, y - 34, w + t.genislik(p, 17) + 3, 22, ZEMIN)  # yıl çizgisi yazının arkasında kesilir
            t.dik(a, y - 7, b - a, 14, r, 7, 'filter="url(#pus)" opacity=".55"')
            t.dik(a - 3, y - 7, b - a + 6, 14, ZEMIN)
            t.dik(a, y - 7, b - a, 14, r, 4)
            t.yaz(a, y - 18, ad_k, 17, agirlik=700)
            t.yaz(a + w, y - 18, p, 17, LOS)
        olay = [o for o in T["olaylar"] if o["model"] == ad or (o["model"] is None and i == 0)]
        for o, sonra in zip(olay, olay[1:] + [None]):
            m = X(ay(o["ay"]) + 0.5)
            w = max(t.genislik(o["kisa"], 16.5), 60)
            sag = m + w + 14 > x1
            # etiketi sonrakine değecekse bir kat aşağı iner, böylece çizgiler yazıyı kesmez
            kat = 42 if sonra and m + w + 24 > X(ay(sonra["ay"]) + 0.5) else 0
            t.cizgi(m, y, m, y + 58 + kat, LOS, 1.5)
            t.daire(m, y, 6.5, ZEMIN)
            t.daire(m, y, 4.5, ISIK)
            h, d = ("sag", -10) if sag else ("sol", 10)
            t.dik(m + d - (w + 3 if sag else 3), y + 24 + kat, w + 6, 40, ZEMIN)
            t.yaz(m + d, y + 38 + kat, f"{AYLAR[int(o['ay'][5:]) - 1]} {o['ay'][:4]}", 15, LOS, 600, hiza=h)
            t.yaz(m + d, y + 58 + kat, o["kisa"], 16.5, hiza=h)
    return t.kaydet("takvim")


def buyume():
    t = Tuval(1200, 580, "Kuşaktan kuşağa parametre", "Logaritmik ölçekte parametre sayısı. Tattiana 6,21 milyardan 114 milyara, Lyra 12 milyardan 1,01 trilyona, Fira 6,48 milyardan 59 milyara çıkar.")
    t.baslik_yaz("Kuşaktan kuşağa parametre", "Logaritmik ölçek. Lyra ikinci kuşakta uzman karışımına geçtiği için ayrılıyor.", "hesap")
    x0, x1, y0, y1 = 190, 1010, 400, 130
    Y = lambda v: y0 + (y1 - y0) * (math.log10(v) - 9.7) / 2.3
    X = lambda k: x0 + 60 + (x1 - x0 - 60) * (k - 1) / 2
    for v, e in ((1e10, "10 B"), (1e11, "100 B"), (1e12, "1 T")):
        t.cizgi(x0, Y(v), x1, Y(v))
        t.yaz(x0 - 16, Y(v) + 5.5, e, 16, LOS, hiza="sag", tablo=True)
    for k in (1, 2, 3):
        t.cizgi(X(k), y1 - 10, X(k), y0 + 26)
        t.yaz(X(k), y0 + 48, f"{k}. kuşak", 16, LOS, 600, hiza="orta")
    V = {ad: [yukle(f"{ad}-{k}").parametre() for k in (1, 2, 3)] for ad in SIRA}
    for ad, v in V.items():
        t.yol("M" + "L".join(f"{X(k + 1):.1f} {Y(q):.1f}" for k, q in enumerate(v)), "none", PARLAK[ad], 2.5)
    for ad, v in V.items():
        for k, q in enumerate(v):
            t.uc(X(k + 1), Y(q), PARLAK[ad], hale=20 if k == 2 else 0)
        t.yaz(X(3) + 24, Y(v[2]) + 6.5, AD[ad], 19, agirlik=700)
    # eğrinin altındaki çizelge aynı sütunları kullanır
    for i, ad in enumerate(sorted(SIRA, key=lambda a: -V[a][2])):
        y = y0 + 82 + i * 32
        t.cizgi(40, y - 21, 1160, y - 21)
        t.ad(40, y, AD[ad], PARLAK[ad], 17)
        for k, q in enumerate(V[ad]):
            t.yaz(X(k + 1), y, kisalt(q), 17, agirlik=600 if k == 2 else 400, hiza="orta")
    return t.kaydet("buyume")


def olcek():
    t = Tuval(1200, 560, "Gerçek ölçekte alan karşılaştırması", "Kare alanları parametre sayısıyla orantılı. Lyra 3'ün karesi 400 birim kenarlı; bu depodaki Lyra-mini aynı ölçekte bir birimlik nokta.")
    t.baslik_yaz("Aynı ölçekte dev ve mini", "Karelerin alanı parametre sayısıyla orantılı. Büyütecin altındaki, bu depoda gerçekten eğitilen Lyra-mini.", "hesap")
    kenar, taban, x = 400, 520, 40
    en = yukle("lyra-3").parametre()
    for ad in ("lyra", "tattiana", "fira"):
        n = yukle(f"{ad}-3").parametre()
        s = kenar * math.sqrt(n / en)
        r = PARLAK[ad]
        t.dik(x, taban - s, s, s, r, 4)
        if s > 200:
            t.yaz(x + 24, taban - s + 48, f"{AD[ad]} 3", 30, uzeri(r), 700)
            t.yaz(x + 24, taban - s + 78, kisalt(n), 22, uzeri(r), 500)
        else:
            t.yaz(x, taban - s - 38, f"{AD[ad]} 3", 20, agirlik=700)
            t.yaz(x, taban - s - 14, kisalt(n), 18, LOS)
        x += s + 36
    n = yukle("lyra-mini").parametre()
    s = kenar * math.sqrt(n / en)
    # nokta gerçek boyunda; büyüteç onu kenarından 90 kat büyütür
    X, buyut = 838, 90
    bx, by, br, S = 1010, 244, 104, s * buyut
    uz = math.hypot(bx - X, by - taban)
    yon, ac = math.atan2(by - taban, bx - X), math.acos(br / uz)
    a, b = ((bx + br * math.cos(yon + math.pi + d), by + br * math.sin(yon + math.pi + d)) for d in (ac, -ac))
    t.yol(f"M{X} {taban}L{a[0]:.1f} {a[1]:.1f}L{b[0]:.1f} {b[1]:.1f}Z",
          t.gecis("linear", ISIK, (0, 0.34), (1, 0.05), yon=f'gradientUnits="userSpaceOnUse" x1="{X}" y1="{taban}" x2="{bx}" y2="{by}"'))
    t.daire(bx, by, br, CAM, f'stroke="{LOS}" stroke-width="1.5"')
    t.dik(bx - S / 2, by - S / 2, S, S, PARLAK["lyra"], 3)
    t.hale(X, taban, 20, ISIK, 0.5)
    t.dik(X - s / 2, taban - s / 2, s, s, ISIK)
    t.yaz(978, 430, "Lyra-mini", 24, agirlik=700)
    t.yaz(978, 457, kisalt(n), 19, LOS)
    t.yaz(978, 482, f"{tr(en / n)} kat küçük", 19, LOS)
    t.yaz(978, 512, f"Büyüteç: kenardan {buyut} kat", 15.5, LOS)
    return t.kaydet("olcek")


def karisim():
    t = Tuval(1200, 440, "Eğitim verisi karışımı (senaryo)", "; ".join(f"{AD[a]}: " + ", ".join(f"{b} yüzde {v}" for b, v in T["karisim"][a]) for a in SIRA))
    t.baslik_yaz("Her modele kendi kütüphanesi", "Üçüncü kuşak için tasarlanan ön eğitim karışımı, belirteç yüzdesi.", "senaryo")
    x0, en = 40, 1120
    for i, ad in enumerate(SIRA):
        y, x = 146 + i * 105, x0
        t.yaz(x0, y - 11, AD[ad], 19, agirlik=700)
        for j, (b, v) in enumerate(T["karisim"][ad]):
            w = en * v / 100
            renk = karistir(ZEMIN, ISIK, 0.24) if j == 3 else karistir(PARLAK[ad], ZEMIN, [0, 0.36, 0.6][j])
            t.dik(x, y, w - (2 if j < 3 else 0), 28, renk, 4)
            t.yaz(x + 11, y + 20, f"%{v}", 16, uzeri(renk), 700)
            t.yaz(x, y + 49, b, 16, LOS)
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
    x0, x1 = 212, 1160
    X = lambda m: x0 + (x1 - x0) * m / 37
    for i, ad in enumerate(SIRA):
        ust = 130 + i * 160
        y0, y1 = ust + 128, ust
        Y = lambda v: y0 + (y1 - y0) * (min(v, 5.2) - 1) / 4
        for v in (1, 3, 5):
            t.cizgi(x0, Y(v), x1, Y(v))
            t.yaz(x0 - 14, Y(v) + 5, str(v), 15, LOS, hiza="sag", tablo=True)
        t.ad(40, Y(3) + 7, AD[ad], PARLAK[ad], 20)
        r = random.Random(ad)
        for k in (k for k in T["kusaklar"] if k["ayar"].startswith(ad)):
            a, b = ay(k["bas"]), ay(k["son"]) + 1
            n = int((b - a) * 22)
            s = int(n * (ay("2026-02") + 0.5 - a) / (b - a)) if k["ayar"] == "tattiana-3" else None
            e = egri(k["son_kayip"], n, r, s)
            p = [(X(a + (b - a) * j / (n - 1)), Y(v)) for j, v in enumerate(e) if v <= 5.2]
            t.yol("M" + "L".join(f"{q:.1f} {w:.1f}" for q, w in p), "none", PARLAK[ad], 2)
            t.uc(*p[-1], PARLAK[ad])
            t.yaz(p[-1][0], p[-1][1] - 16, tr(k["son_kayip"], 2), 17, agirlik=600, hiza="orta")
            if s:
                sx, sy = X(ay("2026-02") + 0.5), Y(e[s])
                t.yaz(sx + 4, sy - 12, "Şub 2026: sıçrama", 15.5, LOS, hiza="orta")
    for m in (1, 7, 13, 19, 25, 31):
        t.yaz(X(m), 610, f"{AYLAR[(m + 11) % 12]} {2023 + (m + 11) // 12}", 15, LOS, hiza="orta")
    return t.kaydet("kayip-3-yil")


def mimari():
    t = Tuval(1200, 736, "Ortak mimari", "Tek blok şeması: norm, gruplu sorgu dikkati, norm, ileri ağ. Tattiana ve Fira yoğun SwiGLU kullanır; Lyra'da bir yönlendirici her belirteç için birkaç uzman seçer.")
    t.baslik_yaz("Tek mimari, iki ileri ağ", "Bütün modeller obscure/model.py dosyasından kurulur. Tattiana ve Fira yoğun, Lyra uzman karışımı.", "hesap")
    kutu_r, hat = karistir(ZEMIN, ISIK, 0.15), 1.8

    def kutu(x, y, w, h, s, alt=None, renk=kutu_r, boy=17):
        t.dik(x, y, w, h, renk, 6)
        t.yaz(x + w / 2, y + h / 2 + (6 if not alt else -3), s, boy, uzeri(renk), 600, hiza="orta")
        if alt:
            t.yaz(x + w / 2, y + h / 2 + 19, alt, 15.5, uzeri(renk), hiza="orta")

    def ok(x1, y1, x2, y2, renk=LOS):
        a = math.atan2(y2 - y1, x2 - x1)
        u = [(x2 + 8 * math.cos(a + d), y2 + 8 * math.sin(a + d)) for d in (2.6, -2.6)]
        t.yol(f"M{x1} {y1}L{x2} {y2}M{u[0][0]:.1f} {u[0][1]:.1f}L{x2} {y2}L{u[1][0]:.1f} {u[1][1]:.1f}", "none", renk, hat)

    def dugum(x, y, carpi=False):
        t.daire(x, y, 13, ZEMIN, f'stroke="{ISIK}" stroke-width="{hat}"')
        d = 4.2 if carpi else 0
        for q, w in (((-6, 0), (6, 0)), ((0, -6), (0, 6))) if not carpi else (((-d, -d), (d, d)), ((-d, d), (d, -d))):
            t.cizgi(x + q[0], y + q[1], x + w[0], y + w[1], ISIK, hat)

    # gövde, yukarıdan aşağı
    cx, w = 226, 250
    sol = cx - w / 2
    kutu(sol, 114, w, 44, "Belirteç gömme")
    t.dik(40, 184, 364, 428, "none", 12, f'stroke="{KENAR}" stroke-width="1.5"')
    t.yaz(390, 208, "× katman", 16, LOS, 600, hiza="sag")
    ok(cx, 158, cx, 228)
    kutu(sol, 230, w, 38, "RMSNorm")
    ok(cx, 268, cx, 288)
    kutu(sol, 290, w, 66, "Gruplu sorgu dikkati", "RoPE, nedensel maske", ISIK)
    ok(cx, 356, cx, 372)
    ok(cx, 400, cx, 438)
    kutu(sol, 440, w, 38, "RMSNorm")
    ok(cx, 478, cx, 498)
    kutu(sol, 500, w, 66, "İleri ağ", "yoğun ya da uzmanlı", ISIK)
    ok(cx, 566, cx, 573)
    for ayrim, y in ((206, 387), (416, 588)):  # artık bağlantılar
        t.yol(f"M{cx} {ayrim}H64V{y}H{cx - 14}", "none", LOS, hat)
        t.daire(cx, ayrim, 3, LOS)
        dugum(cx, y)
    ok(cx, 602, cx, 638)
    kutu(sol, 640, w, 44, "RMSNorm, çıkış")
    # ileri ağın içi: kutudan sağdaki levhaya düşen ışık
    px, pu, pa = 470, 114, 560
    t.yol(f"M{sol + w} 500L{px} {pu + 12}V{pa - 12}L{sol + w} 566Z", t.gecis("linear", ISIK, (0, 0.3), (1, 0.07)))
    t.dik(px, pu, 690, pa - pu, CAM, 12)
    t.cizgi(px, 278, 1160, 278, ZEMIN, 3)
    t.yaz(px + 24, 152, "Yoğun", 21, agirlik=700)
    t.ad(px + 24, 182, "Tattiana", PARLAK["tattiana"], 16)
    t.ad(px + 24, 207, "Fira", PARLAK["fira"], 16)
    kutu(700, 146, 150, 42, "kapı, SiLU")
    kutu(700, 204, 150, 42, "iç")
    ok(850, 167, 891, 188)
    ok(850, 225, 891, 204)
    dugum(905, 196, carpi=True)
    ok(919, 196, 984, 196)
    kutu(986, 175, 150, 42, "dış")
    t.yaz(px + 24, 318, "Uzman karışımı", 21, agirlik=700)
    t.ad(px + 24, 348, "Lyra", PARLAK["lyra"], 16)
    a, b = yukle("lyra-mini"), yukle("lyra-3")
    for y, m, q in ((392, "Lyra-mini", f"{a.uzman} uzmandan {a.secilen}'si çalışır"), (448, "Lyra 3", f"{b.uzman} uzmandan {b.secilen}'i çalışır")):
        t.yaz(px + 24, y, m, 16, agirlik=600)
        t.yaz(px + 24, y + 22, q, 16, LOS)
    kutu(740, 398, 126, 44, "Yönlendirici", renk=ISIK)
    for sec in (False, True):  # seçilen yollar üstte
        for k in (k for k in range(6) if (k in (1, 4)) == sec):
            yk = 306 + k * 40
            r = PARLAK["lyra"] if sec else karistir(CAM, PARLAK["lyra"], 0.2)
            t.yol(f"M866 420C898 420 892 {yk + 14} 926 {yk + 14}", "none", PARLAK["lyra"] if sec else KENAR, 3 if sec else 1.5)
            t.dik(926, yk, 130, 28, r, 5)
            t.yaz(991, yk + 19.5, f"uzman {k + 1}", 15.5, uzeri(r) if sec else LOS, 600, hiza="orta")
            if sec:
                t.yol(f"M1056 {yk + 14}C1090 {yk + 14} 1078 420 1105 420", "none", PARLAK["lyra"], 3)
    dugum(1118, 420)
    # sayılar
    S = [("", [f"{AD[x]} 3" for x in SIRA])]
    A = [yukle(f"{x}-3") for x in SIRA]
    S += [("Gizli boyut", [tr(q.boyut) for q in A]), ("Kafa / KV", [f"{q.kafa} / {q.kv_kafa}" for q in A]), ("İleri boyut", [tr(q.ileri) for q in A])]
    for i, (h, v) in enumerate(S):
        y = 600 + i * 32
        if i:
            t.cizgi(px, y - 21, 1160, y - 21)
        t.yaz(px + 24, y, h, 16.5, LOS)
        for j, q in enumerate(v):
            t.yaz(786 + j * 175, y, q, 16.5, agirlik=700 if not i else 400, hiza="sag", tablo=bool(i))
    return t.kaydet("mimari")


if __name__ == "__main__":
    for f in (takvim, buyume, olcek, karisim, kayip3, mimari):
        print(f.__name__, f())

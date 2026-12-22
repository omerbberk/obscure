"""Mini modellerin gerçek ölçümleri. Girdi yalnızca olcumler/*.json."""
from __future__ import annotations

import json
import math
import sys

from ciz import HARFLER, ISIK, IZGARA, KOK, LOS, PARLAK, ZEMIN, Tuval, karistir, pozla, tr, uzeri
from obscure.veri.lyra import GOREVLER
from obscure.veri.tattiana import KARARLAR

SIRA = ["tattiana", "lyra", "fira"]
oku = lambda ad: json.loads((KOK / "olcumler" / f"{ad}.json").read_text())


def yumusat(d, k=5):
    v = [q for _, q in d]
    return [(a, sum(v[max(0, i - k) : i + 1]) / len(v[max(0, i - k) : i + 1])) for i, (a, _) in enumerate(d)]


def kayip():
    E = {a: oku(f"{a}-egitim") for a in SIRA}
    t = Tuval(1200, 490, "Mini modellerin eğitim kaybı", "; ".join(f"{E[a]['model']} {E[a]['kayip'][0][1]:.2f} kayıptan {E[a]['kayip'][-1][1]:.3f} kayba indi" for a in SIRA))
    t.baslik_yaz("Mini modellerin eğitim kaybı", f"{E['lyra']['donanim']} üzerinde. Logaritmik ölçek; Tattiana ve Lyra'da yalnız cevap belirteçlerinin kaybı.", "olcum")
    for i, a in enumerate(SIRA):
        e, x0 = E[a], 98 + i * 382
        en, y0, y1 = 232, 424, 194
        enaz = min(q for _, q in e["kayip"])
        alt = 0 if enaz > 1 else -4 if enaz < 1e-3 else -3
        Y = lambda v: y0 + (y1 - y0) * (math.log10(max(v, 10.0**alt)) - alt) / (1 - alt)
        for v in [1, 2, 5, 10] if alt == 0 else [10.0**p for p in range(alt, 2)]:
            t.cizgi(x0, Y(v), x0 + en, Y(v))
            t.yaz(x0 - 12, Y(v) + 5, tr(v, max(0, -math.floor(math.log10(v)))), 15, LOS, hiza="sag", tablo=True)
        p = [(x0 + en * s / e["adim"], Y(v)) for s, v in yumusat(e["kayip"])]
        t.yol("M" + "L".join(f"{q:.1f} {w:.1f}" for q, w in p), "none", PARLAK[a], 2.2)
        t.uc(*p[-1], PARLAK[a])
        son = yumusat(e["kayip"])[-1][1]
        t.yaz(p[-1][0] + 15, p[-1][1] + 6, tr(son, 2 if son > 0.1 else 4), 17, agirlik=600)
        sol = 40 + i * 382
        t.ad(sol, 134, e["model"], PARLAK[a], 20)
        t.yaz(sol, 160, f"{tr(e['parametre'] / 1e6, 1)} M parametre, {tr(e['sure_sn'] / 60)} dakika", 16, LOS)
        t.yaz(x0, y0 + 27, "0", 15, LOS)
        t.yaz(x0 + en, y0 + 27, f"{tr(e['adim'])} adım", 15, LOS, hiza="sag")
    return t.kaydet("mini-kayip")


def lyra_ogrenme():
    e, s = oku("lyra-egitim"), oku("lyra-sinama")
    g = sorted(s["gorev"], key=lambda q: -s["tam_dogru"][q])
    t = Tuval(1200, 556, "Lyra-mini konuları hangi sırayla öğrendi", ", ".join(f"{GOREVLER[q]} yüzde {int(s['tam_dogru'][q] * 100 + 0.5)}" for q in g))
    t.baslik_yaz("Lyra-mini konuları hangi sırayla öğrendi", "Eğitimde hiç görmediği sorularda, ara adımlar dahil harfi harfine doğru cevap oranı.", "olcum")
    r, en, boy = PARLAK["lyra"], 222, 112
    for i, q in enumerate(g):
        x0, y1 = 92 + (i % 4) * 282, 164 + (i // 4) * 206
        for v in (0, 0.5, 1):
            t.cizgi(x0, y1 + boy * (1 - v), x0 + en, y1 + boy * (1 - v))
            if i % 4 == 0:
                t.yaz(x0 - 12, y1 + boy * (1 - v) + 5, f"%{v * 100:.0f}" if v else "0", 15, LOS, hiza="sag")
        p = [(x0 + en * a / e["adim"], y1 + boy * (1 - d[q])) for a, d in e["sinama"]]
        d = "M" + "L".join(f"{a:.1f} {b:.1f}" for a, b in p)
        t.yol(d + f"L{x0 + en} {y1 + boy}L{x0} {y1 + boy}Z", t.gecis("linear", r, (0, 0.26), (1, 0.02), yon='x1="0" y1="0" x2="0" y2="1"'))
        t.yol(d, "none", r, 2.2)
        t.uc(*p[-1], r, hale=16)
        t.yaz(x0, y1 - 16, GOREVLER[q], 17.5, agirlik=600)
        t.yaz(x0 + en, y1 - 16, f"%{int(s['tam_dogru'][q] * 100 + 0.5)}", 17.5, agirlik=700, hiza="sag")
        t.yaz(x0, y1 + boy + 23, "0", 15, LOS)
        t.yaz(x0 + en, y1 + boy + 23, f"{tr(e['adim'])} adım", 15, LOS, hiza="sag")
    t.sar(92 + 3 * 282, 164 + 206 + 14, "Sağ üstteki sayı eğitim bitince, konu başına en çok 200 soruyla ölçüldü.", en, 16, renk=LOS)
    return t.kaydet("lyra-ogrenme")


def lyra_uzman():
    s = oku("lyra-sinama")
    k = max(range(len(s["bilgi_bit"])), key=lambda i: s["bilgi_bit"][i])
    P, E = s["uzman_payi"][k], len(s["uzman_payi"][k][0])
    t = Tuval(1200, 530, "Lyra-mini'de hangi konuya hangi uzman bakıyor", "; ".join(f"{GOREVLER[g]}: en çok uzman {max(range(E), key=lambda j: P[i][j]) + 1}, yüzde {max(P[i]) * 100:.0f}" for i, g in enumerate(s["gorev"])))
    t.baslik_yaz("Hangi konuya hangi uzman bakıyor", f"Lyra-mini'nin {k + 2}. katmanı, cevap yazılırken uzmanlara düşen ağırlık payı. Uzmanlara konu atanmadı, bölüşüm eğitimde oluştu.", "olcum")
    x0, y0, w, h = 188, 154, 162, 45
    enb = max(max(q) for q in P)
    for j in range(E):
        t.yaz(x0 + j * w + w / 2, y0 - 14, f"uzman {j + 1}", 16, LOS, hiza="orta")
    for i, g in enumerate(s["gorev"]):
        t.yaz(40, y0 + i * h + 28, GOREVLER[g], 17)
        for j in range(E):
            v = P[i][j]
            r = pozla(PARLAK["lyra"], v / enb)
            t.dik(x0 + j * w + 1, y0 + i * h + 1, w - 2, h - 2, r, 4)
            t.yaz(x0 + j * w + w / 2, y0 + i * h + 28, f"%{v * 100:.0f}", 16.5, uzeri(r), 700 if v / enb > 0.5 else 400, hiza="orta")
    t.yaz(x0, y0 + 7 * h + 32, f"Satırlar %100'e tamamlanır. Eşit bölüşülseydi her kutu %{100 / E:.0f} olurdu.", 16, LOS)
    return t.kaydet("lyra-uzman")


def tattiana_karar():
    s = oku("tattiana-sinama")
    g, sinif, ad = s["genis"], s["sinif"], [KARARLAR[q] for q in s["sinif"]]
    n = g["adet"] // 6
    K = [[g["yanlis"].get(f"{a}>{b}", 0) for b in sinif] for a in sinif]
    for i in range(6):
        K[i][i] = n - sum(K[i])
    t = Tuval(1200, 552, "Tattiana-mini karar tablosu", f"{tr(g['adet'])} yeni günlük penceresinde {tr(g['dogru'])} doğru karar. " + ", ".join(f"{a}: {K[i][i]}/{n}" for i, a in enumerate(ad)))
    t.baslik_yaz("Tattiana-mini neye ne diyor", f"Karar başına {tr(n)} yeni günlük penceresi. Satır gerçek durum, sütun modelin kararı.", "olcum")
    x0, y0, w, h = 188, 166, 118, 58
    for j, a in enumerate(ad):
        p = a.split(" ")
        for q, b in enumerate(p):
            t.yaz(x0 + j * w + w / 2, y0 - 14 - (len(p) - 1 - q) * 19, b, 15.5, LOS, hiza="orta")
        t.yaz(40, y0 + j * h + 35, a, 17)
    for i in range(6):
        for j in range(6):
            v = K[i][j] / n
            r = pozla(PARLAK["tattiana"], 0.72 * v**0.7)
            t.dik(x0 + j * w + 1, y0 + i * h + 1, w - 2, h - 2, r, 4)
            if K[i][j]:
                t.yaz(x0 + j * w + w / 2, y0 + i * h + 36, tr(K[i][j]), 19, uzeri(r), 700, hiza="orta")
    x = 950
    for y, v, m in ((262, g["dogru"], "doğru karar"), (404, g["tam"], "karar ve kaynak adresi birlikte doğru")):
        t.yaz(x, y, f"%{tr(100 * v / g['adet'], 1)}", 62, agirlik=700)
        t.sar(x, y + 30, m, 200, 17, renk=LOS)
    return t.kaydet("tattiana-karar")


def tattiana_dikkat():
    d = oku("tattiana-sinama")["dikkat"]
    n = len(d["satirlar"])
    t = Tuval(1200, 216 + n * 44, "Tattiana-mini kaynak adresini yazarken nereye bakıyor", f"Model {d['cevap']} cevabını verirken dikkatin yüzde {100 * sum(p for p, s in zip(d['satir_payi'], d['satirlar']) if d['ip'] in s):.0f}'i saldırgan adresin geçtiği satırlarda.")
    t.baslik_yaz("Adresi yazmadan hemen önce nereye bakıyor", f"Tattiana-mini, {d['katman']}. katman, sekiz kafanın ortalaması. Parlak harf daha çok dikkat, sağdaki sayı satırın toplam payı.", "olcum")
    enb = max(max(q) for q in d["harf"])
    boy, r = 20, PARLAK["tattiana"]
    kw = t.genislik("0", boy, tip="m")
    for i, (s, h, p) in enumerate(zip(d["satirlar"], d["harf"], d["satir_payi"])):
        y, iz = 148 + i * 44, d["ip"] in s
        murekkep = []
        for j, v in enumerate(h):
            v = min(1, (v / enb) ** 0.6)
            q = karistir(ZEMIN, r, v / 0.7) if v < 0.7 else pozla(r, v)
            murekkep.append(uzeri(q))
            if v > 0.1:
                t.dik(40 + j * kw, y - 23, kw + 0.3, 33, q)
        for m in (ISIK, ZEMIN):  # parlak karenin üstündeki harf koyu
            t.yaz(40, y, "".join(c if q == m else "\u00a0" for c, q in zip(s, murekkep)), boy, m, tip="M" if iz else "m")
        w = 460 * p / max(d["satir_payi"])
        t.cubuk(620, y - 15, w, 16, r if iz else karistir(ZEMIN, ISIK, 0.34))
        t.yaz(620 + w + 12, y - 1, f"%{100 * p:.0f}", 17, agirlik=700 if iz else 400)
    y = 148 + n * 44 + 10
    t.cizgi(40, y - 24, 1160, y - 24)
    t.yaz(40, y + 16, "KARAR " + d["cevap"], 22, tip="M")
    return t.kaydet("tattiana-dikkat")


def fira_ornek():
    # eğitimsiz model denetim karakteri de yazar, tek biri SVG'yi açılmaz yapar
    ornekler = [(a, "".join(c if c in HARFLER else " " for c in m)) for a, m in oku("fira-egitim")["ornekler"]]
    t = Tuval(1200, 494, "Fira-mini yazmayı öğrenirken", " | ".join(f"{a}. adım: {' '.join(m.split())[:160]}" for a, m in ornekler))
    t.baslik_yaz("Fira-mini yazmayı öğrenirken", "Aynı istem (\"Efendiler,\"), aynı tohum, dört ayrı an. Metinler düzeltilmedi.", "olcum")
    x, en, boy, y = 250, 910, 18, 142
    dizi = []
    for a, m in ornekler:
        m = "Efendiler," + (" " if m[:1].isalpha() else "") + " ".join(m.split()).join(("" if m[:1] in ",.;:" else " ", ""))
        dizi.append((a, y, " ".join(m.split())))
        y = t.sar(x, y, dizi[-1][2], en, boy, 1.5) + 27
    # soldaki iplik: adım ilerledikçe ışık açılır
    t.cizgi(47, dizi[0][1] - 6, 47, dizi[-1][1] - 6, IZGARA, 2)
    for i, (a, y, _) in enumerate(dizi):
        r = karistir(ZEMIN, PARLAK["fira"], (0.3, 0.5, 0.75, 1)[i])
        t.uc(47, y - 6, r, 6, hale=(0, 0, 14, 26)[i])
        t.yaz(72, y, f"{tr(a)}. adım" if a else "Eğitimden önce", 18, agirlik=700)
    return t.kaydet("fira-ornek")


if __name__ == "__main__":
    for f in (kayip, lyra_ogrenme, lyra_uzman, tattiana_karar, tattiana_dikkat, fira_ornek):
        if len(sys.argv) == 1 or f.__name__ in sys.argv[1:]:
            print(f.__name__, f())

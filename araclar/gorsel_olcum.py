"""Mini modellerin gerçek ölçümleri. Girdi yalnızca olcumler/*.json."""
from __future__ import annotations

import json
import math
import sys

from ciz import AD, CIZGI, KAGIT, KOK, MUREKKEP, RENK, SOLUK, Tuval, karistir, tr
from trivium.veri.lyra import GOREVLER
from trivium.veri.tattiana import KARARLAR

SIRA = ["tattiana", "lyra", "fira"]
oku = lambda ad: json.loads((KOK / "olcumler" / f"{ad}.json").read_text())


def yumusat(d, k=5):
    v = [q for _, q in d]
    return [(a, sum(v[max(0, i - k) : i + 1]) / len(v[max(0, i - k) : i + 1])) for i, (a, _) in enumerate(d)]


def kayip():
    E = {a: oku(f"{a}-egitim") for a in SIRA}
    t = Tuval(1200, 470, "Mini modellerin eğitim kaybı", "; ".join(f"{E[a]['model']} {E[a]['kayip'][0][1]:.2f} kayıptan {E[a]['kayip'][-1][1]:.3f} kayba indi" for a in SIRA))
    t.baslik_yaz("Mini modellerin eğitim kaybı", f"{E['lyra']['donanim']} üzerinde. Logaritmik ölçek; Tattiana ve Lyra'da yalnız cevap belirteçlerinin kaybı.", "olcum")
    for i, a in enumerate(SIRA):
        e, x0 = E[a], 90 + i * 380
        en, y0, y1 = 250, 400, 178
        enaz = min(q for _, q in e["kayip"])
        alt = 0 if enaz > 1 else -4 if enaz < 1e-3 else -3
        Y = lambda v: y0 + (y1 - y0) * (math.log10(max(v, 10.0**alt)) - alt) / (1 - alt)
        for v in [1, 2, 5, 10] if alt == 0 else [10.0**p for p in range(alt, 2)]:
            t.cizgi(x0, Y(v), x0 + en, Y(v))
            t.yaz(x0 - 10, Y(v) + 5, tr(v, max(0, -math.floor(math.log10(v)))), 14, SOLUK, hiza="sag", tablo=True)
        p = [(x0 + en * s / e["adim"], Y(v)) for s, v in yumusat(e["kayip"])]
        t.yol("M" + "L".join(f"{q:.1f} {w:.1f}" for q, w in p), "none", RENK[a], 2)
        t.daire(*p[-1], 6, KAGIT)
        t.daire(*p[-1], 4, RENK[a])
        son = yumusat(e["kayip"])[-1][1]
        t.yaz(p[-1][0] + 11, p[-1][1] + 5, tr(son, 2 if son > 0.1 else 4), 15, agirlik=650)
        t.yaz(x0, 134, e["model"], 18, agirlik=700)
        t.yaz(x0, 155, f"{tr(e['parametre'] / 1e6, 1)} M parametre, {tr(e['sure_sn'] / 60)} dakika", 14.5, SOLUK)
        t.yaz(x0, 424, "0", 14, SOLUK)
        t.yaz(x0 + en, 424, f"{tr(e['adim'])} adım", 14, SOLUK, hiza="sag")
    return t.kaydet("mini-kayip")


def lyra_ogrenme():
    e, s = oku("lyra-egitim"), oku("lyra-sinama")
    g = sorted(s["gorev"], key=lambda q: -s["tam_dogru"][q])
    t = Tuval(1200, 560, "Lyra-mini konuları hangi sırayla öğrendi", ", ".join(f"{GOREVLER[q]} yüzde {int(s['tam_dogru'][q] * 100 + 0.5)}" for q in g))
    t.baslik_yaz("Lyra-mini konuları hangi sırayla öğrendi", "Eğitimde hiç görmediği sorularda, ara adımlar dahil harfi harfine doğru cevap oranı.", "olcum")
    for i, q in enumerate(g):
        x0, y1 = 60 + (i % 4) * 285, 158 + (i // 4) * 200
        en, boy = 225, 110
        for v in (0, 0.5, 1):
            t.cizgi(x0, y1 + boy * (1 - v), x0 + en, y1 + boy * (1 - v))
        if i % 4 == 0:
            for v in (0, 0.5, 1):
                t.yaz(x0 - 8, y1 + boy * (1 - v) + 5, f"%{v * 100:.0f}" if v else "0", 13.5, SOLUK, hiza="sag")
        p = [(x0 + en * a / e["adim"], y1 + boy * (1 - d[q])) for a, d in e["sinama"]]
        t.yol("M" + "L".join(f"{a:.1f} {b:.1f}" for a, b in p) + f"L{x0 + en} {y1 + boy}L{x0} {y1 + boy}Z", RENK["lyra"], ek='opacity=".1"')
        t.yol("M" + "L".join(f"{a:.1f} {b:.1f}" for a, b in p), "none", RENK["lyra"], 2)
        t.yaz(x0, y1 - 14, GOREVLER[q], 16.5, agirlik=650)
        t.yaz(x0 + en, y1 - 14, f"%{int(s['tam_dogru'][q] * 100 + 0.5)}", 16.5, agirlik=650, hiza="sag")
        t.yaz(x0, y1 + boy + 20, "0", 13, SOLUK)
        t.yaz(x0 + en, y1 + boy + 20, f"{tr(e['adim'])} adım", 13, SOLUK, hiza="sag")
    x = 60 + 3 * 285
    t.yaz(x, 378, "Sağ üstteki sayı", 14.5, SOLUK)
    t.yaz(x, 398, "eğitim bitince, konu başına", 14.5, SOLUK)
    t.yaz(x, 418, "en çok 200 soruyla ölçüldü.", 14.5, SOLUK)
    return t.kaydet("lyra-ogrenme")


def lyra_uzman():
    s = oku("lyra-sinama")
    k = max(range(len(s["bilgi_bit"])), key=lambda i: s["bilgi_bit"][i])
    P, E = s["uzman_payi"][k], len(s["uzman_payi"][k][0])
    t = Tuval(1200, 530, "Lyra-mini'de hangi konuya hangi uzman bakıyor", "; ".join(f"{GOREVLER[g]}: en çok uzman {max(range(E), key=lambda j: P[i][j]) + 1}, yüzde {max(P[i]) * 100:.0f}" for i, g in enumerate(s["gorev"])))
    t.baslik_yaz("Hangi konuya hangi uzman bakıyor", f"Lyra-mini'nin {k + 2}. katmanı, cevap yazılırken uzmanlara düşen ağırlık payı. Uzmanlara konu atanmadı, bölüşüm eğitimde oluştu.", "olcum")
    x0, y0, w, h = 230, 158, 150, 44
    enb = max(max(q) for q in P)
    for j in range(E):
        t.yaz(x0 + j * w + w / 2, y0 - 14, f"uzman {j + 1}", 15, SOLUK, hiza="orta")
    for i, g in enumerate(s["gorev"]):
        t.yaz(x0 - 18, y0 + i * h + 27, GOREVLER[g], 16, hiza="sag")
        for j in range(E):
            v = P[i][j]
            t.dik(x0 + j * w + 1, y0 + i * h + 1, w - 2, h - 2, karistir(karistir(RENK["lyra"], KAGIT, 0.92), RENK["lyra"], (v / enb) ** 0.9), 3)
            t.yaz(x0 + j * w + w / 2, y0 + i * h + 27, f"%{v * 100:.0f}", 15, "#FFFFFF" if v / enb > 0.5 else MUREKKEP, 600 if v / enb > 0.5 else 400, hiza="orta")
    t.yaz(x0, y0 + 7 * h + 32, f"Satırlar %100'e tamamlanır. Eşit bölüşülseydi her kutu %{100 / E:.0f} olurdu.", 14.5, SOLUK)
    return t.kaydet("lyra-uzman")


def tattiana_karar():
    s = oku("tattiana-sinama")
    K, ad = s["karisiklik"], [KARARLAR[q] for q in s["sinif"]]
    dogru = sum(K[i][i] for i in range(6))
    top = sum(map(sum, K))
    t = Tuval(1200, 560, "Tattiana-mini karar tablosu", f"{top} yeni günlük penceresinde {dogru} doğru karar. " + ", ".join(f"{a}: {K[i][i]}/{sum(K[i])}" for i, a in enumerate(ad)))
    t.baslik_yaz("Tattiana-mini neye ne diyor", f"Karar başına {s['adet']} yeni günlük penceresi. Satır gerçek durum, sütun modelin kararı.", "olcum")
    x0, y0, w, h = 210, 166, 118, 58
    for j, a in enumerate(ad):
        p = a.split(" ")
        for q, b in enumerate(p):
            t.yaz(x0 + j * w + w / 2, y0 - 14 - (len(p) - 1 - q) * 18, b, 14.5, SOLUK, hiza="orta")
        t.yaz(x0 - 16, y0 + j * h + 34, a, 16, hiza="sag")
    for i in range(6):
        for j in range(6):
            v = K[i][j] / s["adet"]
            t.dik(x0 + j * w + 1, y0 + i * h + 1, w - 2, h - 2, karistir(karistir(RENK["tattiana"], KAGIT, 0.93), RENK["tattiana"], v**0.7), 3)
            if K[i][j]:
                t.yaz(x0 + j * w + w / 2, y0 + i * h + 35, K[i][j], 17, "#FFFFFF" if v > 0.45 else MUREKKEP, 650, hiza="orta")
    x = 960
    t.yaz(x, 206, f"%{tr(100 * dogru / top, 1)}", 54, agirlik=700)
    t.yaz(x, 232, "doğru karar", 16, SOLUK)
    tam = sum(s["tam_dogru"].values()) / 6
    t.yaz(x, 312, f"%{tr(100 * tam, 1)}", 54, agirlik=700)
    t.sar(x, 338, "karar ve kaynak adresi birlikte doğru", 200, 16, renk=SOLUK)
    return t.kaydet("tattiana-karar")


def tattiana_dikkat():
    d = oku("tattiana-sinama")["dikkat"]
    n = len(d["satirlar"])
    t = Tuval(1200, 230 + n * 44, "Tattiana-mini kaynak adresini yazarken nereye bakıyor", f"Model {d['cevap']} cevabını verirken dikkatin yüzde {100 * sum(p for p, s in zip(d['satir_payi'], d['satirlar']) if d['ip'] in s):.0f}'i saldırgan adresin geçtiği satırlarda.")
    t.baslik_yaz("Adresi yazmadan hemen önce nereye bakıyor", f"Tattiana-mini, {d['katman']}. katman, sekiz kafanın ortalaması. Koyu harf daha çok dikkat, sağdaki sayı satırın toplam payı.", "olcum")
    enb = max(max(q) for q in d["harf"])
    boy = 17
    kw = t.genislik("0", boy, tip="m")
    for i, (s, h, p) in enumerate(zip(d["satirlar"], d["harf"], d["satir_payi"])):
        y = 146 + i * 44
        for j, v in enumerate(h):
            if v / enb > 0.02:
                t.dik(56 + j * kw, y - 21, kw + 0.3, 31, karistir(KAGIT, RENK["tattiana"], min(1, (v / enb) ** 0.6)))
        t.yaz(56, y, s, boy, tip="M" if d["ip"] in s else "m")
        t.cubuk(800, y - 14, max(3, 300 * p / max(d["satir_payi"])), 16, RENK["tattiana"] if d["ip"] in s else karistir(MUREKKEP, KAGIT, 0.7))
        t.yaz(810 + max(3, 300 * p / max(d["satir_payi"])), y, f"%{100 * p:.0f}", 15.5)
    y = 146 + n * 44 + 14
    t.cizgi(56, y - 26, 1144, y - 26, CIZGI, 1.5)
    t.yaz(56, y + 10, "KARAR " + d["cevap"], 19, tip="M")
    return t.kaydet("tattiana-dikkat")


def fira_ornek():
    e = oku("fira-egitim")
    t = Tuval(1200, 440, "Fira-mini yazmayı öğrenirken", " | ".join(f"{a}. adım: {' '.join(m.split())[:160]}" for a, m in e["ornekler"]))
    t.baslik_yaz("Fira-mini yazmayı öğrenirken", "Aynı istem (\"Efendiler,\"), aynı tohum, dört ayrı an. Metinler düzeltilmedi.", "olcum")
    en = 256
    for i, (a, m) in enumerate(e["ornekler"]):
        x = 40 + i * 288
        t.dik(x, 116, en, 4, karistir(RENK["fira"], KAGIT, 0.75 - 0.25 * i))
        t.yaz(x, 148, f"{tr(a)}. adım" if a else "Eğitimden önce", 17, agirlik=700)
        m = "".join(c if c.isprintable() and c != "\ufffd" else " " for c in m)
        m = "Efendiler," + (" " if m[:1].isalpha() else "") + " ".join(m.split()).join(("" if m[:1] in ",.;:" else " ", ""))
        soz, su = [], []
        for w in m.split():
            while t.genislik(w, 15.5) > en:  # eğitimsiz modelin bitişik harfleri
                k = max(1, int(len(w) * en / t.genislik(w, 15.5)) - 1)
                soz.append(w[:k])
                w = w[k:]
            soz.append(w)
        for w in soz:
            su.append(w)
        satir, y = "", 178
        for w in su + [None]:
            if w is None or (satir and t.genislik(satir + " " + w, 15.5) > en):
                if y > 418:
                    break
                t.yaz(x, y, satir + (" …" if y + 23 > 418 and w else ""), 15.5)
                y, satir = y + 23, w or ""
            else:
                satir = f"{satir} {w}".strip()
    return t.kaydet("fira-ornek")


if __name__ == "__main__":
    for f in (kayip, lyra_ogrenme, lyra_uzman, tattiana_karar, tattiana_dikkat, fira_ornek):
        if len(sys.argv) == 1 or f.__name__ in sys.argv[1:]:
            print(f.__name__, f())

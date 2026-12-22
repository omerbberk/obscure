"""Kapak ve model levhaları."""
from amblem import CIZ, HAREKET
from ciz import AD, KAGIT, MUREKKEP, RENK, UZERI, Tuval, karistir
from trivium.ayar import kisalt, yukle

UZMANLIK = {"tattiana": "Siber güvenlik", "lyra": "Devre, çip, matematik", "fira": "Sanat, edebiyat, tarih"}
CUMLE = {
    "tattiana": "Günlükleri okur, izi bulur, saldırıyı adıyla ve kaynağıyla söyler.",
    "lyra": "Denklemi kurar, devreyi çözer, ara adımını saklamaz.",
    "fira": "Nutuk'tan türküye, metnin sesini tanır ve o sesle yazar.",
}
SIRA = ["tattiana", "lyra", "fira"]


def baglam(n):
    return f"{n // 1048576} M" if n >= 1048576 else f"{n // 1024} K"


def kapak():
    t = Tuval(1200, 640, "Trivium: Tattiana, Lyra, Fira", "Üç renkli levha. Solda kızıl zeminde tuğla halkalardan bir göz (Tattiana), ortada mavi zeminde telleri duran dalga olan devre lir (Lyra), sağda hardal zeminde kitaptan yükselen alev (Fira).", None)
    t.stil = HAREKET
    for i, ad in enumerate(SIRA):
        x, r, u = i * 400, RENK[ad], UZERI[ad]
        t.dik(x, 0, 400.5, 640, r)
        CIZ[ad](t, x + 200, *{"tattiana": (252, 0.84), "lyra": (236, 1.06), "fira": (262, 0.98)}[ad])
        t.yaz(x + 28, 560, AD[ad], 62, u, 800, 118)
        t.yaz(x + 30, 598, UZMANLIK[ad], 21, u, 500)
        t.yaz(x + 372, 598, kisalt(yukle(f"{ad}-3").parametre()), 21, u, 700, hiza="sag")
    return t.kaydet("kapak")


def levha(ad):
    a = yukle(f"{ad}-3")
    r, u = RENK[ad], UZERI[ad]
    t = Tuval(1200, 440, f"{AD[ad]} 3", f"{AD[ad]} 3 levhası. {UZMANLIK[ad]}. {CUMLE[ad]}", r)
    t.stil = HAREKET
    CIZ[ad](t, 960, *{"tattiana": (220, 0.9), "lyra": (192, 1.0), "fira": (236, 1.0)}[ad])
    t.yaz(52, 142, AD[ad], 104, u, 800, 122)
    t.sar(57, 194, CUMLE[ad], 560, 25, 1.35, renk=u, agirlik=450)
    olc = [("Parametre", kisalt(a.parametre())), ("Bağlam", baglam(a.baglam)), ("Katman", str(a.katman))]
    olc.insert(1, ("Etkin", kisalt(a.parametre(etkin=True))) if a.uzman else ("Sözlük", f"{a.sozluk // 1024} K"))
    x = 57
    for b, v in olc:
        t.yaz(x, 346, v, 38, u, 700, 105)
        t.yaz(x, 376, b, 18, u, 500)
        x += max(t.genislik(v, 38, 700, 105), t.genislik(b, 18, 500)) + 44
    return t.kaydet(ad)


if __name__ == "__main__":
    print("kapak", kapak())
    for ad in SIRA:
        print(ad, levha(ad))

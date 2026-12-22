<p align="center"><img src="gorseller/kapak.svg" alt="Trivium: Tattiana (siber güvenlik, 114 B), Lyra (devre, çip, matematik, 1,01 T), Fira (sanat, edebiyat, tarih, 59 B)" width="100%"></p>

# Trivium

Üç uzman dil modeli, tek mimari. **Tattiana** siber güvenlikte, **Lyra** devre, çip ve matematikte, **Fira** sanat, edebiyat ve tarihte uzman.

> **Hangisi gerçek?** Trivium bir konsept projedir. Üçüncü kuşak devler (114 B, 1,01 T, 59 B) çalışan bir mimari ve ayar dosyası olarak var, eğitilmiş ağırlıkları yok. Üç yıllık eğitim geçmişi de senaryodur. Mini modeller ise gerçek: şu an bir Apple M4'te sıfırdan eğitiliyorlar, ağırlıkları ve ölçümleri eğitim bitince bu depoya eklenecek. Her grafiğin sağ üstünde hangisi olduğu yazar: `Gerçek ölçüm`, `Ayardan hesap` ya da `Senaryo`.

## Dene

_Ağırlıklar eklendiğinde çalışır._

```bash
uv venv && uv pip install -e .

.venv/bin/python -m trivium.konus lyra "R1=12 R2=6 paralel=?"
.venv/bin/python -m trivium.konus fira "Efendiler,"
.venv/bin/python -m trivium.konus tattiana < ornekler/gunluk.txt
```

Apple Silicon gerekir, çünkü modeller [MLX](https://github.com/ml-explore/mlx) ile çalışır.

## Aile

<img src="gorseller/tattiana.svg" alt="Tattiana 3: 114 milyar parametre, 1 M bağlam" width="100%">
<img src="gorseller/lyra.svg" alt="Lyra 3: 1,01 trilyon parametre, belirteç başına 67 milyarı etkin, 256 K bağlam" width="100%">
<img src="gorseller/fira.svg" alt="Fira 3: 59 milyar parametre, 512 K bağlam" width="100%">

| | Tattiana 3 | Lyra 3 | Fira 3 |
|---|---:|---:|---:|
| Parametre | 114.338.539.520 | 1.012.042.702.848 | 58.654.334.976 |
| Belirteç başına çalışan | hepsi | 67 B | hepsi |
| Katman | 88 | 72 | 72 |
| Gizli boyut | 10.240 | 8.192 | 8.192 |
| Bağlam | 1.048.576 | 262.144 | 524.288 |
| Sözlük | 131.072 | 163.840 | 262.144 |
| **Bu depodaki mini** | **4.558.080** | **6.286.080** | **8.319.040** |
| Kart | [tattiana.md](modeller/tattiana.md) | [lyra.md](modeller/lyra.md) | [fira.md](modeller/fira.md) |

Sayılar elle yazılmadı: `python -m trivium.ayar` hepsini ayar dosyalarından hesaplar, testler de gerçekten kurulan modelle karşılaştırır.

<img src="gorseller/olcek.svg" alt="Lyra 3, Tattiana 3, Fira 3 ve Lyra-mini aynı ölçekte kareler olarak" width="100%">

## Mimari

<img src="gorseller/mimari.svg" alt="Tek blok şeması: RMSNorm, gruplu sorgu dikkati, RMSNorm, ileri ağ. Yoğun ve uzman karışımı seçenekleri" width="100%">

Dev ve mini modeller aynı dosyadan kurulur: [`trivium/model.py`](trivium/model.py). Aradaki tek fark [`ayarlar/`](ayarlar) altındaki JSON'dur. Mini modelde uzmanların hepsi hesaplanıp seçilmeyenler sıfırlanır. Dev ölçek için gereken seyrek yürütme ve çok makineli eğitim bu depoda yoktur.

## Mini modeller ne yapabiliyor

### Tattiana-mini

_Eğitim sürüyor, ölçümler bitince eklenecek._

### Lyra-mini

_Eğitim sürüyor, ölçümler bitince eklenecek._

### Fira-mini

_Eğitim sürüyor, ölçümler bitince eklenecek._

## Üç yılın hikâyesi

Aralık 2023'ten Aralık 2026'ya üç kuşak. Bu bölümdeki grafikler senaryodur, ayrıntısı [eğitim günlüğünde](belgeler/gunluk.md).

<img src="gorseller/takvim.svg" alt="Üç modelin üç yıllık eğitim takvimi" width="100%">
<img src="gorseller/buyume.svg" alt="Kuşaktan kuşağa parametre sayısı, logaritmik ölçek" width="100%">
<img src="gorseller/kayip-3-yil.svg" alt="Dokuz ön eğitimin senaryo kayıp eğrileri" width="100%">
<img src="gorseller/veri-karisimi.svg" alt="Üç modelin eğitim verisi karışımı" width="100%">

## Yeniden üret

```bash
.venv/bin/python -m trivium.egit lyra        # sıfırdan eğit (tattiana, fira)
.venv/bin/python -m trivium.olc              # son ölçümler
.venv/bin/python -m unittest discover testler

uv pip install -e ".[gorsel]"                # bütün görselleri yeniden çiz
for f in kapak senaryo olcum; do PYTHONPATH=.:araclar .venv/bin/python araclar/gorsel_$f.py; done
```

| Klasör | İçinde ne var |
|---|---|
| [`trivium/`](trivium) | Mimari, belirteçleyici, eğitim, ölçüm, sohbet |
| [`trivium/veri/`](trivium/veri) | Üç modelin veri üreticileri |
| [`ayarlar/`](ayarlar) | Dokuz dev, üç mini model ayarı |
| [`agirliklar/`](agirliklar) | Mini modellerin ağırlıkları (eğitim sürüyor) |
| [`olcumler/`](olcumler) | Gerçek eğitim kayıtları ve sınama sonuçları (eğitim sürüyor) |
| [`senaryo/`](senaryo) | Kurgu takvim, tek dosya |
| [`araclar/`](araclar) | Görselleri çizen kod |

## Veri

- **Tattiana-mini:** tamamen üretilmiş günlükler. Dış adresler belgeleme için ayrılmış RFC 5737 aralıklarından, gerçek sistem ya da kişi yok.
- **Lyra-mini:** cevabı hesaplanarak üretilen sorular. Eğitim ve sınama soruları ayrık, test bunu denetler.
- **Fira-mini:** [Vikikaynak](https://tr.wikisource.org)'taki telif süresi dolmuş eserler ve anonim halk edebiyatı, 4 milyon karakter. Metinler depoda değil; `python -m trivium.veri.fira` indirip kurar.

Yazı tipleri: Archivo ve IBM Plex Mono, SIL Open Font License.

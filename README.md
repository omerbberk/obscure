<p align="center"><img src="gorseller/kapak.svg" alt="Trivium: Tattiana (siber güvenlik, 114 B), Lyra (devre, çip, matematik, 1,01 T), Fira (sanat, edebiyat, tarih, 59 B)" width="100%"></p>

# Trivium

Üç uzman dil modeli, tek mimari. **Tattiana** siber güvenlikte, **Lyra** devre, çip ve matematikte, **Fira** sanat, edebiyat ve tarihte uzman.

> **Hangisi gerçek?** Trivium bir konsept projedir. Üçüncü kuşak devler (114 B, 1,01 T, 59 B) çalışan bir mimari ve ayar dosyası olarak var, eğitilmiş ağırlıkları yok. Üç yıllık eğitim geçmişi de senaryodur. Mini modeller ise gerçek: bir Apple M4'te sıfırdan eğitildiler, ağırlıkları bu depoda ve hemen çalışıyorlar. Her grafiğin sağ üstünde hangisi olduğu yazar: `Gerçek ölçüm`, `Ayardan hesap` ya da `Senaryo`.

## Hemen dene

```bash
uv venv && uv pip install -e .

.venv/bin/python -m trivium.konus lyra "R1=12 R2=6 paralel=?"
.venv/bin/python -m trivium.konus fira "Efendiler," --uzunluk 40
.venv/bin/python -m trivium.konus tattiana < ornekler/gunluk.txt
```

Bu üç komutun çıktısı:

```text
12*6=72;12+6=18;72/18=4ohm
Efendiler, İstanbul'da ve teşkilât-ı milliye vezâif ve tecziyatın yüksek bir şeklinin en küçük bir ve enzâr-ı harbiye, mükemmel olan hükümet-
kaba_kuvvet 203.0.113.77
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

<img src="gorseller/mini-kayip.svg" alt="Üç mini modelin eğitim kaybı" width="100%">

### Tattiana-mini

Yedi satırlık bir günlük penceresi okur, kararı ve kaynak adresini yazar. 1200 yeni pencerenin 1199'unda karar, 1198'inde karar ve adres birlikte doğru. Günlükler üretilmiş ve biçimleri sabit, o yüzden bu oran gerçek bir sunucu için söz değildir.

<img src="gorseller/tattiana-dikkat.svg" alt="Tattiana-mini'nin günlük satırları üzerindeki dikkat dağılımı" width="100%">
<img src="gorseller/tattiana-karar.svg" alt="Tattiana-mini'nin altı sınıflı karar tablosu" width="100%">

### Lyra-mini

Eğitimde görmediği soruları ara adımlarıyla çözer. Mantık ve türevde hatasız, çok basamaklı çarpma ve bölmede hâlâ yanılıyor: `28*28=784;784*16=12584W` (doğrusu 12544).

<img src="gorseller/lyra-ogrenme.svg" alt="Lyra-mini'nin yedi konuda eğitim boyunca doğruluk oranı" width="100%">
<img src="gorseller/lyra-uzman.svg" alt="Lyra-mini'de konulara göre uzman payı" width="100%">

### Fira-mini

Verilen başlangıcı Nutuk, divan ve türkü sesiyle sürdürür. Görmediği metinde harf başına 1,90 bit harcıyor; aynı eğitim metnini gören `xz` sıkıştırıcısı 2,25 bit. Ses tutuyor, anlam çoğu zaman tutmuyor.

<img src="gorseller/fira-ornek.svg" alt="Fira-mini'nin eğitimin dört anında yazdığı metinler" width="100%">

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
| [`agirliklar/`](agirliklar) | Mini modellerin eğitilmiş ağırlıkları |
| [`olcumler/`](olcumler) | Gerçek eğitim kayıtları ve sınama sonuçları |
| [`senaryo/`](senaryo) | Kurgu takvim, tek dosya |
| [`araclar/`](araclar) | Görselleri çizen kod |

## Veri

- **Tattiana-mini:** tamamen üretilmiş günlükler. Dış adresler belgeleme için ayrılmış RFC 5737 aralıklarından, gerçek sistem ya da kişi yok.
- **Lyra-mini:** cevabı hesaplanarak üretilen sorular. Eğitim ve sınama soruları ayrık, test bunu denetler.
- **Fira-mini:** [Vikikaynak](https://tr.wikisource.org)'taki telif süresi dolmuş eserler ve anonim halk edebiyatı, 4 milyon karakter. Metinler depoda değil; `python -m trivium.veri.fira` indirip kurar.

Yazı tipleri: Archivo ve IBM Plex Mono, SIL Open Font License.

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="gorseller/o-koyu.svg"><img src="gorseller/o.svg" alt="Obscure logosu: içinde ışık noktası olan bir halka" width="72"></picture></p>

<p align="center"><picture><source media="(prefers-reduced-motion: reduce)" srcset="gorseller/paylasim.jpg"><img src="gorseller/kapak.webp" alt="Karanlık bir oda. Duvardaki iğne deliğinden giren kırmızı, mavi ve kehribar ışık üç optik tezgâhtaki cam plakalardan geçiyor. Üstünde OBSCURE yazıyor." width="100%"></picture></p>

<h3 align="center">Siber güvenlik, devre ve edebiyat için üç dil modeli.<br>Tarayıcında çalışır, çalışırken içini gösterir.</h3>

Yapay zekâya kara kutu denir. Obscure ise bir karanlık oda (*camera obscura*): küçük bir delikten ışık girer, içeride ne olduğu görünür. Her tezgâhtaki altı cam o modelin altı katmanı, üstlerindeki **16.064 noktanın her biri gerçek bir nöron**. Resimdeki ışıklar modellerin gerçek bir çalışmasından.

Üç model de fansız bir MacBook Air'de sıfırdan, **toplam 37 dakikada** eğitildi. Ağırlıkları bu depoda. Sayfada hesabı senin tarayıcın yapar, yazdıkların cihazından çıkmaz.

<p align="center"><a href="film/obscure.mp4"><img src="film/afis.jpg" alt="Türkçe filmin afişi: Dünya'nın üstünden doğan güneşin önünde Obscure'un O'su" width="49%"></a> <a href="film/obscure-en.mp4"><img src="film/afis-en.jpg" alt="İngilizce filmin afişi: 1950'lerden bir bilgisayar odası, üstünde Tattiana, cybersecurity yazıyor" width="49%"></a><br><b><a href="film/obscure.mp4">Filmi izle</a></b> · <b><a href="film/obscure-en.mp4">İngilizce film</a></b>, ikisi de 72 saniye. Konsept filmler: Tattiana, Lyra ve Fira'nın orada yaptıkları kurgu, küçük hâlleri bu depoda.</p>

## Kullanım

**Tarayıcıda.** Depoyu indir, klasörün içinde bir sunucu aç, `localhost:8000` adresine git:

```bash
git clone https://github.com/omerbberk/obscure && cd obscure
python3 -m http.server
```

**Terminalde** (Apple Silicon, Python 3.11+):

```bash
uv venv && uv pip install -e .

.venv/bin/python -m obscure.konus lyra "R1=12 R2=6 paralel=?"
# 12*6=72;12+6=18;72/18=4ohm

.venv/bin/python -m obscure.konus tattiana < ornekler/gunluk.txt
# kaba_kuvvet 203.0.113.77

.venv/bin/python -m obscure.konus fira "Efendiler," --uzunluk 40
# Efendiler, İstanbul'a gelmiş olan bir gün, İstanbul'da, 25/26/1 Eylül tarihli bir telgrafnamede, bir gün sonra …
```

## Üç model

### Tattiana

<img src="gorseller/tattiana.jpg" alt="Tattiana'nın tezgâhı: kırmızı ışık altı cam plakadan geçiyor, buzlu camda kaba_kuvvet 203.0.113.77 yazıyor" width="100%">

Yedi satır sunucu günlüğü okur. Saldırı varsa adını ve geldiği adresi yazar. 9.000 yeni günlükte **%99,8 doğru karar** verdi.

<img src="gorseller/tattiana-dikkat.svg" alt="Tattiana adresi yazarken günlüğün hangi karakterlerine bakıyor" width="100%">

### Lyra

<img src="gorseller/lyra.jpg" alt="Lyra'nın tezgâhı: mavi ışık altı bölgeli camlardan geçiyor, her camda altı uzmandan ikisi yanıyor" width="100%">

Devre, mantık ve türev sorularını adım adım çözer. İçinde altı uzman var, her harfte yalnız ikisi çalışır. Görmediği 1.232 sorunun **%90'ını baştan sona doğru** çözdü.

<img src="gorseller/lyra-ogrenme.svg" alt="Lyra'nın yedi konuda eğitim boyunca doğruluk oranı" width="100%">

### Fira

<img src="gorseller/fira.jpg" alt="Fira'nın tezgâhı: kehribar ışık altı cam plakadan geçiyor, buzlu camda modelin yazdığı bir dörtlük var" width="100%">

Nutuk'tan türküye eski metinlerin sesini öğrendi; verdiğin başlangıcı o sesle sürdürür. Görmediği metinde harf başına **2,15 bit** harcıyor, aynı metinleri gören `xz` sıkıştırıcısı 2,48.

<img src="gorseller/fira-ornek.svg" alt="Fira'nın eğitimin dört anında yazdığı metinler" width="100%">

| | Tattiana-mini | Lyra-mini | Fira-mini |
|---|---:|---:|---:|
| Parametre | 4.558.080 | 6.286.080 | 8.319.040 |
| Eğitim | 11 dakika | 21 dakika | 5 dakika |
| Yanıldığı yer | parola denemelerini kaçırma | büyük çarpma ve bölme | anlam |
| Ayrıntı | [kart](modeller/tattiana.md) | [kart](modeller/lyra.md) | [kart](modeller/fira.md) |

## Gerçek ne, senaryo ne

Obscure bir konsept proje. İki parçası var ve her grafiğin sağ üstünde hangisi olduğu yazar:

- **Gerçek:** mini modeller, ağırlıkları, ölçümleri ve tarayıcıda gördüğün her ışık.
- **Senaryo:** üçüncü kuşak devler (114 B, 1,01 T ve 59 B parametre), üç yıllık eğitim geçmişi ve iki film. Devlerin mimarisi ve ayar dosyası var, eğitilmiş ağırlığı yok.

<img src="gorseller/olcek.svg" alt="Lyra 3, Tattiana 3, Fira 3 ve Lyra-mini aynı ölçekte kareler olarak" width="100%">
<img src="gorseller/takvim.svg" alt="Üç modelin üç yıllık eğitim takvimi, senaryo" width="100%">

<details>
<summary>Dev modellerin ayarları ve öteki senaryo grafikleri</summary>

| | Tattiana 3 | Lyra 3 | Fira 3 |
|---|---:|---:|---:|
| Parametre | 114.338.539.520 | 1.012.042.702.848 | 58.654.334.976 |
| Belirteç başına çalışan | hepsi | 67 B | hepsi |
| Katman | 88 | 72 | 72 |
| Gizli boyut | 10.240 | 8.192 | 8.192 |
| Bağlam | 1.048.576 | 262.144 | 524.288 |
| Sözlük | 131.072 | 163.840 | 262.144 |

Sayılar elle yazılmadı: `python -m obscure.ayar` hepsini ayar dosyalarından hesaplar, testler de gerçekten kurulan modelle karşılaştırır. Hikâyenin tamamı [eğitim günlüğünde](belgeler/gunluk.md).

<img src="gorseller/buyume.svg" alt="Kuşaktan kuşağa parametre sayısı, logaritmik ölçek" width="100%">
<img src="gorseller/kayip-3-yil.svg" alt="Dokuz ön eğitimin senaryo kayıp eğrileri" width="100%">
<img src="gorseller/veri-karisimi.svg" alt="Üç modelin eğitim verisi karışımı" width="100%">

</details>

## Nasıl çalışıyor

<img src="gorseller/mimari.svg" alt="Tek blok şeması: RMSNorm, gruplu sorgu dikkati, RMSNorm, ileri ağ. Yoğun ve uzman karışımı seçenekleri" width="100%">

Dev ve mini modeller aynı dosyadan kurulur: [`obscure/model.py`](obscure/model.py). Aradaki tek fark [`ayarlar/`](ayarlar) altındaki JSON'dur. Tarayıcıdaki motor aynı ağırlıkları okuyan ayrı bir uygulama: [`sayfa/motor/`](sayfa/motor), SIMD çekirdeği dışında sade JavaScript. MLX sürümüyle sonuçları testlerle karşılaştırılıyor.

<img src="gorseller/mini-kayip.svg" alt="Üç mini modelin eğitim kaybı" width="100%">
<img src="gorseller/lyra-uzman.svg" alt="Lyra-mini'de konulara göre uzman payı" width="100%">
<img src="gorseller/tattiana-karar.svg" alt="Tattiana-mini'nin altı sınıflı karar tablosu" width="100%">

### Yeniden üret

```bash
.venv/bin/python -m obscure.egit lyra        # sıfırdan eğit (tattiana, fira)
.venv/bin/python -m obscure.olc              # son ölçümler
.venv/bin/python -m unittest discover testler
node --test testler/*.test.mjs               # tarayıcı motoru ve sayfa

uv pip install -e ".[gorsel]"                # grafikleri yeniden çiz
for f in senaryo olcum; do PYTHONPATH=.:araclar .venv/bin/python araclar/gorsel_$f.py; done
node araclar/resim_al.mjs                    # 3B görseller, kurulumu dosyanın başında
```

| Klasör | İçinde ne var |
|---|---|
| [`obscure/`](obscure) | Mimari, belirteçleyici, eğitim, ölçüm, sohbet, veri üreticileri |
| [`sayfa/`](sayfa) | Tanıtım sayfası: 3B oda, tarayıcı motoru, deney panelleri |
| [`agirliklar/`](agirliklar) | Mini modellerin eğitilmiş ağırlıkları |
| [`ayarlar/`](ayarlar) | Dokuz dev, üç mini model ayarı |
| [`olcumler/`](olcumler) | Gerçek eğitim kayıtları ve sınama sonuçları |
| [`senaryo/`](senaryo) | Kurgu takvim, tek dosya |
| [`film/`](film) | İki konsept film ve [kaynakları](film/KAYNAKLAR.md) |
| [`araclar/`](araclar) | Görselleri ve sayfa verisini üreten kod |

## Veri

- **Tattiana:** tamamen üretilmiş günlükler. Dış adresler belgeleme için ayrılmış RFC 5737 aralıklarından; gerçek sistem ya da kişi yok. Gerçek bir sunucuda denenmedi.
- **Lyra:** cevabı hesaplanarak üretilen sorular. Eğitim ve sınama soruları ayrık, test bunu denetler.
- **Fira:** [Vikikaynak](https://tr.wikisource.org)'taki telif süresi dolmuş eserler ve anonim halk edebiyatı, 3,8 milyon karakter. Metinler depoda değil; `python -m obscure.veri.fira` indirip kurar. Yazdıkları tarihî bilgi değildir.

Yazı tipleri Instrument Sans, Archivo ve IBM Plex Mono (SIL Open Font License). 3B sahne [Three.js](https://threejs.org) (MIT), dokuları [Poly Haven](https://polyhaven.com) ve [ambientCG](https://ambientcg.com) (CC0).

<p align="center"><a href="https://omerbberk.github.io/obscure/"><img src="gorseller/goz.jpg" alt="Yakın planda mavi yeşil bir göz, gözbebeğinin yanında See yazıyor" width="100%"></a></p>

# Obscure

Siber güvenlik, devre ve edebiyat için sıfırdan eğitilmiş üç küçük dil modeli. Tarayıcında çalışır, çalışırken içini gösterir.

**[Modelleri dene](https://omerbberk.github.io/obscure/#dene)** · **[Film](https://omerbberk.github.io/obscure/#film)**

<table>
<tr>
<td width="33%"><picture><source media="(prefers-reduced-motion: reduce)" srcset="gorseller/tattiana.webp"><img src="gorseller/tattiana-canli.webp" alt="Tattiana'nın halkası çalışırken: kırmızı noktalar yanıp sönüyor, ortada harf harf kaba_kuvvet yazıyor" width="100%"></picture></td>
<td width="33%"><picture><source media="(prefers-reduced-motion: reduce)" srcset="gorseller/lyra.webp"><img src="gorseller/lyra-canli.webp" alt="Lyra'nın halkası çalışırken: mavi dilimler uzmanlara bölünmüş, her harfte birkaçı yanıyor, ortada bir devre sorusunun işlemleri akıyor" width="100%"></picture></td>
<td width="33%"><picture><source media="(prefers-reduced-motion: reduce)" srcset="gorseller/fira.webp"><img src="gorseller/fira-canli.webp" alt="Fira'nın halkası çalışırken: kehribar noktalar yanıp sönüyor, ortada bir türkünün sözleri hece hece geçiyor" width="100%"></picture></td>
</tr>
<tr valign="top">
<td><b>Tattiana</b><br>Sunucu günlüğünü okur. Saldırı varsa adını ve geldiği adresi yazar.</td>
<td><b>Lyra</b><br>Devre, mantık ve türev sorularını adım adım çözer.</td>
<td><b>Fira</b><br>Nutuk'tan türküye eski metinlerin sesini öğrendi, verdiğin başlangıcı o sesle sürdürür.</td>
</tr>
<tr valign="top">
<td><b>%99,8</b><br>9.000 yeni günlükte doğru karar. Yanıldığında çoğunlukla parola denemelerini kaçırıyor.</td>
<td><b>%90</b><br>1.232 yeni soruda baştan sona doğru çözüm. Çok basamaklı çarpma ve bölmede yanılıyor.</td>
<td><b>2,15 bit</b><br>Yeni metinde harf başına. Aynı metinleri gören xz 2,48. Ses tutuyor, anlam çoğu zaman tutmuyor.</td>
</tr>
<tr valign="top">
<td>4.224 nöron<br>4.558.080 parametre<br><a href="modeller/tattiana.md">Model kartı</a></td>
<td>6.464 nöron<br>6.286.080 parametre<br><a href="modeller/lyra.md">Model kartı</a></td>
<td>5.376 nöron<br>8.319.040 parametre<br><a href="modeller/fira.md">Model kartı</a></td>
</tr>
</table>

Halkalar modellerin kendisi: 16.064 noktanın her biri gerçek bir nöron, altı dilim altı katman. Işıklar gerçek bir çalışmanın kaydı, ortadaki harf modelin o an yazdığı.

## Film

<a href="https://omerbberk.github.io/obscure/#film"><img src="film/afis-en.jpg" alt="Filmin afişi: 1950'lerden bir bilgisayar odası, üstünde Tattiana, cybersecurity yazıyor" width="100%"></a>

72 saniyelik konsept film; Tattiana, Lyra ve Fira'nın orada yaptıkları kurgu. [Görüntü ve müzik kaynakları](film/KAYNAKLAR.md)

## Gerçek ve kurgu

- **Gerçek:** üç küçük model, ağırlıkları, sınav sonuçları ve halkada yanan her ışık.
- **Kurgu:** film, üç yıllık eğitim geçmişi ve üçüncü kuşak dev modeller. Devlerin mimarisi ve ayar dosyası var, eğitilmiş ağırlığı yok.

Her grafiğin sağ üstünde hangisi olduğu yazar.

<details>
<summary>Gerçek ölçümler</summary>
<br>

<img src="gorseller/tattiana-karar.svg" alt="Tattiana'nın altı sınıflı karar tablosu" width="100%">
<img src="gorseller/tattiana-dikkat.svg" alt="Tattiana adresi yazarken günlüğün hangi karakterlerine bakıyor" width="100%">
<img src="gorseller/lyra-ogrenme.svg" alt="Lyra'nın yedi konuda eğitim boyunca doğruluk oranı" width="100%">
<img src="gorseller/lyra-uzman.svg" alt="Lyra'da konulara göre uzman payı" width="100%">
<img src="gorseller/fira-ornek.svg" alt="Fira'nın eğitimin dört anında yazdığı metinler" width="100%">
<img src="gorseller/mini-kayip.svg" alt="Üç küçük modelin eğitim kaybı" width="100%">

</details>

<details>
<summary>Dev modeller, senaryo</summary>
<br>

| | Tattiana 3 | Lyra 3 | Fira 3 |
|---|---:|---:|---:|
| Parametre | 114.338.539.520 | 1.012.042.702.848 | 58.654.334.976 |
| Belirteç başına çalışan | hepsi | 67 B | hepsi |
| Katman | 88 | 72 | 72 |
| Gizli boyut | 10.240 | 8.192 | 8.192 |
| Bağlam | 1.048.576 | 262.144 | 524.288 |
| Sözlük | 131.072 | 163.840 | 262.144 |

Sayılar elle yazılmadı: `python -m obscure.ayar` hepsini ayar dosyalarından hesaplar, testler de gerçekten kurulan modelle karşılaştırır. Hikâyenin tamamı [eğitim günlüğünde](belgeler/gunluk.md).

<img src="gorseller/olcek.svg" alt="Lyra 3, Tattiana 3, Fira 3 ve Lyra-mini aynı ölçekte kareler olarak" width="100%">
<img src="gorseller/takvim.svg" alt="Üç modelin üç yıllık eğitim takvimi, senaryo" width="100%">
<img src="gorseller/buyume.svg" alt="Kuşaktan kuşağa parametre sayısı, logaritmik ölçek" width="100%">
<img src="gorseller/kayip-3-yil.svg" alt="Dokuz ön eğitimin senaryo kayıp eğrileri" width="100%">
<img src="gorseller/veri-karisimi.svg" alt="Üç modelin eğitim verisi karışımı" width="100%">

</details>

## Nasıl çalışıyor

<p><img src="gorseller/mimari.svg" alt="Tek blok şeması: RMSNorm, gruplu sorgu dikkati, RMSNorm, ileri ağ. Yoğun ve uzman karışımı seçenekleri" width="100%"></p>

Dev ve küçük modeller aynı dosyadan kurulur: [`obscure/model.py`](obscure/model.py). Aradaki tek fark [`ayarlar/`](ayarlar) altındaki JSON'dur. Tarayıcıdaki motor aynı ağırlıkları okuyan ayrı bir uygulama: [`sayfa/motor/`](sayfa/motor), SIMD çekirdeği dışında sade JavaScript. MLX sürümüyle sonuçları testlerle karşılaştırılıyor.

| Klasör | İçinde ne var |
|---|---|
| [`obscure/`](obscure) | Mimari, belirteçleyici, eğitim, ölçüm, sohbet, veri üreticileri |
| [`sayfa/`](sayfa) | Tanıtım sayfası: canlı halka, tarayıcı motoru, deney panelleri |
| [`agirliklar/`](agirliklar) | Küçük modellerin eğitilmiş ağırlıkları |
| [`ayarlar/`](ayarlar) | Dokuz dev, üç küçük model ayarı |
| [`olcumler/`](olcumler) | Gerçek eğitim kayıtları ve sınav sonuçları |
| [`senaryo/`](senaryo) | Kurgu takvim, tek dosya |
| [`film/`](film) | Konsept film ve [kaynakları](film/KAYNAKLAR.md) |
| [`araclar/`](araclar) | Görselleri ve sayfa verisini üreten kod |

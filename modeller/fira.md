<p align="center"><img src="../gorseller/fira.webp" alt="Fira'nın halkası: altı dilim altı katman, kehribar noktalar yanan nöronlar, ortada yazdığı gül sözcüğü" width="360"></p>

# Fira

Sanat, edebiyat ve tarih modeli. Ailenin en geniş sözlüğü onda.

| | Fira 1 | Fira 2 | Fira 3 | mini |
|---|---:|---:|---:|---:|
| Parametre | 6,48 B | 21 B | 59 B | 8,32 M |
| Sözlük | 96 K | 160 K | 256 K | 4 K |
| Ağırlık | yok | yok | yok | [var](../agirliklar) |

## Mini model

Anonim halk edebiyatı, Nutuk, Ömer Seyfettin'in hikâyeleri, Fuzûlî'nin Leylâ vü Mecnûn'u ve Aşk-ı Memnu gibi metinlerden 3,5 milyon karakterle eğitildi. Verilen başlangıcı o seslerle sürdürür.

| Ölçüm | Fira-mini | xz (karşılaştırma) |
|---|---:|---:|
| Harf başına bit, görülmemiş metin | 2,15 | 2,48 |

Eğitim: 1.000 adım, macOS (Apple M4). Görmediği metindeki kayıp son adıma kadar düştü, 4,30'a indi.

Üç başlangıç, düzeltilmemiş çıktı:

> Efendiler, bu noktayı, bu izâhât ve rüfekasını dermeyan ettim.  
> Bundan sonra, bu meseleyi okuyan, bütün memleket ve milletin menfaatini teyir ediyor ve bugünkü halledebilirsiniz. Fakat bu hale uğraşmayı münasip görünmüyordu. Biz de bu satırlar için, milletimizin, hükümet ve saltanat-ı milliye yerine vâki olanların gayr-i kabil-i

> Karadır kaşların karalar  
> Kendisi de boya yakar da gel  
> Al gel suyam gel yanıma gel  
> Di gel di gel gel yanıma gel  
> Güzel sevdiceğim gel gel  
> Sonunda gezdim naz  
> Beni kimin canıma  
> Di gel di gel gel  
> Di gel di gel gel  
> Sebebebeb gel  
> Sizin di gel  
> Sultana burdan

> Kapı açıldı.  
> - Burada ne arıyorsun!  
> - Bakmayın kocasının.  
> - Sen de bizimle.  
> - Bize bir gece yarısına.  
> - Niçin?  
> - Hayır.  
> - Tuhafını alıyorum.  
> - Vallahi!  
> - Söyle, dedi.  
> - ...  
> - Burası seni bir şey anlamadı.  
> - Hayır.  
> - Ne yapacağız?  
> - "

![Öğrenirken](../gorseller/fira-ornek.svg)

## Sınırlar

- Soru cevaplamaz, yalnızca metin sürdürür.
- Yazdıkları tarihî bilgi değildir. Kişi, tarih ve olay uydurur; Nutuk'un sesiyle yazması Nutuk'tan alıntı olduğu anlamına gelmez.
- Cümleler çoğu zaman biçimce düzgün, anlamca dağınıktır.

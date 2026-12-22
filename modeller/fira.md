<img src="../gorseller/fira.svg" alt="Fira 3" width="100%">

# Fira

Sanat, edebiyat ve tarih modeli. Ailenin en geniş sözlüğü onda.

| | Fira 1 | Fira 2 | Fira 3 | mini |
|---|---:|---:|---:|---:|
| Parametre | 6,48 B | 21 B | 59 B | 8,32 M |
| Sözlük | 96 K | 160 K | 256 K | 4 K |
| Ağırlık | yok | yok | yok | [var](../agirliklar) |

## Mini model

Nutuk, Marifetname, Aşk-ı Memnu, Yunus Emre, Karacaoğlan ve anonim halk edebiyatından 4 milyon karakterle eğitildi. Verilen başlangıcı o seslerle sürdürür.

| Ölçüm | Fira-mini | xz (karşılaştırma) |
|---|---:|---:|
| Harf başına bit, görülmemiş metin | 1,90 | 2,25 |

Eğitim: 1000 adım, 10 dakika, Apple M4. Eğitim bilerek kısa: 2.400 adımlık ilk denemede görülmemiş metindeki kayıp 4,21'e indikten sonra 4,64'e çıktı, yani model ezberlemeye başladı.

Üç başlangıç, düzeltilmemiş çıktı:

> Efendiler, bu telgrafta,  
> Miralay Kâzım Bey,  
> Amasya'da Mustafa Kemal Paşa Hazretlerine  
> Bu telgrafnâme yazdığım bir telgrafa, aynen arz edeceğim.  
> Tevfik Paşa Hazretlerine  
> Mustafa Kemal  
> Heyet-i Temsiliye namına  
> Mustafa Kemal

> Karadır kaşların kara var  
> Kesmişler incinir incinir  
> Boşa dökülmüşler.  
> Solmuş kumralam, yeşecekler vay  
> Beni nazlı da gelin mi  
> Sinemde bacayı bostanlık   
> Bacası benim telaşlı biberim  
> Şahina pulluğı çölleri  
> Aman aman küttüm  
> Sunam da pınara

> Bir varmış bir yokmuş, bir türkü görmüyordu.  
> Benim bir gün evvel idiler, kimi görmediler.  
> Kör olası sana bir zaman.  
> Oturmuş gülü görecek m'ola,  
> Yarimi yarandan sava girmiş,  
> Kasamız cane, halı alayı lamaya.  
> Kulaklarım çığırlı, dere yesinler,  
> Yaralanmışta

![Öğrenirken](../gorseller/fira-ornek.svg)

## Sınırlar

- Soru cevaplamaz, yalnızca metin sürdürür.
- Yazdıkları tarihî bilgi değildir. Kişi, tarih ve olay uydurur; Nutuk'un sesiyle yazması Nutuk'tan alıntı olduğu anlamına gelmez.
- Cümleler çoğu zaman biçimce düzgün, anlamca dağınıktır.

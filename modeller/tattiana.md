<p align="center"><img src="../gorseller/tattiana.webp" alt="Tattiana'nın halkası: altı dilim altı katman, kırmızı noktalar yanan nöronlar, ortada yazdığı k harfi" width="360"></p>

# Tattiana

Savunma tarafında çalışan güvenlik modeli. Sunucu günlüğünü okur, saldırının adını ve geldiği adresi yazar. Saldırı aracı yazmak için tasarlanmadı.

| | Tattiana 1 | Tattiana 2 | Tattiana 3 | mini |
|---|---:|---:|---:|---:|
| Parametre | 6,21 B | 27 B | 114 B | 4,56 M |
| Bağlam | 32 K | 128 K | 1 M | 384 bayt |
| Ağırlık | yok | yok | yok | [var](../agirliklar) |

## Mini model

Yedi satırlık bir günlük penceresi okur, altı karardan birini ve kaynak adresini yazar: temiz, kaba kuvvet, port taraması, SQL enjeksiyonu, dizin gezinme, veri sızıntısı.

| Ölçüm | Sonuç |
|---|---:|
| Doğru karar | 8.982 / 9.000 (%99,8) |
| Karar ve kaynak adresi birlikte doğru | 8.973 / 9.000 (%99,7) |
| Eğitim | 1.600 adım, macOS (Apple M4) |

Sınavdaki 9.000 pencerenin hiçbiri eğitimde yoktu. 18 yanlışın 10'u, parola denemelerine "temiz" demek.

[Örnek günlüğe](../ornekler/gunluk.txt) verdiği cevap: `kaba_kuvvet 203.0.113.77`

Adresi yazmadan hemen önce beşinci katmanın dikkatinin %72'si, saldırgan adresin geçtiği dört satırda:

![Dikkat haritası](../gorseller/tattiana-dikkat.svg)

18 yanlışın nerede olduğu:

![Karar tablosu](../gorseller/tattiana-karar.svg)

## Sınırlar

- Yalnızca kendi üreticisinin yazdığı biçimdeki günlükleri tanır. Gerçek bir sunucunun günlüğünde denenmedi, orada güvenilmez.
- Yedi satırdan uzun pencere görmedi. Yavaş ve zamana yayılmış saldırıyı kaçırır.
- Her zaman altı karardan birini verir, "bilmiyorum" diyemez.

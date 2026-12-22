<img src="../gorseller/tattiana.svg" alt="Tattiana 3" width="100%">

# Tattiana

Savunma tarafında çalışan güvenlik modeli. Günlük okur, saldırıyı adlandırır, kaynağını gösterir. Saldırı aracı yazmak için tasarlanmadı.

| | Tattiana 1 | Tattiana 2 | Tattiana 3 | mini |
|---|---:|---:|---:|---:|
| Parametre | 6,21 B | 27 B | 114 B | 4,56 M |
| Bağlam | 32 K | 128 K | 1 M | 384 bayt |
| Ağırlık | yok | yok | yok | eğitiliyor |

## Mini model

Yedi satırlık bir günlük penceresi okur, altı karardan birini ve kaynak adresini yazar: temiz, kaba kuvvet, port taraması, SQL enjeksiyonu, dizin gezinme, veri sızıntısı.

_Eğitim sürüyor, ölçümler bitince eklenecek._

## Sınırlar

- Yalnızca kendi üreticisinin yazdığı biçimdeki günlükleri tanır. Gerçek bir sunucunun günlüğünde denenmedi, orada güvenilmez.
- Yedi satırdan uzun pencere görmedi. Yavaş ve zamana yayılmış saldırıyı kaçırır.
- Her zaman altı karardan birini verir, "bilmiyorum" diyemez.

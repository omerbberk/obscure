<img src="../gorseller/tattiana.svg" alt="Tattiana 3" width="100%">

# Tattiana

Savunma tarafında çalışan güvenlik modeli. Günlük okur, saldırıyı adlandırır, kaynağını gösterir. Saldırı aracı yazmak için tasarlanmadı.

| | Tattiana 1 | Tattiana 2 | Tattiana 3 | mini |
|---|---:|---:|---:|---:|
| Parametre | 6,21 B | 27 B | 114 B | 4,56 M |
| Bağlam | 32 K | 128 K | 1 M | 384 bayt |
| Ağırlık | yok | yok | yok | [var](../agirliklar) |

## Mini model

Yedi satırlık bir günlük penceresi okur, altı karardan birini ve kaynak adresini yazar: temiz, kaba kuvvet, port taraması, SQL enjeksiyonu, dizin gezinme, veri sızıntısı.

| Ölçüm | Sonuç |
|---|---:|
| Doğru karar | 1199 / 1200 |
| Karar ve kaynak adresi birlikte doğru | 1198 / 1200 |
| Eğitim | 1600 adım, 11 dakika, Apple M4 |

```bash
python -m trivium.konus tattiana < ornekler/gunluk.txt
# kaba_kuvvet 203.0.113.77
```

Model adresi yazarken günlükteki saldırgan satırlara bakıyor:

![Dikkat haritası](../gorseller/tattiana-dikkat.svg)

![Karar tablosu](../gorseller/tattiana-karar.svg)

## Sınırlar

- Yalnızca kendi üreticisinin yazdığı biçimdeki günlükleri tanır. Gerçek bir sunucunun günlüğünde denenmedi, orada güvenilmez.
- Yedi satırdan uzun pencere görmedi. Yavaş ve zamana yayılmış saldırıyı kaçırır.
- Her zaman altı karardan birini verir, "bilmiyorum" diyemez.

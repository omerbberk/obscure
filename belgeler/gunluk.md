# Eğitim günlüğü

> **Senaryo.** Bu günlükteki eğitimler yapılmadı, tarihler ve olaylar kurgudur. Son kayıt hariç: mini modeller gerçekten eğitildi.

![Üç yıllık takvim](../gorseller/takvim.svg)

## 2023

**22 Aralık 2023.** Her şeyi bilen tek model yerine üç uzman eğitme kararı. Gerekçe basit: günlük satırı okuyan modelle şiir okuyan modelin ihtiyacı aynı sözlük değil.

## 2024

**Ocak.** Fira 1 başladı. En küçük bütçe onda, çünkü temiz Türkçe metin bulmak hesap gücü bulmaktan zor.

**Mart.** Fira'nın sözlüğünde büyük `İ` ile küçük `ı` aynı belirtece düşmüş. "Işık" ile "işık" ayrılmıyordu. Sözlük baştan kuruldu, üç haftalık eğitim çöpe gitti.

**Temmuz.** Tattiana 1 herkesi saldırgan sanıyor. Parolasını iki kez yanlış yazan çalışan da "kaba kuvvet" oluyordu. Eğitim verisinde zararsız ama şüpheli görünen örnek yokmuş. Bu ders mini modelin veri üreticisine de girdi: `obscure/veri/tattiana.py` içindeki `_yaniltici`.

**Kasım.** Lyra yoğun mimariyi bırakıyor. 12 milyardan sonra her büyütme her belirtece daha çok hesap demekti. Uzman karışımıyla toplam büyürken belirteç başına çalışan kısım küçük kalıyor.

## 2025

**Şubat.** Lyra 2'de uzman çökmesi. 64 uzmandan 9'u bütün belirteçleri alıyor, 55'i boş duruyor. Yönlendiriciye yük dengesi cezası eklendi, aynı ceza `obscure/model.py` içinde duruyor.

**Nisan.** Fira 2 istenen dörtlük yerine bir şiiri baştan sona aynen yazdı. Aynı metnin 40'tan fazla kopyası veriye girmiş. Yinelenenler ayıklandı.

**Eylül.** Üç ayrı kod tabanı tek dosyada birleşti. O günden beri fark yalnızca `ayarlar/*.json`.

## 2026

**Şubat.** Tattiana 3'te kayıp bir gecede fırladı. Bozuk bir veri parçası bulundu, eğitim altı gün geri sarıldı.

**Kasım.** Lyra 3 bitti: 1,01 trilyon parametre, belirteç başına 67 milyarı çalışıyor.

**22 Aralık 2026 (gerçek).** Tattiana-mini, Lyra-mini ve Fira-mini fansız bir MacBook Air'de toplam 37 dakikada sıfırdan eğitildi. Kayıtları `olcumler/` altında.

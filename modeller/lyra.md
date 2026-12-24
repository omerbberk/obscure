<p align="center"><img src="../gorseller/lyra.webp" alt="Lyra'nın halkası: beş dilimi altışar uzmana bölünmüş, her dilimde iki uzman mavi yanıyor, ortada yazdığı çarpma işareti" width="360"></p>

# Lyra

Devre, çip, matematik ve fizik modeli. Ailenin en büyüğü ve uzman karışımı kullanan tek üyesi.

| | Lyra 1 | Lyra 2 | Lyra 3 | mini |
|---|---:|---:|---:|---:|
| Parametre | 12 B | 217 B | 1,01 T | 6,29 M |
| Belirteç başına çalışan | hepsi | 30 B | 67 B | 3,34 M |
| Uzman / seçilen | yoğun | 64 / 6 | 192 / 8 | 6 / 2 |
| Ağırlık | yok | yok | yok | [var](../agirliklar) |

## Mini model

Yedi konuda soru çözer ve ara adımını yazar. Doğruluk, ara adımlar dahil cevabın harfi harfine aynı olması demektir.

| Konu | Doğru | Soru | Örnek soru | Modelin cevabı |
|---|---:|---:|---|---|
| Mantık kapısı | %100,0 | 200 | `A=0 B=1 C=0 D=1 (A NAND B) OR (C NOR D)=?` | `1 OR 0=1` |
| Türev | %100,0 | 200 | `d/dx 11x^5+15x^3+12x^2=?` | `55x^4+45x^2+24x` |
| Seri direnç | %97,0 | 200 | `R1=441 R2=105 R3=253 seri=?` | `441+105=546;546+253=899ohm` ✗ |
| Ohm yasası | %90,5 | 200 | `V=48V R=4ohm I=?` | `48/4=12A` |
| Güç | %80,4 | 148 | `I=28A R=16ohm P=?` | `28*28=784;784*16=12584W` ✗ |
| Gerilim bölücü | %78,0 | 200 | `Vin=170 R1=21 R2=13 Vout=?` | `21+13=34;170*13=2210;2210/34=65V` |
| Paralel direnç | %75,0 | 84 | `R1=312 R2=104 paralel=?` | `312*104=32448;312+104=416;32448/416=78ohm` |

✗ yanlış cevap. Örnekler seçilmedi, her konunun ilk sınama sorusu. Toplamda 1.232 sorunun 1.113'ü baştan sona doğru (%90). Eğitim: 5.000 adım, macOS (Apple M4).

![Öğrenme sırası](../gorseller/lyra-ogrenme.svg)
![Uzman payları](../gorseller/lyra-uzman.svg)

## Sınırlar

- Yalnız tablodaki yedi soru biçimini bilir. Serbest metinle soru sorulamaz.
- Çip tasarımı yapamaz; o yetenek Lyra 3 tasarımının hedefidir.
- Büyük sayılarda çarpma ve bölme hatası yapar. Sonucu hesap makinesiyle doğrula.

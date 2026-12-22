// Girişte dönen kayıt: üç modelin gerçek birer çalıştırması → sayfa/kayit.json
// node araclar/kayit_al.mjs
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Motor } from '../sayfa/motor/model.js';

const oku = yol => fs.readFileSync(new URL('../' + yol, import.meta.url));
const json = yol => JSON.parse(oku(yol));
const GUNLUK = oku('ornekler/gunluk.txt').toString();
const ISTEM = {
  tattiana: [GUNLUK, {}],
  lyra: ['R1=12 R2=6 paralel=?', {}],
  fira: ['Sabah olur', { sicaklik: 0.6, tohum: 46, enCok: 24 }],
};

const kayit = {};
for (const [ad, [istem, secenek]] of Object.entries(ISTEM)) {
  const m = new Motor({
    ad, ayar: json(`ayarlar/${ad}-mini.json`), olcek: json('sayfa/motor/olcek.json')[ad], wasm: oku('sayfa/motor/cekirdek.wasm'),
    agirlik: Uint8Array.from(oku(`agirliklar/${ad}-mini.safetensors`)).buffer, sozluk: ad === 'fira' ? json('agirliklar/fira-mini.bpe.json') : null,
  });
  const parca = [], isik = [];
  for (const o of m.uret(istem, secenek)) if (o.tur === 'adim') { parca.push(o.parca); isik.push(o.isik); }
  // Göz ayırt etmediği için 16 basamak yeter; dosya üçte birine iner
  const veri = Buffer.concat(isik.map(d => Buffer.from(d.map(v => Math.round(v / 17) * 17))));
  kayit[ad] = { on: ad === 'fira' ? istem : '', parca, nokta: m.toplam, veri: veri.toString('base64') };
  console.log(ad, JSON.stringify(parca.join('')), `${parca.length} × ${m.toplam}`);
}
const s = JSON.stringify(kayit);
fs.writeFileSync(new URL('../sayfa/kayit.json', import.meta.url), s);
console.log(`sayfa/kayit.json ${(s.length / 1024).toFixed(0)} KB, sıkıştırılmış ${(gzipSync(s).length / 1024).toFixed(0)} KB`);

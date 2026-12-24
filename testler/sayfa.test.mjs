// node --test testler/*.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { EN_UZUN, KARARLAR, SATIR, gunlukUret } from '../sayfa/gunluk.js';
import { KONULAR, coz, denetle, gorulmemis, sema, soruUret } from '../sayfa/sorular.js';

test('Lyra soruları: Python üreticisinin cevapları sayfanın çözümüyle aynı', () => {
  for (const [konu, soru, cevap, sinama] of JSON.parse(fs.readFileSync(new URL('./lyra-ornek.json', import.meta.url)))) {
    const c = coz(soru);
    assert.equal(c?.cevap, cevap, soru);
    assert.equal(c.konu, konu, soru);
    assert.equal(gorulmemis(soru), sinama, soru);
    assert.ok(denetle(c, cevap).every(a => a.dogru), soru);
  }
});

test('Sayfanın ürettiği sorular tanınır, tam sayı çıkar ve eğitimde yoktur', () => {
  for (const konu of Object.keys(KONULAR)) for (let i = 0; i < 300; i++) {
    const soru = soruUret(konu), c = coz(soru);
    assert.ok(c?.konu === konu && c.tamsayi && gorulmemis(soru), soru);
    assert.match(sema(c), /^<svg/);
  }
});

test('Yanlış adım yakalanır, tanınmayan soru reddedilir', () => {
  const d = denetle(coz('I=28A R=16ohm P=?'), '28*28=784;784*16=12584W');
  assert.deepEqual(d.map(a => a.dogru), [true, false]);
  assert.equal(coz('Türkiye\'nin başkenti neresi?'), null);
});

test('Günlükler yedi satır, bağlama sığıyor ve saldırgan adres içinde', () => {
  for (const karar of Object.keys(KARARLAR)) for (let i = 0; i < 300; i++) {
    const g = gunlukUret(karar);
    assert.equal(g.metin.split('\n').length, SATIR);
    assert.ok(g.metin.length <= EN_UZUN);
    assert.ok(karar === 'temiz' ? g.kaynak === 'yok' : g.metin.includes(` ${g.kaynak} `));
  }
});

test('Gravür: sayfadaki her kutunun ton haritası var, oranı aynı', () => {
  const oku = yol => fs.readFileSync(new URL(`../${yol}`, import.meta.url)), stil = oku('sayfa/stil.css').toString();
  const adlar = new Set([...oku('index.html').toString().matchAll(/data-gravur="(\w+)"/g)].map(m => m[1]));
  assert.deepEqual([...adlar].sort(), ['fira', 'goz', 'lyra', 'tattiana']);
  for (const ad of adlar) {
    const v = oku(`sayfa/gravur/${ad}.webp`), tur = v.toString('latin1', 12, 16);
    const [en, boy] = tur === 'VP8X' ? [v.readUIntLE(24, 3) + 1, v.readUIntLE(27, 3) + 1] : [v.readUInt16LE(26) & 0x3fff, v.readUInt16LE(28) & 0x3fff];
    const [, a, b] = stil.match(new RegExp(`\\[data-gravur=${ad}\\] \\{ aspect-ratio: (\\d+) / (\\d+)`));
    assert.ok(Math.abs(en / boy / (a / b) - 1) < 0.005, `${ad}: harita ${en}x${boy}, kutu ${a}/${b}`);
  }
});

test('Sayfanın, README\'nin ve model kartlarının gösterdiği her dosya yerinde', () => {
  const kok = new URL('../', import.meta.url), oku = yol => fs.readFileSync(new URL(yol, kok), 'utf8');
  const al = (yol, kalip) => [...oku(yol).matchAll(kalip)].map(m => [yol, m[1]]);
  const hepsi = [
    ...al('index.html', /(?:href|src)="([^"#]+)"/g), ...al('index.html', /"(\.\/sayfa\/[^"]+)"/g),
    ...al('sayfa/stil.css', /url\(([^)]+)\)/g), ...al('sayfa/uygulama.js', /'((?:film|sayfa|olcumler|senaryo)\/[^']+)'/g),
    ...['README.md', 'film/KAYNAKLAR.md', 'modeller/tattiana.md', 'modeller/lyra.md', 'modeller/fira.md', 'belgeler/gunluk.md']
      .flatMap(d => [...al(d, /\]\(([^)#\s]+)/g), ...al(d, /(?:href|src|srcset)="([^"#]+)"/g)]),
  ].filter(([, a]) => !/^(https?:|data:)/.test(a));
  assert.ok(hepsi.length > 60, `yalnız ${hepsi.length} bağlantı bulundu`);
  for (const [yol, a] of hepsi) {
    const taban = yol === 'sayfa/uygulama.js' ? kok : new URL(yol, kok);
    assert.ok(fs.existsSync(new URL(a, taban)), `${yol} → ${a}`);
  }
});

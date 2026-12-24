// node --test testler/*.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { EN_UZUN, KARARLAR, SATIR, gunlukUret } from '../sayfa/gunluk.js';
import { MODELLER, dizilim } from '../sayfa/halka.js';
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

test('Halka: sayılar ayar dosyalarıyla ve kayıtla aynı, her nöronun ayrı bir yeri var', () => {
  const json = yol => JSON.parse(fs.readFileSync(new URL(`../${yol}`, import.meta.url))), kayit = json('sayfa/kayit.json');
  for (const [ad, { katman }] of Object.entries(MODELLER)) {
    const a = json(`ayarlar/${ad}-mini.json`);
    assert.deepEqual(katman, Array.from({ length: a.katman }, (_, i) => (!a.uzman ? [a.ileri, 1] : i < a.yogun_katman ? [a.yogun_ileri, 1] : [a.ileri, a.uzman])), ad);
    const { n, yer, son, aralik } = dizilim(katman), kova = new Map(), k = (x, y) => `${Math.floor(x / aralik)},${Math.floor(y / aralik)}`;
    assert.equal(n, kayit[ad].nokta, ad);
    for (let i = 0, onceki = 0; i < son.length; onceki = son[i++]) {
      const aci = Array.from({ length: son[i] - onceki }, (_, j) => yer[3 * (onceki + j) + 2]);
      if (i) assert.ok(Math.min(...aci) > yer[3 * (onceki - 1) + 2] - 1e-3, `${ad} ${i}. katman öncekinin üstüne biniyor`);
    }
    for (let i = 0; i < n; i++) {
      const x = yer[3 * i], y = yer[3 * i + 1], r = Math.hypot(x, y);
      assert.ok(r > 0.673 && r < 1, `${ad} ${i} halkanın dışında`);
      for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) for (const [u, v] of kova.get(k(x + p * aralik, y + q * aralik)) ?? []) assert.ok(Math.hypot(x - u, y - v) > 0.9 * aralik, `${ad} ${i} başka bir nöronun üstünde`);
      const yuva = k(x, y); if (!kova.has(yuva)) kova.set(yuva, []); kova.get(yuva).push([x, y]);
    }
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

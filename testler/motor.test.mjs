// Tarayıcı motoru, MLX'in verdiği değerlerle karşılaştırılır: node --test testler/motor.test.mjs
// Beklenen değerleri araclar/motor_beklenen.py üretir. Her sınama hem WASM hem sade JS çekirdeğiyle koşar.
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Akis, BPE, Bayt, Motor, coz, enBuyukler, rastgele, safetensors, yariAc } from '../sayfa/motor/model.js';

const oku = yol => readFileSync(new URL('../' + yol, import.meta.url));
const json = yol => JSON.parse(oku(yol));
const tampon = yol => { const b = oku(yol); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const B = json('testler/motor-beklenen.json');
const NOKTA = { tattiana: Array(6).fill(704), lyra: [704, ...Array(5).fill(1152)], fira: Array(6).fill(896) };

const ac = (ad, wasm) => new Motor({
  ad,
  ayar: json(`ayarlar/${ad}-mini.json`),
  agirlik: tampon(`agirliklar/${ad}-mini.safetensors`),
  sozluk: ad === 'fira' ? json('agirliklar/fira-mini.bpe.json') : null,
  olcek: json('sayfa/motor/olcek.json')[ad],
  wasm: wasm ? tampon('sayfa/motor/cekirdek.wasm') : null,
});

function yurut(g, dur = () => false) {
  const adimlar = [];
  let a = g.next();
  while (!a.done) { adimlar.push(a.value); a = g.next(dur(a.value)); }
  return { adimlar, son: a.value };
}

const yakin = (a, b, pay, ne) => assert.ok(Math.abs(a - b) <= pay, `${ne}: ${a}, beklenen ${b}`);

for (const wasm of [true, false]) describe(wasm ? 'WASM çekirdeği' : 'JS yedeği', () => {
  for (const ad of Object.keys(NOKTA)) describe(ad, () => {
    const m = ac(ad, wasm);

    it('logit, katkı, dikkat ve uzman seçimi MLX ile aynı', () => {
      for (const o of B[ad]) {
        const ids = m.istem(o.istem), n = ids.length, S = m.ayar.sozluk;
        assert.equal(n, o.n);
        m.sifirla();
        const z = m.ileri(ids, { hepsi: true, katki: true });
        for (const [t, en, v] of o.logit) en.forEach((id, j) => yakin(z[t * S + id], v[j], 1e-3, `logit ${t}/${id}`));
        o.katki.forEach(([en, v, toplam], i) => {
          const satir = t => m.katki.subarray(t * m.toplam + m.kaydir[i], t * m.toplam + m.kaydir[i] + m.camlar[i]);
          en.forEach((j, s) => {
            yakin(satir(n - 1)[j], v[s], 1e-3, `katkı ${i}/${j}`);
            const isik = m.isik[(n - 1) * m.toplam + m.kaydir[i] + j];
            yakin(isik, 255 * Math.min(1, (v[s] / m.olcek[i]) ** 0.6), 1, `ışık ${i}/${j}`);
          });
          let t = 0;
          for (let k = 0; k < n; k++) for (const x of satir(k)) t += x;
          yakin(t / toplam, 1, 1e-4, `katkı toplamı ${i}`);
        });
        const adim = Math.max(1, Math.floor(n / 24));
        o.dikkat.forEach((d, i) => d.forEach((v, j) => yakin(m.dikkat[i * n + j * adim], v, 1e-4, `dikkat ${i}/${j}`)));
        o.uzman?.flat().forEach((v, j) => yakin(m.uzman[j], v, 1e-4, `uzman ${j}`));
      }
    });

    it('önbellekle belirteç belirteç yürümek tek geçişle aynı', () => {
      const ids = m.istem(B[ad].at(-2).istem), y = Math.max(1, ids.length - 8);
      m.sifirla();
      const tek = m.ileri(ids, { hepsi: true }), S = m.ayar.sozluk;
      m.sifirla();
      m.ileri(ids.slice(0, y));
      for (let t = y; t < ids.length; t++) {
        m.ileri([ids[t]]).forEach((v, j) => yakin(v, tek[t * S + j], 1e-3, `konum ${t}/${j}`));
        assert.equal(m.isik.length, m.toplam);
      }
    });

    it('açgözlü üretim aynı metni yazar, adımlar tutarlıdır', () => {
      assert.deepEqual(m.camlar, NOKTA[ad]);
      for (const o of wasm ? B[ad] : B[ad].slice(0, 2)) {
        const { adimlar: [okuma, ...adim], son } = yurut(m.uret(o.istem, { enCok: 40 }));
        assert.equal(son.metin, o.cevap);
        assert.equal(son.belirtec, adim.length);
        assert.equal(son.bitis, adim.length === 40 ? 'sinir' : 'son');
        assert.equal(okuma.n, o.n);
        assert.equal(okuma.isik.length, o.n * m.toplam);
        assert.ok(okuma.parcalar.join('').startsWith(o.istem));
        assert.ok(son.metin.startsWith(adim.map(a => a.parca).join('')));
        adim.forEach((a, i) => {
          assert.equal(a.sira, i);
          assert.equal(a.T, o.n + i);
          assert.equal(a.dikkat.length, 6 * a.T);
          assert.equal(a.isik.length, m.toplam);
          assert.equal(a.olasi.length, 6);
          assert.equal(a.olasi[0].id, a.id);  // sıcaklık 0: en olası belirteç seçilir
          assert.equal(a.uzman?.length ?? 0, ad === 'lyra' ? 30 : 0);
        });
      }
    });

    it('durdurulabilir, bağlam dolunca kendi durur', () => {
      const i = B[ad][0].istem;
      const d = yurut(m.uret(i), o => o.sira === 2).son;
      assert.deepEqual([d.bitis, d.belirtec], ['durduruldu', 3]);
      if (ad !== 'fira') return;
      const uzun = yurut(m.uret('ve '.repeat(230), { enCok: 1e9 }));
      assert.equal(uzun.son.bitis, 'sinir');
      assert.equal(uzun.adimlar[0].n + uzun.son.belirtec, m.ayar.baglam);
    });
  });
});

describe('belirteçleyiciler', () => {
  const bpe = new BPE(json('agirliklar/fira-mini.bpe.json')), bayt = new Bayt();

  it('BPE Python ile aynı böler', () => {
    for (const [metin, ids] of B.bpe) assert.deepEqual(bpe.kodla(metin), ids, JSON.stringify(metin));
  });

  it('çözme gidiş dönüşte aynı, akış yarım harf vermez', () => {
    for (const b of [bpe, bayt]) for (const [metin] of B.bpe) {
      if (/[\x00\x01]/.test(metin)) continue;  // bu iki bayt özel belirteçtir, çözerken atlanır
      const ids = b.kodla(metin), a = new Akis(b), p = ids.map(i => a.ekle(i));
      assert.equal(coz(b, ids), metin);
      assert.equal(p.join('') + a.bitir(), metin);
      assert.ok(!p.some(x => x.includes('\ufffd')));
    }
  });
});

describe('parçalar', () => {
  it('fp16 açma kayıpsız', () => {
    const u = [0x0000, 0x8000, 0x0001, 0x03ff, 0x0400, 0x3c00, 0xc000, 0x7bff, 0x3555];
    const v = [0, -0, 2 ** -24, 1023 * 2 ** -24, 2 ** -14, 1, -2, 65504, 0.333251953125];
    assert.deepEqual([...yariAc(Uint16Array.from(u))], v);
  });

  it('bozuk ve yarım ağırlık dosyası reddedilir', () => {
    const t = tampon('agirliklar/lyra-mini.safetensors');
    assert.throws(() => safetensors(t.slice(0, 4)), /bozuk/);
    assert.throws(() => safetensors(t.slice(0, 100)), /bozuk/);
    assert.throws(() => safetensors(t.slice(0, 1e6)), /yarım/);
  });

  it('istem denetimi', () => {
    const m = ac('lyra', true);
    assert.throws(() => m.istem('\n\n'), /boş/);
    assert.throws(() => m.istem('x'.repeat(48)), /48 bayt, en çok 47 bayt/);
    assert.equal(m.istem('x'.repeat(47)).length, 48);
    assert.deepEqual(m.istem('U=5\r\n'), m.istem('U=5'));
  });

  it('en büyükler ve tohumlu örnekleme', () => {
    assert.deepEqual(enBuyukler([1, 5, 5, 3, 9], 4), [4, 1, 2, 3]);
    assert.deepEqual(enBuyukler([2, 1], 6), [0, 1]);
    const m = ac('fira', true), yaz = tohum => yurut(m.uret('Efendiler,', { enCok: 30, sicaklik: 0.7, tohum })).son.metin;
    assert.equal(yaz(3), yaz(3));
    assert.notEqual(yaz(3), yaz(4));
    const r = rastgele(1);
    let t = 0;
    for (let i = 0; i < 1e5; i++) t += r();
    yakin(t / 1e5, 0.5, 0.005, 'üretecin ortalaması');
  });
});

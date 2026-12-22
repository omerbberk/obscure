// Lyra'nın soruları: üretim, bağımsız çözüm ve şema. Biçimler obscure/veri/lyra.py ile aynıdır.

export const KONULAR = { paralel: 'Paralel', seri: 'Seri', ohm: 'Ohm', guc: 'Güç', bolucu: 'Bölücü', mantik: 'Mantık', turev: 'Türev' };

const KAPI = {
  AND: (a, b) => a & b, OR: (a, b) => a | b, XOR: (a, b) => a ^ b,
  NAND: (a, b) => 1 - (a & b), NOR: (a, b) => 1 - (a | b), XNOR: (a, b) => 1 - (a ^ b),
};
const tam = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const sec = d => d[tam(0, d.length - 1)];
const obeb = (a, b) => (b ? obeb(b, a % b) : a);

const URET = {
  ohm() {
    const d = tam(2, 60), i = tam(2, 60), v = d * i;
    return sec([`V=${v}V R=${d}ohm I=?`, `V=${v}V I=${i}A R=?`, `I=${i}A R=${d}ohm V=?`]);
  },
  guc() {
    const i = tam(2, 30), d = tam(2, 30);
    return sec([`V=${d}V I=${i}A P=?`, `I=${i}A R=${d}ohm P=?`]);
  },
  seri: () => `R1=${tam(1, 470)} R2=${tam(1, 470)} R3=${tam(1, 470)} seri=?`,
  paralel() {
    for (;;) {
      const m = tam(1, 9), n = tam(1, 9), k = tam(1, 30), a = k * m * (m + n), b = k * n * (m + n);
      if (obeb(m, n) === 1 && a <= 900 && b <= 900) return `R1=${a} R2=${b} paralel=?`;
    }
  },
  bolucu() {
    for (;;) {
      const r1 = tam(1, 40), r2 = tam(1, 40), v = tam(1, 12) * (r1 + r2) / obeb(r1 + r2, r2);
      if (v <= 240) return `Vin=${v} R1=${r1} R2=${r2} Vout=?`;
    }
  },
  mantik() {
    const k = Object.keys(KAPI), d = [0, 0, 0, 0].map(() => tam(0, 1));
    return `A=${d[0]} B=${d[1]} C=${d[2]} D=${d[3]} (A ${sec(k)} B) ${sec(k)} (C ${sec(k)} D)=?`;
  },
  turev() {
    const us = [];
    while (us.length < 3) { const u = tam(1, 9); if (!us.includes(u)) us.push(u); }
    return `d/dx ${us.sort((a, b) => b - a).map(u => terim(tam(2, 20), u)).join('+')}=?`;
  },
};
const terim = (c, u) => (u > 1 ? `${c}x^${u}` : u === 1 ? `${c}x` : `${c}`);

let tablo;
function crc32(s) {
  tablo ??= Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  let c = ~0;
  for (const b of new TextEncoder().encode(s)) c = tablo[(c ^ b) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

/** Python tarafı soruları bu özete göre ayırır: true ise eğitimde kullanılmadı. */
export const gorulmemis = soru => crc32(soru) % 10 === 0;

export function soruUret(konu) {
  for (;;) { const s = URET[konu](); if (gorulmemis(s)) return s; }
}

const BICIM = [
  ['ohm', /^V=(\d+)V R=(\d+)ohm I=\?$/, (v, r) => [[v, '/', r, 'A']], (v, r) => ({ V: v, R: r, I: null })],
  ['ohm', /^V=(\d+)V I=(\d+)A R=\?$/, (v, i) => [[v, '/', i, 'ohm']], (v, i) => ({ V: v, R: null, I: i })],
  ['ohm', /^I=(\d+)A R=(\d+)ohm V=\?$/, (i, r) => [[i, '*', r, 'V']], (i, r) => ({ V: null, R: r, I: i })],
  ['guc', /^V=(\d+)V I=(\d+)A P=\?$/, (v, i) => [[v, '*', i, 'W']], (v, i) => ({ V: v, I: i, P: null })],
  ['guc', /^I=(\d+)A R=(\d+)ohm P=\?$/, (i, r) => [[i, '*', i, ''], [i * i, '*', r, 'W']], (i, r) => ({ I: i, R: r, P: null })],
  ['seri', /^R1=(\d+) R2=(\d+) R3=(\d+) seri=\?$/, (a, b, c) => [[a, '+', b, ''], [a + b, '+', c, 'ohm']], (a, b, c) => ({ R: [a, b, c] })],
  ['paralel', /^R1=(\d+) R2=(\d+) paralel=\?$/, (a, b) => [[a, '*', b, ''], [a, '+', b, ''], [a * b, '/', a + b, 'ohm']], (a, b) => ({ R: [a, b] })],
  ['bolucu', /^Vin=(\d+) R1=(\d+) R2=(\d+) Vout=\?$/, (v, a, b) => [[a, '+', b, ''], [v, '*', b, ''], [v * b, '/', a + b, 'V']], (v, a, b) => ({ V: v, R: [a, b] })],
];
const islem = { '+': (a, b) => a + b, '*': (a, b) => a * b, '/': (a, b) => a / b };
const K = '(AND|OR|XOR|NAND|NOR|XNOR)';
const MANTIK = new RegExp(`^A=([01]) B=([01]) C=([01]) D=([01]) \\(A ${K} B\\) ${K} \\(C ${K} D\\)=\\?$`);

/** Soruyu tanır ve modelden bağımsız olarak çözer. Tanımadığı biçimde null döner. */
export function coz(soru) {
  for (const [konu, kalip, adim, deger] of BICIM) {
    const m = soru.match(kalip);
    if (!m) continue;
    const s = m.slice(1).map(Number), a = adim(...s).map(([x, o, y, b]) => ({ x, o, y, birim: b, z: islem[o](x, y) }));
    if (a.some(q => !Number.isFinite(q.z))) return null;
    return { konu, deger: deger(...s), adimlar: a, tamsayi: a.every(q => Number.isInteger(q.z)), cevap: a.map(q => `${q.x}${q.o}${q.y}=${q.z}${q.birim}`).join(';') };
  }
  let m = soru.match(MANTIK);
  if (m) {
    const [a, b, c, d] = m.slice(1, 5).map(Number), [k1, k2, k3] = m.slice(5);
    const x = KAPI[k1](a, b), y = KAPI[k3](c, d), z = KAPI[k2](x, y);
    return { konu: 'mantik', deger: { giris: [a, b, c, d], kapi: [k1, k2, k3], x, y, z }, tamsayi: true, cevap: `${x} ${k2} ${y}=${z}` };
  }
  m = soru.match(/^d\/dx (\d+x(?:\^\d+)?(?:\+\d+x(?:\^\d+)?)*)=\?$/);
  if (m) {
    const t = m[1].split('+').map(q => { const [c, u] = q.split('x'); return [+c, u ? +u.slice(1) : 1]; });
    return { konu: 'turev', deger: { terimler: t }, tamsayi: true, cevap: t.map(([c, u]) => terim(c * u, u - 1)).join('+') };
  }
  return null;
}

/** Modelin cevabını parça parça denetler: [{ metin, dogru }]. */
export function denetle(cozum, cevap) {
  if (cozum.konu === 'mantik') return [{ metin: cevap, dogru: cevap === cozum.cevap }];
  const ayrac = cozum.konu === 'turev' ? '+' : ';', dogru = cozum.cevap.split(ayrac);
  if (cozum.konu === 'turev') return cevap.split(ayrac).map((q, i) => ({ metin: (i ? '+' : '') + q, dogru: q === dogru[i] }));
  return cevap.split(ayrac).map((q, i) => {
    const m = q.match(/^(\d+)([+*/])(\d+)=(\d+)(\D*)$/);
    // Adımın kendi işlemi doğru mu ve son adımsa sonuç da tutuyor mu
    const kendi = !!m && islem[m[2]](+m[1], +m[3]) === +m[4];
    return { metin: q, dogru: kendi && (i < dogru.length - 1 || q === dogru[i]) };
  });
}

// --- şema -------------------------------------------------------------------
const yaz = (x, y, s, ek = '') => `<text x="${x}" y="${y}" ${ek}>${s}</text>`;
const tel = d => `<path class="tel" d="${d}"/>`;
const uc = (x, y) => `<circle class="uc" cx="${x}" cy="${y}" r="4"/>`;
const dugum = (x, y) => `<circle class="dugum" cx="${x}" cy="${y}" r="3.5"/>`;
const ohm = v => (v == null ? '<tspan class="bilinmez">?</tspan>' : `${v} Ω`);
const yatay = (x, y, ad, v, alt = false) => `<rect class="parca" x="${x - 36}" y="${y - 12}" width="72" height="24" rx="2"/>` + yaz(x, alt ? y + 34 : y - 22, `${ad} = ${ohm(v)}`, 'text-anchor="middle"');
const dikey = (x, y, ad, v) => `<rect class="parca" x="${x - 12}" y="${y - 26}" width="24" height="52" rx="2"/>` + yaz(x + 24, y + 5, `${ad} = ${ohm(v)}`);
const kaynak = (x, y, v, birim = 'V') => `<circle class="parca" cx="${x}" cy="${y}" r="20"/><path class="isaret" d="M${x - 5} ${y - 9}h10M${x} ${y - 14}v10M${x - 5} ${y + 9}h10"/>` + yaz(x - 32, y + 5, v == null ? '<tspan class="bilinmez">?</tspan>' : `${v} ${birim}`, 'text-anchor="end"');

function kapiCiz(x, y, ad, cikis) {
  const degil = ad.startsWith('N') || ad === 'XNOR', govde = ad.includes('AND')
    ? 'M0 -20H18a20 20 0 0 1 0 40H0Z' : 'M-3 -20Q8 0 -3 20Q26 20 42 0Q26 -20 -3 -20Z';
  const u = ad.includes('AND') ? 38 : 42;
  return `<g transform="translate(${x} ${y})"><path class="parca" d="${govde}"/>${ad.startsWith('X') ? '<path class="isaret" d="M-10 -20Q1 0 -10 20"/>' : ''}${degil ? `<circle class="parca" cx="${u + 5}" cy="0" r="5"/>` : ''}</g>`
    + yaz(x + 17, y + 38, ad, 'text-anchor="middle" class="soluk"') + (cikis ?? '');
}

/** Soru için SVG şema. Sayfadaki renkler CSS sınıflarından gelir. */
export function sema(c) {
  const d = c.deger;
  let ic = '', baslik = '';
  if (c.konu === 'ohm' || c.konu === 'guc') {
    ic = tel('M150 84V34H350V84M150 124V174H350V124') + kaynak(150, 104, d.V === undefined ? '' : d.V, 'V').replace(' V</text>', d.V === undefined ? '</text>' : ' V</text>')
      + `<rect class="parca" x="338" y="78" width="24" height="52" rx="2"/>` + (d.R === undefined ? '' : yaz(374, 109, ohm(d.R)))
      + `<path class="ok" d="M232 34h26m-9 -7l9 7l-9 7"/>` + yaz(245, 60, d.I == null ? '<tspan class="bilinmez">?</tspan>' : `${d.I} A`, 'text-anchor="middle"')
      + (d.P === null ? yaz(374, d.R === undefined ? 109 : 131, 'P = <tspan class="bilinmez">?</tspan>') : '');
    baslik = 'Kaynak ve tek dirençli devre';
  } else if (c.konu === 'seri') {
    ic = tel('M34 104H446') + uc(30, 104) + uc(450, 104) + [110, 240, 370].map((x, i) => yatay(x, 104, `R${i + 1}`, d.R[i])).join('');
    baslik = 'Seri bağlı üç direnç';
  } else if (c.konu === 'paralel') {
    ic = tel('M64 104H150M150 62V146M150 62H330M150 146H330M330 62V146M330 104H416') + uc(60, 104) + uc(420, 104) + dugum(150, 104) + dugum(330, 104) + yatay(240, 62, 'R1', d.R[0]) + yatay(240, 146, 'R2', d.R[1], true);
    baslik = 'Paralel bağlı iki direnç';
  } else if (c.konu === 'bolucu') {
    ic = tel('M150 84V24H270V182H150V124M270 104H372') + kaynak(150, 104, d.V) + dikey(270, 64, 'R1', d.R[0]) + dikey(270, 146, 'R2', d.R[1]) + dugum(270, 104) + uc(376, 104) + yaz(390, 109, 'Vout = <tspan class="bilinmez">?</tspan>');
    baslik = 'Gerilim bölücü';
  } else if (c.konu === 'mantik') {
    const [a, b, e, f] = d.giris, [k1, k2, k3] = d.kapi, h = (v, yol) => `<path class="tel sinyal${v ? ' bir' : ''}" d="${yol}"/>`;
    ic = h(a, 'M80 48H148') + h(b, 'M80 72H148') + h(e, 'M80 136H148') + h(f, 'M80 160H148')
      + `<g class="ara">${h(d.x, 'M196 60H250V92H290')}${h(d.y, 'M196 148H250V116H290')}${h(d.z, 'M338 104H392')}</g>`
      + kapiCiz(150, 60, k1) + kapiCiz(150, 148, k3).replace('186"', '186"') + kapiCiz(292, 104, k2)
      + [['A', a, 48], ['B', b, 72], ['C', e, 136], ['D', f, 160]].map(([ad, v, y]) => yaz(70, y + 5, `${ad} = ${v}`, 'text-anchor="end"')).join('')
      + uc(396, 104) + yaz(410, 109, '<tspan class="bilinmez">?</tspan>');
    baslik = 'Üç kapılı mantık devresi';
  } else {
    // f ve teğeti: eğri kendi en büyüğüne ölçeklenir
    const f = x => d.terimler.reduce((t, [k, u]) => t + k * x ** u, 0), g = x => d.terimler.reduce((t, [k, u]) => t + k * u * x ** (u - 1), 0);
    const X = x => 70 + 340 * x, Y = y => 176 - 140 * y / f(1), p = Array.from({ length: 61 }, (_, i) => `${X(i / 60).toFixed(1)} ${Y(f(i / 60)).toFixed(1)}`);
    const x0 = 0.72, t = 0.16;
    ic = `<path class="tel soluk" d="M70 24V176H420"/><path class="egri" d="M${p.join('L')}"/><path class="teget" d="M${X(x0 - t)} ${Y(f(x0) - t * g(x0)).toFixed(1)}L${X(x0 + t)} ${Y(f(x0) + t * g(x0)).toFixed(1)}"/>` + dugum(X(x0), Y(f(x0)).toFixed(1))
      + yaz(X(x0) - 14, Y(f(x0)) - 12, 'eğim = <tspan class="bilinmez">?</tspan>', 'text-anchor="end"') + yaz(424, 180, 'x', 'class="soluk"');
    baslik = 'Fonksiyonun eğrisi ve bir noktadaki teğeti';
  }
  return `<svg class="sema" viewBox="0 0 480 204" role="img" aria-label="${baslik}">${ic}</svg>`;
}

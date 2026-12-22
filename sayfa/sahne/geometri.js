// Tezgâhın katı parçaları. Yerel eksenler: x yanal, y yukarı, z ışığın gidiş yönü (delikten uzaklık). Birim metre.
import { BufferGeometry, Float32BufferAttribute, Uint32BufferAttribute, Matrix4, Vector3 } from 'three';

export const EKSEN_Y = 0.245; // ışık ekseninin masadan yüksekliği
export const CAM = { en: 0.25, boy: 0.178, kalin: 0.005 }; // cam plaka
export const PERDE = { en: 0.324, boy: 0.24 }; // buzlu cam
export const CAM_Z = [0, 1, 2, 3, 4, 5].map(i => 0.6 + i * 0.108);
export const PERDE_Z = 1.385;
export const DELIK_R = 0.0085;
export const DESEN = { duz: 0, tirtil: 1, tornali: 2, cetvel: 3, etiket: 4, vida: 5 };

export class Yapi {
  constructor() {
    this.k = [];
    this.n = [];
    this.u = [];
    this.b = [];
    this.i = [];
  }
  get sayi() {
    return this.k.length / 3;
  }

  nokta(p, n, u, v, kenar, desen, ek = 0) {
    this.k.push(p[0], p[1], p[2]);
    this.n.push(n[0], n[1], n[2]);
    this.u.push(u, v);
    this.b.push(kenar, desen, ek, 0);
    return this.sayi - 1;
  }

  // Pahlı kutu. damar: ahşapta lif yönü ekseni; yuzDesen: { eksen, isaret, desen, ek } o yüze uv 0..1 verir.
  kutu(x, y, z, ex, ey, ez, pah = 0.001, { damar = 2, bol = [1, 1, 1], yuzDesen = null, ek = 0 } = {}) {
    const m = [x, y, z],
      h = [ex / 2, ey / 2, ez / 2],
      p = Math.min(pah, ...h.map(a => a * 0.9)),
      d = h.map(a => a - p);
    const uv = (q, a) => {
      const o = [0, 1, 2].filter(e => e !== damar && e !== a);
      return a === damar ? [q[o[0]], q[o[1]]] : [q[damar], q[o[0]] + (a + 1) * 0.31];
    };
    const ekle = (q, n, a, kenar, ds, uvZorla) => {
      const w = q.map((c, e) => c + m[e]),
        t = uvZorla || uv(w, a);
      return this.nokta(w, n, t[0], t[1], kenar, ds, ek);
    };
    for (let a = 0; a < 3; a++)
      for (const s of [1, -1]) {
        const b = (a + 1) % 3,
          c = (a + 2) % 3,
          nb = bol[b],
          nc = bol[c],
          ilk = this.sayi,
          n = [0, 0, 0];
        n[a] = s;
        const ozel = yuzDesen && yuzDesen.eksen === a && yuzDesen.isaret === s;
        for (let i = 0; i <= nb; i++)
          for (let j = 0; j <= nc; j++) {
            const q = [0, 0, 0];
            q[a] = s * h[a];
            q[b] = d[b] * ((2 * i) / nb - 1);
            q[c] = d[c] * ((2 * j) / nc - 1);
            let t = null;
            if (ozel) t = yuzDesen.uv ? yuzDesen.uv(q) : [q[yuzDesen.u] / (2 * h[yuzDesen.u]) + 0.5, q[yuzDesen.v] / (2 * h[yuzDesen.v]) + 0.5];
            ekle(q, n, a, 0, ozel ? yuzDesen.desen : 0, t);
          }
        for (let i = 0; i < nb; i++)
          for (let j = 0; j < nc; j++) {
            const o = ilk + i * (nc + 1) + j,
              k = [o, o + nc + 1, o + nc + 2, o + 1];
            s > 0 ? this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]) : this.i.push(k[0], k[2], k[1], k[0], k[3], k[2]);
          }
      }
    for (let c = 0; c < 3; c++)
      for (const sa of [1, -1])
        for (const sb of [1, -1]) {
          const a = (c + 1) % 3,
            b = (c + 2) % 3,
            nc = bol[c],
            ilk = this.sayi,
            na = [0, 0, 0],
            nb = [0, 0, 0];
          na[a] = sa;
          nb[b] = sb;
          for (let j = 0; j <= nc; j++) {
            const q = [0, 0, 0],
              r = [0, 0, 0],
              g = d[c] * ((2 * j) / nc - 1);
            q[a] = sa * h[a];
            q[b] = sb * d[b];
            q[c] = g;
            r[a] = sa * d[a];
            r[b] = sb * h[b];
            r[c] = g;
            ekle(q, na, a, 1, 0);
            ekle(r, nb, b, 1, 0);
          }
          for (let j = 0; j < nc; j++) {
            const o = ilk + 2 * j;
            sa * sb > 0 ? this.i.push(o, o + 1, o + 3, o, o + 3, o + 2) : this.i.push(o, o + 3, o + 1, o, o + 2, o + 3);
          }
        }
    for (const sx of [1, -1])
      for (const sy of [1, -1])
        for (const sz of [1, -1]) {
          const s = [sx, sy, sz],
            v = [0, 1, 2].map(a => {
              const q = d.map((c, e) => s[e] * (e === a ? h[e] : c)),
                n = [0, 0, 0];
              n[a] = s[a];
              return ekle(q, n, a, 1, 0);
            });
          sx * sy * sz > 0 ? this.i.push(...v) : this.i.push(v[0], v[2], v[1]);
        }
    return this;
  }

  // Torna: profil [[r, y, bayrak?], ...] aşağıdan yukarı; bayrak 'p' = bu noktaya gelen parça pah, sayı = desen. eksen: dönme ekseni 0/1/2, yon ±1.
  torna(x, y, z, profil, { dilim = 28, eksen = 1, yon = 1, ek = 0 } = {}) {
    const par = [];
    for (let i = 1; i < profil.length; i++) {
      const [r0, y0] = profil[i - 1],
        [r1, y1, f] = profil[i],
        dr = r1 - r0,
        dy = y1 - y0,
        L = Math.hypot(dr, dy) || 1;
      par.push({ r0, y0, r1, y1, pah: f === 'p', desen: typeof f === 'number' ? f : 0, n: [dy / L, -dr / L] });
    }
    const cevir = (cx, cy, cz) => (eksen === 1 ? [cx, cy * yon, cz * yon] : eksen === 0 ? [cy * yon, -cx * yon, cz] : [cx, -cz * yon, cy * yon]);
    par.forEach((q, i) => {
      const n0 = q.pah && par[i - 1] ? par[i - 1].n : q.n,
        n1 = q.pah && par[i + 1] ? par[i + 1].n : q.n,
        ilk = this.sayi,
        rm = Math.max(q.r0, q.r1);
      for (let j = 0; j <= dilim; j++) {
        const a = (j / dilim) * Math.PI * 2,
          c = Math.cos(a),
          s = Math.sin(a),
          yan = Math.abs(q.n[0]) > 0.7;
        for (const [r, h, n] of [
          [q.r0, q.y0, n0],
          [q.r1, q.y1, n1],
        ]) {
          const p = cevir(r * c, h, r * s),
            w = cevir(n[0] * c, n[1], n[0] * s);
          this.nokta(
            [p[0] + x, p[1] + y, p[2] + z],
            w,
            q.desen === DESEN.vida ? (r * c) / rm : a * rm,
            q.desen === DESEN.vida ? (r * s) / rm : yan ? h : r,
            q.pah ? 1 : 0,
            q.desen,
            ek,
          );
        }
      }
      for (let j = 0; j < dilim; j++) {
        const o = ilk + 2 * j;
        this.i.push(o, o + 1, o + 3, o, o + 3, o + 2);
      }
    });
    return this;
  }

  // Uzun eksen boyunca bölünmüş çubuk (AO köşeye pişirildiği için bölme gerekir)
  cubuk(x, y, z, r, boy, { eksen = 2, dilim = 16, bol = 40 } = {}) {
    const p = [
      [0, -boy / 2],
      [r * 0.86, -boy / 2],
      [r, -boy / 2 + r * 0.14, 'p'],
    ];
    for (let i = 1; i <= bol; i++) p.push([r, -boy / 2 + r * 0.14 + ((boy - r * 0.28) * i) / bol]);
    p.push([r * 0.86, boy / 2, 'p'], [0, boy / 2]);
    return this.torna(x, y, z, p, { eksen, dilim });
  }

  bitir() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.k, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.u, 2));
    g.setAttribute('bilgi', new Float32BufferAttribute(this.b, 4));
    g.setIndex(new Uint32BufferAttribute(this.i, 1));
    return g;
  }
}

const D = DESEN;
const vida = (Y, x, y, z, r = 0.0034, eksen = 2, yon = 1, aci = 0) =>
  Y.torna(
    x,
    y,
    z,
    [
      [r, 0],
      [r, r * 0.35],
      [r * 0.82, r * 0.52, 'p'],
      [0, r * 0.56, D.vida],
    ],
    { dilim: 14, eksen, yon, ek: aci },
  );

// Tırtıklı başlık: gövde + iki uçta düz bilezik + tornalanmış yüz
const baslik = (Y, x, y, z, r, boy, eksen, yon, dilim = 30) =>
  Y.torna(
    x,
    y,
    z,
    [
      [r * 0.45, 0],
      [r * 0.86, 0],
      [r * 0.93, r * 0.07, 'p'],
      [r * 0.93, boy * 0.12],
      [r, boy * 0.16, 'p'],
      [r, boy * 0.8, D.tirtil],
      [r * 0.93, boy * 0.86, 'p'],
      [r * 0.93, boy * 0.92],
      [r * 0.84, boy, 'p'],
      [r * 0.4, boy, D.tornali],
      [r * 0.34, boy - r * 0.08, 'p'],
      [0, boy - r * 0.08, D.tornali],
    ],
    { dilim, eksen, yon },
  );

export function tezgahKur() {
  const a = new Yapi(),
    p = new Yapi(); // ahşap, pirinç
  const z0 = 0.505,
    z1 = 1.475,
    zo = (z0 + z1) / 2,
    L = z1 - z0;

  // Ceviz yatak: üst tabla, gölge boşluğu, alt pervaz
  a.kutu(0, 0.0395, zo, 0.158, 0.021, L, 0.0035, { bol: [6, 1, 44] });
  a.kutu(0, 0.0215, zo, 0.14, 0.015, L - 0.018, 0.0015, { bol: [4, 1, 44] });
  for (const z of [z0 + 0.06, z1 - 0.06])
    for (const x of [-0.052, 0.052])
      p.torna(
        x,
        0,
        z,
        [
          [0.0135, 0],
          [0.016, 0.0022, 'p'],
          [0.016, 0.0072, D.tirtil],
          [0.0135, 0.0092, 'p'],
          [0.006, 0.0092],
          [0.006, 0.015],
        ],
        { dilim: 30 },
      );

  // Uç blokları, raylar, gömme cetvel
  for (const [z, yon] of [
    [z0 + 0.018, -1],
    [z1 - 0.018, 1],
  ]) {
    p.kutu(0, 0.0605, z, 0.124, 0.021, 0.02, 0.0016, { bol: [6, 1, 1] });
    for (const x of [-0.046, 0.046]) vida(p, x, 0.071, z, 0.0042, 1, 1, x * 40 + z);
    for (const x of [-0.046, 0.046])
      p.torna(
        x,
        0.0605,
        z + yon * 0.01,
        [
          [0.0088, 0],
          [0.0088, 0.002],
          [0.0076, 0.0032, 'p'],
          [0, 0.0032, D.tornali],
        ],
        { eksen: 2, yon, dilim: 24 },
      );
  }
  for (const x of [-0.046, 0.046]) p.cubuk(x, 0.0605, zo, 0.0066, L - 0.04, { bol: 36 });
  p.kutu(0, 0.0503, zo, 0.019, 0.0014, L - 0.066, 0.0003, {
    bol: [1, 1, 40],
    yuzDesen: { eksen: 1, isaret: 1, desen: D.cetvel, uv: q => [q[0] / 0.019 + 0.5, q[2] + zo] },
  });

  // Altı taşıyıcı ve çerçeve
  CAM_Z.forEach((z, i) => tasiyici(p, z, i));
  perdeKur(a, p, PERDE_Z);
  return { ahsap: a.bitir(), pirinc: p.bitir() };
}

function kizak(p, z, en, i) {
  p.kutu(0, 0.0685, z, 0.128, 0.0165, en, 0.0018, { bol: [8, 1, 2] });
  for (const s of [-1, 1]) p.kutu(s * 0.0555, 0.0585, z, 0.017, 0.012, en * 0.94, 0.0014);
  const yon = 1; // sıkma başlığı izleyenin sağında
  p.torna(
    yon * 0.063,
    0.0665,
    z,
    [
      [0.0034, 0],
      [0.0034, 0.01],
    ],
    { eksen: 0, yon, dilim: 14 },
  );
  baslik(p, yon * 0.071, 0.0665, z, 0.0108, 0.0125, 0, yon);
  for (const x of [-0.046, 0.046]) vida(p, x, 0.0767, z, 0.0036, 1, 1, i * 1.7 + x * 60);
}

function tasiyici(p, z, i) {
  const alt = EKSEN_Y - CAM.boy / 2,
    w = CAM.en / 2;
  kizak(p, z, 0.04, i);
  // Direk: taban bileziği, tırtıklı halka, mil
  p.torna(
    0,
    0.0767,
    z,
    [
      [0.0165, 0],
      [0.0165, 0.0028],
      [0.015, 0.0044, 'p'],
      [0.0115, 0.0044],
      [0.0115, 0.0062],
      [0.0128, 0.0074, 'p'],
      [0.0128, 0.0184, D.tirtil],
      [0.0115, 0.0196, 'p'],
      [0.0074, 0.0196],
      [0.0074, alt - 0.0767 - 0.02],
      [0.0098, alt - 0.0767 - 0.0175, 'p'],
      [0.0098, alt - 0.0767 - 0.012],
    ],
    { dilim: 28 },
  );
  // Alt çıta (etiketli), yan çıtalar, üst köşe yayları
  p.kutu(0, alt - 0.0045, z, CAM.en + 0.0175, 0.016, 0.0145, 0.0014, { bol: [12, 1, 1] });
  p.kutu(0, alt - 0.0045, z + 0.008, 0.094, 0.0125, 0.0022, 0.0006, { yuzDesen: { eksen: 2, isaret: 1, desen: D.etiket, u: 0, v: 1 }, ek: i });
  for (const s of [-1, 1]) {
    vida(p, s * 0.053, alt - 0.0045, z + 0.0072, 0.0028, 2, 1, i + s);
    p.kutu(s * (w + 0.0025), EKSEN_Y - 0.0015, z, 0.0085, CAM.boy - 0.01, 0.013, 0.0013, { bol: [1, 10, 1] });
    p.torna(
      s * (w + 0.0025),
      EKSEN_Y + CAM.boy / 2 - 0.0066,
      z,
      [
        [0.003, 0],
        [0.003, 0.002],
        [0.0044, 0.0032, 'p'],
        [0.0046, 0.005, 'p'],
        [0.004, 0.007, 'p'],
        [0.0024, 0.0084, 'p'],
        [0, 0.0089, 'p'],
      ],
      { dilim: 20 },
    );
    vida(p, s * (w + 0.0025), alt + 0.012, z + 0.0065, 0.0026, 2, 1, i * 2.1 + s);
    vida(p, s * (w + 0.0025), EKSEN_Y + CAM.boy / 2 - 0.02, z + 0.0065, 0.0026, 2, 1, i * 1.3 - s);
  }
}

function perdeKur(a, p, z) {
  const en = PERDE.en,
    boy = PERDE.boy,
    t = 0.025,
    alt = EKSEN_Y - boy / 2,
    kal = 0.024;
  kizak(p, z, 0.056, 3);
  p.torna(
    0,
    0.0767,
    z,
    [
      [0.019, 0],
      [0.019, 0.003],
      [0.0172, 0.0048, 'p'],
      [0.013, 0.0048],
      [0.0145, 0.006, 'p'],
      [0.0145, 0.0125, D.tirtil],
      [0.013, 0.0138, 'p'],
      [0.01, 0.0138],
      [0.01, alt - t - 0.0767 + 0.002],
    ],
    { dilim: 36 },
  );
  for (const s of [-1, 1]) {
    a.kutu(0, EKSEN_Y + s * (boy / 2 + t / 2 - 0.003), z, en + 2 * t - 0.006, t, kal, 0.0026, { damar: 0, bol: [16, 1, 1] });
    a.kutu(s * (en / 2 + t / 2 - 0.003), EKSEN_Y, z, t, boy - 0.006 + 0.0004, kal - 0.0008, 0.0022, { damar: 1, bol: [1, 12, 1] });
  }
  // İç pirinç fileto
  for (const s of [-1, 1]) {
    p.kutu(0, EKSEN_Y + s * (boy / 2 - 0.0022), z + 0.0062, en - 0.002, 0.004, 0.005, 0.0008, { bol: [16, 1, 1] });
    p.kutu(s * (en / 2 - 0.0022), EKSEN_Y, z + 0.0062, 0.004, boy - 0.01, 0.005, 0.0008, { bol: [1, 12, 1] });
  }
  // Köşe bağları
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const X = sx * (en / 2 + t / 2 - 0.003),
        Y = EKSEN_Y + sy * (boy / 2 + t / 2 - 0.003);
      p.kutu(X - sx * 0.0125, Y, z + kal / 2 + 0.0004, 0.04, 0.0135, 0.0016, 0.0005);
      p.kutu(X, Y - sy * 0.019, z + kal / 2 + 0.0004, 0.0135, 0.0262, 0.00158, 0.0005);
      vida(p, X, Y, z + kal / 2 + 0.001, 0.0032, 2, 1, sx + sy * 2);
      vida(p, X - sx * 0.024, Y, z + kal / 2 + 0.001, 0.0028, 2, 1, sx * 2 + sy);
      vida(p, X, Y - sy * 0.024, z + kal / 2 + 0.001, 0.0028, 2, 1, sx * 3 - sy);
    }
  // Netlik başlıkları
  for (const s of [-1, 1]) {
    p.torna(
      s * (en / 2 + t - 0.003),
      EKSEN_Y - 0.03,
      z,
      [
        [0.0042, 0],
        [0.0042, 0.006],
      ],
      { eksen: 0, yon: s, dilim: 14 },
    );
    baslik(p, s * (en / 2 + t + 0.002), EKSEN_Y - 0.03, z, 0.0125, 0.0125, 0, s);
  }
}

// Duvardaki delik bileziği (z = 0 düzleminde, izleyene doğru çıkıntılı)
export function bilezikKur() {
  const p = new Yapi(),
    R = DELIK_R;
  p.torna(
    0,
    EKSEN_Y,
    0,
    [
      [0.04, 0],
      [0.04, 0.0026],
      [0.0385, 0.0042, 'p'],
      [0.0268, 0.0042, D.tornali],
      [0.0268, 0.0052],
      [0.0268, 0.0088, D.tirtil],
      [0.0256, 0.01, 'p'],
      [0.0205, 0.01, D.tornali],
      [0.019, 0.0092, 'p'],
      [R + 0.004, 0.0052, D.tornali],
      [R, 0.0044, 'p'],
      [R, -0.004],
    ],
    { dilim: 72, eksen: 2 },
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    vida(p, Math.cos(a) * 0.0333, EKSEN_Y + Math.sin(a) * 0.0333, 0.004, 0.003, 2, 1, i * 1.9);
  }
  return p.bitir();
}

// Eksen etrafında döndürülmüş dizey
export const donus = aci => new Matrix4().makeRotationY(aci);
export { Vector3 };

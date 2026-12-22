// npx -p assemblyscript@0.28 asc cekirdek.ts -o cekirdek.wasm -O3 --noAssert --runtime stub --importMemory --noExportMemory --enable simd --use abort=

// Modelin ağır üç işi. Bütün adresler bayt cinsindendir, bütün sayılar f32'dir.
// Satır uzunlukları (giris, n, h) 4'ün katıdır; carp'ta giris 8'in katıdır. model.js bunu yüklerken denetler.

// Dört vektörün yatay toplamı: [Σa, Σb, Σc, Σd]
// @ts-ignore: decorator
@inline function topla4(a: v128, b: v128, c: v128, d: v128): v128 {
  const ab = f32x4.add(f32x4.shuffle(a, b, 0, 4, 2, 6), f32x4.shuffle(a, b, 1, 5, 3, 7));
  const cd = f32x4.add(f32x4.shuffle(c, d, 0, 4, 2, 6), f32x4.shuffle(c, d, 1, 5, 3, 7));
  return f32x4.add(f32x4.shuffle(ab, cd, 0, 1, 4, 5), f32x4.shuffle(ab, cd, 2, 3, 6, 7));
}

// t + a·b
// @ts-ignore: decorator
@inline function ekle(t: v128, a: v128, b: v128): v128 {
  return f32x4.add(t, f32x4.mul(a, b));
}

// e^x: 2^n · e^r, |r| ≤ ln2/2. Çok terimli Cephes expf'ten.
// @ts-ignore: decorator
@inline function us(x: v128): v128 {
  x = f32x4.max(f32x4.min(x, f32x4.splat(88)), f32x4.splat(-87));
  const n = f32x4.nearest(f32x4.mul(x, f32x4.splat(1.44269504088896341)));
  let r = f32x4.sub(x, f32x4.mul(n, f32x4.splat(0.693359375)));
  r = f32x4.sub(r, f32x4.mul(n, f32x4.splat(-2.12194440e-4)));
  let p = ekle(f32x4.splat(1.3981999507e-3), f32x4.splat(1.9875691500e-4), r);
  p = ekle(f32x4.splat(8.3334519073e-3), p, r);
  p = ekle(f32x4.splat(4.1665795894e-2), p, r);
  p = ekle(f32x4.splat(1.6666665459e-1), p, r);
  p = ekle(f32x4.splat(5.0000001201e-1), p, r);
  p = f32x4.add(ekle(r, p, f32x4.mul(r, r)), f32x4.splat(1));
  const iki = i32x4.shl(i32x4.add(i32x4.trunc_sat_f32x4_s(n), i32x4.splat(127)), 23);
  return f32x4.mul(p, iki);
}

/** y[n × cikis] = x[n × giris] · wᵀ,  w[cikis × giris] */
export function carp(y: usize, x: usize, w: usize, n: i32, giris: i32, cikis: i32): void {
  const g = <usize>giris << 2, c = <usize>cikis << 2;
  let o = 0;
  for (; o + 4 <= cikis; o += 4) {
    const w0 = w + <usize>o * g, w1 = w0 + g, w2 = w1 + g, w3 = w2 + g;
    let t = 0;
    for (; t + 2 <= n; t += 2) {  // iki konum birden: ağırlıklar bir kez okunur
      const p = x + <usize>t * g, q = p + g;
      let a0 = f32x4.splat(0), a1 = a0, a2 = a0, a3 = a0, b0 = a0, b1 = a0, b2 = a0, b3 = a0;
      for (let j: usize = 0; j < g; j += 16) {
        const u = v128.load(p + j), v = v128.load(q + j);
        const m0 = v128.load(w0 + j), m1 = v128.load(w1 + j), m2 = v128.load(w2 + j), m3 = v128.load(w3 + j);
        a0 = ekle(a0, u, m0); a1 = ekle(a1, u, m1); a2 = ekle(a2, u, m2); a3 = ekle(a3, u, m3);
        b0 = ekle(b0, v, m0); b1 = ekle(b1, v, m1); b2 = ekle(b2, v, m2); b3 = ekle(b3, v, m3);
      }
      const r = y + <usize>t * c + (<usize>o << 2);
      v128.store(r, topla4(a0, a1, a2, a3));
      v128.store(r + c, topla4(b0, b1, b2, b3));
    }
    if (t < n) {
      const p = x + <usize>t * g;
      let a0 = f32x4.splat(0), a1 = a0, a2 = a0, a3 = a0, b0 = a0, b1 = a0, b2 = a0, b3 = a0;
      for (let j: usize = 0; j < g; j += 32) {
        const u = v128.load(p + j), v = v128.load(p + j, 16);
        a0 = ekle(a0, u, v128.load(w0 + j)); b0 = ekle(b0, v, v128.load(w0 + j, 16));
        a1 = ekle(a1, u, v128.load(w1 + j)); b1 = ekle(b1, v, v128.load(w1 + j, 16));
        a2 = ekle(a2, u, v128.load(w2 + j)); b2 = ekle(b2, v, v128.load(w2 + j, 16));
        a3 = ekle(a3, u, v128.load(w3 + j)); b3 = ekle(b3, v, v128.load(w3 + j, 16));
      }
      v128.store(y + <usize>t * c + (<usize>o << 2),
        topla4(f32x4.add(a0, b0), f32x4.add(a1, b1), f32x4.add(a2, b2), f32x4.add(a3, b3)));
    }
  }
  for (; o < cikis; o++) {
    const w0 = w + <usize>o * g;
    for (let t = 0; t < n; t++) {
      const p = x + <usize>t * g;
      let a = f32x4.splat(0);
      for (let j: usize = 0; j < g; j += 16) a = ekle(a, v128.load(p + j), v128.load(w0 + j));
      f32.store(y + <usize>t * c + (<usize>o << 2), f32x4.extract_lane(topla4(a, a, a, a), 0));
    }
  }
}

/** h = silu(a) · b,  silu(a) = a / (1 + e^-a) */
export function kapila(h: usize, a: usize, b: usize, n: i32): void {
  const son = <usize>n << 2, bir = f32x4.splat(1);
  for (let j: usize = 0; j < son; j += 16) {
    const u = v128.load(a + j);
    const s = f32x4.div(u, f32x4.add(bir, us(f32x4.neg(u))));
    v128.store(h + j, f32x4.mul(s, v128.load(b + j)));
  }
}

/** Nedensel dikkat: konum ilk..ilk+n-1 için y[n × kafa·h].
 *  q[n × kafa × h];  K, V [kv × baglam × h] önbellek;  s: geçici (baglam + 4).
 *  ort: son konumun kafa ortalaması ağırlıkları (ilk + n). */
export function dikkat(
  y: usize, ort: usize, s: usize, q: usize, K: usize, V: usize,
  n: i32, ilk: i32, kafa: i32, kv: i32, h: i32, baglam: i32,
): void {
  const g = <usize>h << 2, olcek = <f32>1 / sqrt<f32>(<f32>h), pay = <f32>1 / <f32>kafa;
  memory.fill(ort, 0, <usize>(ilk + n) << 2);
  for (let t = 0; t < n; t++) {
    const T = ilk + t + 1;
    for (let k = 0; k < kafa; k++) {
      const yer = (<usize>t * <usize>kafa + <usize>k) * g, grup = <usize>(k * kv / kafa) * <usize>baglam * g;
      const p = q + yer, r = y + yer, kk = K + grup, vv = V + grup;
      // Dörderli puan; son dörtlünün boş yerleri −sonsuza çekilir
      let enb = f32x4.splat(-Infinity);
      for (let i = 0; i < T; i += 4) {
        const k0 = kk + <usize>i * g, k1 = k0 + g, k2 = k1 + g, k3 = k2 + g;
        let a0 = f32x4.splat(0), a1 = a0, a2 = a0, a3 = a0;
        for (let j: usize = 0; j < g; j += 16) {
          const u = v128.load(p + j);
          a0 = ekle(a0, u, v128.load(k0 + j));
          a1 = ekle(a1, u, v128.load(k1 + j));
          a2 = ekle(a2, u, v128.load(k2 + j));
          a3 = ekle(a3, u, v128.load(k3 + j));
        }
        const e = s + (<usize>i << 2);
        v128.store(e, f32x4.mul(topla4(a0, a1, a2, a3), f32x4.splat(olcek)));
        for (let b = T; b < i + 4; b++) f32.store(s + (<usize>b << 2), -Infinity);
        enb = f32x4.max(enb, v128.load(e));
      }
      const m = max(max(f32x4.extract_lane(enb, 0), f32x4.extract_lane(enb, 1)),
                    max(f32x4.extract_lane(enb, 2), f32x4.extract_lane(enb, 3)));
      let top = f32x4.splat(0);
      for (let i = 0; i < T; i += 4) {
        const e = s + (<usize>i << 2), z = us(f32x4.sub(v128.load(e), f32x4.splat(m)));
        v128.store(e, z);
        top = f32x4.add(top, z);
      }
      const ters = f32x4.splat(<f32>1 / f32x4.extract_lane(topla4(top, top, top, top), 0));
      for (let i = 0; i < T; i += 4) {
        const e = s + (<usize>i << 2);
        v128.store(e, f32x4.mul(v128.load(e), ters));
      }
      let j: usize = 0;
      for (; j + 64 <= g; j += 64) {
        let a0 = f32x4.splat(0), a1 = a0, a2 = a0, a3 = a0;
        for (let i = 0; i < T; i++) {
          const w = v128.load32_splat(s + (<usize>i << 2)), v = vv + <usize>i * g + j;
          a0 = ekle(a0, w, v128.load(v)); a1 = ekle(a1, w, v128.load(v, 16));
          a2 = ekle(a2, w, v128.load(v, 32)); a3 = ekle(a3, w, v128.load(v, 48));
        }
        v128.store(r + j, a0); v128.store(r + j, a1, 16); v128.store(r + j, a2, 32); v128.store(r + j, a3, 48);
      }
      for (; j < g; j += 16) {
        let a = f32x4.splat(0);
        for (let i = 0; i < T; i++) a = ekle(a, v128.load32_splat(s + (<usize>i << 2)), v128.load(vv + <usize>i * g + j));
        v128.store(r + j, a);
      }
      if (t == n - 1) for (let i = 0; i < T; i++) {
        const e = <usize>i << 2;
        f32.store(ort + e, f32.load(ort + e) + f32.load(s + e) * pay);
      }
    }
  }
}

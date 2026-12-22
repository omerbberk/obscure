// WASM SIMD olmayan tarayıcılar için cekirdek.ts'in sade karşılığı. Adresler yine bayt cinsindendir.
export function yedekCekirdek(tampon) {
  const F = new Float32Array(tampon);

  function carp(y, x, w, n, giris, cikis) {
    y >>= 2; x >>= 2; w >>= 2;
    for (let o = 0; o < cikis; o += 4) {
      const d = Math.min(4, cikis - o), w0 = w + o * giris;
      // Son satırlar dörtten azsa eksik olanların yerine ilk satır okunur, sonucu yazılmaz
      const w1 = d > 1 ? w0 + giris : w0, w2 = d > 2 ? w0 + 2 * giris : w0, w3 = d > 3 ? w0 + 3 * giris : w0;
      for (let t = 0; t < n; t++) {
        const p = x + t * giris, r = y + t * cikis + o;
        let a = 0, b = 0, c = 0, e = 0;
        for (let j = 0; j < giris; j++) {
          const u = F[p + j];
          a += u * F[w0 + j]; b += u * F[w1 + j]; c += u * F[w2 + j]; e += u * F[w3 + j];
        }
        F[r] = a;
        if (d > 1) F[r + 1] = b;
        if (d > 2) F[r + 2] = c;
        if (d > 3) F[r + 3] = e;
      }
    }
  }

  function kapila(h, a, b, n) {
    h >>= 2; a >>= 2; b >>= 2;
    for (let j = 0; j < n; j++) F[h + j] = F[a + j] / (1 + Math.exp(-F[a + j])) * F[b + j];
  }

  function dikkat(y, ort, s, q, K, V, n, ilk, kafa, kv, h, baglam) {
    y >>= 2; ort >>= 2; s >>= 2; q >>= 2; K >>= 2; V >>= 2;
    const olcek = h ** -0.5;
    F.fill(0, ort, ort + ilk + n);
    for (let t = 0; t < n; t++) for (let k = 0; k < kafa; k++) {
      const T = ilk + t + 1, p = q + (t * kafa + k) * h, r = y + (t * kafa + k) * h;
      const grup = Math.floor(k * kv / kafa) * baglam * h;
      let m = -Infinity, top = 0;
      for (let i = 0; i < T; i++) {
        let a = 0;
        for (let j = 0, z = K + grup + i * h; j < h; j++) a += F[p + j] * F[z + j];
        F[s + i] = a *= olcek;
        if (a > m) m = a;
      }
      for (let i = 0; i < T; i++) top += F[s + i] = Math.exp(F[s + i] - m);
      F.fill(0, r, r + h);
      for (let i = 0; i < T; i++) {
        const w = F[s + i] / top;
        for (let j = 0, z = V + grup + i * h; j < h; j++) F[r + j] += w * F[z + j];
        if (t === n - 1) F[ort + i] += w / kafa;
      }
    }
  }

  return { carp, kapila, dikkat };
}

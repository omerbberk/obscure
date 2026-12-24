// Obscure'un O'su, canlı: halkadaki her nokta modelin gerçek bir nöronu, her dilim bir katmanı.
// Dilimler tepeden başlar, saat yönünde ilerler. Uzmanlı katmanın dilimi uzmanlarına bölünür.

// Logonun oranları (gorseller/o.svg), halkanın dış kenarı 1
const DIS = 1, IC = 33.95 / 50.45, NOKTA = 15.6 / 50.45;
const PAY = 0.994; // yumuşak kenar tuvalin içinde kalsın

/** katman: katman başına [uzmandaki nöron, uzman sayısı]; test, ayarlar/*-mini.json ile karşılaştırır. kazanc: üç halka eş parlaklıkta görünsün. */
export const MODELLER = {
  tattiana: { renk: [1, 0.29, 0.17], kazanc: 1.5, katman: Array.from({ length: 6 }, () => [704, 1]) },
  lyra: { renk: [0.33, 0.53, 1], kazanc: 1.3, katman: [[704, 1], ...Array.from({ length: 5 }, () => [192, 6])] },
  fira: { renk: [1, 0.67, 0.12], kazanc: 1, katman: Array.from({ length: 6 }, () => [896, 1]) },
};

/** Her nöronun halkadaki yeri. Noktalar her yerde eşit sıklıkta; dilimin genişliği nöron sayısından çıkar. */
export function dizilim(katman) {
  const blok = [], son = []; // blok: tek uzman ya da uzmansız katmanın tamamı; son: katmanın bittiği nöron
  let n = 0;
  for (const [adet, uzman] of katman) {
    for (let e = 0; e < uzman; e++) blok.push({ adet, sol: e ? 0.45 : 1, sag: e < uzman - 1 ? 0.45 : 1 });
    son.push(n += adet * uzman);
  }
  // Nokta aralığı, boşluklar düşüldükten sonra kalan alandan
  const bosluk = blok.reduce((t, b) => t + b.sol + b.sag, 0);
  let s = Math.sqrt(Math.PI * (DIS ** 2 - IC ** 2) / n), r1, r2;
  for (let i = 0; i < 12; i++) {
    r1 = IC + 0.45 * s; r2 = DIS - 0.45 * s;
    s = Math.sqrt((Math.PI * (r2 ** 2 - r1 ** 2) - bosluk * s * (r2 - r1)) / n);
  }
  const sira = Math.max(1, Math.round((r2 - r1) / s)), adim = (r2 - r1) / sira;
  const agirlik = b => b.adet * s * s + (b.sol + b.sag) * s * (r2 - r1), toplam = blok.reduce((t, b) => t + agirlik(b), 0);

  const yer = new Float32Array(3 * n); // x, y, tepeden saat yönünde 0..1
  let j = 0, aci = 0;
  for (const b of blok) {
    const genis = 2 * Math.PI * agirlik(b) / toplam;
    const boy = Array.from({ length: sira }, (_, k) => genis * (r1 + (k + 0.5) * adim) - (b.sol + b.sag) * s), top = boy.reduce((x, y) => x + y);
    // Nöronlar yaylara uzunluğuyla orantılı dağılır, artanlar en çok yuvarlanan yaya gider
    const pay = boy.map(l => b.adet * l / top), adet = pay.map(Math.floor);
    const artan = pay.map((p, k) => [p - adet[k], k]).sort((x, y) => y[0] - x[0]);
    for (let i = b.adet - adet.reduce((x, y) => x + y); i--;) adet[artan[i][1]]++;
    for (let k = 0; k < sira; k++) {
      const r = r1 + (k + 0.5) * adim;
      for (let i = 0; i < adet[k]; i++, j++) {
        const t = aci + (b.sol * s + (i + 0.5) * boy[k] / adet[k]) / r;
        yer[3 * j] = r * Math.sin(t); yer[3 * j + 1] = r * Math.cos(t); yer[3 * j + 2] = t / (2 * Math.PI);
      }
    }
    aci += genis;
  }
  return { n, yer, son, aralik: s };
}

const KENAR = `precision highp float;
uniform float yari;
float ortu() {
  float d = length(gl_FragCoord.xy - yari), R = yari * ${PAY};
  return clamp(max(min(R - d, d - R * ${IC.toFixed(5)}), R * ${NOKTA.toFixed(5)} - d) + .5, 0., 1.);
}
`;
const ZEMIN = [
  'attribute vec2 k; void main() { gl_Position = vec4(k, 0., 1.); }',
  KENAR + 'void main() { float a = ortu(); gl_FragColor = vec4(vec3(.043, .043, .051) * a, a); }',
];
const ISIK = [
  `precision highp float;
attribute vec3 yer; attribute float isik;
uniform float yari, aralik, belir, kazanc;
varying float v, cap;
void main() {
  float g = belir * 1.12 - yer.z; // açılışta ışık halkayı bir kez dolaşır
  v = min(1., isik * kazanc) * smoothstep(0., .05, g) + .85 * exp(-pow((g - .02) / .035, 2.)) * step(belir, .999);
  cap = aralik * yari * (1. + 3.2 * v) + 2.;
  gl_Position = vec4(yer.xy * ${PAY}, 0., 1.);
  gl_PointSize = cap * step(0., g);
}`,
  KENAR + `uniform vec3 renk; uniform float aralik;
varying float v, cap;
void main() {
  float s = aralik * yari, d = length(gl_PointCoord - .5) * cap, r = s * mix(.15, .40, smoothstep(0., .7, v));
  float ic = 1. - smoothstep(r - .6, r + .6, d), hale = v * v * .55 * exp(-d * d / (s * s * 1.1));
  vec3 c = mix(mix(vec3(.27), renk * .36, .5), renk, smoothstep(.02, .42, v));
  c = mix(c, vec3(1.), smoothstep(.45, 1., v) * .82);
  gl_FragColor = vec4((c * ic + renk * hale) * ortu(), 0.);
}`,
];

/** Tuvali kurar. WebGL yoksa null döner, yerinde logo kalır. elle: zamanı çağıran ilerletir (görsel çekimi). */
export function halkaKur(tuval, { hareket = true, elle = false } = {}) {
  const gl = tuval.getContext('webgl', { antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: elle });
  if (!gl) return null;
  const programlar = [ZEMIN, ISIK].map(kaynak => {
    const p = gl.createProgram();
    [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((tur, i) => {
      const g = gl.createShader(tur);
      gl.shaderSource(g, kaynak[i]); gl.compileShader(g); gl.attachShader(p, g);
    });
    gl.linkProgram(p);
    return p;
  });
  if (!programlar.every(p => gl.getProgramParameter(p, gl.LINK_STATUS))) return null;
  const [zemin, isik] = programlar, u = (p, ad) => gl.getUniformLocation(p, ad);
  const yer = { zeminYari: u(zemin, 'yari'), yari: u(isik, 'yari'), aralik: u(isik, 'aralik'), belir: u(isik, 'belir'), kazanc: u(isik, 'kazanc'), renk: u(isik, 'renk') };
  const [kose, noktalar, isiklar] = [0, 0, 0].map(() => gl.createBuffer());
  gl.bindBuffer(gl.ARRAY_BUFFER, kose);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enable(gl.BLEND);
  const bagla = (p, ad, tampon, boy) => { const a = gl.getAttribLocation(p, ad); gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, boy, gl.FLOAT, false, 0, 0); };

  const yerler = {}; // ad → dizilim
  let ad = null, d, deger, kuyruk = [], sira = [], hedef = [], bas = 0, son = 0, kare = 0, gorunur = true, bitti = false;

  function ciz(belir) {
    const yari = tuval.width / 2;
    gl.viewport(0, 0, tuval.width, tuval.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.ONE, gl.ZERO);
    gl.useProgram(zemin);
    gl.uniform1f(yer.zeminYari, yari);
    bagla(zemin, 'k', kose, 2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!ad) return;
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); // ışık eklenir, saydamlık zeminde kaldığı gibi
    gl.useProgram(isik);
    bagla(isik, 'yer', noktalar, 3);
    bagla(isik, 'isik', isiklar, 1);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, deger);
    gl.uniform1f(yer.yari, yari);
    gl.uniform1f(yer.aralik, d.aralik * PAY);
    gl.uniform1f(yer.belir, belir);
    gl.uniform1f(yer.kazanc, MODELLER[ad].kazanc);
    gl.uniform3fv(yer.renk, MODELLER[ad].renk);
    gl.drawArrays(gl.POINTS, 0, d.n);
  }

  /** Işıkları an'a kadar ilerletir ve çizer. Kımıldayan bir şey kalmadıysa false. */
  function ilerle(an) {
    const dt = Math.min(64, Math.max(0, an - son)), art = hareket ? 1 - Math.exp(-dt / 26) : 1, sonum = hareket ? 1 - Math.exp(-dt / 190) : 1;
    son = an;
    const belir = hareket ? 1 - (1 - Math.min(1, (an - bas) / 1100)) ** 2 : 1;
    let canli = belir < 1;
    for (let i = 0, j = 0; ad && i < d.son.length; i++) {
      for (let q; (q = kuyruk[sira[i]]) && q.an + i * q.dalga <= an; sira[i]++) hedef[i] = q.isik;
      if (sira[i] < kuyruk.length) canli = true;
      for (const h = hedef[i]; j < d.son[i]; j++) {
        const fark = (h ? h[j] / 255 : 0) - deger[j];
        if (fark > 0.004 || fark < -0.004) { deger[j] += fark * (fark > 0 ? art : sonum); canli = true; }
      }
    }
    const biten = Math.min(...sira);
    if (ad && biten > 0) { kuyruk.splice(0, biten); sira = sira.map(q => q - biten); }
    ciz(belir);
    return canli;
  }
  function tik(an) { kare = 0; if (ilerle(an)) calis(); }
  function calis() { if (!kare && !elle && gorunur && !bitti) kare = requestAnimationFrame(tik); }
  function dur() { cancelAnimationFrame(kare); kare = 0; }

  function boyutla() {
    const en = Math.round(tuval.clientWidth * Math.min(devicePixelRatio, 3, 1600 / tuval.clientWidth));
    if (!en || (en === tuval.width && en === tuval.height)) return;
    tuval.width = tuval.height = en;
    if (!elle) { son = performance.now(); ilerle(son); calis(); }
  }
  const boyut = new ResizeObserver(boyutla);
  if (!elle) boyut.observe(tuval);
  const goz = new IntersectionObserver(([g]) => { gorunur = g.isIntersecting; if (gorunur) { son = performance.now(); calis(); } else dur(); });
  if (!elle) goz.observe(tuval);
  tuval.addEventListener('webglcontextlost', () => { bitti = true; dur(); boyut.disconnect(); goz.disconnect(); tuval.remove(); }, { once: true });

  return {
    /** Halkaya modelin nöronlarını dizer; model değiştiyse ışık halkayı baştan dolaşır. */
    goster(yeni, an = performance.now()) {
      if (yeni === ad || bitti) return;
      ad = yeni;
      d = yerler[ad] ??= dizilim(MODELLER[ad].katman);
      deger = new Float32Array(d.n);
      kuyruk = []; sira = d.son.map(() => 0); hedef = d.son.map(() => null);
      gl.bindBuffer(gl.ARRAY_BUFFER, noktalar); gl.bufferData(gl.ARRAY_BUFFER, d.yer, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, isiklar); gl.bufferData(gl.ARRAY_BUFFER, deger, gl.DYNAMIC_DRAW);
      bas = son = an;
      calis();
    },
    /** Bir belirtecin ışığı: katmanlar sırayla, dalga ms arayla yanar. isik: nöron başına 0..255 */
    yak(isik, { dalga = 45, an = performance.now() } = {}) {
      if (!ad || bitti) return;
      kuyruk.push({ isik, dalga: hareket ? dalga : 0, an });
      if (!kare) son = Math.max(son, an - 16);
      calis();
    },
    /** Bekleyen ışıkları bırakır, halka yavaşça söner. */
    sondur(an = performance.now()) {
      if (!ad || bitti) return;
      kuyruk = []; sira = d.son.map(() => 0); hedef = d.son.map(() => null);
      if (!kare) son = an;
      calis();
    },
    boyutla, ilerle,
  };
}

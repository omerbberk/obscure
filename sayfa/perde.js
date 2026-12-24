// Perde: sayfanın arkasında duran film karesi. Kareler karanlıktan pozlanarak açılır; isim, gökyüzüyle özne arasında durur.
// Kareleri, maskeleri ve derinlikleri araclar/kareler.py hazırlar.

const KOSE = `attribute vec2 k; varying vec2 p;
void main() { p = k; gl_Position = vec4(k * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`;
const BOYA = `precision highp float;
varying vec2 p;                       // ekrandaki yer: sol üst 0, sağ alt 1
uniform sampler2D foto, on, derin, yazi;
uniform vec4 kadraj, dosya, yer;      // ekran → fotoğraf, fotoğraf → dosya kesiti, ekran → isim
uniform vec2 bak, kenar;              // bakışın kayması; üstteki ve alttaki karartma
uniform vec3 gunes;                   // fotoğraftaki yeri ve boyu
uniform float ev, isik, ad, adDerin, onVar, oran;
const float K = .92;                  // fotoğrafta kırpılmış parlaklığın payı
void main() {
  vec2 o = kadraj.xy + p * kadraj.zw, u = o;
  for (int i = 0; i < 2; i++) u = o - bak * (texture2D(derin, u).r - .35);
  vec2 f = 1. - abs(1. - abs((u - dosya.xy) / dosya.zw)); // fotoğraf biterse yansıyarak sürer
  vec3 c = texture2D(foto, f).rgb;
  c = c * (c * (c * .305306011 + .682171111) + .012522878);
  c /= 1. - K * c;                    // pozlama: önce ışığı geri aç, durak kadar kıs, yeniden sıkıştır (ev = 0 iken aynı resim)
  if (gunes.z > 0.) {                 // güneş fotoğrafta düz beyaz; ışık kısılınca küçülerek en son o söner
    float r = length((u - gunes.xy) * vec2(oran, 1.)) / gunes.z;
    c *= (1. + (1. - isik) * 500. / (1. + r * r * r)) * mix(vec3(1., .5, .2), vec3(1.), smoothstep(0., .8, isik));
  }
  c *= exp2(ev);
  c /= 1. + K * c;
  c *= smoothstep(0., .1, isik) * smoothstep(1.06, .94, u.y);   // altı karanlığa karışır
  c *= 1. - kenar.x * smoothstep(.34, 0., p.y) - kenar.y * smoothstep(.58, 1., p.y);
  c = max(1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, 0.);
  vec2 t = (p + bak / kadraj.zw * (adDerin - .35) - yer.xy) / yer.zw;
  if (ad > 0. && t.x > 0. && t.y > 0. && t.x < 1. && t.y < 1.) {
    vec2 y = texture2D(yazi, t).rg * ad * (1. - onVar * texture2D(on, f).r);
    c = mix(c * (1. - .5 * y.g), vec3(.985, .985, .975), y.r);
  }
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  gl_FragColor = vec4(c + (n - .5) / 255., 1.); // düz gökyüzünde renk basamağı olmasın
}`;

/*
 * genis / dar: yatay ve dikey ekran. u, v fotoğraftaki nokta; x, y o noktanın ekrandaki yeri; z yakınlık.
 * ad: ismin fotoğraftaki yeri (u sol kenar, v taban çizgisi) ve boyu (fotoğraf enine oranı); x verilirse ekranda ortalanır.
 */
export const KARE = {
  goz: {
    oran: 2560 / 1706, isim: 'Film', on: false, derinlik: 0.4, dosya: [0.2, 0.44], kenar: [0.6, 0.94],
    genis: { u: 0.4215, v: 0.52, x: 0.5, y: 0.5, z: 1.19, ad: { x: 0.5, v: 0.563, boy: 0.056 } },
    dar: { u: 0.4215, v: 0.52, x: 0.5, y: 0.5, ad: { x: 0.5, v: 0.548, boy: 0.05 } },
  },
  tattiana: {
    oran: 2560 / 1920, isim: 'Tattiana', on: true, derinlik: 0.02, dosya: [0.045, 0.48], kenar: [0, 0.45],
    genis: { u: 0, v: 0.2, x: 0, y: 0, ad: { u: 0.036, v: 0.556, boy: 0.158 } },
    dar: { u: 0.295, v: 0.65, x: 0.5, y: 0.4, ad: { x: 0.5, v: 0.517, boy: 0.092 } },
  },
  lyra: {
    oran: 2560 / 1707, isim: 'Lyra', on: true, derinlik: 0.02, dosya: [0.03, 0.46], kenar: [0, 0.3],
    genis: { u: 0, v: 0.01, x: 0, y: 0, ad: { u: 0.06, v: 0.5, boy: 0.158 } },
    dar: { u: 0.255, v: 0.29, x: 0.5, y: 0.27, ad: { x: 0.5, v: 0.42, boy: 0.11 } },
  },
  fira: {
    oran: 2560 / 1920, isim: 'Fira', on: true, derinlik: 0.05, dosya: [0.1, 0.48], kenar: [0, 0], poz: -0.55,
    genis: { u: 0, v: 0.03, x: 0, y: 0, ad: { u: 0.31, v: 0.36, boy: 0.158 } },
    dar: { u: 0.31, v: 0.3, x: 0.5, y: 0.36, ad: { x: 0.54, v: 0.135, boy: 0.12 } },
  },
  safak: { oran: 2560 / 1706, gunes: [0.525, 0.665, 0.03], dar: { u: 0.523, v: 0.665, x: 0.5, y: 0.6 }, genis: { u: 0.523, v: 0.665, x: 0.5, y: 0.6 }, dosya: [0.275, 0.5], kenar: [0, 0] },
};
const YAZI = '"Obscure Serif", "Source Serif 4", Georgia, serif', AGIRLIK = 480, ARA = -0.038;

const resimAl = yol => { const r = new Image(); r.src = new URL(`kare/${yol}.webp`, import.meta.url); return r.decode().then(() => r); };

/** Bir kare, verilen ekranda fotoğrafın neresini gösterir: [sol, üst, en, boy], fotoğrafın oranı olarak. */
function kadrajla(k, W, H) {
  const V = W / H, dar = V < 1, a = dar ? k.dar : k.genis, z = a.z ?? 1;
  const en = Math.min(1, V / k.oran) / z, boy = Math.min(1, k.oran / V) / z;
  const sol = Math.min(1 - en, Math.max(0, a.u - a.x * en));
  let ust = a.v - a.y * boy;
  if (!dar) ust = Math.min(1 - boy, Math.max(0, ust)); // dikey ekranda altı karanlığa uzanabilir, orada form durur
  return { sol, ust, en, boy, a };
}

/**
 * tuval ekranı kaplar. WebGL yoksa null döner.
 * goster(ad, gecis): ekrandaki kare ve ışığı (0 karanlık, 1 tam). kos(ad, x): model çalışırken ışık onunla ilerler, null ile biter.
 */
export function perdeKur(tuval, { hareket = true } = {}) {
  const gl = tuval.getContext('webgl', { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const kucuk = matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory ?? 8) <= 4;
  let yerler, dokular = new Map(), W = 1, H = 1, istek = 0, once = 0, yaziYeri = null, yaziSurum = 0;
  let simdi = null, istenen = null, gecis = 1, isik = 0, adIsik = 0, bakis = [0, 0], bakHedef = [0, 0], sagSinir = Infinity, ilk = hareket, dogus = 0;
  const kosu = new Map();

  function hazirla() {
    const p = gl.createProgram();
    for (const [tur, kod] of [[gl.VERTEX_SHADER, KOSE], [gl.FRAGMENT_SHADER, BOYA]]) { const s = gl.createShader(tur); gl.shaderSource(s, kod); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('perde: ' + gl.getProgramInfoLog(p));
    gl.useProgram(p);
    yerler = Object.fromEntries(['foto', 'on', 'derin', 'yazi', 'kadraj', 'dosya', 'yer', 'bak', 'kenar', 'ev', 'isik', 'ad', 'adDerin', 'onVar', 'gunes', 'oran'].map(a => [a, gl.getUniformLocation(p, a)]));
    ['foto', 'on', 'derin', 'yazi'].forEach((a, i) => gl.uniform1i(yerler[a], i));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    dokular = new Map();
    yaziYeri = null;
  }
  function dokuYap(resim, bicim) {
    const d = gl.createTexture();
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, d);
    for (const [a, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, v);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, bicim, bicim, gl.UNSIGNED_BYTE, resim);
    return d;
  }

  /** Karenin dosyaları: telefonda dar kesit iner. */
  const dosyaAdi = ad => (W / H < 0.62 ? `${ad}-dar` : ad);
  function yukle(ad) {
    const anahtar = dosyaAdi(ad);
    let d = dokular.get(anahtar);
    if (d) return d;
    const k = KARE[ad];
    d = { hazir: false, ad, soz: Promise.all([resimAl(anahtar), k.on ? resimAl(anahtar + '-on') : null, resimAl(ad + '-d')]).then(([foto, on, derin]) => {
      if (dokular.get(anahtar) !== d) return; // bu arada ekran kartı bağlamı yenilendi
      Object.assign(d, { foto: dokuYap(foto, gl.RGB), on: on && dokuYap(on, gl.LUMINANCE), derin: dokuYap(derin, gl.LUMINANCE), hazir: true });
      canlan();
    }) };
    d.soz.catch(h => { dokular.delete(anahtar); console.error(h); });
    dokular.set(anahtar, d);
    if (kucuk) for (const [a, e] of dokular) if (dokular.size > 3 && e.hazir && e.ad !== simdi && e.ad !== istenen && e !== d) { for (const t of [e.foto, e.on, e.derin]) if (t) gl.deleteTexture(t); dokular.delete(a); }
    return d;
  }

  /** İsim ayrı bir tuvale yazılır: kırmızıda harf, yeşilde yumuşak gölgesi. */
  function yaziCiz(ad) {
    const k = KARE[ad], { sol, ust, en, boy, a } = kadrajla(k, W, H), d = tuval.width / W, fotoEn = W / en;
    const c = document.createElement('canvas'), x = c.getContext('2d');
    let punto = a.ad.boy * fotoEn;
    const kur = () => { x.font = `${AGIRLIK} ${punto * d}px ${YAZI}`; x.letterSpacing = `${ARA * punto * d}px`; };
    kur();
    const bas = a.ad.x === undefined ? (a.ad.u - sol) / en * W : 0, enFazla = Math.min(W * 0.9, sagSinir - bas) * d, olculen = x.measureText(k.isim).width;
    if (olculen > enFazla) { punto *= enFazla / olculen; kur(); }
    const m = x.measureText(k.isim), pay = punto * d * 0.34, w = Math.ceil(m.width - ARA * punto * d + 2 * pay), h = Math.ceil(punto * d * 1.05 + 2 * pay);
    c.width = w; c.height = h;
    kur();
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter';
    const X = pay, Y = pay + punto * d * 0.76;
    x.shadowColor = '#0f0'; x.shadowBlur = pay * 0.9; x.shadowOffsetX = 9999; x.fillStyle = '#000';
    x.fillText(k.isim, X - 9999, Y);
    x.shadowColor = 'transparent'; x.fillStyle = '#f00';
    x.fillText(k.isim, X, Y);
    const taban = (a.ad.v - ust) / boy * H, solu = a.ad.x !== undefined ? a.ad.x * W - (w / d) / 2 : (a.ad.u - sol) / en * W - pay / d;
    if (yaziYeri?.doku) gl.deleteTexture(yaziYeri.doku);
    yaziYeri = { ad, doku: dokuYap(c, gl.RGB), kutu: [solu / W, (taban - Y / d) / H, w / d / W, h / d / H] };
  }

  function ciz() {
    const d = simdi && dokular.get(dosyaAdi(simdi));
    if (!d?.hazir || isik <= 0) { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    const k = KARE[simdi], { sol, ust, en, boy } = kadrajla(k, W, H), dar = dosyaAdi(simdi) !== simdi;
    if (k.isim && yaziYeri?.ad !== simdi) yaziCiz(simdi);
    const yakin = hareket ? 1 - 0.05 * (1 - adIsik) : 1; // ışık gelirken kare yerine oturur
    [d.foto, d.on, d.derin, k.isim ? yaziYeri.doku : null].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.uniform4f(yerler.kadraj, sol + en * (1 - yakin) / 2, ust + boy * (1 - yakin) / 2, en * yakin, boy * yakin);
    gl.uniform4f(yerler.dosya, dar ? k.dosya[0] : 0, 0, dar ? k.dosya[1] : 1, 1);
    gl.uniform2f(yerler.bak, bakis[0] * 0.011, bakis[1] * 0.008);
    gl.uniform2f(yerler.kenar, ...k.kenar);
    gl.uniform1f(yerler.ev, -8.5 * (1 - isik) ** 1.7 + (k.poz ?? 0));
    gl.uniform1f(yerler.isik, isik);
    gl.uniform1f(yerler.ad, k.isim ? Math.min(1, adIsik * 1.4) : 0);
    if (k.isim) { gl.uniform4f(yerler.yer, ...yaziYeri.kutu); gl.uniform1f(yerler.adDerin, k.derinlik); }
    gl.uniform1f(yerler.onVar, d.on ? 1 : 0);
    gl.uniform3f(yerler.gunes, ...(k.gunes ?? [0, 0, 0]));
    gl.uniform1f(yerler.oran, k.oran);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** x'i hedefe doğru götürür; varınca tam hedefte durur. */
  const yaklas = (x, h, dt, tau) => { const y = hareket ? h + (x - h) * Math.exp(-dt / tau) : h; return Math.abs(y - h) < 0.0015 ? h : y; };
  function tik(t) {
    istek = 0;
    const dt = Math.min(50, once ? t - once : 16);
    once = t;
    const degis = istenen !== simdi;
    const hazir = simdi && dokular.get(dosyaAdi(simdi))?.hazir, ham = degis || !hazir ? 0 : gecis;
    let h = Math.min(ham, kosu.get(simdi) ?? 1);
    if (degis && simdi) ilk = false;
    if (ilk && hazir) { dogus ||= t; const o = (t - dogus) / 2600; if (o < 1) h = Math.min(h, o); else ilk = false; } // sayfanın ilk karesi ağır ağır doğar
    isik = yaklas(isik, h, dt, h < isik ? 90 : 330);
    adIsik = yaklas(adIsik, ham, dt, ham < adIsik ? 90 : 330);
    bakis = bakis.map((x, i) => yaklas(x, bakHedef[i], dt, 160));
    if (degis && (isik < 0.02 || !simdi)) { simdi = istenen; isik = adIsik = 0; yukle(simdi); }
    ciz();
    const d = simdi && dokular.get(dosyaAdi(simdi)), son = Math.min(gecis, kosu.get(simdi) ?? 1);
    if (istenen !== simdi || (ilk && d?.hazir) || (d?.hazir && (isik !== son || adIsik !== gecis)) || bakis.some((x, i) => x !== bakHedef[i])) canlan();
    else once = 0; // hareket bitti: yeni bir şey olana kadar çizim yok
  }
  function canlan() { istek ||= requestAnimationFrame(tik); }

  hazirla();
  new ResizeObserver(([g]) => {
    const b = g.devicePixelContentBoxSize?.[0], r = g.contentRect, enFazla = kucuk ? 3.2e6 : 7.5e6;
    W = r.width || 1; H = r.height || 1;
    let w = b?.inlineSize ?? Math.round(W * devicePixelRatio), h = b?.blockSize ?? Math.round(H * devicePixelRatio);
    const o = Math.min(1, Math.sqrt(enFazla / (w * h)));
    w = Math.round(w * o); h = Math.round(h * o);
    if (tuval.width !== w || tuval.height !== h) { tuval.width = w; tuval.height = h; gl.viewport(0, 0, w, h); yaziYeri = yaziYeri && { ...yaziYeri, ad: null }; if (simdi) yukle(simdi); }
    canlan();
  }).observe(tuval);
  tuval.addEventListener('webglcontextlost', e => e.preventDefault());
  tuval.addEventListener('webglcontextrestored', () => { hazirla(); if (simdi) yukle(simdi); canlan(); });
  document.fonts?.load(`${AGIRLIK} 100px "Obscure Serif"`, 'TattianaLyraFiraFilm').then(() => { if (yaziYeri) yaziYeri.ad = null; canlan(); });

  return {
    goster(ad, x) { if (ad === istenen && x === gecis) return; istenen = ad; gecis = x; canlan(); },
    kos(ad, x) { if (x === null) kosu.delete(ad); else kosu.set(ad, x); canlan(); },
    bak(x, y) { bakHedef = hareket ? [x, y] : [0, 0]; canlan(); },
    /** Sıradaki kareler önceden insin. */
    onden: ad => yukle(ad).soz.catch(() => {}),
    /** İsim bu x'in sağına geçmez, sığmazsa küçülür. */
    sinir(x) { sagSinir = x; if (yaziYeri) yaziYeri.ad = null; canlan(); },
    /** Fotoğraftaki bir noktanın ekrandaki yeri, CSS pikseli. */
    ekranda(ad, u, v) { const { sol, ust, en, boy } = kadrajla(KARE[ad], W, H); return { x: (u - sol) / en * W, y: (v - ust) / boy * H }; },
    canlan,
  };
}

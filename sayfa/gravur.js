// Gravür: resim tek bir çizgi. Bir noktadan başlar, dışa doğru döner; tonu çizginin kalınlığı taşır.
// Gravürcü Mellan 1649'da bir yüzü böyle kazımıştı. Ton haritalarını araclar/gravur.py hazırlar.

const UC = 18; // çizginin ucu bu kadar turda incelir
const KOSE = `attribute vec2 k; uniform vec4 kutu; uniform vec2 boy;
void main() { gl_Position = vec4((kutu.xy + k * kutu.zw) / boy * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`;
const BOYA = `precision highp float;
uniform sampler2D resim;
uniform vec4 kutu, pencere;
uniform vec2 boy, merkez;
uniform vec3 renk, zemin;
uniform float aralik, uc, guc;
void main() {
  vec2 f = vec2(gl_FragCoord.x, boy.y - gl_FragCoord.y), p = f - merkez;
  float r = length(p), aci = atan(p.y, p.x) / 6.2831853, tur = floor(r / aralik - aci + .5) + aci; // çizgi buraya kaçıncı turunda geliyor
  vec4 o = texture2D(resim, (merkez + p * (tur * aralik / max(r, .001)) - kutu.xy) / kutu.zw); // ton çizginin ortasından okunur, kenarı temiz kalır
  vec4 p4 = pencere; if (f.x < p4.x || f.y < p4.y || f.x > p4.x + p4.z || f.y > p4.y + p4.w) discard;
  float yari = .5 * aralik * guc * smoothstep(.02, 1., o.r) * o.a * clamp((uc - tur) / ${UC}., 0., 1.);
  float cizgi = clamp(yari - abs(r - tur * aralik) + .5, 0., 1.) * min(1., yari * 2.);
  float govde = max(texture2D(resim, (f - kutu.xy) / kutu.zw).a, cizgi); // öndeki heykel arkadakini örter
  gl_FragColor = vec4(mix(zemin, renk, cizgi), 1.) * govde;
}`;

const resimler = new Map();
const resimAl = ad => {
  if (!resimler.has(ad)) {
    const r = new Image();
    r.src = new URL(`gravur/${ad}.webp`, import.meta.url);
    resimler.set(ad, r.decode().then(() => r, h => { resimler.delete(ad); throw h; }));
  }
  return resimler.get(ad);
};
const renkOku = s => s.match(/[\d.]+/g).slice(0, 3).map(x => x / 255);

/**
 * tuval: çizginin rengini kendi `color`undan, zemini `background-color`ından alır.
 * yerlesim(): { merkez: [x, y], resimler: [{ ad, kutu: [x, y, en, boy], pencere?, guc? }] }, tuvalin sol üstünden CSS pikseli.
 * WebGL yoksa null döner.
 */
export function gravurKur(tuval, yerlesim, { aralik = 3, hareket = true } = {}) {
  const gl = tuval.getContext('webgl', { antialias: false });
  if (!gl) return null;
  let yer, dokular = new Map(), olcek = 1, oran = 0, hedef = 0, tau = 1, istek = 0, once = 0, bekleyen = [];
  const gucler = new Map(); // resmin adı → şimdiki kalınlık

  function hazirla() {
    const p = gl.createProgram();
    for (const [tur, kod] of [[gl.VERTEX_SHADER, KOSE], [gl.FRAGMENT_SHADER, BOYA]]) { const s = gl.createShader(tur); gl.shaderSource(s, kod); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('gravür: ' + gl.getProgramInfoLog(p));
    gl.useProgram(p);
    yer = Object.fromEntries(['kutu', 'pencere', 'boy', 'merkez', 'renk', 'zemin', 'aralik', 'uc', 'guc'].map(a => [a, gl.getUniformLocation(p, a)]));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    dokular = new Map();
  }
  function doku(ad) {
    if (dokular.has(ad)) return dokular.get(ad);
    dokular.set(ad, null);
    resimAl(ad).then(r => {
      const d = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, d);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, r);
      for (const [a, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, v);
      dokular.set(ad, d);
      canlan();
    }, h => { dokular.delete(ad); console.error(h); });
    return null;
  }

  /** Bir kare. Resimlerin hepsi hazır değilse hiçbir şey çizmez, false döner. */
  function ciz() {
    const y = yerlesim(), k = getComputedStyle(tuval), hazir = y.resimler.map(r => doku(r.ad)).every(Boolean);
    gl.viewport(0, 0, tuval.width, tuval.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!hazir) return false;
    const a = Math.max(4, aralik * olcek), [mx, my] = y.merkez;
    const uzak = Math.max(...y.resimler.flatMap(({ kutu: [x, u, e, b] }) => [[x, u], [x + e, u], [x, u + b], [x + e, u + b]].map(([p, q]) => Math.hypot(p - mx, q - my))));
    gl.uniform2f(yer.boy, tuval.width, tuval.height);
    gl.uniform2f(yer.merkez, mx * olcek, my * olcek);
    gl.uniform3fv(yer.renk, renkOku(k.color));
    gl.uniform3fv(yer.zemin, renkOku(k.backgroundColor));
    gl.uniform1f(yer.aralik, a);
    gl.uniform1f(yer.uc, oran * (uzak * olcek / a + UC + 1));
    for (const r of y.resimler) {
      gl.bindTexture(gl.TEXTURE_2D, dokular.get(r.ad));
      gl.uniform4fv(yer.kutu, r.kutu.map(v => v * olcek));
      gl.uniform4fv(yer.pencere, (r.pencere ?? r.kutu).map(v => v * olcek));
      gl.uniform1f(yer.guc, gucler.get(r.ad) ?? r.guc ?? 0.8);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    return true;
  }
  /** Değer hedefe yumuşayarak varır, varınca döngü durur: duran resim hiç iş yapmaz. */
  function kare(an) {
    istek = 0;
    const dt = Math.min(50, an - (once || an));
    once = an;
    let suruyor = false;
    const yaklas = (x, h, t) => { const y = hareket ? h + (x - h) * Math.exp(-dt / t) : h; if (Math.abs(y - h) < 0.002) return h; suruyor = true; return y; };
    for (const r of yerlesim().resimler) gucler.set(r.ad, yaklas(gucler.get(r.ad) ?? r.guc ?? 0.8, r.guc ?? 0.8, 110));
    const yeni = yaklas(oran, hedef, tau), eski = oran;
    oran = yeni;
    if (!ciz()) { oran = eski; once = 0; return; } // resim inince canlan() yeniden çağırır
    if (suruyor) return canlan();
    once = 0;
    bekleyen.splice(0).forEach(f => f());
  }
  function canlan() { if (!istek && !gl.isContextLost()) istek = requestAnimationFrame(kare); }

  function boyutla() {
    const r = tuval.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    olcek = Math.min(dpr, Math.sqrt(9e6 / Math.max(1, r.width * r.height)));
    const e = Math.round(r.width * olcek), b = Math.round(r.height * olcek);
    if (tuval.width !== e || tuval.height !== b) { tuval.width = e; tuval.height = b; }
    if (e && b) { cancelAnimationFrame(istek); istek = 0; ciz(); canlan(); }
  }

  hazirla();
  tuval.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(istek); istek = 0; });
  tuval.addEventListener('webglcontextrestored', () => { hazirla(); canlan(); });
  const boy = new ResizeObserver(boyutla);
  try { boy.observe(tuval, { box: 'device-pixel-content-box' }); } catch { boy.observe(tuval); } // ilki, ekran değişince piksel yoğunluğunu da duyar; Safari'de yok
  return {
    /** Çizgiyi 0..1 arasında bir yere kadar çizer. ms: yaklaşma süresi. Varınca biter. */
    ilerle(x, ms = 420) { hedef = x; tau = ms; canlan(); return new Promise(r => bekleyen.push(r)); },
    /** Çizgiyi baştan başlatır. */
    basa() { oran = 0; },
    canlan,
  };
}

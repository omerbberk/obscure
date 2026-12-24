// Ölçek: tek noktadan (Lyra-mini) Lyra 3'ün alanına uzaklaşır.
// Karede görünen nokta sayısı (kenar / aralık)²; sonunda tam olarak iki modelin parametre oranı kadardır.
const KOSE = 'attribute vec2 k; void main() { gl_Position = vec4(k, 0., 1.); }';
const RENK = `precision highp float;
uniform vec2 orta; uniform float aralik;
void main() {
  vec2 q = (gl_FragCoord.xy - orta) / aralik, h = floor(q + .5);
  float r = .34 * aralik, a = 1. - smoothstep(r - .75, r + .75, length(q - h) * aralik);
  a = mix(.363, a, smoothstep(1.5, 4., aralik)); // nokta pikselden küçülünce yerini ortalama renge bırakır
  vec3 zemin = vec3(.165, .337, .776), nokta = abs(h.x) + abs(h.y) < .5 ? vec3(1.) : vec3(.55, .67, .95);
  gl_FragColor = vec4(mix(zemin, nokta, a), 1.);
}`;

/** Kareyi kurar; dönen işlev 0-1 arası ilerlemeyi çizer ve karedeki nokta sayısını verir. WebGL yoksa null. */
export function olcekKur(kutu, kat) {
  const tuval = document.createElement('canvas'), gl = tuval.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const p = gl.createProgram();
  for (const [tur, kaynak] of [[gl.VERTEX_SHADER, KOSE], [gl.FRAGMENT_SHADER, RENK]]) {
    const g = gl.createShader(tur);
    gl.shaderSource(g, kaynak); gl.compileShader(g); gl.attachShader(p, g);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const k = gl.getAttribLocation(p, 'k');
  gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 2, gl.FLOAT, false, 0, 0);
  const orta = gl.getUniformLocation(p, 'orta'), aralik = gl.getUniformLocation(p, 'aralik');
  tuval.addEventListener('webglcontextlost', () => { tuval.remove(); kutu.classList.remove('canli'); }, { once: true });
  kutu.prepend(tuval);
  kutu.classList.add('canli');
  return u => {
    const en = Math.round(kutu.clientWidth * Math.min(devicePixelRatio, 2)), n = kat ** u;
    if (tuval.width !== en) { tuval.width = tuval.height = en; gl.viewport(0, 0, en, en); }
    gl.uniform2f(orta, en / 2, en / 2);
    gl.uniform1f(aralik, en / Math.sqrt(n));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return Math.round(n);
  };
}

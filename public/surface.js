// The mousepad you see on the page: one cloth mesh in raw WebGL2, no libraries.
// It uses the same maths as a CSS perspective transform, so the <img> that is
// painted first and the live surface that replaces it line up exactly.

export const PERSPECTIVE = 1600;
const MAX_TEXTURES = 4;

const VERT = `#version 300 es
in vec2 a;
uniform vec2 uView, uAt, uWin, uPress, uOrigin;
uniform vec4 uRot; // cos/sin of tilt, cos/sin of spin
uniform float uSize, uScale, uTime, uSwell, uDent, uRing, uLayer;
out vec2 vUv; out float vLight;
float height(vec2 p) {
  float h = uSwell * (sin(p.x * 5.2 + uTime * .9) * .55 + sin(p.y * 6.1 - uTime * .7 + p.x * 2.4) * .45);
  vec2 d = p - uPress;
  h -= uDent * exp(-dot(d, d) * 90.);
  float r = length(p - uOrigin) - uRing;
  h += uRing > 0. ? .05 * exp(-r * r * 160.) * (1. - smoothstep(.7, 1.6, uRing)) : 0.;
  return h;
}
void main() {
  // The shadow layer needs room to fade out past the edges.
  vec2 p = a * (uLayer == 2. ? uWin + .12 : uWin);
  p.y *= 2. / 3.;
  float h = uLayer == 2. ? 0. : height(p);
  float e = .012;
  vec2 slope = vec2(height(p + vec2(e, 0.)) - h, height(p + vec2(0., e)) - h) / e;
  vLight = clamp(1. - slope.x * .55 - slope.y * .8, .55, 1.5);
  vUv = vec2(p.x, p.y * 1.5);
  vec3 q = vec3(p, h) * uSize * uScale;
  if (uLayer == 1.) q.z -= .0066 * uSize * uScale;
  if (uLayer == 2.) { q.z -= .04 * uSize * uScale; q.y += .022 * uSize * uScale; }
  q.xy = vec2(q.x * uRot.z - q.y * uRot.w, q.x * uRot.w + q.y * uRot.z);
  q.yz = vec2(q.y * uRot.x - q.z * uRot.y, q.y * uRot.y + q.z * uRot.x);
  q.xy += uAt;
  gl_Position = vec4(q.x / uView.x * 2., -q.y / uView.y * 2., 0., 1. - q.z / ${PERSPECTIVE}.);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv; in float vLight;
uniform sampler2D uFrom, uTo;
uniform vec2 uWin, uOrigin;
uniform float uRing, uLayer;
out vec4 o;
void main() {
  // Rounded edge, measured in pad widths.
  vec2 p = vec2(vUv.x, vUv.y / 1.5), half_ = vec2(uWin.x, uWin.y / 1.5);
  float r = .012;
  vec2 q = abs(p) - half_ + r;
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
  if (uLayer == 2.) {
    float s = 1. - smoothstep(-.05, .07, d);
    o = vec4(0., 0., 0., s * s * .34);
    return;
  }
  float cover = clamp(.5 - d / max(fwidth(d), 1e-5), 0., 1.);
  vec2 uv = vUv + .5;
  vec3 c = texture(uTo, uv).rgb;
  if (uRing >= 0.) {
    float in_ = 1. - smoothstep(-.02, .02, length(p - uOrigin) - uRing);
    c = mix(texture(uFrom, uv).rgb, c, in_);
  }
  if (uLayer == 1.) c = vec3(.07); else c *= vLight;
  o = vec4(c * cover, cover);
}`;

// Where a point on the screen lands on the pad, in pad widths from its centre.
export function toPad(x, y, pose, size) {
  const ct = Math.cos(pose.tilt), st = Math.sin(pose.tilt);
  const cs = Math.cos(pose.spin), ss = Math.sin(pose.spin);
  const k = size * pose.scale;
  // Solve X = x(1 - Z/P), Y = y(1 - Z/P) for the two in-plane coordinates.
  const zu = (ss * st * k) / PERSPECTIVE, zv = (cs * st * k) / PERSPECTIVE;
  const a = cs * k + x * zu, b = -ss * k + x * zv, c = x - pose.x;
  const d = ss * ct * k + y * zu, e = cs * ct * k + y * zv, f = y - pose.y;
  const det = a * e - b * d;
  return det ? [(c * e - b * f) / det, (a * f - c * d) / det] : [9, 9];
}

export function createSurface(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Surface shader failed', gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(program, i);
    u[name] = gl.getUniformLocation(program, name);
  }

  const NX = 72, NY = 48, verts = [], index = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) verts.push(i / NX * 2 - 1, j / NY * 2 - 1);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const n = j * (NX + 1) + i;
    index.push(n, n + 1, n + NX + 1, n + 1, n + NX + 2, n + NX + 1);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1i(u.uFrom, 0);
  gl.uniform1i(u.uTo, 1);

  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const small = Math.min(screen.width, screen.height) < 700;
  const TW = small ? 1280 : 2048, TH = Math.round(TW / 1.5);
  const textures = new Map(); // least recently used first
  let w = 0, h = 0;

  return {
    // Rasterises an already decoded image once, at the size the GPU wants.
    texture(key, img) {
      let t = textures.get(key);
      if (t) { textures.delete(key); textures.set(key, t); return t; }
      const c = document.createElement('canvas');
      c.width = TW; c.height = TH;
      c.getContext('2d').drawImage(img, 0, 0, TW, TH);
      t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      textures.set(key, t);
      if (textures.size > MAX_TEXTURES) {
        const [old, tex] = textures.entries().next().value;
        gl.deleteTexture(tex);
        textures.delete(old);
      }
      return t;
    },
    resize(width, height, dpr) {
      w = width; h = height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(s) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, s.from);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, s.to);
      gl.uniform2f(u.uView, w, h);
      gl.uniform1f(u.uSize, s.size);
      gl.uniform2f(u.uAt, s.pose.x, s.pose.y);
      gl.uniform2f(u.uWin, s.pose.winX / 2, s.pose.winY / 2);
      gl.uniform2f(u.uPress, s.press[0], s.press[1]);
      gl.uniform2f(u.uOrigin, s.origin[0], s.origin[1]);
      gl.uniform4f(u.uRot, Math.cos(s.pose.tilt), Math.sin(s.pose.tilt), Math.cos(s.pose.spin), Math.sin(s.pose.spin));
      gl.uniform1f(u.uScale, s.pose.scale);
      gl.uniform1f(u.uTime, s.time);
      gl.uniform1f(u.uSwell, s.swell);
      gl.uniform1f(u.uDent, s.dent);
      gl.uniform1f(u.uRing, s.ring);
      for (const layer of [2, 1, 0]) {
        gl.uniform1f(u.uLayer, layer);
        gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
      }
    },
  };
}

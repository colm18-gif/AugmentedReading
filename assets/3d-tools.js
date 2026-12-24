// Shared parts for the demo's 3D drawings: a WebGL canvas, a camera, and the switch to a flat
// drawing on machines where 3D graphics are off or too slow.
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

export const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= .5; } return s; }`;

let opened = [];
export function gpu() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl', {antialias: true, alpha: false, preserveDrawingBuffer: true});
  if (!gl) throw Error('no 3D graphics');
  opened.push(gl);
  return {
    canvas, gl,
    // Compiles a program; set({name: number or array}) fills its uniforms.
    program(vertex, fragment) {
      const p = gl.createProgram();
      for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, 'precision highp float;\n' + fragment]]) { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s); }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error([gl.getProgramInfoLog(p), ...gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s))].join('\n'));
      const at = {}, kind = {[gl.FLOAT]: '1f', [gl.FLOAT_VEC2]: '2fv', [gl.FLOAT_VEC3]: '3fv', [gl.FLOAT_VEC4]: '4fv', [gl.FLOAT_MAT4]: 'Matrix4fv', [gl.SAMPLER_2D]: '1i'};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i), n = u.name.replace('[0]', ''); at[n] = [gl.getUniformLocation(p, n), 'uniform' + kind[u.type]]; }
      return {
        set(values) {
          gl.useProgram(p);
          for (const n in values) if (at[n]) { const [to, how] = at[n]; if (how === 'uniformMatrix4fv') gl[how](to, false, values[n]); else gl[how](to, values[n]); }
        },
        // Draws triangles from a buffer laid out as [name, size] fields.
        draw(mesh) {
          gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
          for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
          let o = 0; for (const [n, size] of mesh.fields) { const a = gl.getAttribLocation(p, n); if (a >= 0) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, size, gl.FLOAT, false, mesh.stride * 4, o); } o += size * 4; }
          gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
        }
      };
    },
    mesh(data, fields) {
      const buffer = gl.createBuffer(), stride = fields.reduce((n, f) => n + f[1], 0); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data), gl.STATIC_DRAW);
      return {buffer, fields, stride, count: data.length / stride};
    },
    // A picture on texture unit n. Sides that are powers of two get smooth shrinking.
    texture(n, image, repeat) {
      gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      const two = v => (v & (v - 1)) === 0, mips = two(image.width) && two(image.height);
      if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      const sharp = mips && gl.getExtension('EXT_texture_filter_anisotropic'); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat && mips ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    },
    fit(w, h) { w = Math.round(w); h = Math.round(h); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } gl.viewport(0, 0, w, h); }
  };
}
// Two triangles that cover the canvas.
export const SCREEN = 'attribute vec2 pos; varying vec2 uv; void main() { uv = pos * .5 + .5; gl_Position = vec4(pos, 0., 1.); }';
export const screenMesh = g => g.mesh([-1, -1, 3, -1, -1, 3], [['pos', 2]]);

// A camera at eye looking at target; up defaults to z. see(point) gives its place in a w by h box and its distance.
export function camera(eye, target, fov, w, h, near, far, top = [0, 0, 1]) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const f = unit(sub(target, eye)), r = unit(cross(f, top)), u = cross(r, f), k = 1 / Math.tan(fov / 2), kx = k * h / w, A = (far + near) / (far - near), B = 2 * far * near / (far - near);
  const row = [[...r.map(v => v * kx), -dot(r, eye) * kx], [...u.map(v => v * k), -dot(u, eye) * k], [...f.map(v => v * A), -dot(f, eye) * A - B], [...f, -dot(f, eye)]];
  return {eye, right: r, up: u, ahead: f, matrix: new Float32Array(16).map((_, i) => row[i % 4][i >> 2]),
    see(p) { const d = sub(p, eye), z = dot(d, f); return z > near && [w / 2 + dot(d, r) / z * kx * w / 2, h / 2 - dot(d, u) / z * k * h / 2, z]; }};
}

// Pictures made in advance from a 3D drawing, for machines without 3D graphics. They share its camera
// code, so names still land in the right places. tools/3d-frames.js makes them.
export const FRAME = {w: 1280, h: 720, fov: 2 * Math.atan(Math.tan(17 * Math.PI / 180) * 720 / 430)};
export function reel(ctx, dir, redraw) {
  const got = {}, load = n => got[n] ||= Object.assign(new Image(), {onload: redraw, src: `assets/${dir}/${n}.webp?v=20261225d`}), ready = n => load(n).complete && got[n].naturalWidth > 0;
  let shown = null, old = null, since = 0, pan = [0, 0];
  // Shows picture `at` (a fraction falls between two) of the `count` in a set. Returns how to place a point on it.
  return (set, count, at, w, h, turn, t, moving) => {
    const i = Math.min(count - 1, Math.floor(at)), next = Math.min(count - 1, i + 1), id = n => `${set}-${n}`;
    pan = pan.map((v, n) => v + (turn[n] - v) * (moving ? .12 : 1));
    if (set !== shown && ready(id(i))) { if (shown && moving) { old = Object.assign(document.createElement('canvas'), {width: ctx.canvas.width, height: ctx.canvas.height}); old.getContext('2d').drawImage(ctx.canvas, 0, 0); since = t; } shown = set; }
    const k = Math.max(w / FRAME.w, h / FRAME.h) * (w < h * 1.3 ? 1.3 : 1.08), W = FRAME.w * k, H = FRAME.h * k, hold = (v, r) => Math.max(-r, Math.min(r, v)), x = (w - W) / 2 - hold(pan[0] * 4, (W - w) / 2), y = (h - H) / 2 + hold(pan[1] * 4, (H - h) / 2);
    const near = [...Array(count).keys()].sort((a, b) => Math.abs(a - i) - Math.abs(b - i)).find(n => got[id(n)] && ready(id(n)));
    ctx.fillStyle = '#0b1a20'; ctx.fillRect(0, 0, w, h);
    if (ready(id(i))) { ctx.drawImage(got[id(i)], x, y, W, H); if (next > i && ready(id(next))) { ctx.globalAlpha = at - i; ctx.drawImage(got[id(next)], x, y, W, H); } }
    else if (near !== undefined) ctx.drawImage(got[id(near)], x, y, W, H);
    ctx.globalAlpha = 1;
    if (ready(id(i))) for (let n = 0; n < count; n++) load(id(n));
    return {place: p => p && [x + p[0] * k, y + p[1] * k, p[2]], over() { const f = (t - since) / .7; if (old && f < 1) { ctx.globalAlpha = 1 - smooth(f); ctx.drawImage(old, 0, 0, w, h); ctx.globalAlpha = 1; } else old = null; }};
  };
}

// Runs the 3D drawing, and swaps to the flat one if 3D fails or stays slow at low sharpness.
// A 3D drawing has draw(t, moving, sharp); everything else is the usual contract.
export const either = (deep, flat) => ctx => {
  let now, solid = false, sharp = 1, slow = 0, last = 0, size = null, key = null;
  let mine = [];
  // Hands the graphics memory back when the drawing is closed or swapped.
  const free = () => { mine.forEach(gl => gl.getExtension('WEBGL_lose_context')?.loseContext()); mine = []; };
  const swap = () => { free(); solid = false; now = flat(ctx); now.solid = !!now.draw; if (size) now.size(...size); now.focus(key); now.redraw = () => s.redraw?.(); };
  const s = {
    size(w, h, dpr) { size = [w, h, dpr]; sharp = Math.min(sharp === 1 ? 2 : sharp, dpr, 1.6); now.size(w, h, dpr); },
    focus(k) { key = k; now.focus(k); }, settle() { now.settle?.(); },
    get control() { return now.control; }, get solid() { return solid || now.solid; },
    drag(...a) { now.drag?.(...a); }, nudge(...a) { now.nudge?.(...a); }, release() { now.release?.(); }, end: free,
    frame(t, moving) {
      if (solid && moving) {
        slow = t - last > .045 ? slow + 1 : Math.max(0, slow - 1); last = t;
        if (slow > 12) { slow = 0; if (sharp > .6) sharp *= .7; else { swap(); s.swapped?.(); } }
      }
      if (solid) try { now.draw(t, moving, sharp); return; } catch (e) { console.warn(e); swap(); s.swapped?.(); }
      now.draw ? now.draw(t, moving, 1) : now.frame(t, moving);
    }
  };
  opened = mine;
  try { now = deep(ctx); now.redraw = () => s.redraw?.(); solid = true; } catch (e) { console.warn(e.message); swap(); }
  return s;
};

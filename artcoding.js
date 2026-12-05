/* ArtCoding: pictures drawn by a program, the way a late-1980s / 1990s computer artist drew them by hand.
 *
 * The idea. Those screens (PC-98 adventures, 16-bit dungeon crawls, 8-bit occult dashboards) got their look from four habits:
 *   1. very few colours (16 on screen), so every blend is a PATTERN of two colours (dithering), never a smooth fade;
 *   2. everything on a coarse pixel grid, drawn with one-pixel lines, then outlined in black;
 *   3. ornament everywhere: scrollwork, gems, double rules, hatching, engraved dials and circles, with black left as empty space;
 *   4. symmetry: a corner or half is drawn once and mirrored.
 * This file gives a program those same habits as tools: an indexed-colour canvas, pixel lines and curves, ordered dithering,
 * and generators for the ornaments (scrollwork, gems, frames, magic circles, dials, velvet, stone, hatching). Every generator takes
 * a seed, so the same seed always gives the same picture and a new seed gives a new one that still belongs to the family.
 * Nothing here is copied from any game: only the method is old.
 *
 * No libraries. Node: const A = require('./artcoding.js'). It writes PNG files itself.
 */
'use strict';
const zlib = require('zlib'), fs = require('fs'), path = require('path');

// ---------- palettes: 16 colours, as a 16-colour screen had ----------
// "Grimoire": greys on purple, with one red, one gold and one cold light for accents. Index 0 is see-through when a picture is saved with a hole.
const GRIMOIRE = ['000000', '100c18', '201430', '382050', '583878', '8060a0', '48445c', '787490', 'b0acc4', 'e8e4f4', '701028', 'c82840', '806018', 'e8c040', '207878', '78d8d0'];
const C = { K: 0, void: 1, p1: 2, p2: 3, p3: 4, p4: 5, g1: 6, g2: 7, g3: 8, g4: 9, r1: 10, r2: 11, o1: 12, o2: 13, t1: 14, t2: 15 };
const RAMP = { purple: [0, 1, 2, 3, 4, 5], grey: [0, 6, 7, 8, 9], steel: [1, 6, 7, 8, 9], red: [0, 10, 11, 9], gold: [0, 12, 13, 9], ice: [0, 14, 15, 9], dusk: [0, 1, 2, 6, 7] };

// ---------- a seeded chance: the same seed, the same picture ----------
function rng(seed) { let h = 2166136261 >>> 0; for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } let s = h || 1;
  const next = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  next.int = (a, b) => a + Math.floor(next() * (b - a + 1)); next.pick = (arr) => arr[Math.floor(next() * arr.length)]; next.chance = (p) => next() < p; return next; }

// ---------- ordered dithering: the pattern that stands in for a blend ----------
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const BAYER8 = (() => { const m = []; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { let v = 0; for (let b = 0; b < 3; b++) { const xb = (x >> b) & 1, yb = (y >> b) & 1; v = (v << 2) | ((xb ^ yb) << 1) | yb; } m.push((v + 0.5) / 64); } return m; })();
// a level 0..1 along a ramp of colours becomes one colour at this pixel: between two neighbours of the ramp, the pattern decides
function shade(ramp, level, x, y, coarse) { const t = Math.max(0, Math.min(0.9999, level)) * (ramp.length - 1); const i = Math.floor(t), f = t - i; const th = coarse ? BAYER4[(y & 3) * 4 + (x & 3)] : BAYER8[(y & 7) * 8 + (x & 7)]; return ramp[f > th ? i + 1 : i]; }

// ---------- the canvas: a grid of colour numbers; -1 is nothing ----------
class Canvas {
  constructor(w, h, fill) { this.w = w; this.h = h; this.d = new Int8Array(w * h).fill(fill === undefined ? -1 : fill); }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : this.d[y * this.w + x]; }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h && c !== undefined && c !== null) this.d[y * this.w + x] = c; return this; }
  fill(c) { this.d.fill(c); return this; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  box(x, y, w, h, c) { for (let i = 0; i < w; i++) { this.set(x + i, y, c); this.set(x + i, y + h - 1, c); } for (let j = 0; j < h; j++) { this.set(x, y + j, c); this.set(x + w - 1, y + j, c); } return this; }
  line(x0, y0, x1, y1, c) { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (;;) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } return this; }
  path(pts, c, close) { for (let i = 0; i + 1 < pts.length; i++) this.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c); if (close && pts.length > 2) this.line(pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1], c); return this; }
  // an arc of an ellipse, in one-pixel steps (angles in turns: 0 is right, 0.25 is down)
  arc(cx, cy, rx, ry, a0, a1, c) { const n = Math.max(8, Math.ceil((Math.abs(a1 - a0)) * 2 * Math.PI * Math.max(rx, ry) * 1.5)); let px = null, py = null; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * 2 * Math.PI; const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry); if (px !== null) this.line(px, py, x, y, c); px = x; py = y; } return this; }
  ring(cx, cy, r, c) { return this.arc(cx, cy, r, r, 0, 1, c); }
  disc(cx, cy, r, c) { for (let y = -Math.ceil(r); y <= Math.ceil(r); y++) for (let x = -Math.ceil(r); x <= Math.ceil(r); x++) if (x * x + y * y <= r * r + r * 0.4) this.set(cx + x, cy + y, typeof c === 'function' ? c(cx + x, cy + y, x, y) : c); return this; }
  // every pixel of a region gets f(x, y): a colour number, or nothing to leave it
  each(x, y, w, h, f) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = f(x + i, y + j, i, j); if (v !== undefined && v !== null) this.set(x + i, y + j, v); } return this; }
  // a dithered blend over a region: level(x, y) says how light, 0..1, along the ramp
  dither(x, y, w, h, ramp, level, coarse) { return this.each(x, y, w, h, (X, Y, i, j) => { const l = level(X, Y, i, j); return l === null || l === undefined ? null : shade(ramp, l, X, Y, coarse); }); }
  flood(x, y, c) { const t = this.get(x, y); if (t === c || x < 0 || y < 0 || x >= this.w || y >= this.h) return this; const st = [[x, y]]; while (st.length) { const [a, b] = st.pop(); if (this.get(a, b) !== t || a < 0 || b < 0 || a >= this.w || b >= this.h) continue; this.d[b * this.w + a] = c; st.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); } return this; }
  // put another canvas on this one; -1 pixels are skipped
  blit(src, x, y, o) { o = o || {}; for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) { const v = src.get(o.flipX ? src.w - 1 - i : i, o.flipY ? src.h - 1 - j : j); if (v >= 0) this.set(x + i, y + j, o.map ? o.map(v) : v); } return this; }
  // a black (or any) line round everything drawn so far, where it meets nothing: the habit that makes pixel art read
  outline(c, only) { const add = []; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.get(x, y) === (only === undefined ? -1 : only)) { const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const v = this.get(x + a, y + b); return v >= 0 && v !== c && v !== (only === undefined ? -1 : only); }); if (near) add.push(y * this.w + x); } for (const i of add) this.d[i] = c; return this; }
  mirrorX() { const o = new Canvas(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) o.d[y * this.w + x] = this.d[y * this.w + this.w - 1 - x]; return o; }
  // draw one quarter, get the whole: the quarter is the top-left
  static fromQuarter(q, w, h) { const o = new Canvas(w, h); o.blit(q, 0, 0); o.blit(q, w - q.w, 0, { flipX: true }); o.blit(q, 0, h - q.h, { flipY: true }); o.blit(q, w - q.w, h - q.h, { flipX: true, flipY: true }); return o; }
  crop(x, y, w, h) { const o = new Canvas(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.d[j * w + i] = this.get(x + i, y + j); return o; }
  count() { return new Set(this.d).size; }
  // a PNG, each art pixel written scale x scale; colour number `hole` (and -1) is see-through
  png(palette, scale, hole) { scale = scale || 1; const W = this.w * scale, H = this.h * scale, raw = Buffer.alloc(H * (W * 4 + 1)); const rgb = palette.map(v => [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = this.d[Math.floor(y / scale) * this.w + Math.floor(x / scale)]; if (v < 0 || v === hole) continue; const o = y * (W * 4 + 1) + 1 + x * 4; raw[o] = rgb[v][0]; raw[o + 1] = rgb[v][1]; raw[o + 2] = rgb[v][2]; raw[o + 3] = 255; }
    const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); }
  save(file, palette, scale, hole) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, this.png(palette || GRIMOIRE, scale, hole)); return this; }
}
const crc32 = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }; })();

// ---------- a tiny alphabet, 3 x 5, for engraving on dials and plates ----------
const GLYPH = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110', 6: '011100110101010', 7: '111001010010010', 8: '010101010101010', 9: '010101011001110', ' ': '000000000000000', '.': '000000000000010', '-': '000000111000000', '/': '001001010100100', ':': '000010000010000', '+': '000010111010000' };
function text(cv, x, y, s, c) { let cx = x; for (const ch of String(s).toUpperCase()) { const g = GLYPH[ch] || GLYPH[' ']; for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '1') cv.set(cx + i, y + j, c); cx += 4; } return cx - x - 1; }

// ---------- ornaments ----------
// A curl: a spiral that winds in from a stem, the root of all scrollwork. dir is the heading in turns; spin +1 or -1; it ends in a bud.
function curl(cv, x, y, dir, size, spin, c, bud) { let a = dir * 2 * Math.PI, r = size, px = x, py = y; const steps = Math.round(size * 5); for (let i = 0; i < steps; i++) { const k = i / steps; a += spin * (0.16 + 0.5 * k * k); const step = Math.max(0.5, r * 0.16 * (1 - k * 0.8)); const nx = px + Math.cos(a) * step, ny = py + Math.sin(a) * step; cv.line(px, py, nx, ny, c); px = nx; py = ny; } if (bud !== undefined && bud !== null) cv.set(px, py, bud); return [px, py]; }
// A leaf: a small pointed blade off a stem.
function leaf(cv, x, y, dir, len, c, vein) { const a = dir * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a); for (let i = 0; i <= len; i++) { const wdt = Math.round(Math.sin(Math.PI * i / len) * len * 0.28); for (let k = -wdt; k <= wdt; k++) cv.set(x + ca * i - sa * k, y + sa * i + ca * k, k === 0 && vein !== undefined ? vein : c); } }
// A run of scrollwork along a strip: a wavy stem throwing curls and leaves to either side. Half is drawn and mirrored about the middle.
function scroll(w, h, seed, o) { o = o || {}; const R = rng(seed), cv = new Canvas(w, h), half = new Canvas(Math.ceil(w / 2), h); const mid = (h - 1) / 2, line = o.line === undefined ? C.g3 : o.line, hi = o.hi === undefined ? C.g4 : o.hi, lo = o.lo === undefined ? C.g2 : o.lo;
  const amp = Math.max(1, h * 0.22), period = R.int(Math.round(h * 1.4), Math.round(h * 2.2)); let px = half.w - 1, py = mid;
  for (let x = half.w - 1; x >= 0; x--) { const yy = mid + Math.sin((half.w - 1 - x) / period * 2 * Math.PI) * amp; half.line(px, py, x, yy, line); px = x; py = yy;
    const ph = (half.w - 1 - x) % Math.round(period / 2); if (ph === Math.round(period / 4) && x > h * 0.4) { const up = Math.sin((half.w - 1 - x) / period * 2 * Math.PI) > 0; curl(half, x, yy, up ? 0.62 : 0.38, h * R.pick([0.36, 0.42, 0.5]), up ? -1 : 1, lo, hi); if (R.chance(0.6)) leaf(half, x, yy, up ? 0.3 : 0.7, Math.max(2, Math.round(h * 0.3)), lo, line); } }
  curl(half, 0, py, 0.5, h * 0.45, R.pick([-1, 1]), line, hi); // the end curls back on itself
  cv.blit(half, 0, 0); cv.blit(half, w - half.w, 0, { flipX: true }); return cv; }
// A cabochon gem in a bezel: lit from the top left, a single bright pixel, a dark underside.
function gem(cv, cx, cy, r, ramp, bezel) { if (bezel !== null) { cv.disc(cx, cy, r + 1, bezel === undefined ? C.g2 : bezel); cv.arc(cx, cy, r + 1, r + 1, 0.4, 0.85, C.g4); }
  cv.disc(cx, cy, r, (X, Y, x, y) => shade(ramp, 0.62 - (x * 0.5 + y * 0.6) / (r * 2.2) - (x * x + y * y) / (r * r) * 0.18, X, Y, true)); if (r >= 2) cv.set(cx - Math.round(r * 0.4), cy - Math.round(r * 0.4), ramp[ramp.length - 1]); return cv; }
// A frame: a double rule with a hatched channel, gems at the corners, a crest of scrollwork at the top. Its inside is left empty (-1).
function frame(w, h, seed, o) { o = o || {}; const R = rng(seed), t = o.thick || 7, q = new Canvas(Math.ceil(w / 2), Math.ceil(h / 2)), gemRamp = o.gem || RAMP.red;
  // the quarter: outer rule (light over dark), a channel in a pattern, inner rule
  for (let i = 0; i < q.w; i++) for (let j = 0; j < q.h; j++) { const d = Math.min(i, j); if (d >= t) continue; let c; if (d === 0) c = C.K; else if (d === 1) c = C.g4; else if (d === 2) c = C.g2; else if (d === t - 1) c = C.K; else if (d === t - 2) c = C.g3; else { const pat = o.channel || 'hatch'; c = pat === 'hatch' ? ((i + j) % 3 === 0 ? C.g1 : C.p2) : pat === 'bead' ? (((i > j ? i : j) % 4 < 2) ? C.g2 : C.p2) : C.p2; } q.set(i, j, c); }
  const cv = Canvas.fromQuarter(q, w, h);
  // corner bosses with gems
  const gr = Math.max(1, Math.floor((t - 3) / 2)), gc = Math.floor(t / 2); for (const [x, y] of [[gc, gc], [w - 1 - gc, gc], [gc, h - 1 - gc], [w - 1 - gc, h - 1 - gc]]) { cv.rect(x - gc, y - gc, t, t, C.K); cv.box(x - gc + 1, y - gc + 1, t - 2, t - 2, C.g3); gem(cv, x, y, gr, gemRamp, null); }
  if (o.crest !== false && w > 60) { const cw = Math.min(w - 4 * t, 70 + R.int(0, 20)), ch = t + 4, s = scroll(cw, ch, seed + '/crest', {}); const ox = Math.round((w - cw) / 2); cv.rect(ox - 1, 0, cw + 2, t, C.K); cv.blit(s, ox, -Math.floor((ch - t) / 2) + 1); gem(cv, Math.floor(w / 2), gc, gr + 1, o.crestGem || RAMP.ice); }
  return cv; }
// The four corners and four edges of a frame as one small tile, for a nine-part border that stretches to any size.
function frameTile(seed, o) { o = o || {}; const t = o.thick || 7, s = t * 3; return frame(s, s, seed, Object.assign({}, o, { crest: false })); }
// A magic circle: rings, a star polygon, an inner figure, small signs between the rings. Engraved in one colour, lit at the joints.
function magicCircle(cv, cx, cy, r, seed, o) { o = o || {}; const R = rng(seed), c = o.line === undefined ? C.p4 : o.line, hi = o.hi === undefined ? C.g4 : o.hi, lo = o.lo === undefined ? C.p3 : o.lo;
  cv.ring(cx, cy, r, c); cv.ring(cx, cy, r - 2, lo); const r2 = Math.round(r * 0.78); cv.ring(cx, cy, r2, c);
  const n = o.points || R.pick([5, 6, 7, 8]), k = n === 6 ? 2 : n === 8 ? 3 : 2, a0 = -0.25; const pt = (i, rr) => [cx + Math.cos((a0 + i / n) * 2 * Math.PI) * rr, cy + Math.sin((a0 + i / n) * 2 * Math.PI) * rr];
  for (let i = 0; i < n; i++) { const [x0, y0] = pt(i, r2 - 1), [x1, y1] = pt(i + k, r2 - 1); cv.line(x0, y0, x1, y1, c); }
  const r3 = Math.round(r2 * (n === 5 ? 0.38 : 0.5)); cv.ring(cx, cy, r3, lo); if (R.chance(0.7)) for (let i = 0; i < n; i++) { const [x0, y0] = pt(i + 0.5, r3), [x1, y1] = pt(i + 1.5, r3); cv.line(x0, y0, x1, y1, lo); }
  // signs between the two outer rings: each a few strokes on a 3 x 3 lattice, turned to face out
  const m = Math.max(n * 2, Math.floor(2 * Math.PI * r / 9)); for (let i = 0; i < m; i++) { const a = (a0 + (i + 0.5) / m) * 2 * Math.PI, rr = (r + r2) / 2, gx = cx + Math.cos(a) * rr, gy = cy + Math.sin(a) * rr, sz = Math.max(1, (r - r2 - 4) / 2); const ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux; let p = [R.int(-1, 1), R.int(-1, 1)]; for (let s = 0; s < R.int(2, 3); s++) { const qd = [R.int(-1, 1), R.int(-1, 1)]; cv.line(gx + (p[0] * ux + p[1] * vx) * sz, gy + (p[0] * uy + p[1] * vy) * sz, gx + (qd[0] * ux + qd[1] * vx) * sz, gy + (qd[0] * uy + qd[1] * vy) * sz, lo); p = qd; } }
  for (let i = 0; i < n; i++) { const [x, y] = pt(i, r2 - 1); cv.disc(Math.round(x), Math.round(y), 1, c); cv.set(Math.round(x), Math.round(y), hi); } cv.set(cx, cy, hi); return cv; }
// A dial: an engraved arc with ticks, a needle at value 0..1, a hub.
function dial(cv, cx, cy, r, value, o) { o = o || {}; const a0 = o.from === undefined ? 0.56 : o.from, a1 = o.to === undefined ? 0.94 : o.to, c = o.line === undefined ? C.g3 : o.line, lo = o.lo === undefined ? C.g1 : o.lo, n = o.ticks || 10;
  cv.arc(cx, cy, r, r, a0, a1, c); cv.arc(cx, cy, r - 3, r - 3, a0, a1, lo);
  for (let i = 0; i <= n * 2; i++) { const a = (a0 + (a1 - a0) * i / (n * 2)) * 2 * Math.PI, big = i % 2 === 0, r0 = r - (big ? 5 : 3); cv.line(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1), big ? c : lo); }
  if (o.danger) cv.arc(cx, cy, r + 1, r + 1, a0 + (a1 - a0) * o.danger, a1, C.r2);
  const a = (a0 + (a1 - a0) * Math.max(0, Math.min(1, value))) * 2 * Math.PI; cv.line(cx, cy, cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6), o.needle === undefined ? C.r2 : o.needle); cv.disc(cx, cy, 1, C.g2); cv.set(cx, cy, C.g4); return cv; }
// Velvet: hanging folds, the light catching each ridge, all in a dither. It repeats sideways every `period` pixels.
function velvet(cv, x, y, w, h, seed, ramp, period, tileH) { const R = rng(seed), P = period || w, k = Math.max(2, Math.round(P / R.pick([14, 18, 22]))), ph = [R() * 6.28, R() * 6.28, R() * 6.28]; ramp = ramp || RAMP.purple.slice(1, 5);
  return cv.dither(x, y, w, h, ramp, (X, Y) => { const u = (X % P) / P * 2 * Math.PI, v = tileH ? (Y % tileH) / tileH * 2 * Math.PI : null, sway = tileH ? Math.sin(v * 2 + ph[1]) * 0.5 + Math.sin(v * 5 + ph[2]) * 0.18 : Math.sin(Y / 23 + ph[1]) * 0.5 + Math.sin(Y / 9 + ph[2]) * 0.18; const f = Math.sin(u * k + ph[0] + sway), g = Math.sin(u * k * 2 + sway * 2 + ph[2]) * 0.3; return 0.42 + f * 0.36 + g * 0.2 - (tileH ? 0 : (Y / h) * 0.12); }); } // with tileH it also repeats downward, for a wallpaper
// Dressed stone: courses of blocks, each a little different, lit from above, the joints dark.
function stone(cv, x, y, w, h, seed, ramp, bw, bh) { const R = rng(seed); ramp = ramp || RAMP.dusk; bw = bw || 16; bh = bh || 8; const tone = {}; return cv.dither(x, y, w, h, ramp, (X, Y, i, j) => { const row = Math.floor(j / bh), off = row % 2 ? bw / 2 : 0, col = Math.floor((i + off) / bw), u = (i + off) % bw, v = j % bh; const key = row + ':' + col; if (tone[key] === undefined) tone[key] = 0.42 + R() * 0.26; if (v === bh - 1 || u === bw - 1) return 0.05; if (v === 0 || u === 0) return tone[key] + 0.22; return tone[key] + (v > bh - 3 ? -0.1 : 0) + (((X * 7 + Y * 13) % 11) === 0 ? 0.12 : 0); }, true); }
// Cross-hatching: an engraver's shadow.
function hatch(cv, x, y, w, h, a, b, step) { step = step || 4; return cv.each(x, y, w, h, (X, Y) => ((X + Y) % step === 0 || (X - Y + 4096) % step === 0) ? a : b); }
// A skull, drawn once by hand (15 x 15). The one thing here that no rule would draw well.
const SKULL = ['....#######....', '..###########..', '.#############.', '.#############.', '###############', '##...#####...##', '##....###....##', '##...##.##...##', '.#####.#.#####.', '.######.######.', '..###.###.###..', '...#########...', '...#.#.#.#.#...', '...#########...', '....#######....'];
function skull(cv, x, y, c, dark) { SKULL.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') cv.set(x + i, y + j, (i + j > 18 && dark !== undefined) ? dark : c); }); return cv; }

module.exports = { Canvas, GRIMOIRE, C, RAMP, rng, shade, text, curl, leaf, scroll, gem, frame, frameTile, magicCircle, dial, velvet, stone, hatch, skull };

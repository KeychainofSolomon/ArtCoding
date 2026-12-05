// A show plate: one screen made only by the program, to see whether the family holds together. node examples/plate.js [seed]
const A = require('../artcoding.js'); const { Canvas, C, RAMP } = A; const seed = process.argv[2] || 'grimoire';
const W = 320, H = 200, cv = new Canvas(W, H, C.K);
A.velvet(cv, 0, 0, W, H, seed + '/drape', [C.K, C.void, C.p1, C.p2, C.p3], 160);
const panel = (x, y, w, h, s, o, inside) => { cv.rect(x + 3, y + 3, w - 6, h - 6, C.K); if (inside) inside(x + 7, y + 7, w - 14, h - 14); cv.blit(A.frame(w, h, seed + s, o), x, y); };
// the title
panel(60, 4, 200, 19, '/title', { thick: 5, crest: false }, (x, y, w, h) => { cv.rect(x - 2, y - 2, w + 4, h + 4, C.p1); const s = A.scroll(52, 7, seed + '/t', {}); cv.blit(s, x, y); cv.blit(s, x + w - 52, y); A.text(cv, x + 62, y + 1, 'DUEL SUMMONERS', C.o2); });
// the great circle
panel(84, 27, 152, 128, '/main', { gem: RAMP.red, crestGem: RAMP.ice }, (x, y, w, h) => { const R = A.rng(seed + '/stars'); for (let i = 0; i < 46; i++) cv.set(x + R.int(0, w - 1), y + R.int(0, h - 1), R.pick([C.p2, C.p3, C.g1])); A.magicCircle(cv, x + w / 2, y + h / 2 + 1, 50, seed + '/circle', {}); A.magicCircle(cv, x + w / 2, y + h / 2 + 1, 17, seed + '/inner', { points: 6, line: C.t1, lo: C.t1, hi: C.t2 }); });
// the cabinet of stones
panel(10, 27, 68, 128, '/left', { channel: 'bead', gem: RAMP.gold }, (x, y, w, h) => { A.hatch(cv, x, y, w, h, C.p2, C.void, 4); A.text(cv, x + 6, y + 3, 'RELIQUARY', C.g3); const ramps = [RAMP.red, RAMP.ice, RAMP.gold, [0, 2, 4, 5, 9], [0, 14, 15, 9], [0, 6, 8, 9]]; for (let i = 0; i < 6; i++) { const gx = x + 4 + (i % 2) * 24, gy = y + 14 + Math.floor(i / 2) * 33; cv.rect(gx, gy, 22, 30, C.K); cv.box(gx, gy, 22, 30, C.g2); cv.box(gx + 1, gy + 1, 20, 28, C.g1); A.gem(cv, gx + 11, gy + 13, 6, ramps[i]); A.text(cv, gx + 6, gy + 23, ['I', 'II', 'III', 'IV', 'V', 'VI'][i], C.g2); } });
// the instruments
panel(242, 27, 68, 62, '/dial', { thick: 5, gem: RAMP.ice }, (x, y, w, h) => { cv.rect(x - 2, y - 2, w + 4, h + 4, C.void); A.dial(cv, x + w / 2, y + h - 12, 25, 0.66, { danger: 0.8 }); A.text(cv, x + 13, y + h - 6, 'DECK 26', C.t2); });
panel(242, 93, 68, 62, '/skull', { thick: 5, gem: RAMP.red }, (x, y, w, h) => { A.hatch(cv, x - 2, y - 2, w + 4, h + 4, C.g1, C.void, 3); cv.rect(x + 18, y + 2, 19, 19, C.K); A.skull(cv, x + 20, y + 4, C.g4, C.g2); for (let i = 0; i < 12; i++) { const hh = 3 + ((i * 7 + 3) % 9); cv.rect(x + 2 + i * 4, y + 44 - hh, 3, hh, i > 8 ? C.r2 : i > 5 ? C.o2 : C.t2); } A.text(cv, x + 6, y + 26, 'PERIPHERY', C.g3); });
// four summons, face down
['EKS', 'IO', 'PYR', 'XET'].forEach((n, i) => panel(10 + i * 76, 159, 72, 37, '/card' + i, { thick: 5, gem: [RAMP.red, RAMP.ice, RAMP.gold, [0, 14, 15, 9]][i] }, (x, y, w, h) => { A.stone(cv, x - 2, y - 2, w + 4, h + 4, seed + '/st' + i, [C.K, C.void, C.p1, C.g1, C.g2], 12, 6); cv.rect(x + 20, y + 8, 22, 9, C.K); cv.box(x + 20, y + 8, 22, 9, C.g2); A.text(cv, x + 22 + (n.length === 2 ? 4 : 2), y + 10, n, C.g4); }));
cv.save(__dirname + '/../out/plate-' + seed + '.png', A.GRIMOIRE, 3); console.log('out/plate-' + seed + '.png', W + 'x' + H, 'colours used:', cv.count());

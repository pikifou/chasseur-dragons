// ===== Chasseur de Dragons : rendu canvas =====
(function () {
'use strict';
const { W, H, A, DOOR, COL, LEVELS, WORLDS, UPS, TAU, clamp, lerp, ease, tr, I18N } = DG;
const FONT = "'Trebuchet MS', 'Segoe UI', sans-serif";
const FONT_TITRE = "'Luckiest Guy', 'Trebuchet MS', sans-serif";
const IMG = {}, SIL = {}, GLOW = {};
let ROOMS = {}, VIGNETTE = null;
const ambient = [];
const R = { buttons: [], ecoute: [], tutoMoved: false, confetti: [] };
// Les textes qu'on peut entendre (ADR-005) : un appui bref sur la zone, et la voix de l'appareil la lit (main.js).
function sur(s) { return s.replace(/ ?\/ ?/, I18N.lang === 'fr' ? ' sur ' : ' out of '); }
function ecoute(x, y, w, h, texte) { R.ecoute.push({ x, y, w, h, texte }); }
// un petit haut-parleur rond, pour les cartes où l'appui choisit déjà le pouvoir
function hautParleur(ctx, x, y, r) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = '#ffe7a6'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#2a1206'; ctx.stroke();
  const k = r / 17; ctx.scale(k, k); ctx.fillStyle = '#2a1206';
  ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-4, -4); ctx.lineTo(2, -9); ctx.lineTo(2, 9); ctx.lineTo(-4, 4); ctx.lineTo(-9, 4); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 2.4; ctx.strokeStyle = '#2a1206'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(3, 0, 5, -.9, .9); ctx.stroke(); ctx.beginPath(); ctx.arc(3, 0, 9.5, -.9, .9); ctx.stroke();
  ctx.restore();
}

function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function srand(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

R.load = function (sources, cb) {
  const keys = Object.keys(sources); let n = keys.length;
  keys.forEach(k => { const im = new Image(); im.onload = im.onerror = () => { if (--n === 0) { prep(); cb(); } }; im.src = sources[k]; IMG[k] = im; });
};
function prep() {
  for (const w of WORLDS) ROOMS[w.floor] = buildRoom(w);
  ROOMS.sol_roi = buildRoom(WORLDS[2], 'sol_roi');
  VIGNETTE = mk(W, H);
  const v = VIGNETTE.getContext('2d'), g = v.createRadialGradient(W / 2, H * .55, H * .25, W / 2, H * .55, H * .72);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)');
  v.fillStyle = g; v.fillRect(0, 0, W, H);
}
function sil(name, col) {
  const k = name + col; if (SIL[k]) return SIL[k];
  const im = IMG[name]; const c = mk(im.width, im.height), x = c.getContext('2d');
  x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
  return SIL[k] = c;
}
function glow(col) {
  if (GLOW[col]) return GLOW[col];
  const c = mk(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, col); g.addColorStop(.35, col + 'aa'); g.addColorStop(1, col + '00');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return GLOW[col] = c;
}

// ------------------------------------------------------------------ pièces (sol + mur du haut), pré-rendues
const WALL = [
  { face: '#323a54', dark: '#1d2234', mortar: '#12151f', lip: '#4a5372', flame: ['#fff2a8', '#ffb32b', '#ff5a12'] },
  { face: '#5f93bf', dark: '#3c6c97', mortar: '#244a70', lip: '#e9f6ff', flame: ['#e9fbff', '#7fdcff', '#2a8cff'] },
  { face: '#3d2722', dark: '#25150f', mortar: '#0f0605', lip: '#5a3a30', flame: ['#fff2a8', '#ffb32b', '#ff5a12'] },
];
function buildRoom(w, floor = w.floor) {
  const c = mk(W, H), x = c.getContext('2d'), C = WALL[WORLDS.indexOf(w)];
  x.drawImage(IMG[floor], 0, 0, W, H);
  // Le portail est construit au point du moteur. Le fond n'est pas déformé.
  x.save(); x.shadowColor = 'rgba(5,6,15,.5)'; x.shadowBlur = 8; x.shadowOffsetY = 4;
  doorPath(x, 8); x.lineWidth = 18; x.strokeStyle = C.dark; x.stroke(); x.restore();
  doorPath(x); x.fillStyle = '#0a0b15'; x.fill();
  const stone = x.createLinearGradient(210, 20, 320, 140);
  stone.addColorStop(0, shade(C.face, .35)); stone.addColorStop(.5, C.face); stone.addColorStop(1, C.dark);
  doorPath(x, 8); x.strokeStyle = stone; x.lineWidth = 15; x.stroke();
  doorPath(x, 14); x.strokeStyle = shade(C.face, .3); x.lineWidth = 2; x.stroke();
  for (const px of [DOOR.x - DOOR.half - 17, DOOR.x + DOOR.half - 5]) {
    x.fillStyle = C.dark; x.fillRect(px, 134, 22, 13);
    x.fillStyle = shade(C.face, .22); x.fillRect(px, 131, 22, 4);
  }
  return c;
}
function doorPath(x, grow = 0) {
  const l = DOOR.x - DOOR.half - grow, r = DOOR.x + DOOR.half + grow, b = DOOR.y + 2, top = 78;
  x.beginPath(); x.moveTo(l, b); x.lineTo(l, top); x.arc(DOOR.x, top, DOOR.half + grow, Math.PI, 0); x.lineTo(r, b); x.closePath();
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
  const t = f < 0 ? 0 : 255, p = Math.abs(f);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return '#' + (1 << 24 | r << 16 | g << 8 | b).toString(16).slice(1);
}

function drawRoom(ctx, game, worldIdx, oy, door, t, levelIdx = game.levelIdx) {
  const w = WORLDS[worldIdx], C = WALL[worldIdx];
  ctx.drawImage(ROOMS[levelIdx === 9 ? 'sol_roi' : w.floor], 0, oy);
  // grille + lumière
  ctx.save(); ctx.translate(0, oy);
  if (door > 0) {
    ctx.save(); doorPath(ctx); ctx.clip();
    const g = ctx.createLinearGradient(0, 30, 0, DOOR.y); g.addColorStop(0, `rgba(255,236,170,${.9 * door})`); g.addColorStop(1, `rgba(255,190,90,${.5 * door})`);
    ctx.fillStyle = g; ctx.fillRect(DOOR.x - 60, 20, 120, 130); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35 * door * (.85 + .15 * Math.sin(t * 3));
    const g2 = ctx.createLinearGradient(0, DOOR.y, 0, DOOR.y + 300); g2.addColorStop(0, '#ffd98a'); g2.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(DOOR.x - 44, DOOR.y); ctx.lineTo(DOOR.x + 44, DOOR.y); ctx.lineTo(DOOR.x + 120, DOOR.y + 300); ctx.lineTo(DOOR.x - 120, DOOR.y + 300); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.save(); doorPath(ctx); ctx.clip();
  const lift = door * 112;
  ctx.translate(0, -lift);
  ctx.strokeStyle = '#111'; ctx.lineWidth = 7;
  for (let bx = DOOR.x - 42; bx <= DOOR.x + 42; bx += 14) { ctx.beginPath(); ctx.moveTo(bx, 28); ctx.lineTo(bx, DOOR.y + 4); ctx.stroke(); }
  for (const by of [70, 110]) { ctx.beginPath(); ctx.moveTo(DOOR.x - 48, by); ctx.lineTo(DOOR.x + 48, by); ctx.stroke(); }
  ctx.strokeStyle = '#7b808c'; ctx.lineWidth = 4;
  for (let bx = DOOR.x - 42; bx <= DOOR.x + 42; bx += 14) { ctx.beginPath(); ctx.moveTo(bx, 28); ctx.lineTo(bx, DOOR.y + 4); ctx.stroke(); }
  for (const by of [70, 110]) { ctx.beginPath(); ctx.moveTo(DOOR.x - 48, by); ctx.lineTo(DOOR.x + 48, by); ctx.stroke(); }
  ctx.fillStyle = '#9aa0ac'; for (let bx = DOOR.x - 42; bx <= DOOR.x + 42; bx += 14) { ctx.beginPath(); ctx.moveTo(bx - 3, DOOR.y + 2); ctx.lineTo(bx + 3, DOOR.y + 2); ctx.lineTo(bx, DOOR.y + 10); ctx.fill(); }
  ctx.restore();
  // Les sources de lumière et leurs reflets appartiennent au décor de chaque lieu.
  ctx.restore();
}
function effect(ctx, row, frame, x, y, w, h) {
  ctx.drawImage(IMG.effets, (frame % 4) * 96, row * 96, 96, 96, x, y, w, h);
}
function flame(ctx, x, y, w, h, cols, t = 0) {
  ctx.save();
  if (cols[2] === '#2a8cff') ctx.filter = 'hue-rotate(155deg) saturate(.75)';
  effect(ctx, 5, Math.floor(t * 11 + x), x - w, y - h, w * 2, h);
  ctx.restore();
}

// ------------------------------------------------------------------ texte & UI
let POLICE = null; // la police des titres le temps d'un dessin (étiquettes, boutons, nombres)
function enTitre(f) { const av = POLICE; POLICE = FONT_TITRE; try { f(); } finally { POLICE = av; } }
function txt(ctx, s, x, y, size, fill, align = 'center', stroke = '#1a0f24', lw) {
  ctx.font = POLICE ? size + 'px ' + POLICE : '700 ' + size + 'px ' + FONT; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.save(); if (stroke) { ctx.shadowColor = stroke; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2; }
  ctx.fillStyle = fill; ctx.fillText(s, x, y); ctx.restore();
}
// un titre de fête : la police des cinématiques, lettres dorées, épaisseur brune dessous
const PAL = { or: ['#fff6c4', '#ffd84a', '#f5a623', '#c86a12'], rouge: ['#ffd2c4', '#ff7a5a', '#e0402c', '#8a1410'], feu: ['#fff0c4', '#ffb84a', '#ff7a2a', '#b33a10'] };
function titre(ctx, s, x, y, size, maxW = W - 40, pal = 'or') {
  ctx.save(); ctx.font = size + 'px ' + FONT_TITRE;
  const mw = ctx.measureText(s).width; if (mw > maxW) { size *= maxW / mw; ctx.font = size + 'px ' + FONT_TITRE; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = size * .2; ctx.shadowOffsetY = size * .1;
  ctx.lineWidth = size * .22; ctx.strokeStyle = '#2a1206'; ctx.strokeText(s, x, y + size * .07);
  ctx.shadowColor = 'transparent'; ctx.strokeText(s, x, y);
  const g = ctx.createLinearGradient(0, y - size * .45, 0, y + size * .4);
  const P = PAL[pal] || PAL.or; g.addColorStop(0, P[0]); g.addColorStop(.42, P[1]); g.addColorStop(.58, P[2]); g.addColorStop(1, P[3]);
  ctx.fillStyle = g; ctx.fillText(s, x, y);
  ctx.restore();
}
// des étincelles dorées qui scintillent autour d'un point, à la place de l'ancien soleil tournant
function etincelles(ctx, cx, cy, t, k, rx = 230, ry = 120, n = 16) {
  const r = srand(7);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const an = r() * TAU, d = .55 + r() * .5, ph = r() * TAU, sz = 5 + r() * 9;
    const sortie = ease.out(clamp(k / .6, 0, 1));
    const x = cx + Math.cos(an) * rx * d * sortie, y = cy + Math.sin(an) * ry * d * sortie;
    const sc = sz * (.55 + .45 * Math.sin(t * 6 + ph));
    ctx.globalAlpha = .85; ctx.fillStyle = '#ffe9a0';
    ctx.beginPath(); ctx.moveTo(x, y - sc); ctx.quadraticCurveTo(x, y, x + sc * .45, y); ctx.quadraticCurveTo(x, y, x, y + sc);
    ctx.quadraticCurveTo(x, y, x - sc * .45, y); ctx.quadraticCurveTo(x, y, x, y - sc); ctx.fill();
  }
  ctx.restore();
}
// des rayons de lumière doux : des pointes qui s'effilent, peintes une fois, en deux couches qui tournent en sens contraire
let RAYONS = null;
function rayonsPrets() {
  if (RAYONS) return RAYONS;
  const n = 900, c = mk(n, n), x = c.getContext('2d'), r = srand(11);
  x.translate(n / 2, n / 2); x.filter = 'blur(5px)';
  for (let i = 0; i < 18; i++) {
    const an = i / 18 * TAU + (r() - .5) * .15, len = n * (.3 + r() * .2), w = .05 + r() * .06;
    const g = x.createRadialGradient(0, 0, 0, 0, 0, len);
    g.addColorStop(0, 'rgba(255,240,190,.75)'); g.addColorStop(.35, 'rgba(255,206,110,.4)'); g.addColorStop(1, 'rgba(255,170,60,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, len, an - w, an + w); x.closePath(); x.fill();
  }
  x.filter = 'none';
  const halo = x.createRadialGradient(0, 0, 0, 0, 0, n * .22); halo.addColorStop(0, 'rgba(255,236,170,.55)'); halo.addColorStop(1, 'rgba(255,200,90,0)');
  x.fillStyle = halo; x.fillRect(-n / 2, -n / 2, n, n);
  return RAYONS = c;
}
function rayons(ctx, cx, cy, t, k, taille = 1) {
  const im = rayonsPrets(), d = 900 * taille * (.4 + .6 * ease.out(clamp(k / .5, 0, 1)));
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(cx, cy);
  ctx.save(); ctx.rotate(t * .18); ctx.globalAlpha *= .8; ctx.drawImage(im, -d / 2, -d / 2, d, d); ctx.restore();
  ctx.save(); ctx.rotate(-t * .11 + .4); ctx.globalAlpha *= .45; ctx.scale(.8, .8); ctx.drawImage(im, -d / 2, -d / 2, d, d); ctx.restore();
  ctx.restore();
}
function drawFete(ctx, game, t, k, s) {
  const cy = 430;
  rayons(ctx, W / 2, cy, t, k);
  etincelles(ctx, W / 2, cy, t, k);
  const im = IMG.fete_banniere, bw = 500 * s, bh = bw * im.height / im.width;
  ctx.drawImage(im, W / 2 - bw / 2, cy - bh * .5, bw, bh);
  ctx.save(); ctx.translate(W / 2, cy + 10); ctx.scale(s, s); titre(ctx, tr('victory'), 0, 0, 52, 330); ctx.restore();
  ecoute(0, cy - 90, W, 180, tr('victory'));
}
// le héros qui fête sa victoire (option c), à la place de ses poses de combat
function drawHeroFete(ctx, p, t, y) {
  const im = IMG.fete_heros; if (!im || !im.width) return false;
  const pose = [0, 1, 2, 1][Math.floor(t * 3) % 4], saut = pose === 1 ? 0 : Math.abs(Math.sin(t * 3 * Math.PI)) * 12;
  const h = HERO_H * 256 / 232 * 1.08, w = h * 192 / 256;
  ctx.drawImage(im, pose * 192, 0, 192, 256, p.x - w / 2, y - h - saut, w, h);
  return true;
}

// les images peintes de l'interface (tour 45) : icônes, pouvoirs, cartes, panneaux, barre de boss, héros KO
const IC = { coeur: 0, vide: 1, or: 2, bouclier: 3, boucVide: 4, cyan: 5, violet: 6, gemOr: 7, vert: 8 };
function icone(ctx, k, x, y, size) { const im = IMG.ui_icones; if (im && im.width) ctx.drawImage(im, IC[k] * 128, 0, 128, 128, x - size / 2, y - size / 2, size, size); }
function iconePouvoir(ctx, id, x, y, size) { const i = UPS.findIndex(u => u.id === id), im = IMG.ui_pouvoirs; if (i >= 0 && im && im.width) ctx.drawImage(im, i * 160, 0, 160, 160, x - size / 2, y - size / 2, size, size); }
function panneau(ctx, cx, cy, w) { const im = IMG.ui_panneau, h = w * im.height / im.width; ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h); return h; }
// barre de vie d'un boss : la piste peinte, la vie en code ; la tête de dragon couronnée pour le roi seulement
const BARRE = { tete: 160, fin: 885, x0: 170, y0: 92, y1: 186 };
function barreBoss(ctx, x, y, bw, bh, k, kl, roi) {
  const im = IMG.ui_barre; if (!im || !im.width) return false;
  const s = bh / (BARRE.y1 - BARRE.y0), top = y - BARRE.y0 * s, fh = im.height * s;
  const mx = x - (BARRE.x0 - BARRE.tete) * s, mw = bw + (BARRE.x0 - BARRE.tete) * s, rw = (im.width - BARRE.fin) * s;
  ctx.drawImage(im, BARRE.tete, 0, BARRE.fin - BARRE.tete, im.height, mx, top, mw, fh);
  if (kl > 0) { ctx.fillStyle = '#ffe2a8'; ctx.globalAlpha = .75; ctx.fillRect(x, y, bw * kl, bh); ctx.globalAlpha = 1; }
  if (k > 0) {
    const g = ctx.createLinearGradient(0, y, 0, y + bh);
    if (roi) { g.addColorStop(0, '#ffe169'); g.addColorStop(1, '#d1720b'); } else { g.addColorStop(0, '#ff7a63'); g.addColorStop(1, '#c4142c'); }
    ctx.fillStyle = g; ctx.fillRect(x, y, Math.max(4, bw * k), bh);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, y + 2, Math.max(0, bw * k), bh * .22);
  }
  ctx.drawImage(im, BARRE.fin, 0, im.width - BARRE.fin, im.height, x + bw - 6 * s, top, rw, fh);
  if (roi) ctx.drawImage(im, 0, 0, BARRE.tete, im.height, mx - BARRE.tete * s, top, BARRE.tete * s, fh);
  else { ctx.save(); ctx.translate(mx + 6 * s, top); ctx.scale(-1, 1); ctx.drawImage(im, BARRE.fin, 0, im.width - BARRE.fin, im.height, 0, 0, rw, fh); ctx.restore(); }
  return true;
}

function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function heart(ctx, x, y, s, fill, stroke = '#2a0a12') {
  ctx.beginPath(); ctx.moveTo(x, y + s * .35);
  ctx.bezierCurveTo(x - s * .1, y + s * .25, x - s * .55, y + s * .05, x - s * .5, y - s * .2);
  ctx.bezierCurveTo(x - s * .45, y - s * .5, x - s * .05, y - s * .5, x, y - s * .22);
  ctx.bezierCurveTo(x + s * .05, y - s * .5, x + s * .45, y - s * .5, x + s * .5, y - s * .2);
  ctx.bezierCurveTo(x + s * .55, y + s * .05, x + s * .1, y + s * .25, x, y + s * .35);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = stroke; ctx.stroke();
}
function button(ctx, label, cx, cy, w, h, action, col = '#ffcf3a', t = 0, small) {
  const pulse = 1 + Math.sin(t * 4) * .006;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(pulse, pulse);
  rrect(ctx, -w / 2, -h / 2 + 6, w, h, 18); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
  rrect(ctx, -w / 2, -h / 2, w, h, 18);
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, shade(col, -.12)); g.addColorStop(1, shade(col, -.32));
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#d8bc81'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,244,218,.14)'; ctx.fillRect(-w / 2 + 18, -h / 2 + 4, w - 36, 1);
  enTitre(() => txt(ctx, label, 0, 4, small ? 22 : 30, '#fffdf2', 'center', '#3a1c06'));
  ctx.restore();
  R.buttons.push({ x: cx - w / 2, y: cy - h / 2, w, h, action });
}

// ------------------------------------------------------------------ entités
let shadowBrush;
function drawShadow(ctx, x, y, radius, opacity = .3) {
  if (!shadowBrush) {
    shadowBrush = mk(128, 128);
    const brush = shadowBrush.getContext('2d');
    const gradient = brush.createRadialGradient(64, 64, 4, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(2,4,12,.95)');
    gradient.addColorStop(.4, 'rgba(2,4,12,.65)');
    gradient.addColorStop(.75, 'rgba(2,4,12,.2)');
    gradient.addColorStop(1, 'rgba(2,4,12,0)');
    brush.fillStyle = gradient;
    brush.fillRect(0, 0, 128, 128);
  }
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.drawImage(shadowBrush, x - radius * 1.2, y - radius * .42, radius * 2.4, radius * .84);
  ctx.restore();
}

function hoverOffset(phase, small = false) {
  return Math.sin(phase * 2.2) * (small ? 2 : 6);
}

function dragonGround(e, game) { return (game.state === 'intro' ? e.baseY : e.y) + e.h * .46 + 10; }
function drawDragon(ctx, e, game, t) {
  const name = e.type.img, im = IMG[name];
  const mouth = window.SPRITES.dragons[name].mouth;
  const w = e.w, h = w * im.height / im.width;
  const lift = hoverOffset(e.anim, e.minion);
  const left = e.x - w * mouth[0], top = e.y + e.h * e.type.mouth - h * mouth[1] + lift;
  ctx.save();
  if (e.spawn > 0) ctx.globalAlpha = Math.max(0, 1 - e.spawn / .45);
  if (e.dying) ctx.globalAlpha = Math.max(0, e.dying / 1.5);
  ctx.drawImage(im, left, top, w, h);
  if (e.flash > 0 && !e.dying) {
    ctx.globalAlpha = Math.min(1, e.flash / .06) * .35;
    ctx.drawImage(sil(name, '#ffffff'), left, top, w, h);
  }
  ctx.restore();
  // La silhouette garde sa pose pendant le balancement de vol.
  if (!e.minion && !e.dying && (e.tell > 0 || e.breath > 0)) {
    const y = e.y + e.h * e.type.mouth + lift, size = e.w * .18 + 10;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .7;
    ctx.drawImage(glow(COL[e.col].glow), e.x - size / 2, y - size / 2, size, size); ctx.restore();
  }
}
function drawTarget(ctx, e, t) {
  const rx = e.w * e.type.hit[0] * .8, ry = e.h * e.type.hit[1] * .8, a = t * 2;
  ctx.save(); ctx.translate(e.x, e.y); ctx.strokeStyle = 'rgba(255,70,70,.85)'; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) { const an = a + i * TAU / 4; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, an - .25, an + .25); ctx.stroke(); }
  ctx.restore();
}
const HERO_H = 88;
const HERO_VIEW = new WeakMap();
function drawHero(ctx, p, game, t, forceY) {
  let view = HERO_VIEW.get(p);
  if (!view) { view = { x: p.x, y: p.y, angle: -Math.PI / 2, distance: 0 }; HERO_VIEW.set(p, view); }
  const dx = p.x - view.x, dy = p.y - view.y;
  const travelled = Math.hypot(dx, dy);
  if (p.moving && travelled > .05) {
    view.angle = Math.atan2(dy, dx);
    view.distance += Math.min(travelled, 24);
  }
  const target = p.target && !p.target.dead && !p.target.dying ? p.target : null;
  const aiming = !p.moving && !!target && game.state === 'fight';
  if (aiming) view.angle = Math.atan2(target.y - (p.y - 34), target.x - p.x);
  view.x = p.x; view.y = p.y;
  const direction = (Math.round(view.angle / (Math.PI / 4)) + 8) % 8;
  let name = aiming ? 'hero_aim_dirs' : 'hero_idle_dirs';
  const h = HERO_H * 256 / 232, w = h * 192 / 256;
  const y = forceY != null ? forceY : p.y;
  if (!p.moving && ['victory', 'loot', 'end'].includes(game.state) && drawHeroFete(ctx, p, t, y)) return;
  let sx = direction % 4 * 192, sy = Math.floor(direction / 4) * 256;
  if (p.moving) {
    name = 'hero_walk_dirs';
    sx = Math.floor(view.distance / 24) % 4 * 192;
    sy = direction * 256;
  }
  ctx.save();
  if (p.inv > 0 && Math.floor(t * 16) % 2 && game.state !== 'dead') ctx.globalAlpha = .35;
  ctx.drawImage(IMG[name], sx, sy, 192, 256, p.x - w / 2, y - h, w, h);
  if (p.flash > 0) { ctx.globalAlpha = .65; ctx.drawImage(sil(name, '#ff3030'), sx, sy, 192, 256, p.x - w / 2, y - h, w, h); }
  ctx.restore();
  if (p.shield > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const bg = ctx.createRadialGradient(p.x - 12, y - 56, 4, p.x, y - 40, 46);
    bg.addColorStop(0, 'rgba(190,250,255,.22)'); bg.addColorStop(.7, 'rgba(110,220,255,.06)'); bg.addColorStop(.92, 'rgba(140,235,255,.28)'); bg.addColorStop(1, 'rgba(140,235,255,0)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(p.x, y - 40, 46, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(230,255,255,.55)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(p.x, y - 40, 38, -2.6 + Math.sin(t) * .2, -1.9 + Math.sin(t) * .2); ctx.stroke(); ctx.restore();
  }
}

function drawArrow(ctx, a) {
  ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.a);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(-42, 0, -12, 0); g.addColorStop(0, 'rgba(255,245,210,0)'); g.addColorStop(1, a.crit ? 'rgba(255,220,80,.8)' : 'rgba(255,248,215,.5)');
  ctx.strokeStyle = g; ctx.lineWidth = a.crit ? 4 : 2; ctx.beginPath(); ctx.moveTo(-42, 0); ctx.lineTo(-12, 0); ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = '#3a210c'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(8, 0); ctx.stroke();
  ctx.strokeStyle = '#b07a3e'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(8, 0); ctx.stroke();
  ctx.fillStyle = a.crit ? '#ffe04a' : '#e6ecf2'; ctx.strokeStyle = '#1b1b22'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(6, -6); ctx.lineTo(6, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8322f'; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-30, -6); ctx.lineTo(-18, 0); ctx.lineTo(-30, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
}
const SHOT_TRAILS = new WeakMap();

function drawFlare(ctx, x, y, angle, size, color, opacity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha *= opacity;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-size, 0);
  ctx.lineTo(-size * .15, -size * .12);
  ctx.lineTo(0, -size * .45);
  ctx.lineTo(size * .15, -size * .12);
  ctx.lineTo(size, 0);
  ctx.lineTo(size * .15, size * .12);
  ctx.lineTo(0, size * .45);
  ctx.lineTo(-size * .15, size * .12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBullet(ctx, b, t) {
  const age = b.t || 0;
  const color = COL[b.col] || COL.fire;
  const originLift = Number.isFinite(b.emitPhase) ? hoverOffset(b.emitPhase, b.smallEmitter) : 0;
  const x = b.x;
  const y = b.y + originLift * Math.max(0, 1 - age / .16);
  const angle = Math.atan2(b.vy, b.vx);
  let trail = SHOT_TRAILS.get(b);
  if (!trail || age < trail.age || Math.hypot(x - trail.x, y - trail.y) > 100) {
    trail = { points: [], age: -1, x, y };
    SHOT_TRAILS.set(b, trail);
  }
  if (age > trail.age) {
    trail.points.push({ x, y });
    if (trail.points.length > 7) trail.points.shift();
    trail.age = age;
    trail.x = x;
    trail.y = y;
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color.glow;
  for (let i = 1; i < trail.points.length; i++) {
    const strength = i / trail.points.length;
    const previous = trail.points[i - 1], current = trail.points[i];
    ctx.globalAlpha = strength * .28;
    ctx.lineWidth = Math.max(1, b.r * .5 * strength);
    ctx.beginPath();
    ctx.moveTo(previous.x, previous.y);
    ctx.lineTo(current.x, current.y);
    ctx.stroke();
  }
  ctx.restore();
  if (b.kind === 'flame') {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle + Math.PI / 2);
    ctx.globalAlpha = Math.max(.4, Math.min(.9, (1 - age / b.life) * 1.8));
    const w = b.r * 1.35, h = b.r * 2.4;
    effect(ctx, 5, Math.floor(age * 12) % 4, -w / 2, -h * .65, w, h);
    ctx.restore(); return;
  }
  const kind = b.col === 'ice' ? (b.kind === 'shard' ? 'shard' : 'snow') : (b.col === 'green' ? 'green' : b.col === 'storm' ? 'storm' : b.col === 'gold' ? 'gold' : 'fire');
  const im = IMG['fx_' + kind], anchor = window.SPRITES.fx[kind].anchor;
  const w = b.r * (kind === 'snow' ? 3.3 : kind === 'shard' ? 4 : 3.8), h = w * im.height / im.width;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = .16;
  const halo = b.r * 3;
  ctx.drawImage(glow(color.glow), x - halo / 2, y - halo / 2, halo, halo);
  ctx.restore();
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.drawImage(im, -w * anchor[0], -h * anchor[1], w, h);
  ctx.restore();
  if (age < .1 && Number.isFinite(b.emitPhase)) {
    drawFlare(ctx, x, y, angle, b.r * (1.4 - age * 8), color.core, 1 - age * 10);
  }
}

function drawHazardGround(ctx, h, t) {
  if (h.kind === 'meteor') {
    const k = h.t / h.warn;
    ctx.fillStyle = `rgba(255,50,30,${.12 + .08 * Math.sin(t * 20)})`; ctx.beginPath(); ctx.arc(h.x, h.y, h.R, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,80,40,.35)'; ctx.beginPath(); ctx.arc(h.x, h.y, h.R * k, 0, TAU); ctx.fill();
    ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 40; ctx.strokeStyle = 'rgba(255,60,40,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(h.x, h.y, h.R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  } else if (h.kind === 'bolt' && !h.fired) {
    const k = h.t / h.warn;
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.a);
    ctx.fillStyle = `rgba(200,90,255,${.10 + .14 * k})`; ctx.fillRect(0, -h.w, 1200, h.w * 2);
    ctx.strokeStyle = `rgba(240,190,255,${.4 + .5 * (Math.floor(t * 14) % 2)})`; ctx.lineWidth = 2; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -t * 120;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1200, 0); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  } else if (h.kind === 'lane') {
    const dx = h.x1 - h.x0, dy = h.y1 - h.y0, L = Math.hypot(dx, dy) + 60, k = Math.min(1, h.t / h.dur);
    ctx.save(); ctx.translate(h.x0, h.y0); ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = `rgba(255,40,40,${.12 + .1 * Math.sin(t * 16)})`; ctx.fillRect(0, -h.w / 2, L, h.w);
    ctx.fillStyle = 'rgba(255,60,60,.28)'; ctx.fillRect(0, -h.w / 2, L * k, h.w);
    ctx.strokeStyle = 'rgba(255,70,60,.9)'; ctx.lineWidth = 3; ctx.strokeRect(0, -h.w / 2, L, h.w);
    ctx.fillStyle = 'rgba(255,200,190,.7)';
    for (let i = 0; i < 5; i++) { const px = ((t * 260 + i * L / 5) % L); ctx.beginPath(); ctx.moveTo(px + 14, 0); ctx.lineTo(px, -12); ctx.lineTo(px + 5, 0); ctx.lineTo(px, 12); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
}
function drawHazardAir(ctx, h, t) {
  if (h.kind === 'meteor') {
    const k = h.t / h.warn, f = 1 - k;
    const x = h.x + f * 160, y = h.y - f * f * 900 - f * 60;
    const previous = Math.min(1, f + .14), span = previous - f;
    const px = h.x + previous * 160, py = h.y - previous * previous * 900 - previous * 60;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const trail = ctx.createLinearGradient(px, py, x, y);
    trail.addColorStop(0, 'rgba(255,100,20,0)');
    trail.addColorStop(1, 'rgba(255,180,50,.65)');
    ctx.strokeStyle = trail; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px - span * 80, py + span * (1800 * previous + 60) / 2, x, y);
    ctx.stroke(); ctx.restore();
    drawBullet(ctx, { x, y, vx: -160, vy: 1800 * f + 60, col: 'fire', kind: 'orb', r: 16 }, t);
  } else if (h.kind === 'bolt' && h.fired) {
    const k = 1 - (h.t - h.warn) / h.dur;
    const pts = []; const ca = Math.cos(h.a), sa = Math.sin(h.a);
    for (let d = 0; d < 1200; d += 38) { const o = d ? (Math.random() - .5) * 26 : 0; pts.push([h.x + ca * d - sa * o, h.y + sa * d + ca * o]); }
    ctx.save(); ctx.lineJoin = 'round';
    const pass = (w, col, a) => { ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.stroke(); };
    ctx.globalCompositeOperation = 'lighter'; pass(30, '#a030ff', .35 * k); pass(12, '#d690ff', .8 * k);
    ctx.globalCompositeOperation = 'source-over'; pass(4, '#ffffff', k);
    ctx.restore();
  }
}
function drawGem(ctx, g, t) {
  const cols = [['#7ff7ff', '#0b8aa8'], ['#d58cff', '#5b1f8a'], ['#8cff9a', '#1d7a2b'], ['#ffe066', '#9a6a00']][g.c];
  const y = g.y - g.z, s = 8;
  drawShadow(ctx, g.x, g.y + 4, 6, .25);
  ctx.save(); ctx.translate(g.x, y); ctx.rotate(Math.sin(t * 5 + g.x) * .3);
  if (IMG.ui_icones && IMG.ui_icones.width) { icone(ctx, ['cyan', 'violet', 'vert', 'gemOr'][g.c], 0, 0, 20); if (Math.sin(t * 7 + g.x) > .92) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.moveTo(4, -9); ctx.lineTo(5.5, -5); ctx.lineTo(9, -4); ctx.lineTo(5.5, -3); ctx.lineTo(4, 1); ctx.lineTo(2.5, -3); ctx.lineTo(-1, -4); ctx.lineTo(2.5, -5); ctx.fill(); } }
  else { ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * .8, 0); ctx.lineTo(0, s); ctx.lineTo(-s * .8, 0); ctx.closePath(); ctx.fillStyle = cols[0]; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = cols[1]; ctx.stroke(); }
  ctx.restore();
}
function drawParts(ctx, parts, add) {
  for (const q of parts) {
    if (!!q.add !== add) continue;
    const k = clamp(q.life / q.max, 0, 1);
    if (q.kind === 'spark') {
      ctx.strokeStyle = q.col; ctx.globalAlpha = Math.min(1, k * 1.5); ctx.lineWidth = Math.max(.6, q.size * k * .6); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * .035, q.y - q.vy * .035); ctx.stroke();
    } else if (q.kind === 'smoke') {
      ctx.globalAlpha = k * (q.size < 8 ? .22 : .4); ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (1.6 - k * .6), 0, TAU); ctx.fill();
    } else if (q.kind === 'ring') {
      const rr = q.size * ease.out(1 - k) + 4, ep = Math.max(3, q.w * 1.6 * k + 3);
      const gr = ctx.createRadialGradient(q.x, q.y, Math.max(0, rr - ep), q.x, q.y, rr + ep);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, q.col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = k * .7; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(q.x, q.y, rr + ep, 0, TAU); ctx.fill();
    } else if (q.kind === 'flash') {
      drawFlare(ctx, q.x, q.y, (q.x + q.y) * .01, q.size * (.35 + k * .4), q.col, k);
    }
  }
  ctx.globalAlpha = 1; ctx.lineCap = 'butt';
}

// ------------------------------------------------------------------ ambiance
function updAmbient(dt, wi, t) {
  const rate = wi === 1 ? 7 : wi === 2 ? 3 : 3;
  if (Math.random() < rate * dt) {
    if (wi === 1) ambient.push({ x: Math.random() < .5 ? Math.random() * 60 : W - Math.random() * 60, y: -10, vx: (Math.random() - .5) * 8, vy: 35 + Math.random() * 30, s: 1 + Math.random() * 1.2, life: 20, wi });
    else if (wi === 2) ambient.push({ x: Math.random() < .5 ? Math.random() * A.l : A.r + Math.random() * (W - A.r), y: H + 10, vx: (Math.random() - .5) * 20, vy: -40 - Math.random() * 50, s: 1 + Math.random() * 1.2, life: 12, wi });
    else ambient.push({ x: Math.random() * W, y: 200 + Math.random() * 700, vx: (Math.random() - .5) * 8, vy: -4 - Math.random() * 6, s: 1 + Math.random() * 1.5, life: 6, wi });
  }
  for (const a of ambient) { a.x += (a.vx + Math.sin(t + a.y * .02) * 10) * dt; a.y += a.vy * dt; a.life -= dt; }
  for (let i = ambient.length - 1; i >= 0; i--) if (ambient[i].life <= 0 || ambient[i].wi !== wi || ambient[i].y > H + 20 || ambient[i].y < -20) ambient.splice(i, 1);
}
function drawAmbient(ctx) {
  for (const a of ambient) {
    if (a.wi === 1 && a.x > A.l - 12 && a.x < A.r + 12) continue;
    const k = Math.min(1, a.life);
    if (a.wi === 2) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .45 * k; ctx.drawImage(glow('#ff7a1a'), a.x - a.s * 4, a.y - a.s * 4, a.s * 8, a.s * 8); ctx.globalCompositeOperation = 'source-over'; }
    else { ctx.globalAlpha = (a.wi === 1 ? .4 : .2) * k; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(a.x, a.y, a.s, 0, TAU); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ HUD
function drawHUD(ctx, game, t) {
  const p = game.player;
  // bandeau du haut
  const g = ctx.createLinearGradient(0, 0, 0, 110); g.addColorStop(0, 'rgba(8,6,14,.75)'); g.addColorStop(1, 'rgba(8,6,14,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 110);
  enTitre(() => txt(ctx, tr('room', { n: game.levelIdx + 1, m: LEVELS.length }), 18, 21, 17, '#ffe7a6', 'left'));
  ecoute(6, 2, 170, 40, sur(tr('room', { n: game.levelIdx + 1, m: LEVELS.length })));
  // gemmes : l'icône sautille quand on en ramasse une
  { const pop = R.gemPop > 0 ? 1 + R.gemPop * .5 : 1; R.gemPop = Math.max(0, (R.gemPop || 0) - .05);
    if (R.lastGems !== undefined && game.gems > R.lastGems) R.gemPop = 1; R.lastGems = game.gems;
    icone(ctx, 'cyan', 376, 20, 26 * pop); enTitre(() => txt(ctx, String(game.gems), 392, 22, 20, '#ffffff', 'left')); }
  // boss
  const bosses = game.enemies.filter(e => e.boss);
  if (bosses.length && game.state !== 'title') {
    const n = bosses.length, gap = 24, bw = n === 1 ? 400 : (W - 60 - gap) / 2;
    bosses.forEach((e, i) => {
      const x = n === 1 ? (W - bw) / 2 : 30 + i * (bw + gap), y = 58, bh = 15;
      const L = LEVELS[game.levelIdx].bosses[i];
      const name = n === 1 ? tr('lv' + game.levelIdx) : tr(L.t === 'vert' ? (i ? 'boss.vert2' : 'boss.vert1') : 'boss.' + L.t);
      enTitre(() => txt(ctx, name.toUpperCase(), x + bw / 2, y - 16, n === 1 ? 20 : 16, '#ffffff'));
      const k = Math.max(0, e.hp / e.maxHp), kl = Math.max(0, e.lag / e.maxHp);
      if (barreBoss(ctx, x, y, bw, bh, k, kl, !!game.level.king)) { ctx.fillStyle = 'rgba(0,0,0,.55)'; for (const ph of (e.phases || []).slice(1)) ctx.fillRect(x + bw * ph.at - 1.5, y, 3, bh); return; }
      rrect(ctx, x - 3, y - 3, bw + 6, bh + 6, 8); ctx.fillStyle = '#12080f'; ctx.fill();
      if (kl > 0) { rrect(ctx, x, y, bw * kl, bh, 5); ctx.fillStyle = '#ffffff'; ctx.fill(); }
      if (k > 0) {
        rrect(ctx, x, y, Math.max(8, bw * k), bh, 5);
        const gg = ctx.createLinearGradient(0, y, 0, y + bh);
        if (game.level.king) { gg.addColorStop(0, '#ffe169'); gg.addColorStop(1, '#d1720b'); } else { gg.addColorStop(0, '#ff7a63'); gg.addColorStop(1, '#c4142c'); }
        ctx.fillStyle = gg; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x + 4, y + 2, Math.max(0, bw * k - 8), 3);
      }
      ctx.fillStyle = 'rgba(0,0,0,.7)';
      for (const ph of (e.phases || []).slice(1)) ctx.fillRect(x + bw * ph.at - 1.5, y - 2, 3, bh + 4);
    });
  }
  // cœurs
  const hs = Math.min(32, 330 / Math.max(1, p.maxHp + p.bonus + p.shieldMax * .9));
  for (let i = 0; i < p.maxHp; i++) {
    const full = i < p.hp, x = 30 + i * hs, y = 98;
    const s = 26 * (full && game.hurtFlash > 0 && i === p.hp ? 1.2 : 1);
    if (IMG.ui_icones && IMG.ui_icones.width) icone(ctx, full ? 'coeur' : 'vide', x, y, s * 1.12);
    else { heart(ctx, x, y, s, full ? '#ff3b55' : 'rgba(40,20,30,.85)'); }
  }
  for (let i = 0; i < p.bonus; i++) {
    const x = 30 + (p.maxHp + i) * hs, y = 98;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .45 + .2 * Math.sin(t * 5 + i); ctx.drawImage(glow('#ffc21a'), x - 22, y - 22, 44, 44); ctx.restore();
    icone(ctx, 'or', x, y, 29);
  }
  for (let i = 0; i < p.shieldMax; i++) {
    const x = 30 + (p.maxHp + p.bonus) * hs + 6 + i * 28, y = 98, on = i < p.shield;
    icone(ctx, on ? 'bouclier' : 'boucVide', x, y, 26);
  }
  // pouvoirs
  let ux = W - 18;
  for (const u of UPS.slice().reverse()) {
    const n = game.ups[u.id]; if (!n) continue;
    if (n > 1) { enTitre(() => txt(ctx, 'x' + n, ux, 106, 13, '#ffe7a6', 'right')); ux -= 18; }
    iconePouvoir(ctx, u.id, ux - 12, 98, 28); ux -= 30;
  }
  // bouton son
  if (['intro', 'fight', 'walk', 'open', 'upgrade', 'victory', 'loot'].includes(game.state)) {
    R.buttons.push({ x: W - 94, y: 0, w: 46, h: 40, action: 'pause' });
    ctx.fillStyle = '#ffe7a6'; ctx.fillRect(W - 78, 12, 5, 18); ctx.fillRect(W - 68, 12, 5, 18);
  }
  speaker(ctx);
}
function speaker(ctx) {
  R.buttons.push({ x: W - 46, y: 0, w: 46, h: 40, action: 'mute' });
  // barré quand la musique et les bruitages sont coupés (la forme le dit, pas seulement la couleur)
  const v = R.vol || { music: 1, sfx: 1 }, on = R.son || { musique: true, bruitages: true }, off = !on.musique && !on.bruitages;
  ctx.save(); ctx.translate(W - 22, 21); ctx.fillStyle = '#ffe7a6'; ctx.strokeStyle = '#ffe7a6'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-4, -4); ctx.lineTo(2, -10); ctx.lineTo(2, 10); ctx.lineTo(-4, 4); ctx.lineTo(-9, 4); ctx.closePath(); ctx.fill();
  if (off) { ctx.beginPath(); ctx.moveTo(6, -6); ctx.lineTo(14, 6); ctx.moveTo(14, -6); ctx.lineTo(6, 6); ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(3, 0, 7, -.8, .8); ctx.stroke(); if (Math.max(on.musique ? v.music : 0, on.bruitages ? v.sfx : 0) > .5) { ctx.beginPath(); ctx.arc(3, 0, 12, -.8, .8); ctx.stroke(); } }
  ctx.restore();
}
// Le petit dessin de chaque réglage (note, éclat, bulle) ; coupé : barré d'un trait (forme + couleur).
function iconeSon(ctx, k, x, y, on) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, 24, 0, TAU); ctx.fillStyle = on ? '#ffbf2a' : 'rgba(0,0,0,.5)'; ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = on ? '#2a1206' : 'rgba(255,231,166,.55)'; ctx.stroke();
  const c = on ? '#2a1206' : 'rgba(255,231,166,.7)'; ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (k === 'music') {
    ctx.beginPath(); ctx.ellipse(x - 5, y + 8, 6, 4.5, -.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y + 7); ctx.lineTo(x, y - 12); ctx.quadraticCurveTo(x + 6, y - 6, x + 11, y - 5); ctx.stroke();
  } else if (k === 'sfx') {
    ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16, r = i % 2 ? 6 : 13; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fill();
  } else {
    rrect(ctx, x - 13, y - 11, 26, 17, 6); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 6, y + 5); ctx.lineTo(x - 9, y + 12); ctx.lineTo(x + 1, y + 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = on ? '#ffbf2a' : 'rgba(40,30,50,1)'; for (const dx of [-6, 0, 6]) { ctx.beginPath(); ctx.arc(x + dx, y - 2.5, 2, 0, TAU); ctx.fill(); }
  }
  if (!on) { // le trait qui barre : clair, cerné de sombre
    ctx.lineCap = 'round'; ctx.strokeStyle = '#140a20'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x - 15, y + 15); ctx.lineTo(x + 15, y - 15); ctx.stroke();
    ctx.strokeStyle = '#ff8a7a'; ctx.lineWidth = 4.5; ctx.stroke();
  }
  ctx.restore();
}
function drawSound(ctx, t) {
  R.buttons = [];
  ctx.fillStyle = 'rgba(6,4,14,.75)'; ctx.fillRect(0, 0, W, H);
  // Le panneau peint de la fête de victoire, assez grand pour les trois réglages du son de Ludiworld.
  const cx = W / 2, top = 280, w = 440, h = 440;
  if (IMG.ui_panneau && IMG.ui_panneau.width) panneau(ctx, cx, top + h / 2, 560);
  else {
    rrect(ctx, cx - w / 2, top, w, h, 22);
    const g = ctx.createLinearGradient(0, top, 0, top + h); g.addColorStop(0, '#29324a'); g.addColorStop(1, '#151b2c');
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#c7a66b'; ctx.stroke();
  }
  titre(ctx, tr('sound'), cx, top + 52, 36);
  // Chaque ligne : un rond qui allume ou coupe (pour tout Ludiworld), et pour la musique et les bruitages une réglette de niveau.
  const v = R.vol || { music: 1, sfx: 1 }, on = R.son || { musique: true, bruitages: true, voix: true };
  [['music', 'musique', tr('music'), top + 135], ['sfx', 'bruitages', tr('sfx'), top + 212], ['voice', 'voix', tr('voice'), top + 285]].forEach(([k, ch, label, y]) => {
    const ix = cx - 175, sx = cx - 120, sw = 290, actif = !!on[ch];
    iconeSon(ctx, k, ix, y - 8, actif);
    R.buttons.push({ x: ix - 32, y: y - 40, w: 64, h: 64, action: 'son:' + ch });
    if (k === 'voice') {
      enTitre(() => txt(ctx, label, sx, y - 8, 22, '#ffffff', 'left', '#140a20', 5));
      txt(ctx, actif ? tr('sonOui') : tr('sonNon'), sx + sw, y - 8, 20, actif ? '#ffe7a6' : '#ffb0a6', 'right', '#140a20', 5);
      R.buttons.push({ x: sx - 10, y: y - 40, w: sw + 20, h: 64, action: 'son:' + ch });
      return;
    }
    const val = actif ? v[k] : 0;
    enTitre(() => txt(ctx, label, sx, y - 30, 22, '#ffffff', 'left', '#140a20', 5));
    txt(ctx, actif ? Math.round(val * 100) + ' %' : tr('sonNon'), sx + sw, y - 30, 20, actif ? '#ffe7a6' : '#ffb0a6', 'right', '#140a20', 5);
    rrect(ctx, sx, y - 7, sw, 14, 7); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
    if (val > 0) { rrect(ctx, sx, y - 7, Math.max(14, sw * val), 14, 7); ctx.fillStyle = '#ffbf2a'; ctx.fill(); }
    ctx.beginPath(); ctx.arc(sx + sw * val, y, 17, 0, TAU); ctx.fillStyle = '#fff6dc'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#2a1206'; ctx.stroke();
    R.buttons.push({ x: sx - 18, y: y - 32, w: sw + 42, h: 64, action: 'slider', kind: k, sx, sw });
  });
  button(ctx, tr('ok'), cx, top + 360, 180, 60, 'soundClose', '#ffbf2a', t);
}

function drawBanner(ctx, b) {
  const t = b.t, ins = ease.out(clamp(t / .35, 0, 1)), outs = ease.inOut(clamp((t - 2.1) / .35, 0, 1));
  const ox = (1 - ins) * -W + outs * W;
  if (ins <= 0 || outs >= 1) return;
  ctx.save(); ctx.translate(ox, 0);
  const y = 470, im = b.king && IMG.fete_banniere_roi && IMG.fete_banniere_roi.width ? IMG.fete_banniere_roi : IMG.fete_banniere;
  const g = ctx.createLinearGradient(0, y - 120, 0, y + 120); g.addColorStop(0, 'rgba(10,4,14,0)'); g.addColorStop(.5, 'rgba(10,4,14,.45)'); g.addColorStop(1, 'rgba(10,4,14,0)');
  ctx.fillStyle = g; ctx.fillRect(0, y - 120, W, 240);
  enTitre(() => txt(ctx, b.king ? tr('finalBattle') : tr('roomN', { n: b.idx + 1 }), W / 2, y - 128, 22, b.king ? '#ffb09a' : '#ffe7a6'));
  if (im && im.width) { const bw = 500, bh = bw * im.height / im.width; ctx.drawImage(im, W / 2 - bw / 2, y - bh * .5, bw, bh); }
  const bn = tr('lv' + b.idx), bs = tr('lv' + b.idx + '.sub');
  titre(ctx, bn.toUpperCase(), W / 2, y + 10, 40, 320, b.king ? 'feu' : 'or');
  txt(ctx, bs, W / 2, y + 86, 19, '#ffe9cc', 'center', '#1a0a14');
  ctx.restore();
  if (Math.abs(ox) < W / 3) ecoute(0, y - 150, W, 260, (b.king ? tr('finalBattle') : tr('roomN', { n: b.idx + 1 })) + '. ' + bn + ', ' + bs);
}
function wrapText(ctx, s, x, y, maxW, size, col) {
  ctx.font = size + 'px ' + FONT; const words = s.split(' '); const lines = []; let cur = '';
  for (const w of words) { const test = cur ? cur + ' ' + w : w; if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
  lines.push(cur);
  lines.forEach((l, i) => txt(ctx, l, x, y + i * size * 1.15, size, col, 'center', '#140a20', 4));
}
function drawCards(ctx, game, t) {
  const c = game.cards; if (!c) return;
  const T = game.stateT, fade = clamp(T / .3, 0, 1) * (c.picked != null ? 1 - clamp((c.pt - .5) / .4, 0, 1) : 1);
  ctx.fillStyle = `rgba(6,4,14,${.68 * fade})`; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = fade;
  titre(ctx, tr('choosePower'), W / 2, 270, 40);
  ctx.globalAlpha = 1;
  ecoute(0, 235, W, 70, tr('choosePower'));
  const cw = 152, ch = 230;
  c.list.forEach((u, i) => {
    const cx = 100 + i * 170, cy = 470;
    let s = ease.back(clamp((T - .15 - i * .1) / .4, 0, 1)), a = 1, dy = 0;
    if (c.picked != null) { if (c.picked === i) { s *= 1 + .15 * Math.sin(Math.min(1, c.pt / .3) * Math.PI / 2); a = 1 - clamp((c.pt - .5) / .4, 0, 1); } else { a = 1 - clamp(c.pt / .25, 0, 1); dy = c.pt * 300; } }
    if (s <= 0 || a <= 0) return;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy + dy); ctx.scale(s, s);
    if (c.picked === i) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glow('#ffd34a'), -150, -170, 300, 340); ctx.restore(); }
    rrect(ctx, -cw / 2 + 4, -ch / 2 + 10, cw - 8, ch - 4, 14); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
    if (IMG.ui_carte && IMG.ui_carte.width) ctx.drawImage(IMG.ui_carte, -cw / 2, -ch / 2, cw, ch);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35; ctx.drawImage(glow('#7fb6ff'), -55, -ch / 2 + 8, 110, 110); ctx.restore();
    iconePouvoir(ctx, u.id, 0, -ch / 2 + 64 + Math.sin(t * 3 + i) * 3, 76);
    enTitre(() => wrapText(ctx, tr('up.' + u.id).toUpperCase(), 0, -2 + 14, cw - 22, 18, '#ffe7a6'));
    wrapText(ctx, tr('up.' + u.id + '.d'), 0, 62, cw - 26, 14, '#e6ecff');
    const lv = game.ups[u.id] || 0;
    for (let k = 0; k < u.max; k++) { ctx.beginPath(); ctx.arc((k - (u.max - 1) / 2) * 14, ch / 2 - 20, 4.5, 0, TAU); ctx.fillStyle = k < lv ? '#ffcf4a' : 'rgba(255,255,255,.2)'; ctx.fill(); }
    ctx.restore();
    if (c.picked == null && s > .9) {
      // le haut-parleur lit le pouvoir sans le choisir ; le reste de la carte le choisit
      const hx = cx + cw / 2 - 18, hy = cy - ch / 2 + 18;
      hautParleur(ctx, hx, hy, 17);
      R.buttons.push({ x: hx - 26, y: hy - 26, w: 52, h: 52, action: 'ecoute' + i });
      R.buttons.push({ x: cx - cw / 2, y: cy - ch / 2, w: cw, h: ch, action: 'card' + i });
    }
  });
}

// ------------------------------------------------------------------ écrans
function drawTitle(ctx, game, t, saved) {
  drawRoom(ctx, game, 2, 0, 0, t, 9);
  drawAmbient(ctx);
  ctx.fillStyle = 'rgba(8,4,16,.45)'; ctx.fillRect(0, 0, W, H);
  // dragon roi
  const im = IMG.dragon_roi, dw = 430, dh = dw * im.height / im.width;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .55; ctx.drawImage(glow('#ff5a10'), W / 2 - 260, 400 - 230, 520, 460); ctx.restore();
  const lift = hoverOffset(t);
  drawShadow(ctx, W / 2, 590, 130 * (1 - lift / 240), .26 + lift / 300);
  ctx.drawImage(im, W / 2 - dw / 2, 365 - dh / 2 + lift, dw, dh);
  // titre
  const s = 1 + Math.sin(t * 2) * .02;
  ctx.save(); ctx.translate(W / 2, 120); ctx.scale(s, s); ctx.rotate(-.03);
  titre(ctx, tr('title1'), 0, -30, 62);
  titre(ctx, tr('title2'), 0, 34, 52, W - 40, 'feu');
  ctx.restore();
  ecoute(60, 50, W - 120, 130, tr('title1') + ' ' + tr('title2'));
  // héros
  const hi = IMG.hero, hh = 150, hw = hh * hi.width / hi.height;
  drawShadow(ctx, 98, 914, 25, .35);
  ctx.drawImage(hi, 98 - hw / 2, 912 - hh, hw, hh);
  [['fr', 14], ['en', 72]].forEach(([code, x]) => {
    flag(ctx, code, x, 10, 46, 31, I18N.lang === code);
    R.buttons.push({ x: x - 6, y: 0, w: 58, h: 50, action: 'lang:' + code });
  });
  // Où en est le joueur : « FINI » dès qu'un mode a été gagné, puis « COMPLET n/3 » (facile, moyen, difficile).
  { const gagnes = ['facile', 'moyen', 'difficile'].filter(m => (R.victoires || {})[m]).length;
    if (gagnes) {
      const labels = [tr('fini'), tr('complet', { n: gagnes })], ws = [160, 200], gap = 14, x0 = 340 - (ws[0] + ws[1] + gap) / 2, y = 228;
      labels.forEach((lb, i) => {
        const x = x0 + (i ? ws[0] + gap : 0);
        rrect(ctx, x, y - 24, ws[i], 48, 14); ctx.fillStyle = i ? '#ffe7a6' : '#2a1206'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#2a1206'; ctx.stroke();
        if (!i) { ctx.save(); ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x + 16, y); ctx.lineTo(x + 26, y + 10); ctx.lineTo(x + 44, y - 10); ctx.stroke(); ctx.restore(); }
        txt(ctx, lb, x + (i ? ws[i] / 2 : 100), y + 2, i ? 21 : 22, i ? '#2a1206' : '#ffd84a', 'center');
        ecoute(x, y - 24, ws[i], 48, sur(lb));
      });
    } }
  // une partie arrêtée en route (ADR-004) : « Reprendre » en grand, « Nouvelle partie » en petit
  const sv = R.savedRun && R.savedRun();
  let ym = 765;
  if (R.finTemps) { const l = tr('timeUp'); txt(ctx, l, 340, 680, 24, '#ffe7a6', 'center', '#140a20', 5); ecoute(40, 650, W - 80, 60, l); }
  else if (sv) {
    button(ctx, tr('resume'), 325, 630, 280, 78, 'continue', '#ffbf2a', t);
    const l = tr('savedAt', { n: sv.level + 1, m: LEVELS.length }) + ' · ' + tr('mode.' + sv.mode);
    txt(ctx, l, 325, 690, 17, '#ffe7a6', 'center', '#140a20', 4); ecoute(60, 675, W - 120, 32, sur(l).replace(' · ', ', '));
    button(ctx, tr('newRun'), 325, 742, 240, 52, 'new', '#4fb0ff', t + 1, true);
    ym = 812;
  } else button(ctx, tr('play'), 325, 680, 280, 78, 'new', '#ffbf2a', t);
  // choix de la difficulté
  { const modes = [['facile', tr('mode.facile')], ['moyen', tr('mode.moyen')], ['difficile', tr('mode.difficile')]], y = ym, bw = 118, gap = 8, x0 = 340 - (bw * 3 + gap * 2) / 2;
    modes.forEach(([id, label], i) => {
      const on = game.mode === id, x = x0 + i * (bw + gap);
      rrect(ctx, x, y - 19, bw, 38, 12); ctx.fillStyle = on ? '#ffbf2a' : 'rgba(10,6,20,.75)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = on ? '#2a1206' : 'rgba(255,231,166,.6)'; ctx.stroke();
      txt(ctx, label, x + bw / 2, y + 2, 17, on ? '#2a1206' : '#ffe7a6', 'center', on ? null : '#140a20', 4);
      if ((R.victoires || {})[id]) { // mode gagné : une coche dans un rond doré (forme + couleur)
        ctx.save(); ctx.beginPath(); ctx.arc(x + bw - 6, y - 17, 13, 0, TAU); ctx.fillStyle = '#ffd84a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#2a1206'; ctx.stroke();
        ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x + bw - 12, y - 17); ctx.lineTo(x + bw - 7, y - 12); ctx.lineTo(x + bw - 0, y - 22); ctx.stroke(); ctx.restore();
      }
      R.buttons.push({ x, y: y - 22, w: bw, h: 44, action: 'mode:' + id });
    });
    const d = tr('mode.' + game.mode + '.d');
    txt(ctx, d, 340, y + 34, 14, '#e8dcff', 'center', '#140a20', 4);
    ecoute(20, y + 20, W - 40, 30, tr('mode.' + game.mode) + '. ' + d); }
  const ins = R.installMode && R.installMode();
  if (ins === 'prompt' && !sv) button(ctx, tr('install'), 340, 850, 250, 44, 'install', '#5fd38a', t + 2, true);
  else if (ins === 'ios' && !sv) { const y = 840; txt(ctx, tr('iosInstall1'), 340, y, 16, '#ffe7a6', 'center', '#140a20', 4); txt(ctx, tr('iosInstall2'), 340, y + 22, 16, '#ffe7a6', 'center', '#140a20', 4); }
}
function flag(ctx, code, x, y, w, h, on) {
  ctx.save();
  rrect(ctx, x - 3, y - 3, w + 6, h + 6, 8); ctx.fillStyle = on ? '#ffbf2a' : 'rgba(10,6,20,.6)'; ctx.fill();
  rrect(ctx, x, y, w, h, 5); ctx.clip();
  if (code === 'fr') {
    ctx.fillStyle = '#1f3c9c'; ctx.fillRect(x, y, w / 3, h); ctx.fillStyle = '#ffffff'; ctx.fillRect(x + w / 3, y, w / 3, h); ctx.fillStyle = '#e1262d'; ctx.fillRect(x + 2 * w / 3, y, w / 3, h);
  } else {
    ctx.fillStyle = '#16307a'; ctx.fillRect(x, y, w, h);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = h * .24; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke();
    ctx.strokeStyle = '#d4202f'; ctx.lineWidth = h * .09; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + w / 2 - h * .2, y, h * .4, h); ctx.fillRect(x, y + h * .3, w, h * .4);
    ctx.fillStyle = '#d4202f'; ctx.fillRect(x + w / 2 - h * .12, y, h * .24, h); ctx.fillRect(x, y + h * .38, w, h * .24);
  }
  ctx.restore();
  if (!on) { ctx.fillStyle = 'rgba(10,6,20,.45)'; rrect(ctx, x, y, w, h, 5); ctx.fill(); }
}
function drawDead(ctx, game, t) {
  const k = clamp((game.stateT - .8) / .4, 0, 1); if (k <= 0) return;
  ctx.fillStyle = `rgba(30,6,18,${.72 * k})`; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = k;
  const ko = IMG.ui_ko;
  if (ko && ko.width) {
    const pose = game.stateT > 2.6 ? 1 : 0, h = 220, w = h, x = W / 2, y = 330, s = ease.back(clamp((game.stateT - .8) / .5, 0, 1));
    drawShadow(ctx, x, y + h * .42, 80, .35);
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.drawImage(ko, pose * 320, 0, 320, 320, -w / 2, -h / 2, w, h); ctx.restore();
    if (!pose) for (let i = 0; i < 3; i++) { const an = t * 3 + i * TAU / 3, sx = x - 18 + Math.cos(an) * 46, sy = y - 92 + Math.sin(an) * 12; ctx.save(); ctx.translate(sx, sy); ctx.scale(.9 + .3 * Math.sin(an), .9 + .3 * Math.sin(an)); ctx.fillStyle = '#ffd84a'; ctx.strokeStyle = '#7a4a06'; ctx.lineWidth = 2; ctx.beginPath(); for (let j = 0; j < 10; j++) { const r = j % 2 ? 4 : 10, a = j * TAU / 10 - TAU / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
  }
  titre(ctx, tr('gameOver'), W / 2, 485, 64, W - 60, 'rouge');
  enTitre(() => txt(ctx, tr('roomReached', { n: game.levelIdx + 1, m: LEVELS.length }), W / 2, 545, 24, '#ffe0e0'));
  icone(ctx, 'cyan', W / 2 - 52, 582, 24); enTitre(() => txt(ctx, String(game.gems), W / 2 - 34, 584, 22, '#9ff4ff', 'left'));
  txt(ctx, tr('restartAll'), W / 2, 618, 16, '#ffd0d0');
  ctx.globalAlpha = 1;
  ecoute(0, 440, W, 195, [tr('gameOver'), sur(tr('roomReached', { n: game.levelIdx + 1, m: LEVELS.length })), tr('restartAll')].join('. '));
  // le temps de jeu est fini (ADR-007) : plus de « Rejouer », la fin est une vraie fin
  if (k >= 1 && R.finTemps) { txt(ctx, tr('timeUp'), W / 2, 720, 24, '#ffe7a6', 'center', '#140a20', 5); ecoute(40, 690, W - 80, 60, tr('timeUp')); }
  else if (k >= 1) { button(ctx, tr('playAgain'), W / 2, 700, 270, 78, 'new', '#ffbf2a', t); button(ctx, tr('menu'), W / 2, 795, 200, 58, 'menu', '#4fb0ff', t + 1, true); }
}
function drawEnd(ctx, game, t, dt) {
  const k = clamp(game.stateT / .6, 0, 1);
  ctx.fillStyle = `rgba(10,6,24,${.7 * k})`; ctx.fillRect(0, 0, W, H);
  if (Math.random() < dt * 40) R.confetti.push({ x: Math.random() * W, y: -10, vx: (Math.random() - .5) * 60, vy: 120 + Math.random() * 120, r: Math.random() * TAU, vr: (Math.random() - .5) * 8, c: ['#ffd34a', '#ff5a7a', '#5ad1ff', '#8cff8a', '#d58cff'][Math.floor(Math.random() * 5)] });
  for (const c of R.confetti) { c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt; ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-5, -3, 10, 6); ctx.restore(); }
  R.confetti = R.confetti.filter(c => c.y < H + 20);
  ctx.globalAlpha = k;
  const s = ease.back(clamp(game.stateT / .7, 0, 1));
  rayons(ctx, W / 2, 280, t, game.stateT, 1.15);
  etincelles(ctx, W / 2, 280, t, game.stateT, 250, 150, 20);
  { const im = IMG.fete_banniere, bw = 520 * s, bh = bw * im.height / im.width;
    ctx.drawImage(im, W / 2 - bw / 2, 280 - bh * .5, bw, bh);
    ctx.save(); ctx.translate(W / 2, 290); ctx.scale(s, s); titre(ctx, tr('bravo'), 0, 0, 62, 340); ctx.restore(); }
  // le héros, en grand, saute de joie sous le bouton
  if (IMG.fete_heros) { const pose = [0, 1, 2, 1][Math.floor(t * 3) % 4], saut = pose === 1 ? 0 : Math.abs(Math.sin(t * 3 * Math.PI)) * 18, h = 230, w = h * 192 / 256; ctx.drawImage(IMG.fete_heros, pose * 192, 0, 192, 256, W / 2 - w / 2, 935 - h - saut, w, h); }
  ctx.globalAlpha = 1;
  ecoute(0, 200, W, 170, tr('bravo'));
  if (game.stateT > 1.2 && R.finTemps) { txt(ctx, tr('timeUp'), W / 2, 660, 24, '#ffe7a6', 'center', '#140a20', 5); ecoute(40, 630, W - 80, 60, tr('timeUp')); }
  else if (game.stateT > 1.2) button(ctx, tr('playAgain'), W / 2, 660, 260, 78, 'new', '#ffbf2a', t);
}

// ------------------------------------------------------------------ rendu principal
R.draw = function (ctx, game, dt, joy) {
  const t = game.t;
  R.buttons = []; R.ecoute = [];
  const st = game.state;
  const wi = st === 'title' ? 0 : game.level.world;
  updAmbient(dt, st === 'transition' && game.trans.t > game.trans.dur / 2 && game.levelIdx + 1 < LEVELS.length ? LEVELS[game.levelIdx + 1].world : wi, t);
  if (st === 'title') { drawTitle(ctx, game, t); speaker(ctx); if (R.soundPanel) drawSound(ctx, t); return; }

  ctx.save();
  if (game.shakeAmt > 0) ctx.translate((Math.random() - .5) * game.shakeAmt, (Math.random() - .5) * game.shakeAmt);
  let cam = 0;
  if (st === 'transition') {
    const tr = game.trans, k = ease.inOut(clamp(tr.t / tr.dur, 0, 1)); cam = k * H;
    const nwi = LEVELS[Math.min(LEVELS.length - 1, game.levelIdx + 1)].world;
    drawRoom(ctx, game, nwi, cam - H, 0, t, Math.min(9, game.levelIdx + 1));
    drawRoom(ctx, game, wi, cam, 1, t);
    drawAmbient(ctx);
    const p = game.player, py = lerp(DOOR.y - 20, 800, k);
    drawShadow(ctx, p.x, py + 2, 20);
    drawHero(ctx, p, game, t, py);
    ctx.restore();
    ctx.drawImage(VIGNETTE, 0, 0);
    return;
  }
  drawRoom(ctx, game, wi, 0, game.door, t);
  // décalques
  for (const d of game.decals) { const a = .5 * Math.min(1, (6 - d.t) / 2); const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r); g.addColorStop(0, `rgba(15,8,8,${a})`); g.addColorStop(1, 'rgba(15,8,8,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * .6, 0, 0, TAU); ctx.fill(); }
  for (const h of game.hazards) drawHazardGround(ctx, h, t);
  // ombres
  const p = game.player;
  for (const e of game.enemies) if (!e.dead) {
    const ground = e.minion ? e.y + e.h * .7 : dragonGround(e, game);
    const entering = st === 'intro' ? clamp((e.y + e.h) / (e.baseY + e.h), .2, 1) : 1;
    const lift = hoverOffset(e.anim, e.minion);
    drawShadow(ctx, e.x, ground, e.w * .27 * entering * (1 - lift / 220), (.24 + lift / 300) * entering);
  }
  drawShadow(ctx, p.x, p.y + 1, 16, .35);
  for (const k of game.pickups) drawShadow(ctx, k.x, k.land + 6, 12, .25);
  // cible
  if (st === 'fight' && p.target && !p.moving) drawTarget(ctx, p.target, t);
  for (const g of game.gemsArr) drawGem(ctx, g, t);
  for (const k of game.pickups) {
    const y = k.y - 8 + Math.sin(t * 4 + k.t) * 4, pop = ease.back(clamp(k.t / .35, 0, 1));
    drawShadow(ctx, k.x, k.y + 10, 11 * pop, .25);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .28 + .1 * Math.sin(t * 6 + k.t); ctx.drawImage(glow('#ff6b8a'), k.x - 22, y - 22, 44, 44); ctx.restore();
    if (IMG.ui_icones && IMG.ui_icones.width) { ctx.save(); ctx.translate(k.x, y); ctx.scale(pop * (1 + .06 * Math.sin(t * 8)), pop); icone(ctx, 'coeur', 0, 0, 32); ctx.restore(); } else heart(ctx, k.x, y, 26, '#ff3b55');
    etincelles(ctx, k.x, y, t, k.t, 22, 18, 3);
  }
  // entités triées par profondeur
  const ents = game.enemies.filter(e => !e.dead).map(e => ({ y: e.minion ? e.y + e.h * .5 : dragonGround(e, game) - 30, f: () => drawDragon(ctx, e, game, t) }));
  if (st !== 'dead' || game.stateT < .3) ents.push({ y: p.y, f: () => drawHero(ctx, p, game, t) });
  ents.sort((a, b) => a.y - b.y).forEach(o => o.f());
  for (const a of game.arrows) drawArrow(ctx, a);
  drawParts(ctx, game.parts, false);
  for (const b of game.bullets) drawBullet(ctx, b, t);
  for (const h of game.hazards) drawHazardAir(ctx, h, t);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawParts(ctx, game.parts, true); ctx.restore();
  drawAmbient(ctx);
  // nombres
  for (const tx of game.texts) {
    const k = tx.t, s = k < .12 ? .6 + k / .12 * .6 : 1.2 - Math.min(.2, (k - .12));
    ctx.globalAlpha = k > .6 ? 1 - (k - .6) / .3 : 1;
    ctx.save(); ctx.translate(tx.x, tx.y); ctx.scale(s, s);
    const coeur = tx.str.includes('❤'), mot = coeur ? tx.str.replace('❤', '').trim() : tx.str;
    ctx.font = tx.size + 'px ' + FONT_TITRE; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const dx = coeur ? -tx.size * .45 : 0;
    ctx.lineWidth = Math.max(4, tx.size * .22); ctx.strokeStyle = '#1a0a14'; ctx.strokeText(mot, dx, 0); ctx.fillStyle = tx.col; ctx.fillText(mot, dx, 0);
    if (coeur) icone(ctx, 'coeur', dx + ctx.measureText(mot).width / 2 + tx.size * .62, 0, tx.size * 1.15);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // flèche vers la porte
  if ((st === 'walk' || st === 'open') && game.door > .5) {
    const by = 190 + Math.sin(t * 6) * 8;
    ctx.save(); ctx.translate(DOOR.x, by); ctx.fillStyle = '#ffd34a'; ctx.strokeStyle = '#2a1206'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(20, 4); ctx.lineTo(8, 4); ctx.lineTo(8, 18); ctx.lineTo(-8, 18); ctx.lineTo(-8, 4); ctx.lineTo(-20, 4); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
  }
  ctx.restore(); // fin du tremblement

  ctx.drawImage(VIGNETTE, 0, 0);
  if (game.hurtFlash > 0) { ctx.fillStyle = `rgba(255,0,30,${game.hurtFlash * .35})`; ctx.fillRect(0, 0, W, H); }
  if (game.level.world === 2) { ctx.fillStyle = 'rgba(255,90,20,.05)'; ctx.fillRect(0, 0, W, H); }
  drawHUD(ctx, game, t);
  if (game.banner && st === 'intro') drawBanner(ctx, game.banner);
  // tuto
  if (game.levelIdx === 0 && game.deaths === 0 && st === 'fight' && game.stateT < 14) {
    if (p.moving) R.tutoMoved = true;
    const msg = !R.tutoMoved ? tr('tutoMove') : tr('tutoShoot');
    if (!(R.tutoMoved && game.stateT > 10)) { ctx.globalAlpha = .75 + .25 * Math.sin(t * 5); txt(ctx, msg, W / 2, 640, 26, '#ffffff', 'center', '#1a0a20', 6); ctx.globalAlpha = 1; ecoute(20, 615, W - 40, 50, msg); }
  }
  if (st === 'victory' || st === 'loot') {
    const k = game.stateT + (st === 'loot' ? 1.2 : 0);
    const s = ease.back(clamp(k / .5, 0, 1)), a = 1 - clamp((k - 2.2) / .4, 0, 1);
    if (a > 0) { ctx.save(); ctx.globalAlpha = a; drawFete(ctx, game, t, k, s); ctx.restore(); }
  }
  if (st === 'upgrade') drawCards(ctx, game, t);
  if (st === 'walk' && game.stateT > 4 && Math.hypot(p.x - DOOR.x, p.y - A.t) > 150) { enTitre(() => txt(ctx, tr('goDoor'), W / 2, 250, 22, '#ffe7a6', 'center', '#1a0a20', 5)); ecoute(40, 225, W - 80, 50, tr('goDoor')); }
  if (st === 'dead') drawDead(ctx, game, t);
  if (st === 'end') drawEnd(ctx, game, t, dt);
  // joystick
  if (joy && joy.active) {
    ctx.globalAlpha = .28; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(joy.bx, joy.by, 58, 0, TAU); ctx.fill();
    ctx.globalAlpha = .55; ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.globalAlpha = .75; ctx.beginPath(); ctx.arc(joy.bx + joy.dx * 58, joy.by + joy.dy * 58, 26, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (game.paused) {
    R.buttons = [];
    ctx.fillStyle = 'rgba(6,4,14,.72)'; ctx.fillRect(0, 0, W, H);
    if (IMG.ui_panneau && IMG.ui_panneau.width) panneau(ctx, W / 2, 490, 440);
    titre(ctx, tr('pause'), W / 2, 395, 62);
    button(ctx, tr('resume'), W / 2, 500, 270, 78, 'resume', '#ffbf2a', t);
    button(ctx, tr('menu'), W / 2, 600, 200, 62, 'menu', '#4fb0ff', t + 1, true);
  }
  if (R.soundPanel) drawSound(ctx, t);
};
R.bars = function (ctx, game, top, bottom) {
  const wi = game.state === 'title' ? 2 : game.level.world, col = WALL[wi].dark;
  if (top > 0) {
    const g = ctx.createLinearGradient(0, -top, 0, 0);
    g.addColorStop(0, '#070914'); g.addColorStop(1, shade(col, -.55));
    ctx.fillStyle = g; ctx.fillRect(0, -top, W, top);
  }
  if (bottom > 0) {
    const g = ctx.createLinearGradient(0, H, 0, H + bottom);
    g.addColorStop(0, shade(col, -.55)); g.addColorStop(1, '#070914');
    ctx.fillStyle = g; ctx.fillRect(0, H, W, bottom);
  }
};
window.DR = R;
})();

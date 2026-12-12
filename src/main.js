// ===== Chasseur de Dragons : son, contrôles, boucle =====
(function () {
'use strict';
const { W, H, Game, I18N, tr } = DG;
try { const l = localStorage.getItem('dragon-lang'); I18N.lang = l === 'fr' || l === 'en' ? l : /^fr/i.test(navigator.language || 'fr') ? 'fr' : 'en'; } catch (e) { I18N.lang = /^fr/i.test(navigator.language || 'fr') ? 'fr' : 'en'; }
function applyLang() { document.documentElement.lang = I18N.lang; const l = document.getElementById('load'); if (l) l.textContent = tr('loading'); }
applyLang();

// ------------------------------------------------------------------ son (synthétisé)
const Snd = {
  ctx: null, out: null, last: {}, music: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.gain.value = .8;
    this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = this.gainSfx(); this.sfxBus.connect(this.out);
    const comp = this.ctx.createDynamicsCompressor(); this.out.connect(comp); comp.connect(this.ctx.destination);
    const len = this.ctx.sampleRate; this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.startMusic();
  },
  // Le niveau de chaque réglette (gardé par le jeu) ; allumé ou coupé, c'est Ludiworld qui le dit (Snd.on, via le kit).
  vol: { music: .7, sfx: 1 },
  VOL_DEFAUT: { music: .7, sfx: 1 },
  on: { musique: true, bruitages: true, voix: true },
  MUSIC_GAIN: .55,
  gainSfx() { return this.on.bruitages ? this.vol.sfx : 0; },
  gainMusic() { return this.on.musique ? this.vol.music * this.MUSIC_GAIN : 0; },
  appliquer() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(this.gainSfx(), t, .02);
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(this.gainMusic(), t, .02);
  },
  // le réglage de Ludiworld (musique, bruitages, voix) : à l'ouverture, puis à chaque changement
  regler(s) {
    for (const k of ['musique', 'bruitages', 'voix']) if (typeof s[k] === 'boolean') this.on[k] = s[k];
    // rallumé avec une réglette tout en bas : on la remet au niveau de départ, sinon on n'entendrait rien
    if (this.on.musique && this.vol.music < .05) this.vol.music = this.VOL_DEFAUT.music;
    if (this.on.bruitages && this.vol.sfx < .05) this.vol.sfx = this.VOL_DEFAUT.sfx;
    // la voix coupée se tait tout de suite
    if (!this.on.voix) { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} }
    this.appliquer();
  },
  setVolume(kind, v) {
    this.vol[kind] = Math.max(0, Math.min(1, v));
    this.appliquer();
    try { localStorage.setItem('dragon-volume', JSON.stringify(this.vol)); } catch (e) {}
  },
  tone(type, f0, f1, dur, vol, when = 0, dest) {
    const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfxBus); o.start(t); o.stop(t + dur + .05);
  },
  noiseHit(dur, vol, type, f0, f1, when = 0, q = 1) {
    const c = this.ctx, t = c.currentTime + when, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.playbackRate.value = 1; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxBus); s.start(t, Math.random() * .5); s.stop(t + dur + .05);
  },
  play(name) {
    if (!this.ctx || !this.on.bruitages || this.vol.sfx <= 0) return;
    const now = this.ctx.currentTime, gap = { hit: .045, crit: .05, gem: .04, spit: .06, fire: .08, shoot: .05, pop: .08, warn: .12, tell: .2 }[name] || 0;
    if (gap && this.last[name] && now - this.last[name] < gap) return; this.last[name] = now;
    switch (name) {
      case 'shoot': this.noiseHit(.09, .18, 'bandpass', 3200, 900, 0, 2); this.tone('triangle', 900, 260, .08, .07); break;
      case 'hit': this.tone('square', 220, 90, .06, .05); this.noiseHit(.04, .12, 'highpass', 3000, 2000); break;
      case 'crit': this.tone('square', 520, 140, .09, .07); this.noiseHit(.07, .2, 'highpass', 4000, 2000); break;
      case 'spit': this.noiseHit(.12, .1, 'lowpass', 1800, 400); break;
      case 'fire': this.noiseHit(.22, .16, 'lowpass', 1400, 250); this.tone('sawtooth', 160, 70, .2, .04); break;
      case 'breath': this.noiseHit(1.6, .2, 'lowpass', 900, 300, 0, .7); break;
      case 'tell': this.tone('sine', 300, 600, .25, .05); break;
      case 'warn': this.tone('square', 880, 880, .07, .03); break;
      case 'charge': this.tone('sawtooth', 200, 1200, .6, .04); break;
      case 'zap': this.noiseHit(.3, .35, 'highpass', 5000, 1500); this.tone('square', 1200, 100, .25, .06); break;
      case 'whoosh': this.noiseHit(.45, .22, 'bandpass', 400, 2400, 0, 1.5); break;
      case 'roar': case 'roarS': {
        const L = name === 'roar' ? 1 : .55, c = this.ctx, t = c.currentTime, f = c.createBiquadFilter(), g = c.createGain();
        f.type = 'lowpass'; f.frequency.value = 900; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.3, t + .08); g.gain.exponentialRampToValueAtTime(.0001, t + L);
        for (const fr of [92, 138, 69]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(fr * 1.3, t); o.frequency.exponentialRampToValueAtTime(fr * .8, t + L); const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 23; lg.gain.value = fr * .12; lfo.connect(lg); lg.connect(o.frequency); o.connect(f); o.start(t); lfo.start(t); o.stop(t + L + .05); lfo.stop(t + L + .05); }
        f.connect(g); g.connect(this.sfxBus); this.noiseHit(L, .18, 'bandpass', 700, 300, 0, .8); break;
      }
      case 'boom': this.noiseHit(.8, .5, 'lowpass', 900, 60); this.tone('sine', 110, 30, .6, .35); break;
      case 'pop': this.noiseHit(.25, .25, 'lowpass', 1500, 100); this.tone('sine', 200, 50, .2, .15); break;
      case 'hurt': this.tone('square', 440, 110, .25, .1); this.noiseHit(.2, .25, 'bandpass', 1200, 300); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => this.tone('triangle', f, f, .3, .12, i * .18)); break;
      case 'gem': this.tone('sine', 1320 + Math.random() * 400, 1320, .08, .05); this.tone('sine', 1980, 1980, .1, .03, .04); break;
      case 'heal': [660, 880, 1320].forEach((f, i) => this.tone('sine', f, f, .2, .08, i * .07)); break;
      case 'shield': this.tone('sine', 1500, 900, .4, .08); this.tone('sine', 2200, 1500, .3, .04, .03); break;
      case 'up': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone('triangle', f, f, .22, .1, i * .07)); break;
      case 'cards': [392, 523, 659].forEach((f, i) => this.tone('triangle', f, f, .18, .07, i * .09)); break;
      case 'door': this.noiseHit(1.1, .3, 'lowpass', 300, 80); this.tone('square', 60, 50, 1, .05); break;
      case 'fanfare': [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => this.tone('square', f, f, i === 7 ? .8 : .16, .07, [0, .15, .3, .45, .75, .9, 1.05, 1.2][i])); break;
    }
  },
  // musiques (boucles ElevenLabs) : une par monde + le Roi Dragon
  startMusic() {
    const c = this.ctx; this.musicBus = c.createGain(); this.musicBus.gain.value = this.gainMusic(); this.musicBus.connect(this.out);
    this.buffers = {}; this.track = null; this.cur = null;
    const src = window.MUSIC || {};
    for (const k in src) {
      fetch(src[k]).then(r => r.arrayBuffer()).then(b => new Promise((ok, ko) => c.decodeAudioData(b, ok, ko))).then(buf => {
        // on saute le silence ajouté par l'encodeur au début et à la fin
        const d = buf.getChannelData(0); let a = 0, z = d.length - 1;
        while (a < d.length && Math.abs(d[a]) < 1e-4) a++;
        while (z > a && Math.abs(d[z]) < 1e-4) z--;
        this.buffers[k] = { buf, start: a / buf.sampleRate, end: (z + 1) / buf.sampleRate };
        if (this.want === k && this.track !== k) this.setMusic(k, this.wantVol);
      }).catch(() => {});
    }
  },
  setMusic(name, vol = 1) {
    this.want = name; this.wantVol = vol;
    if (!this.ctx || !this.musicBus) return;
    const c = this.ctx, now = c.currentTime;
    if (this.track === name && this.cur) { this.cur.g.gain.setTargetAtTime(vol, now, .4); return; }
    const b = this.buffers[name]; if (!b) return;
    if (this.cur) { const old = this.cur; old.g.gain.setTargetAtTime(0, now, .35); setTimeout(() => { try { old.s.stop(); } catch (e) {} }, 2500); }
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = b.buf; s.loop = true; s.loopStart = b.start; s.loopEnd = b.end;
    g.gain.value = 0; g.gain.setTargetAtTime(vol, now, .5);
    s.connect(g); g.connect(this.musicBus); s.start(now, b.start);
    this.cur = { s, g }; this.track = name;
  },
};

// ------------------------------------------------------------------ sauvegarde
const store = {
  get() { try { return JSON.parse(localStorage.getItem('dragon-save') || 'null'); } catch (e) { return null; } },
  set(v) { try { if (v) localStorage.setItem('dragon-save', JSON.stringify(v)); else localStorage.removeItem('dragon-save'); } catch (e) {} ludiSauver(); },
};

// Les modes gagnés (facile, moyen, difficile) : « FINI » dès qu'un mode est gagné, « COMPLET n/3 » pour les trois.
const VICT = (() => { try { const v = JSON.parse(localStorage.getItem('dragon-victoires') || 'null'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } })();
DR.victoires = VICT;
function victoiresRanger() { try { localStorage.setItem('dragon-victoires', JSON.stringify(VICT)); } catch (e) {} }

// ------------------------------------------------------------------ Ludiworld (kit ludi.js)
// Ouvert seul, le jeu ne change pas : le kit garde tout dans le navigateur et n'envoie rien.
// Ouvert depuis le launcher Ludiworld, il lui dit où l'enfant peut s'arrêter (fin douce), la salle atteinte et les records.
const LUDI = window.Ludi ? window.Ludi.init({ game: 'chasseur-dragons' }) : null;
const DANS_LUDI = !!(LUDI && LUDI.inLauncher());
let ludiEtat = 'title', ludiChoisi = false, ludiSalleDite = false, ludiPartieEntiere = false, ludiSalleMax = 0;
try { const d = LUDI && LUDI.data(); ludiSalleMax = d && d.progress.dragon ? +d.progress.dragon.value || 0 : 0; } catch (e) {}
// appelé à chaque image : suit les changements d'état du jeu
function victoireDite() {
  const n = ['facile', 'moyen', 'difficile'].filter(m => VICT[m]).length;
  if (LUDI && n) { LUDI.fini(); LUDI.complet(n / 3); }
  ludiSauver();
}
// Ce que Ludiworld garde avec l'enfant : les modes gagnés et la partie en cours (ADR-004), pour la reprendre sur un autre appareil.
function ludiSauver() {
  if (!LUDI) return;
  // toujours la dernière : une partie perdue ou finie part aussi (partie: null), sinon un autre appareil reprendrait une partie close
  LUDI.save({ v: 2, victoires: VICT, partie: store.get() || null });
}
if (LUDI) {
  // Les victoires suivent l'enfant dans son compte : on réunit celles de cet appareil et celles d'ailleurs.
  LUDI.onRestore(d => {
    if (!d) return;
    if (d.victoires) { for (const m of ['facile', 'moyen', 'difficile']) if (d.victoires[m]) VICT[m] = true; victoiresRanger(); }
    // la partie en cours venue d'un autre appareil (plus récente que celle-ci) : seulement à l'écran titre, jamais en pleine salle
    if ('partie' in d && game.state === 'title') { try { if (d.partie) localStorage.setItem('dragon-save', JSON.stringify(d.partie)); else localStorage.removeItem('dragon-save'); } catch (e) {} }
    victoireDite();
  });
  if (['facile', 'moyen', 'difficile'].some(m => VICT[m])) victoireDite();
  // Ludiworld prévient que le temps de jeu touche à sa fin (ADR-007) : à 0, plus de « Rejouer » après cette partie.
  LUDI.onWrapUp(m => { DR.finTemps = !(m > 0); });
}
function ludiSuivi() {
  // une victoire est retenue même hors Ludiworld : l'écran du titre la montre
  if (game.state === 'end' && !VICT[game.mode]) { VICT[game.mode] = true; victoiresRanger(); victoireDite(); }
  if (!LUDI) return;
  const st = game.state, n = game.levelIdx + 1;
  // la salle la plus loin atteinte (redite une fois par visite, pour le launcher)
  if (st === 'intro' && (n > ludiSalleMax || !ludiSalleDite)) { ludiSalleMax = Math.max(ludiSalleMax, n); ludiSalleDite = true; LUDI.progress('dragon', ludiSalleMax); }
  // salle gagnée, pouvoir choisi : on peut s'arrêter là (sans continue, la partie reprendra à la salle 1)
  // (en difficile, pas de pouvoir à choisir : la salle est finie quand la porte s'ouvre)
  const choisi = (st === 'upgrade' && !!game.cards && game.cards.picked != null) || (st === 'open' && !game.regle.pouvoirs);
  if (choisi && !ludiChoisi) LUDI.checkpoint('salle-' + n);
  ludiChoisi = choisi;
  if (st === ludiEtat) return;
  ludiEtat = st;
  const m = game.mode;
  if (st === 'end') {
    // record : partie entière (commencée salle 1 sur cette page), temps affiché à l'écran de victoire
    if (ludiPartieEntiere) LUDI.score('chrono-' + m, Math.floor(game.runTime), { better: 'lower' });
    LUDI.score('dragons-vaincus-' + m, n, { better: 'higher' });
    LUDI.checkpoint('victoire');
  } else if (st === 'dead') {
    // la partie est finie : on retient combien de dragons sont tombés
    if (n > 1) LUDI.score('dragons-vaincus-' + m, n - 1, { better: 'higher' });
    LUDI.checkpoint('perdu');
  } else if (st === 'title') LUDI.checkpoint('menu');
}
if (LUDI) LUDI.onPause(() => { if (!['title', 'dead', 'end'].includes(game.state)) game.paused = true; });

// ------------------------------------------------------------------ la voix (ADR-005)
// L'enfant appuie sur un texte et la voix de l'appareil le lit. Rien n'est lu de soi-même.
// Seulement les voix installées sur l'appareil : le texte ne part jamais vers un service en ligne.
const Voix = (() => {
  const synth = window.speechSynthesis; let voix = [];
  const chercher = () => { try { voix = synth ? synth.getVoices().filter(v => v.localService) : []; } catch (e) { voix = []; } };
  chercher();
  try { if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', chercher); } catch (e) {}
  return {
    dire(texte) {
      // la voix coupée dans le réglage du son (pour tout Ludiworld) : appuyer sur un texte ne lit rien
      if (!synth || !texte || !Snd.on.voix) return;
      const v = voix.find(v => v.lang.toLowerCase().startsWith(I18N.lang)); if (!v) return;
      // les titres sont en capitales : en minuscules, la voix ne les épelle pas
      const t = texte.split(' ').map(m => m.length > 1 && m === m.toUpperCase() && m !== m.toLowerCase() ? m.toLowerCase() : m).join(' ');
      try { synth.cancel(); const u = new SpeechSynthesisUtterance(t); u.voice = v; u.lang = v.lang; u.rate = .9; synth.speak(u); } catch (e) {}
    },
    taire() { try { if (synth) synth.cancel(); } catch (e) {} },
  };
})();
window.__voix = Voix;

// ------------------------------------------------------------------ canvas & boucle
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
let scale = 1, offX = 0, offY = 0, offB = 0, dpr = 1;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  const rc = cv.getBoundingClientRect(), vw = rc.width || window.innerWidth, vh = rc.height || window.innerHeight;
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
  scale = Math.min(vw / W, vh / H); offX = (vw - W * scale) / 2; offY = (vh - H * scale) / 2;
  // Dans Ludiworld, le bouton « ← Ludiworld » du launcher occupe le coin haut gauche (~125 x 42 px) :
  // s'il tombe sur le jeu (drapeaux, nom du dragon), on descend le jeu sous lui.
  if (DANS_LUDI && offX < 130 && offY < 48) { scale = Math.min(vw / W, (vh - 48) / H); offX = (vw - W * scale) / 2; offY = 48; }
  offB = vh - offY - H * scale;
}
window.addEventListener('resize', resize); resize();

const game = new Game({ sfx: n => Snd.play(n), store });
DR.savedRun = () => game.savedRun();
window.__game = game; window.__snd = Snd;
// Le niveau des réglettes, gardé sur l'appareil. Un ancien niveau à 0 ne coupe plus rien : on revient au niveau de départ.
try { const v = JSON.parse(localStorage.getItem('dragon-volume') || 'null'); if (v) for (const k of ['music', 'sfx']) { const n = +v[k]; if (n >= .05 && n <= 1) Snd.vol[k] = n; } } catch (e) {}
DR.vol = Snd.vol; DR.son = Snd.on;
// Le son : allumé au départ, réglé par Ludiworld pour toute la maison (musique, bruitages, voix séparés).
// Le bouton du jeu le change pour tous les jeux de Ludiworld ; ouvert seul, pour cet appareil.
if (LUDI && LUDI.onSon) LUDI.onSon(s => Snd.regler(s));
function reglerSon(o) { if (LUDI && LUDI.reglerSon) LUDI.reglerSon(o); else Snd.regler(o); }
const CANAL = { music: 'musique', sfx: 'bruitages' };
let soundPaused = false, drag = null;
function openSound() { DR.soundPanel = true; soundPaused = false; if (!game.paused && ['intro', 'fight', 'walk', 'open', 'victory', 'loot'].includes(game.state)) { game.paused = true; soundPaused = true; } }
function closeSound() { DR.soundPanel = false; if (soundPaused) game.paused = false; soundPaused = false; }
// La réglette : tout en bas, elle coupe (pour toute la maison) et garde le niveau d'avant ; remontée, elle rallume.
function slide(d, x) {
  const b = d.b, ch = CANAL[b.kind], v = Math.max(0, Math.min(1, (x - b.sx) / b.sw));
  if (v < .04) { if (Snd.vol[b.kind] !== d.start) Snd.setVolume(b.kind, d.start); if (Snd.on[ch]) reglerSon({ [ch]: false }); return; }
  Snd.setVolume(b.kind, v);
  if (!Snd.on[ch]) reglerSon({ [ch]: true });
}
try { const md = localStorage.getItem('dragon-difficulte'); game.mode = ['facile', 'moyen', 'difficile'].includes(md) ? md : 'facile'; } catch (e) {}

// ---- contrôles
const joy = { active: false, id: null, bx: 0, by: 0, dx: 0, dy: 0 };
const keys = {};
function toLogic(e) { const rc = cv.getBoundingClientRect(); return { x: (e.clientX - rc.left - offX) / scale, y: (e.clientY - rc.top - offY) / scale }; }
// ---- appli : installation, plein écran, bouton retour, écran allumé
const PWA = !!window.PWA;
const STANDALONE = (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches)) || navigator.standalone === true;
const IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
window.addEventListener('appinstalled', () => { installPrompt = null; });
// Dans Ludiworld, pas d'invitation à installer le jeu à part : l'enfant resterait hors du cadre choisi par le parent.
DR.installMode = () => STANDALONE || !PWA || DANS_LUDI ? null : installPrompt ? 'prompt' : IOS ? 'ios' : null;
async function install() { if (!installPrompt) return; try { installPrompt.prompt(); await installPrompt.userChoice; } catch (e) {} installPrompt = null; }
function goFullscreen() {
  if (!PWA || STANDALONE || IOS || DANS_LUDI) return; // dans Ludiworld, c'est Ludiworld qui décide du plein écran
  const d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen;
  if (f && !document.fullscreenElement && !document.webkitFullscreenElement) { try { const p = f.call(d, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
  try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('portrait').catch(() => {}); } catch (e) {}
}
let wake = null;
async function keepAwake() { try { if (navigator.wakeLock && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && game.state !== 'title') keepAwake(); });
function enterGame() { goFullscreen(); keepAwake(); try { history.pushState({ g: 1 }, ''); } catch (e) {} }
window.addEventListener('popstate', () => {
  if (game.state === 'title') return;
  if (game.paused) { game.paused = false; game.state = 'title'; return; }
  game.paused = true; try { history.pushState({ g: 1 }, ''); } catch (e) {}
});
if (PWA && 'serviceWorker' in navigator && location.protocol === 'https:') window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });

// ------------------------------------------------------------------ histoire : une intro au départ, une fin quand le Roi Dragon tombe
// Une petite vidéo si elle est là (version installée), sinon directement l'image et le texte (fichier unique, hors ligne).
const REDUCED_MOTION = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const CINE = {
  intro: { video: (window.CINE || {}).intro, image: ASSETS.histoire_debut, titre: null, l1: 'story1', l2: 'story2', go: 'storyGo' },
  fin: { video: (window.CINE || {}).fin, image: ASSETS.histoire_fin, titre: 'endTitle', l1: 'end1', l2: 'end2', go: 'endGo' },
  // quand le héros change de lieu, quelqu'un qu'il vient de libérer le remercie et l'envoie plus loin
  glace: { image: ASSETS.histoire_glace || ASSETS.histoire_debut, titre: 'glace.t', l1: 'glace.1', l2: 'glace.2', go: 'glace.go' },
  feu: { image: ASSETS.histoire_feu || ASSETS.histoire_debut, titre: 'feu.t', l1: 'feu.1', l2: 'feu.2', go: 'feu.go' },
  roi: { image: ASSETS.histoire_roi || ASSETS.histoire_debut, titre: 'roi.t', l1: 'roi.1', l2: 'roi.2', go: 'roi.go' },
};
// après la salle 3 (les Jumeaux), la 6 (Blizzard) et la 9 (les Gardiens), on change de lieu
const LIEUX = { 2: 'glace', 5: 'feu', 8: 'roi' };
let lieuVu = null;
{ const box = document.getElementById('cine');
  box.querySelectorAll('h2, .l1, .l2').forEach(el => el.addEventListener('click', () => Voix.dire(el.textContent))); }
let cineFin = null;
function cinematique(nom, ensuite) {
  const c = CINE[nom], box = document.getElementById('cine'), vid = box.querySelector('video'), img = box.querySelector('img');
  const h2 = box.querySelector('h2');
  h2.textContent = c.titre ? tr(c.titre) : ''; h2.hidden = !c.titre;
  h2.classList.toggle('long', h2.textContent.length > 8); // « FIN » en grand, les titres plus longs plus petits
  box.querySelector('.l1').textContent = tr(c.l1); box.querySelector('.l2').textContent = tr(c.l2);
  box.querySelector('.go').textContent = tr(c.go); box.querySelector('.passer').textContent = tr('skip');
  img.src = c.image; box.classList.remove('texte'); box.hidden = false;
  const texte = () => { vid.pause(); box.classList.add('texte'); };
  vid.onended = texte; vid.onerror = texte;
  if (c.video && !REDUCED_MOTION) { vid.hidden = false; vid.src = c.video; const p = vid.play(); if (p && p.catch) p.catch(texte); }
  else { vid.hidden = true; vid.removeAttribute('src'); texte(); }
  box.querySelector('.go').onclick = () => { Voix.taire(); vid.pause(); vid.removeAttribute('src'); box.hidden = true; if (ensuite) ensuite(); };
  box.querySelector('.passer').onclick = texte;
}
// la fin se joue une fois par victoire, quand l'écran de victoire apparaît
// pour les tests en navigateur
window.__dragons = { get game() { return game; }, act: a => act(a) };
function suiviHistoire() {
  if (game.state === 'end' && cineFin !== game.runTime) { cineFin = game.runTime; cinematique('fin'); }
  // le héros passe la porte vers un nouveau lieu : le jeu attend sous l'écran d'histoire
  if (game.state === 'transition' && game.trans && LIEUX[game.trans.from] && lieuVu !== game.trans) {
    lieuVu = game.trans; game.hold = true; cinematique(LIEUX[game.trans.from], () => { game.hold = false; });
  }
}

function act(a) {
  if (a === 'mute') { if (DR.soundPanel) closeSound(); else openSound(); return; }
  if (a === 'soundClose') { closeSound(); return; }
  if (a.startsWith('son:')) { const ch = a.slice(4); reglerSon({ [ch]: !Snd.on[ch] }); Snd.play('cards'); return; }
  if (a === 'pause') { game.paused = true; return; }
  if (a === 'resume') { game.paused = false; return; }
  if (a === 'menu') { game.paused = false; game.state = 'title'; try { history.back(); } catch (e) {} return; }
  if (a === 'install') { install(); return; }
  if (a === 'continue') {
    // reprendre la partie arrêtée ; si elle s'était arrêtée juste avant un nouveau lieu, son écran d'histoire d'abord
    const s = game.savedRun(); DR.tutoMoved = true; ludiPartieEntiere = false; enterGame();
    const lieu = s && LIEUX[s.level - 1];
    if (lieu) cinematique(lieu, () => game.resumeRun(s)); else game.resumeRun(s);
    return;
  }
  if (a.startsWith('ecoute')) { const u = game.cards && game.cards.list[+a.slice(6)]; if (u) Voix.dire(tr('up.' + u.id) + '. ' + tr('up.' + u.id + '.d')); return; }
  if (a === 'new') {
    DR.tutoMoved = false; ludiPartieEntiere = true;
    if (game.state === 'title') { enterGame(); cinematique('intro', () => game.startNew()); return; }
    game.startNew(); return;
  }
  if (a.startsWith('lang:')) { I18N.lang = a.slice(5); try { localStorage.setItem('dragon-lang', I18N.lang); } catch (e) {} applyLang(); Snd.play('cards'); return; }
  if (a.startsWith('mode:')) { game.mode = a.slice(5); try { localStorage.setItem('dragon-difficulte', game.mode); } catch (e) {} Snd.play('cards'); Voix.dire(tr('mode.' + game.mode) + '. ' + tr('mode.' + game.mode + '.d')); return; }
  if (a.startsWith('card')) { game.chooseUpgrade(+a.slice(4)); return; }
}
let tape = null;
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); Snd.init();
  const p = toLogic(e);
  tape = null;
  for (const b of DR.buttons) if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
    if (b.kind) { drag = { b, id: e.pointerId, start: Snd.vol[b.kind] }; slide(drag, p.x); try { cv.setPointerCapture(e.pointerId); } catch (er) {} return; }
    act(b.action); return;
  }
  if (game.paused || DR.soundPanel) return;
  for (const z of DR.ecoute || []) if (p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h) { tape = { id: e.pointerId, x: p.x, y: p.y, at: performance.now(), texte: z.texte }; break; }
  if (!joy.active) { joy.active = true; joy.id = e.pointerId; joy.bx = p.x; joy.by = p.y; joy.dx = joy.dy = 0; try { cv.setPointerCapture(e.pointerId); } catch (er) {} }
});
cv.addEventListener('pointermove', e => {
  if (tape && e.pointerId === tape.id) { const q = toLogic(e); if (Math.hypot(q.x - tape.x, q.y - tape.y) > 14) tape = null; }
  if (drag && e.pointerId === drag.id) { slide(drag, toLogic(e).x); return; }
  if (!joy.active || e.pointerId !== joy.id) return;
  const p = toLogic(e); let dx = (p.x - joy.bx) / 58, dy = (p.y - joy.by) / 58; const m = Math.hypot(dx, dy);
  if (m > 1) { joy.bx += (p.x - joy.bx) * (1 - 1 / m); joy.by += (p.y - joy.by) * (1 - 1 / m); dx /= m; dy /= m; }
  joy.dx = dx; joy.dy = dy;
});
const end = e => {
  if (tape && e.pointerId === tape.id && e.type === 'pointerup' && performance.now() - tape.at < 600) Voix.dire(tape.texte);
  if (tape && e.pointerId === tape.id) tape = null;
  if (drag && e.pointerId === drag.id) { if (drag.b.kind === 'sfx') Snd.play('gem'); drag = null; } if (e.pointerId === joy.id) { joy.active = false; joy.dx = joy.dy = 0; joy.id = null; } };
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
window.addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true; Snd.init();
  if (e.key === 'Enter' || e.key === ' ') {
    if (game.state === 'title') act(game.savedRun() ? 'continue' : 'new');
    else if (game.state === 'dead' && game.stateT > 1.2) act('new');
    else if (game.state === 'end' && game.stateT > 1.2) act('new');
  }
  if (game.state === 'upgrade' && ['1', '2', '3'].includes(e.key)) act('card' + (+e.key - 1));
  if (e.key.toLowerCase() === 'm') act('mute');
  if (e.key === 'Escape' || e.key.toLowerCase() === 'p') { if (game.paused) act('resume'); else if (game.state !== 'title') act('pause'); }
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden && ['fight', 'intro', 'walk'].includes(game.state)) game.paused = true; });
// L'appli quittée (ou l'écran éteint) : tout se tait, sinon la musique continue derrière (Android) ; au retour, elle reprend.
let cineCoupee = false;
document.addEventListener('visibilitychange', () => {
  const vid = document.querySelector('#cine video'), cineOuverte = vid && !document.getElementById('cine').hidden;
  if (document.hidden) {
    if (Snd.ctx && Snd.ctx.state === 'running') Snd.ctx.suspend().catch(() => {});
    Voix.taire();
    cineCoupee = !!(cineOuverte && !vid.paused); if (cineCoupee) vid.pause();
  } else {
    if (Snd.ctx && Snd.ctx.state === 'suspended') Snd.ctx.resume().catch(() => {});
    if (cineCoupee && cineOuverte) { const p = vid.play(); if (p && p.catch) p.catch(() => {}); }
    cineCoupee = false;
  }
});
function input() {
  let x = 0, y = 0;
  if (keys.arrowleft || keys.a || keys.q) x -= 1; if (keys.arrowright || keys.d) x += 1;
  if (keys.arrowup || keys.w || keys.z) y -= 1; if (keys.arrowdown || keys.s) y += 1;
  if (x || y) return { x, y };
  if (joy.active) return { x: joy.dx, y: joy.dy };
  return { x: 0, y: 0 };
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  game.update(dt, input());
  ludiSuivi(); suiviHistoire();
  if (Snd.ctx) {
    const st = game.state;
    const tr = st === 'title' || st === 'end' ? 'pierre' : game.level.king ? 'roi' : ['pierre', 'glace', 'lave'][game.level.world];
    const vol = game.paused ? .3 : st === 'title' ? .6 : st === 'dead' ? .35 : st === 'transition' ? .5 : 1;
    if (tr !== Snd.want || vol !== Snd.wantVol || Snd.track !== tr) Snd.setMusic(tr, vol);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#07050c'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, offX * dpr, offY * dpr);
  if (offY > 1 || offB > 1) DR.bars(ctx, game, offY / scale, offB / scale);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  DR.draw(ctx, game, dt, joy);
  ctx.restore();
  requestAnimationFrame(frame);
}
const start = () => DR.load(window.ASSETS, () => {
  document.getElementById('load').style.display = 'none'; requestAnimationFrame(t => { last = t; frame(t); });
  // lien direct pour essayer un écran d'histoire : ?histoire=glace, feu ou roi (on revient ensuite à l'écran titre, rien n'est gardé)
  let h = null; try { h = new URLSearchParams(location.search).get('histoire'); } catch (e) {}
  if (h && Object.values(LIEUX).includes(h)) cinematique(h);
});
if (document.fonts && document.fonts.load) Promise.race([document.fonts.load('40px "Luckiest Guy"'), new Promise(r => setTimeout(r, 2500))]).then(start, start); else start();
})();

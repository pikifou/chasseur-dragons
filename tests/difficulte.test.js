// Les trois difficultés : node --test tests/difficulte.test.js
const test = require('node:test');
const assert = require('node:assert');
const { Game } = require('../src/core.js');

function partie(mode) {
  const g = new Game({ headless: true, seed: 7, mode });
  g.startNew();
  return g;
}
// Toutes les cartes de pouvoir qu'on peut tirer, sur beaucoup de tirages.
function cartesPossibles(g) {
  const vues = new Set();
  for (let i = 0; i < 200; i++) g.pickCards().forEach(c => vues.add(c.id));
  return vues;
}
// Le dragon se fâche (passe à la phase suivante) : lâche-t-il un coeur ?
function coeurEnColere(g) {
  const boss = g.enemies.find(e => e.boss);
  g.pickups = [];
  g.phaseUp(boss);
  return g.pickups.length > 0;
}

test('facile : 5 coeurs, bouclier possible, coeur quand le dragon se fâche, coeur bonus', () => {
  const g = partie('facile');
  assert.strictEqual(g.player.maxHp, 5);
  assert.ok(cartesPossibles(g).has('shield'));
  assert.ok(coeurEnColere(g));
  assert.ok(g.regle.bonus);
});

test('moyen : 3 coeurs, pas de bouclier', () => {
  const g = partie('moyen');
  assert.strictEqual(g.player.maxHp, 3);
  assert.ok(!cartesPossibles(g).has('shield'));
  assert.ok(cartesPossibles(g).has('heart'));
  assert.ok(coeurEnColere(g));
});

test('difficile : 3 coeurs, ni bouclier, ni coeur bonus, ni coeur quand le dragon se fâche', () => {
  const g = partie('difficile');
  assert.strictEqual(g.player.maxHp, 3);
  assert.ok(!cartesPossibles(g).has('shield'));
  assert.ok(!coeurEnColere(g));
  // un coeur ramassé à pleine vie ne devient pas un coeur bonus
  const p = g.player;
  g.pickups = [{ kind: 'heart', x: p.x, y: p.y - 20, vy: 0, t: 0, land: p.y - 20 }];
  g.updatePickups(0.016);
  assert.strictEqual(p.bonus, 0);
});

test('dans les trois, on regagne un coeur en battant un dragon (au choix du pouvoir)', () => {
  for (const mode of ['facile', 'moyen', 'difficile']) {
    const g = partie(mode);
    g.player.hp = 1;
    g.state = 'upgrade';
    g.cards = { list: g.pickCards(), picked: null, pt: 0 };
    g.chooseUpgrade(0);
    assert.ok(g.player.hp >= 2, mode);
  }
});

test('perdre renvoie toujours à la salle 1 : rien n\'est gardé', () => {
  const g = partie('difficile');
  assert.ok(!('allowContinue' in g) || !g.allowContinue);
  assert.strictEqual(typeof g.continueGame, 'undefined');
});

test('une difficulté inconnue (ancienne sauvegarde) devient facile', () => {
  assert.strictEqual(new Game({ headless: true, mode: 'hardcore' }).mode, 'facile');
});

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

// Fin de salle : le butin est ramassé, que se passe-t-il ensuite ?
function finDeSalle(g) {
  g.state = 'loot'; g.stateT = 2; g.gemsArr = [];
  g.update(0.016, { x: 0, y: 0 });
  return g.state;
}

test('facile : 5 coeurs, pouvoirs avec bouclier possible, coeur quand le dragon se fâche', () => {
  const g = partie('facile');
  assert.strictEqual(g.player.maxHp, 5);
  assert.ok(cartesPossibles(g).has('shield'));
  assert.ok(coeurEnColere(g));
  assert.strictEqual(finDeSalle(g), 'upgrade');
});

test('moyen : 3 coeurs, pouvoirs mais pas de bouclier', () => {
  const g = partie('moyen');
  assert.strictEqual(g.player.maxHp, 3);
  assert.ok(!cartesPossibles(g).has('shield'));
  assert.ok(cartesPossibles(g).has('heart'));
  assert.ok(coeurEnColere(g));
  assert.strictEqual(finDeSalle(g), 'upgrade');
});

test('difficile : 4 coeurs, triple tir, aucun pouvoir, pas de coeur quand le dragon se fâche', () => {
  const g = partie('difficile');
  assert.strictEqual(g.player.maxHp, 4);
  assert.strictEqual(g.player.multi, 2, 'trois flèches par tir');
  assert.ok(!coeurEnColere(g));
  g.player.hp = 1;
  assert.strictEqual(finDeSalle(g), 'open', 'pas d\'écran de pouvoirs : la porte s\'ouvre');
  assert.strictEqual(g.player.hp, 2, 'le dragon battu rend un coeur');
  assert.deepStrictEqual(g.ups, {});
});

test('facile et moyen : on regagne un coeur au choix du pouvoir', () => {
  for (const mode of ['facile', 'moyen']) {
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

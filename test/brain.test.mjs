// Tests de la forme Cerveau : la forme (170 000 grains), les régions par dossier, les sous-dossiers,
// le modèle réduit envoyé au fil de calcul, et le réglage « Réduire les animations ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { cortexGeometry, cortexRegions, CORTEX_MAX, PART } from '../src/cortex.js';
import { buildModel } from '../src/model.js';
import { slimModel } from '../src/cortex-async.js';
import { migrateSettings } from '../src/settings.js';
import { makeVault } from '../harness/vault.js';

function modelOf(files, settings = {}) {
  const rl = {};
  for (const f of files) rl[f.path] = f.links || {};
  const app = { vault: { getMarkdownFiles: () => files }, metadataCache: { resolvedLinks: rl, getFileCache: () => null } };
  return buildModel(app, { splitFolders: '', ...settings }, new Map());
}

const fakeFile = (path, links = {}) => ({
  path,
  basename: path.split('/').pop().replace(/\.md$/, ''),
  extension: 'md',
  stat: { mtime: 1, ctime: 1, size: 100 },
  links,
});

/** Vérifie tout ce qu'une forme Cerveau doit garantir, quel que soit le coffre. */
function checkRegions(model, R) {
  const g = cortexGeometry();
  const G = model.groups.length;
  const N = model.notes.length;
  assert.equal(R.region.length, g.n);
  assert.equal(R.owner.length, g.n);
  for (let i = 0; i < g.n; i++) {
    const r = R.region[i];
    if (g.part[i] === PART.STEM) assert.equal(r, -1, 'le tronc cérébral n’appartient à aucun dossier');
    else assert.ok(r >= 0 && r < G, `grain ${i} : région ${r} hors des dossiers`);
    assert.ok(R.owner[i] >= 0 && R.owner[i] < N, `grain ${i} sans note`);
    // La note d'un grain appartient au dossier de sa région.
    if (r >= 0) assert.equal(model.notes[R.owner[i]].gi, r);
  }
  for (let k = 0; k < N * 3; k++) assert.ok(Number.isFinite(R.notePos[k]) && Number.isFinite(R.noteNrm[k]), 'position de note invalide');
  for (const grp of model.groups) {
    const a = R.anchors[grp.idx];
    assert.ok(a, `pas de repère pour ${grp.short}`);
    assert.ok(a.radius > 0 && a.c.every(Number.isFinite));
    const subs = R.subs[grp.idx];
    if (!subs) continue;
    // Les sous-dossiers se partagent exactement les notes du dossier.
    const all = subs.flatMap((s) => s.notes).sort((x, y) => x - y);
    assert.deepEqual(all, [...grp.notes].sort((x, y) => x - y));
    for (const s of subs) assert.ok(s.radius > 0 && s.c.every(Number.isFinite) && s.n.every(Number.isFinite));
  }
}

test('la forme du cerveau : 170 000 grains valides, bien répartis', () => {
  const t0 = performance.now();
  const g = cortexGeometry();
  const ms = performance.now() - t0;
  assert.equal(g.n, CORTEX_MAX);
  const parts = [0, 0, 0];
  for (let i = 0; i < g.n; i++) {
    parts[g.part[i]]++;
    for (let j = 0; j < 3; j++) assert.ok(Number.isFinite(g.pos[i * 3 + j]));
    const l = Math.hypot(g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2]);
    assert.ok(Math.abs(l - 1) < 1e-3, 'normale non unitaire');
    assert.ok(g.shade[i] >= 0.05 && g.shade[i] <= 1);
  }
  assert.ok(parts[PART.CEREBRUM] / g.n > 0.8, 'le cerveau doit garder la plus grande part');
  assert.ok(parts[PART.CEREBELLUM] > 0 && parts[PART.STEM] > 0);
  assert.ok(ms < 5000, `forme trop lente : ${ms.toFixed(0)} ms`);
  // Toujours la même (aucun hasard) : un second appel rend le même objet.
  assert.equal(cortexGeometry(), g);
});

test('régions : coffre moyen (1 584 notes, 14 dossiers, sous-dossiers)', () => {
  const model = modelOf(makeVault('big'));
  const R = cortexRegions(model);
  checkRegions(model, R);
  assert.ok(R.subs.some((s) => s && s.length >= 2), 'des sous-dossiers devraient exister');
  // Deuxième appel : déjà en mémoire (pas de recalcul).
  assert.equal(cortexRegions(model), R);
});

test('régions : petit coffre (69 notes, notes à la racine)', () => {
  const model = modelOf(makeVault('small'));
  checkRegions(model, cortexRegions(model));
});

test('régions : gros coffre (plus de 6 000 notes) en un temps raisonnable', () => {
  const model = modelOf(makeVault('huge'));
  assert.ok(model.notes.length > 6000);
  const t0 = performance.now();
  const R = cortexRegions(model);
  const ms = performance.now() - t0;
  checkRegions(model, R);
  assert.ok(ms < 8000, `régions trop lentes : ${ms.toFixed(0)} ms`);
});

test('régions : cas limites (une note, un seul dossier, coffre vide)', () => {
  checkRegions(modelOf([fakeFile('seule.md')]), cortexRegions(modelOf([fakeFile('seule.md')])));
  const one = modelOf(Array.from({ length: 30 }, (_, k) => fakeFile(`Dossier/n${k}.md`)));
  checkRegions(one, cortexRegions(one));
  const empty = modelOf([]);
  const R = cortexRegions(empty);
  assert.equal(R.anchors.length, 0);
  assert.ok(R.region.every((r) => r === -1));
});

test('le modèle réduit (envoyé au fil de calcul) donne exactement les mêmes régions', () => {
  const model = modelOf(makeVault('small'));
  const full = cortexRegions(model);
  // Une copie neuve du modèle réduit : rien n'est en mémoire pour elle, le calcul est refait.
  const slim = JSON.parse(JSON.stringify(slimModel(model)));
  const R = cortexRegions(slim);
  assert.notEqual(R, full);
  assert.deepEqual(Array.from(R.region), Array.from(full.region));
  assert.deepEqual(Array.from(R.owner), Array.from(full.owner));
  assert.deepEqual(Array.from(R.notePos), Array.from(full.notePos));
});

test('réglage « Réduire les animations » : valeur inconnue → « Comme le système »', () => {
  assert.equal(migrateSettings({}).motion, 'auto');
  assert.equal(migrateSettings({ motion: 'full' }).motion, 'full');
  assert.equal(migrateSettings({ motion: 'n’importe quoi' }).motion, 'auto');
});

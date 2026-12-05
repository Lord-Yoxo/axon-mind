// Calcul du cerveau dans un fil séparé (Web Worker), avec repli sur le calcul direct si le fil
// n'est pas disponible (ancien appareil, réglage de sécurité) ou ne répond pas.
import { setCortexGeometry, setCortexRegions, hasCortexGeometry, hasCortexRegions } from './cortex.js';

/* global __CORTEX_WORKER__ */
const SRC = typeof __CORTEX_WORKER__ === 'string' ? __CORTEX_WORKER__ : null;
const TIMEOUT_MS = 12000;
let worker = null;
let failed = !SRC;
let url = null;
let seq = 0;
const pending = new Map();
const inflight = new WeakMap();

function fail() {
  failed = true;
  for (const done of pending.values()) done(null);
  pending.clear();
  if (worker) worker.terminate();
  worker = null;
}

function getWorker() {
  if (worker || failed) return worker;
  try {
    url = URL.createObjectURL(new Blob([SRC], { type: 'text/javascript' }));
    worker = new Worker(url);
    worker.onmessage = (e) => {
      const done = pending.get(e.data && e.data.id);
      if (!done) return;
      pending.delete(e.data.id);
      done(e.data);
    };
    worker.onerror = fail;
  } catch (err) {
    fail();
  }
  return worker;
}

/** Ce dont les régions ont besoin (le reste du modèle ne passe pas d'un fil à l'autre). */
export function slimModel(model) {
  return {
    notes: model.notes.map((n) => ({ i: n.i, seed: n.seed, sub: n.sub })),
    groups: model.groups.map((g) => ({ idx: g.idx, key: g.key, notes: g.notes })),
    timeOrder: model.timeOrder,
  };
}

/**
 * Prépare la forme et les régions de ce modèle en arrière-plan. La promesse se résout quand
 * elles sont prêtes (ou tout de suite si le fil n'est pas disponible : le calcul se fera alors
 * directement, comme avant).
 */
export function prepareCortex(model) {
  if (!model || hasCortexRegions(model)) return Promise.resolve(true);
  if (inflight.has(model)) return inflight.get(model);
  const w = getWorker();
  if (!w) return Promise.resolve(false);
  const p = new Promise((resolve) => {
    const id = ++seq;
    const timer = setTimeout(() => {
      if (pending.has(id)) fail();
    }, TIMEOUT_MS);
    pending.set(id, (data) => {
      clearTimeout(timer);
      inflight.delete(model);
      if (!data || data.error) return resolve(false);
      if (data.geo) setCortexGeometry(data.geo);
      setCortexRegions(model, data.regions);
      resolve(true);
    });
    try {
      w.postMessage({ id, wantGeo: !hasCortexGeometry(), model: slimModel(model) });
    } catch (err) {
      pending.delete(id);
      clearTimeout(timer);
      inflight.delete(model);
      resolve(false);
    }
  });
  inflight.set(model, p);
  return p;
}

/** Fermeture du plugin : on arrête le fil. */
export function stopCortexWorker() {
  if (worker) worker.terminate();
  worker = null;
  if (url) URL.revokeObjectURL(url);
  url = null;
  for (const done of pending.values()) done(null);
  pending.clear();
}

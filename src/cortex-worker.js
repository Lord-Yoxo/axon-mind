// Fil de calcul séparé : la forme du cerveau et ses régions sont calculées ici, sans bloquer
// l'affichage d'Obsidian. Il reçoit un modèle réduit (ce dont les régions ont besoin) et renvoie
// des tableaux transférés (pas de copie).
import { cortexGeometry, cortexRegions } from './cortex.js';

self.onmessage = (e) => {
  const { id, wantGeo, model } = e.data;
  try {
    const out = { id };
    const transfer = [];
    if (wantGeo) {
      const g = cortexGeometry();
      // Copies : le fil garde sa forme pour les prochains calculs.
      out.geo = { n: g.n, pos: g.pos.slice(), nrm: g.nrm.slice(), shade: g.shade.slice(), part: g.part.slice(), local: g.local.slice() };
      for (const k of ['pos', 'nrm', 'shade', 'part', 'local']) transfer.push(out.geo[k].buffer);
    }
    if (model) {
      const r = cortexRegions(model);
      out.regions = r;
      for (const k of ['region', 'owner', 'notePos', 'noteNrm']) transfer.push(r[k].buffer);
    }
    self.postMessage(out, transfer);
  } catch (err) {
    self.postMessage({ id, error: String((err && err.message) || err) });
  }
};

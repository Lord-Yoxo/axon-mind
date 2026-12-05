// Forme Cerveau : le cortex (170 000 grains de poussière), ses régions (une par dossier), le voile
// de nébuleuse, la plongée dans une région ou un sous-dossier, et la qualité automatique.
// Ces méthodes s'ajoutent à la vue AxonView (elles utilisent `this` comme les autres).

import * as THREE from 'three';
import { t } from './i18n.js';
import { dustColor } from './palettes.js';
import { cortexGeometry, CORTEX_MAX, CORTEX_QUALITY } from './cortex.js';
import { DIVE_LINE_VERT, DIVE_LINE_FRAG, WAVE_VERT, WAVE_FRAG } from './shaders.js';
import { clamp, fmt, hash01 } from './util.js';

const DEG = Math.PI / 180;
/** Formes où l'on peut aussi plonger dans un dossier (en plus du cerveau). */
export const FLAT_DIVE = new Set(['molecule', 'micro', 'wheel', 'galaxy']);

class BrainView {
  /** Le cortex : la géométrie (calculée une fois) et, pour ce coffre, la région et la note de chaque grain. */
  buildCortex(L) {
    if (!L.cortex || !this.cortexMat) return;
    if (!this.cortexPoints) {
      const geo = cortexGeometry();
      const n = geo.n;
      this.cortexN = n;
      this.cortexCol = new Float32Array(n * 3);
      this.cortexColFrom = new Float32Array(n * 3);
      this.cortexColTo = new Float32Array(n * 3);
      this.cortexMatch = new Float32Array(n);
      this.cortexRegion = new Float32Array(n);
      const phase = new Float32Array(n);
      for (let i = 0; i < n; i++) phase[i] = hash01(i, 7401);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(geo.pos, 3));
      g.setAttribute('aNormal', new THREE.BufferAttribute(geo.nrm, 3));
      g.setAttribute('aShade', new THREE.BufferAttribute(geo.shade, 1));
      g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
      g.setAttribute('aColor', new THREE.BufferAttribute(this.cortexCol, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('aMatch', new THREE.BufferAttribute(this.cortexMatch, 1).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('aRegion', new THREE.BufferAttribute(this.cortexRegion, 1).setUsage(THREE.DynamicDrawUsage));
      this.cortexPoints = new THREE.Points(g, this.cortexMat);
      this.cortexPoints.frustumCulled = false;
      this.cortexPoints.renderOrder = -2;
      this.cortexPoints.visible = false;
      this.group.add(this.cortexPoints);
      this.cortexGeo = geo;
    }
    this.cortexL = L;
    // Normales des notes (les étoiles vues de profil s'effacent).
    const an = this.notePoints && this.notePoints.geometry.attributes.aNrm;
    if (an && an.array.length === L.cortex.noteNrm.length) {
      an.array.set(L.cortex.noteNrm);
      an.needsUpdate = true;
    }
    // Sous-dossier de chaque note (index dans la liste de sa région), -1 si sa région n'en a pas.
    this.subIdx = new Int16Array(this.model ? this.model.notes.length : 0).fill(-1);
    for (const list of L.cortex.subs || []) if (list) list.forEach((sb, si) => sb.notes.forEach((ni) => (this.subIdx[ni] = si)));
    this.buildHaze();
    const reg = L.cortex.region;
    for (let i = 0; i < this.cortexN; i++) this.cortexRegion[i] = reg[i];
    this.cortexPoints.geometry.attributes.aRegion.needsUpdate = true;
    this.updateCortexRange();
    if (this.noteRaw) {
      this.computeCortexColors();
      this.cortexCol.set(this.cortexColTo);
      this.cortexPoints.geometry.attributes.aColor.needsUpdate = true;
    }
    this.updateCortexMatch();
  }

  /** Couleur de chaque grain : celle de sa note (dossier, date, liens, une seule couleur…), un peu fondue. */
  computeCortexColors() {
    const L = this.cortexL;
    if (!L || !this.cortexColTo || !this.model) return;
    const own = L.cortex.owner;
    const raw = this.noteRaw || this.noteColTo;
    const dc = dustColor(this.palette());
    const shade = this.cortexGeo.shade;
    const out = this.cortexColTo;
    const N = this.model.notes.length;
    const reg = L.cortex.region;
    const G = this.model.groups.length;
    const avg = new Float64Array(G * 4);
    for (let i = 0; i < this.cortexN; i++) {
      const o = own[i];
      let r = dc[0];
      let g = dc[1];
      let b = dc[2];
      if (o >= 0 && o < N) {
        r = raw[o * 3] * 0.86 + dc[0] * 0.14;
        g = raw[o * 3 + 1] * 0.86 + dc[1] * 0.14;
        b = raw[o * 3 + 2] * 0.86 + dc[2] * 0.14;
      }
      // Tronc cérébral (pas de région) : un peu plus clair, sinon il reste une silhouette sombre.
      if (reg[i] < 0) {
        r = r * 0.78 + 0.26;
        g = g * 0.78 + 0.26;
        b = b * 0.78 + 0.26;
      }
      // Couleurs un peu passées, comme de la poussière d'étoiles (les notes gardent leur éclat).
      const lum = 0.3 * r + 0.55 * g + 0.15 * b;
      r += (lum - r) * 0.22;
      g += (lum - g) * 0.22;
      b += (lum - b) * 0.22;
      // Quelques grains plus clairs, comme des étincelles, surtout sur les crêtes.
      const h = hash01(i, 7402);
      const sp = h < 0.018 * shade[i] ? 0.5 : 0;
      const k = 0.74 + 0.34 * hash01(i, 7403);
      out[i * 3] = (r * (1 - sp) + sp) * k;
      out[i * 3 + 1] = (g * (1 - sp) + sp) * k;
      out[i * 3 + 2] = (b * (1 - sp) + sp) * k;
      const gi = reg[i];
      if (gi >= 0 && (i & 7) === 0) {
        avg[gi * 4] += r;
        avg[gi * 4 + 1] += g;
        avg[gi * 4 + 2] += b;
        avg[gi * 4 + 3]++;
      }
    }
    // Teinte moyenne de chaque région : celle de son voile de nébuleuse.
    this.regionTint = Array.from({ length: G }, (_, gi) => {
      const c = avg[gi * 4 + 3] || 1;
      return [avg[gi * 4] / c, avg[gi * 4 + 1] / c, avg[gi * 4 + 2] / c];
    });
    this.tintHaze();
  }

  /** Voile de nébuleuse : un grand halo très doux par région, de sa couleur (donne la profondeur de la vidéo). */
  buildHaze() {
    if (this.hazeGroup) {
      this.group.remove(this.hazeGroup);
      for (const sp of this.hazeGroup.children) sp.material.dispose();
      this.hazeGroup = null;
    }
    const L = this.cortexL;
    if (!L || !this.cloudTex || !this.model) return;
    const anchors = L.cortex.anchors;
    // Les plus grandes régions seulement (au plus 18 halos).
    const order = anchors
      .map((a, gi) => [a ? this.model.groups[gi].notes.length : -1, gi])
      .filter((x) => x[0] > 0)
      .sort((a, b) => b[0] - a[0])
      .slice(0, 18);
    this.hazeGroup = new THREE.Group();
    for (const [, gi] of order) {
      const a = anchors[gi];
      const m = new THREE.SpriteMaterial({
        map: this.cloudTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(m);
      const c = a.c || a.p;
      sp.position.set(c[0] + a.n[0] * 3, c[1] + a.n[1] * 3, c[2] + a.n[2] * 3);
      const sc = clamp(a.radius * 3.2, 18, 70);
      sp.scale.set(sc, sc * 0.8, 1);
      sp.renderOrder = -3;
      sp.userData.gi = gi;
      this.hazeGroup.add(sp);
    }
    this.group.add(this.hazeGroup);
    this.tintHaze();
  }

  tintHaze() {
    if (!this.hazeGroup || !this.regionTint) return;
    for (const sp of this.hazeGroup.children) {
      const c = this.regionTint[sp.userData.gi];
      if (c) sp.material.color.setRGB(c[0], c[1], c[2]);
    }
  }

  /** Les grains s'allument avec leur note (recherche, dossier, période, note choisie…). */
  updateCortexMatch() {
    if (!this.cortexPoints || !this.cortexL) return;
    const own = this.cortexL.cortex.owner;
    const m = this.match;
    if (!m) this.cortexMatch.fill(0);
    else for (let i = 0; i < this.cortexN; i++) this.cortexMatch[i] = own[i] >= 0 ? m[own[i]] || 0 : 0;
    this.cortexPoints.geometry.attributes.aMatch.needsUpdate = true;
  }

  updateCortexRange() {
    if (!this.cortexPoints) return;
    const q = CORTEX_QUALITY[this.settings.quality] || 1;
    const d = clamp(this.settings.dust, 0, 1);
    // Téléphone et tablette : moitié moins de grains (le cerveau reste lisible, l'appareil reste fluide).
    const nav = (this.win && this.win.navigator) || {};
    const mobile = /Android|iPhone|iPad|iPod/i.test(nav.userAgent || '') ? 0.5 : 1;
    // autoQ : qualité automatique (baisse toute seule si l'appareil n'arrive plus à suivre).
    this.cortexPoints.geometry.setDrawRange(0, Math.round(CORTEX_MAX * q * mobile * (0.4 + 0.6 * d) * (this.autoQ || 1)));
  }

  /**
   * Qualité automatique : sur la forme Cerveau, si l'image tombe sous ~40 images par seconde
   * pendant 4 secondes, on dessine un quart de grains en moins (jamais moins de 35 %).
   * Les pauses (onglet caché, ordinateur occupé) ne comptent pas.
   */
  trackPerf(rawDt) {
    const doc = this.root.ownerDocument;
    if (this.tween || this.intro || (doc && doc.hidden)) {
      this._pf = null;
      return;
    }
    if (!(rawDt > 0) || rawDt > 0.25) return;
    const p = (this._pf = this._pf || { n: 0, sum: 0, slow: 0 });
    p.n++;
    p.sum += rawDt;
    if (p.sum < 2) return;
    const slow = p.sum / p.n > 1 / 40 ? p.slow + 1 : 0;
    this._pf = { n: 0, sum: 0, slow };
    if (slow >= 2 && (this.autoQ || 1) > 0.36) {
      this.autoQ = Math.max(0.35, (this.autoQ || 1) * 0.75);
      this._pf.slow = 0;
      this.updateDustRange(); // poussière et cortex
      // Encore lent : on dessine aussi l'image un peu moins finement.
      if (this.autoQ < 0.7 && this.renderer) {
        const pr = Math.max(1, (this.pixelRatio || 1) * 0.8);
        if (pr < this.renderer.getPixelRatio() - 0.01) {
          this.renderer.setPixelRatio(pr);
          this.onResize();
        }
      }
    }
  }

  /** Région du cortex sous la souris : le grain le plus proche de la caméra dans un petit rayon. */
  pickRegion() {
    const reg = this.cortexL && this.cortexL.cortex.region;
    if (!reg || !this.cortexGeo) return this.setHoverRegion(-1);
    const m = (this._pm = this._pm || new THREE.Matrix4());
    this.group.updateMatrixWorld();
    m.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse).multiply(this.group.matrixWorld);
    const e = m.elements;
    const W = this.width;
    const H = this.height;
    const mx = this.mouse.x;
    const my = this.mouse.y;
    const p = this.cortexGeo.pos;
    const n = this.cortexPoints.geometry.drawRange.count;
    const step = Math.max(1, Math.floor(n / 30000));
    const R = 10;
    let best = -1;
    let bestW = Infinity;
    for (let i = 0; i < n; i += step) {
      const x = p[i * 3];
      const y = p[i * 3 + 1];
      const z = p[i * 3 + 2];
      const w = e[3] * x + e[7] * y + e[11] * z + e[15];
      if (w <= 0 || w >= bestW) continue;
      const sx = (((e[0] * x + e[4] * y + e[8] * z + e[12]) / w) * 0.5 + 0.5) * W;
      if (Math.abs(sx - mx) > R) continue;
      const sy = ((-(e[1] * x + e[5] * y + e[9] * z + e[13]) / w) * 0.5 + 0.5) * H;
      if (Math.abs(sy - my) > R) continue;
      bestW = w;
      best = i;
    }
    const gi = best >= 0 ? reg[best] : -1;
    // Dans un dossier qui a des sous-dossiers : le coin survolé (celui de la note qui porte ce grain).
    let si = -1;
    if (gi >= 0 && this.dive && this.dive.gi === gi && this.subIdx) {
      const o = this.cortexL.cortex.owner[best];
      si = o >= 0 ? this.subIdx[o] : -1;
    }
    this.setHoverRegion(gi, si);
  }

  setHoverRegion(gi, si = -1) {
    if (gi === this.hoverRegion && si === this.hoverSub) return;
    this.hoverRegion = gi;
    this.hoverSub = si;
    const tip = this.regionTip;
    if (!tip) return;
    const subs = gi >= 0 && this.cortexL && this.cortexL.cortex.subs ? this.cortexL.cortex.subs[gi] : null;
    const sb = si >= 0 && subs ? subs[si] : null;
    const inDive = this.dive && this.dive.gi === gi;
    const show = gi >= 0 && !!this.model && !!this.model.groups[gi] && (!inDive || (!!sb && si !== this.dive.si));
    if (show) {
      const g = this.model.groups[gi];
      const cnt = sb ? sb.notes.length : g.notes.length;
      this.regionTipDot.style.color = this.folderCss(gi);
      this.regionTipName.textContent = sb ? this.subName(gi, sb) : g.short;
      this.regionTipCount.textContent = cnt === 1 ? t('diveOne') : t('diveCount', { n: fmt(cnt) });
      this.regionTipHint.textContent = t('diveHint');
    }
    tip.classList.toggle('show', show);
    if (this.renderer && this.hover < 0) this.renderer.domElement.style.cursor = show ? 'pointer' : '';
  }

  // ------------------------------------------------------------ plongée
  /** Plonger dans une région du cerveau : la caméra s'approche, le reste s'éteint, les notes ont leur nom. */
  diveInto(gi, si = -1) {
    const m = this.model;
    if (m && m.groups[gi] && FLAT_DIVE.has(this.view)) return this.diveFlat(gi);
    if (!m || this.view !== 'brain' || !m.groups[gi]) return;
    const L = this.layout('brain');
    const a = L.cortex && L.cortex.anchors[gi];
    if (!a) return;
    if (this.sel >= 0) this.clearSelection(false);
    const g = m.groups[gi];
    const subs = (L.cortex.subs && L.cortex.subs[gi]) || null;
    // si ≥ 0 : un sous-dossier de la région (deuxième niveau de plongée).
    const sb = si >= 0 && subs && subs[si] ? subs[si] : null;
    const list = sb ? sb.notes : g.notes;
    const name = sb ? this.subName(gi, sb) : g.short;
    const mask = new Uint8Array(m.notes.length);
    for (const ni of list) mask[ni] = 1;
    const hl = { kind: 'cat', key: sb ? `cat:sub:${gi}:${si}` : 'cat:folder:' + gi, label: name, mask, count: list.length };
    this.dive = { gi, si: sb ? si : -1, hl }; // remplace directement une plongée en cours
    this.setHighlight(hl);
    this.syncFolderBar();
    this.setHoverRegion(-1);
    this.spinHold = true;
    // La caméra vient en face de la région (ou du sous-dossier), à une distance qui dépend de sa taille.
    this.group.updateMatrixWorld();
    const p = new THREE.Vector3(...(sb ? sb.c : a.c || a.p)).applyMatrix4(this.group.matrixWorld);
    const nrm = new THREE.Vector3(...(sb ? sb.n : a.n)).transformDirection(this.group.matrixWorld);
    const cur = this.camera.position.clone().sub(p).normalize();
    const dir = nrm.multiplyScalar(0.78).add(cur.multiplyScalar(0.22)).normalize();
    // Assez loin pour voir toute la zone (rayon qui contient 90 % de ses notes), pas plus.
    const radius = sb ? sb.radius : a.radius;
    const fit = radius / Math.tan((this.camera.fov * DEG) / 2) / Math.min(1, this.camera.aspect || 1);
    const dist = clamp(fit * 1.15 + 8, sb ? 18 : 26, 150);
    this.camTween = {
      start: performance.now(),
      dur: this.strongReduce ? 1 : sb ? 1100 : 1500,
      fromPos: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      toPos: p.clone().addScaledVector(dir, dist),
      toTarget: p,
    };
    this.userCam = true;
    // Pastille en haut : retour (cerveau entier, ou le dossier depuis un sous-dossier), nom, nombre de notes.
    this.diveBackTxt.textContent = sb ? g.short : t('diveBack');
    this.diveBackBtn.title = sb ? t('diveUpTitle', { name: g.short }) : t('diveBackTitle');
    this.diveDot.style.color = this.folderCss(gi);
    this.diveName.textContent = name;
    this.diveCount.textContent = list.length === 1 ? t('diveOne') : t('diveCount', { n: fmt(list.length) });
    this.divePill.classList.add('is-on');
    // Noms des notes : bien lisibles pour les plus liées, en fondu pour les suivantes (comme la vidéo).
    const top = [...list].sort((x, y) => m.notes[y].deg - m.notes[x].deg || x - y).slice(0, sb ? 16 : 20);
    const maxDeg = Math.max(1, ...top.map((ni) => m.notes[ni].deg));
    const nn = L.cortex.noteNrm;
    const labels = top.map((ni, r) => ({
      text: m.notes[ni].name,
      x: L.pos[ni * 3],
      y: L.pos[ni * 3 + 1],
      z: L.pos[ni * 3 + 2],
      n: [nn[ni * 3], nn[ni * 3 + 1], nn[ni * 3 + 2]],
      align: 'left',
      kind: 'star',
      weight: r < 7 ? 0.62 + 0.38 * Math.sqrt(m.notes[ni].deg / maxDeg) : 0.18 * (1 - (r - 7) / 13),
    }));
    // Dans un dossier : le nom de chacun de ses sous-dossiers, au-dessus de son coin (on peut y plonger).
    // (placés en premier : ils passent avant les noms de notes quand la place manque)
    if (!sb && subs)
      subs.forEach((s, k) =>
        labels.unshift({
          text: this.subName(gi, s),
          sub: fmt(s.notes.length),
          x: s.c[0] + s.n[0] * 3,
          y: s.c[1] + s.n[1] * 3,
          z: s.c[2] + s.n[2] * 3,
          n: s.n,
          align: 'center',
          kind: 'sub',
          gi,
          si: k,
        })
      );
    this.setLabels({ key: 'brain', labels, frame: L.frame, declutter: true }, this.strongReduce ? 0 : 700);
    this.buildDiveLines(gi, sb ? mask : null);
  }

  /** Nom affiché d'un sous-dossier (les notes posées directement dans le dossier : « à la racine »). */
  subName(gi, sb) {
    const g = this.model.groups[gi];
    if (!sb.key || sb.key === g.key || !sb.key.includes('/')) return t('diveRootNotes');
    return sb.key.split('/').pop();
  }

  /** Remonter d'un niveau : du sous-dossier à son dossier, du dossier au cerveau entier. */
  diveUp() {
    if (!this.dive) return;
    if (this.dive.si >= 0) this.diveInto(this.dive.gi);
    else this.exitDive();
  }

  exitDive({ keepHl = false, fly = true } = {}) {
    const d = this.dive;
    if (!d) return;
    this.dive = null;
    this.divePill.classList.remove('is-on');
    if (!keepHl && this.hl === d.hl) {
      if (this.sel >= 0) this.clearSelection(false);
      this.setHighlight(null);
    }
    this.syncFolderBar();
    this.spinHold = false;
    if ((this.view === 'brain' || FLAT_DIVE.has(this.view)) && this.model) {
      this.setLabels(this.layout(this.view), 250);
      if (fly) {
        this.userCam = false;
        this.flyCamera(this.layout(this.view), 1300);
      }
    }
  }

  /** Centre et taille d'un dossier dans la forme affichée (calculés une fois par forme). */
  groupSpot(L, gi) {
    L._spots = L._spots || [];
    if (L._spots[gi]) return L._spots[gi];
    const g = this.model.groups[gi];
    const P = L.pos;
    const c = [0, 0, 0];
    for (const ni of g.notes) for (let j = 0; j < 3; j++) c[j] += P[ni * 3 + j] / g.notes.length;
    const ds = g.notes.map((ni) => Math.hypot(P[ni * 3] - c[0], P[ni * 3 + 1] - c[1], P[ni * 3 + 2] - c[2])).sort((a, b) => a - b);
    const r = Math.max(4, ds[Math.min(ds.length - 1, Math.floor(ds.length * 0.88))] || 4);
    return (L._spots[gi] = { c, r });
  }

  /** Normale « vers l'extérieur » d'une note, pour soulever les liens de la plongée hors du nuage. */
  flatNormal(L, gi, ni) {
    if (L.key === 'wheel') return [0, 0, 1];
    const c = this.groupSpot(L, gi).c;
    const v = [L.pos[ni * 3] - c[0], L.pos[ni * 3 + 1] - c[1], L.pos[ni * 3 + 2] - c[2]];
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return v.map((x) => x / l);
  }

  /**
   * Plonger dans un dossier d'une autre forme (Molécule, Microscope, Roue, Galaxie) : la caméra
   * s'approche de son nuage, le reste s'éteint, ses notes ont leur nom et leurs liens en constellations.
   */
  diveFlat(gi) {
    const m = this.model;
    const L = this.layout(this.view);
    if (!m || !L || !m.groups[gi]) return;
    if (this.sel >= 0) this.clearSelection(false);
    const g = m.groups[gi];
    const spot = this.groupSpot(L, gi);
    const mask = new Uint8Array(m.notes.length);
    for (const ni of g.notes) mask[ni] = 1;
    const hl = { kind: 'cat', key: 'cat:folder:' + gi, label: g.short, mask, count: g.notes.length };
    this.dive = { gi, si: -1, hl, flat: true };
    this.setHighlight(hl);
    this.syncFolderBar();
    this.setHoverRegion(-1);
    this.spinHold = true;
    this.group.updateMatrixWorld();
    const p = new THREE.Vector3(...spot.c).applyMatrix4(this.group.matrixWorld);
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    const fit = spot.r / Math.tan((this.camera.fov * DEG) / 2) / Math.min(1, this.camera.aspect || 1);
    const dist = clamp(fit * 1.3 + 6, 14, 600);
    this.camTween = {
      start: performance.now(),
      dur: this.strongReduce ? 1 : 1300,
      fromPos: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      toPos: p.clone().addScaledVector(dir, dist),
      toTarget: p,
    };
    this.userCam = true;
    this.diveBackTxt.textContent = t('diveBackView');
    this.diveBackBtn.title = t('diveBackViewTitle');
    this.diveDot.style.color = this.folderCss(gi);
    this.diveName.textContent = g.short;
    this.diveCount.textContent = g.notes.length === 1 ? t('diveOne') : t('diveCount', { n: fmt(g.notes.length) });
    this.divePill.classList.add('is-on');
    const top = [...g.notes].sort((x, y) => m.notes[y].deg - m.notes[x].deg || x - y).slice(0, 18);
    const maxDeg = Math.max(1, ...top.map((ni) => m.notes[ni].deg));
    const labels = top.map((ni, r) => ({
      text: m.notes[ni].name,
      x: L.pos[ni * 3],
      y: L.pos[ni * 3 + 1],
      z: L.pos[ni * 3 + 2],
      align: 'left',
      kind: 'star',
      weight: r < 7 ? 0.62 + 0.38 * Math.sqrt(m.notes[ni].deg / maxDeg) : 0.18 * (1 - (r - 7) / 11),
    }));
    this.setLabels({ key: this.view, labels, frame: L.frame, declutter: true }, this.strongReduce ? 0 : 600);
    this.buildDiveLines(gi, null, { L, nrm: (ni) => this.flatNormal(L, gi, ni), radius: spot.r });
  }

  /** Dossier sous la souris dans une forme « à plat » : le nuage dont le centre est assez proche. */
  pickGroupFlat() {
    const L = this.layouts[this.view];
    if (!L || !this.model) return this.setHoverRegion(-1);
    this.group.updateMatrixWorld();
    const v = (this._pv = this._pv || new THREE.Vector3());
    let best = -1;
    let bestK = 1;
    const W = this.width;
    const H = this.height;
    for (const g of this.model.groups) {
      if (!g.notes.length) continue;
      const s = this.groupSpot(L, g.idx);
      v.set(...s.c).applyMatrix4(this.group.matrixWorld);
      const dCam = v.distanceTo(this.camera.position);
      v.project(this.camera);
      if (v.z > 1) continue;
      const sx = (v.x * 0.5 + 0.5) * W;
      const sy = (-v.y * 0.5 + 0.5) * H;
      // Rayon du nuage à l'écran.
      const pxR = (s.r / (2 * dCam * Math.tan((this.camera.fov * DEG) / 2))) * H;
      const k = Math.hypot(this.mouse.x - sx, this.mouse.y - sy) / Math.max(10, pxR * 0.9);
      if (k < bestK) {
        bestK = k;
        best = g.idx;
      }
    }
    this.setHoverRegion(best);
  }

  /**
   * Les liens de la région, comme dans la vidéo : de petites constellations autour des notes les plus
   * liées, en courbes qui partent de ces notes et se déroulent à l'arrivée de la caméra.
   */
  buildDiveLines(gi, subMask = null, opts = null) {
    if (this.diveLines) {
      this.group.remove(this.diveLines);
      this.diveLines.geometry.dispose();
      this.diveLines = null;
    }
    const m = this.model;
    const L = opts ? opts.L : this.layout('brain');
    const nn = opts ? null : L.cortex.noteNrm;
    const nrmOf = (ni) => (opts ? opts.nrm(ni) : [nn[ni * 3], nn[ni * 3 + 1], nn[ni * 3 + 2]]);
    const P = L.pos;
    const pairs = m.pairs;
    const c = this.folderCol || this.groupCol;
    const grp = m.groups[gi];
    const anchor = opts ? { radius: opts.radius } : L.cortex.anchors[gi];
    const inSet = (ni) => m.notes[ni].gi === gi && (!subMask || subMask[ni]);
    const members = grp.notes.filter(inSet);
    const n = members.length;
    if (n < 2) return;
    const col = [0, 1, 2].map((j) => Math.min(1, c[gi * 3 + j] * 0.62 + 0.38));
    // Les notes « centres » : les plus liées de la région.
    const byDeg = [...members].sort((x, y) => m.notes[y].deg - m.notes[x].deg || x - y);
    const H = clamp(Math.round(n / 9), 2, 9);
    const hub = new Set(byDeg.slice(0, H).filter((ni) => m.notes[ni].deg > 0));
    const R = Math.max(4, (subMask ? 0.6 : 1) * ((anchor && anchor.radius) || 20));
    const cand = [];
    for (let k = 0; k < pairs.length; k += 2) {
      const a = pairs[k];
      const b = pairs[k + 1];
      if (!inSet(a) || !inSet(b)) continue;
      const len = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
      const hb = hub.has(a) || hub.has(b) ? 2.2 : 0.6;
      const sc = (hb * (1 + Math.log1p(m.notes[a].deg + m.notes[b].deg)) * (0.9 + 0.2 * hash01(k, 951))) / (1 + (len / (0.45 * R)) ** 2);
      // La courbe part toujours de la note la plus liée.
      const src = hub.has(a) || (!hub.has(b) && m.notes[a].deg >= m.notes[b].deg) ? a : b;
      cand.push([sc, src, src === a ? b : a, k, len]);
    }
    cand.sort((x, y) => y[0] - x[0]);
    // Des constellations locales : d'abord les liens courts ; on n'accepte des liens plus longs
    // que s'il n'y a presque rien d'autre.
    const near = cand.filter((cd) => cd[4] <= 0.5 * R);
    const pool = near.length >= 6 ? near : cand.filter((cd) => cd[4] <= 0.85 * R);
    const maxLinks = Math.round(clamp(10 + n * 0.12, 10, 42));
    const fan = new Map();
    const chosen = [];
    for (const cd of pool) {
      if (chosen.length >= maxLinks) break;
      const [, a, b] = cd;
      // Pas plus de 8 rayons par centre ni de 3 liens par petite étoile : des grappes, pas un filet.
      const fa = fan.get(a) || 0;
      const fb = fan.get(b) || 0;
      if (fa >= (hub.has(a) ? 8 : 3) || fb >= (hub.has(b) ? 8 : 3)) continue;
      fan.set(a, fa + 1);
      fan.set(b, fb + 1);
      chosen.push(cd);
    }
    const SEG = 18;
    const pos = [];
    const cols = [];
    const ts = [];
    for (const [, a, b, k] of chosen) {
      const pa = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]];
      const pb = [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]];
      const d = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
      const len = Math.hypot(d[0], d[1], d[2]) || 1;
      const dir = d.map((v) => v / len);
      const na = nrmOf(a);
      const nb = nrmOf(b);
      let nr = [na[0] + nb[0], na[1] + nb[1], na[2] + nb[2]];
      const nl = Math.hypot(nr[0], nr[1], nr[2]) || 1;
      nr = nr.map((v) => v / nl);
      // Côté : perpendiculaire au lien, à plat sur le cortex ; la courbe s'y balance (vrille douce).
      const side = [nr[1] * dir[2] - nr[2] * dir[1], nr[2] * dir[0] - nr[0] * dir[2], nr[0] * dir[1] - nr[1] * dir[0]];
      const sg = hash01(k, 952) < 0.5 ? -1 : 1;
      const lift = 0.16 * len + 0.4;
      const s1 = sg * (0.2 + 0.16 * hash01(k, 953)) * len;
      const s2 = -sg * 0.12 * len * hash01(k, 954);
      const c1 = [0, 1, 2].map((j) => pa[j] + dir[j] * 0.28 * len + nr[j] * lift + side[j] * s1);
      const c2 = [0, 1, 2].map((j) => pb[j] - dir[j] * 0.28 * len + nr[j] * lift * 0.8 + side[j] * s2);
      const at = (tt) => {
        const u = 1 - tt;
        return [0, 1, 2].map((j) => u * u * u * pa[j] + 3 * u * u * tt * c1[j] + 3 * u * tt * tt * c2[j] + tt * tt * tt * pb[j]);
      };
      let prev = pa;
      for (let sgi = 1; sgi <= SEG; sgi++) {
        const t0 = (sgi - 1) / SEG;
        const t1 = sgi / SEG;
        const q = at(t1);
        pos.push(...prev, ...q);
        // Plus lumineux au départ (la note centre), plus fin vers l'arrivée.
        const k0 = 1 - 0.5 * t0;
        const k1 = 1 - 0.5 * t1;
        cols.push(col[0] * k0, col[1] * k0, col[2] * k0, col[0] * k1, col[1] * k1, col[2] * k1);
        ts.push(t0, t1);
        prev = q;
      }
    }
    if (!pos.length) return;
    if (!this.diveMat) {
      this.diveMat = new THREE.ShaderMaterial({
        vertexShader: DIVE_LINE_VERT,
        fragmentShader: DIVE_LINE_FRAG,
        uniforms: { uOpacity: { value: 0 }, uGrow: { value: 0 } },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(cols), 3));
    g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(ts), 1));
    this.diveLines = new THREE.LineSegments(g, this.diveMat);
    this.diveLines.frustumCulled = false;
    this.diveLines.renderOrder = 1;
    this.group.add(this.diveLines);
    this.diveAlpha = 0;
    this.diveGrow = 0;
  }

  updateDiveLines(dt) {
    if (!this.diveLines) return;
    const want = this.dive && !this.camTween ? 1 : 0;
    this.diveAlpha = (this.diveAlpha || 0) + (want - (this.diveAlpha || 0)) * Math.min(1, dt * (want ? 2.5 : 6));
    // Les courbes se déroulent depuis les notes centres (tout de suite si « réduire les animations »).
    if (want) this.diveGrow = this.strongReduce ? 1.2 : Math.min(1.2, (this.diveGrow || 0) + dt * 1.1);
    const u = this.diveMat.uniforms;
    u.uGrow.value = this.diveGrow || 0;
    u.uOpacity.value = 0.62 * this.diveAlpha * Math.min(1.2, this.settings.brightness);
    this.diveLines.visible = u.uOpacity.value > 0.003;
    if (!this.dive && this.diveAlpha < 0.003) {
      this.group.remove(this.diveLines);
      this.diveLines.geometry.dispose();
      this.diveLines = null;
    }
  }

  /**
   * Survol d'une note : ses liens s'allument en arcs fins vers ses voisines, qui se déroulent depuis
   * elle (dans toutes les formes). Les arcs penchent sur le côté à l'écran pour rester visibles.
   */
  buildHoverLines(i) {
    // Plus de survol : les arcs s'éteignent en fondu (updateHoverLines), on ne les retire pas d'un coup.
    if (i < 0) return;
    if (this.hoverLines && this.hoverLines.userData.i === i) return;
    if (this.hoverLines) {
      this.group.remove(this.hoverLines);
      this.hoverLines.geometry.dispose();
      this.hoverLines = null;
    }
    const m = this.model;
    if (!m || !m.adj[i] || !m.adj[i].length || this.intro) return;
    const P = this.cur;
    const nb = [...m.adj[i]].sort((a, b) => m.notes[b].deg - m.notes[a].deg || a - b).slice(0, 40);
    const c = this.noteColTo;
    const col = [0, 1, 2].map((j) => Math.min(1, c[i * 3 + j] * 0.7 + 0.35));
    // Direction de la caméra dans le repère de la forme (pour pencher les arcs de côté).
    this.group.updateMatrixWorld();
    const inv = new THREE.Matrix4().copy(this.group.matrixWorld).invert();
    const camL = this.camera.position.clone().applyMatrix4(inv);
    const SEG = 16;
    const pos = [];
    const cols = [];
    const ts = [];
    const pa = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    nb.forEach((j, k) => {
      const pb = [P[j * 3], P[j * 3 + 1], P[j * 3 + 2]];
      const d = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
      const len = Math.hypot(d[0], d[1], d[2]) || 1;
      const mid = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, (pa[2] + pb[2]) / 2];
      const vd = [camL.x - mid[0], camL.y - mid[1], camL.z - mid[2]];
      let sd = [d[1] * vd[2] - d[2] * vd[1], d[2] * vd[0] - d[0] * vd[2], d[0] * vd[1] - d[1] * vd[0]];
      const sl = Math.hypot(sd[0], sd[1], sd[2]) || 1;
      sd = sd.map((x) => x / sl);
      const h = len * (0.16 + 0.1 * hash01(j, 961)) * (hash01(i * 31 + j, 962) < 0.5 ? -1 : 1);
      const ctrl = [mid[0] + sd[0] * h, mid[1] + sd[1] * h, mid[2] + sd[2] * h];
      let prev = pa;
      for (let s = 1; s <= SEG; s++) {
        const t0 = (s - 1) / SEG;
        const t1 = s / SEG;
        const u = 1 - t1;
        const q = [0, 1, 2].map((x) => u * u * pa[x] + 2 * u * t1 * ctrl[x] + t1 * t1 * pb[x]);
        pos.push(...prev, ...q);
        const k0 = 1 - 0.55 * t0;
        const k1 = 1 - 0.55 * t1;
        cols.push(col[0] * k0, col[1] * k0, col[2] * k0, col[0] * k1, col[1] * k1, col[2] * k1);
        // Les liens partent l'un après l'autre (petit décalage), comme une étoile qui s'allume.
        const off = (k / Math.max(1, nb.length)) * 0.25;
        ts.push(t0 + off, t1 + off);
        prev = q;
      }
    });
    if (!this.hoverMat) {
      this.hoverMat = new THREE.ShaderMaterial({
        vertexShader: DIVE_LINE_VERT,
        fragmentShader: DIVE_LINE_FRAG,
        uniforms: { uOpacity: { value: 0 }, uGrow: { value: 0 } },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(cols), 3));
    g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(ts), 1));
    this.hoverLines = new THREE.LineSegments(g, this.hoverMat);
    this.hoverLines.userData.i = i;
    this.hoverLines.frustumCulled = false;
    this.hoverLines.renderOrder = 2;
    this.group.add(this.hoverLines);
    this.hoverGrow = this.strongReduce ? 1.4 : 0;
  }

  updateHoverLines(dt) {
    if (!this.hoverLines) return;
    const on = this.hover >= 0 && this.hover === this.hoverLines.userData.i && !this.tween;
    this.hoverAlpha = (this.hoverAlpha || 0) + ((on ? 1 : 0) - (this.hoverAlpha || 0)) * Math.min(1, dt * (on ? 8 : 10));
    if (on) this.hoverGrow = Math.min(1.4, (this.hoverGrow || 0) + dt * 2.6);
    const u = this.hoverMat.uniforms;
    u.uGrow.value = this.hoverGrow || 0;
    u.uOpacity.value = 0.7 * this.hoverAlpha * Math.min(1.2, this.settings.brightness);
    this.hoverLines.visible = u.uOpacity.value > 0.003;
    if (!on && this.hoverAlpha < 0.003) {
      this.group.remove(this.hoverLines);
      this.hoverLines.geometry.dispose();
      this.hoverLines = null;
    }
  }

  /** Début du texte d'une note (sans la mise en forme), lu une fois puis gardé en mémoire. */
  noteSnippet(n) {
    this.snips = this.snips || new Map();
    const hit = this.snips.get(n.path);
    if (hit && hit.mtime === n.mtime) return Promise.resolve(hit.text);
    const vault = this.app && this.app.vault;
    if (!vault || !vault.cachedRead || !n.file) return Promise.resolve('');
    return vault
      .cachedRead(n.file)
      .then((raw) => {
        let s = String(raw || '');
        s = s.replace(/^---\n[\s\S]*?\n---\n?/, ''); // propriétés
        s = s.replace(/^\s*#\s+[^\n]*\n/, ''); // premier titre (souvent le nom de la note, déjà affiché)
        s = s.replace(/```[\s\S]*?```/g, ' '); // blocs de code
        s = s.replace(/!\[\[[^\]]*\]\]|!\[[^\]]*\]\([^)]*\)/g, ' '); // images
        s = s.replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2'); // [[lien|texte]]
        s = s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1'); // [texte](adresse)
        s = s.replace(/^#{1,6}\s+/gm, '').replace(/[*_`>~=]+/g, '').replace(/^\s*[-+]\s+(\[.\]\s*)?/gm, '');
        s = s.replace(/\s+/g, ' ').trim();
        const text = s.length > 150 ? s.slice(0, 150).replace(/\s+\S*$/, '') + '…' : s;
        this.snips.set(n.path, { mtime: n.mtime, text });
        if (this.snips.size > 400) this.snips.delete(this.snips.keys().next().value);
        return text;
      })
      .catch(() => '');
  }

  /** Notes vivantes : 1 pour une note modifiée à l'instant, 0 au-delà de 24 heures. */
  updateFresh() {
    const a = this.notePoints && this.notePoints.geometry.attributes.aFresh;
    if (!a || !this.model) return;
    const now = Date.now();
    this.model.notes.forEach((n, i) => {
      a.array[i] = clamp(1 - (now - (n.mtime || 0)) / 864e5, 0, 1);
    });
    a.needsUpdate = true;
  }

  /** On vient d'écrire dans une note : son étoile s'anime et une onde part d'elle. */
  pulseNote(path) {
    if (!this.model || !this.notePoints) return;
    const i = this.model.notes.findIndex((n) => n.path === path);
    if (i < 0) return;
    const a = this.notePoints.geometry.attributes.aFresh;
    if (a) {
      a.array[i] = 1;
      a.needsUpdate = true;
    }
    if (this.reduceMotion) return;
    this.waves = (this.waves || []).filter((w) => w.age < 1).slice(-7);
    this.waves.push({ i, age: 0 });
  }

  updateWaves(dt) {
    const list = this.waves || [];
    if (!list.length && !this.wavePoints) return;
    if (!this.wavePoints) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
      g.setAttribute('aAge', new THREE.BufferAttribute(new Float32Array(8).fill(1), 1));
      g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
      this.waveMat = new THREE.ShaderMaterial({
        vertexShader: WAVE_VERT,
        fragmentShader: WAVE_FRAG,
        uniforms: { uScale: { value: 800 } },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      });
      this.wavePoints = new THREE.Points(g, this.waveMat);
      this.wavePoints.frustumCulled = false;
      this.wavePoints.renderOrder = 3;
      this.group.add(this.wavePoints);
    }
    const g = this.wavePoints.geometry;
    const P = g.attributes.position.array;
    const A = g.attributes.aAge.array;
    const C = g.attributes.aColor.array;
    const c = this.noteColTo;
    A.fill(1);
    let k = 0;
    for (const w of list) {
      w.age += dt / 1.6;
      if (w.age >= 1 || k >= 8 || !this.model.notes[w.i]) continue;
      for (let j = 0; j < 3; j++) {
        P[k * 3 + j] = this.cur[w.i * 3 + j];
        C[k * 3 + j] = c[w.i * 3 + j];
      }
      A[k] = w.age;
      k++;
    }
    this.waves = list.filter((w) => w.age < 1);
    this.waveMat.uniforms.uScale.value = this.noteMat.uniforms.uScale.value;
    g.attributes.position.needsUpdate = true;
    g.attributes.aAge.needsUpdate = true;
    g.attributes.aColor.needsUpdate = true;
    this.wavePoints.visible = k > 0;
  }

  /** Clavier : montre le dossier suivant (ou précédent), du plus gros au plus petit ; Entrée y plonge. */
  kbStep(d) {
    const m = this.model;
    if (!m || !m.groups.length) return;
    const order = [...m.groups].filter((g) => g.notes.length).sort((a, b) => b.notes.length - a.notes.length || a.idx - b.idx).map((g) => g.idx);
    const cur = order.indexOf(this.kbRegion);
    const gi = order[(cur + d + order.length * 2) % order.length];
    this.kbRegion = gi;
    // Centre du dossier à l'écran : là où la bulle s'affiche.
    let c = null;
    if (this.view === 'brain' && this.cortexL) {
      const a = this.cortexL.cortex.anchors[gi];
      c = a && (a.c || a.p);
    } else if (this.layouts[this.view]) c = this.groupSpot(this.layouts[this.view], gi).c;
    if (!c) return;
    this.group.updateMatrixWorld();
    const v = new THREE.Vector3(...c).applyMatrix4(this.group.matrixWorld).project(this.camera);
    this.mouse = { x: (v.x * 0.5 + 0.5) * this.width, y: (-v.y * 0.5 + 0.5) * this.height };
    this.mouseDirty = false;
    this.hoverRegion = -2; // force la mise à jour de la bulle
    this.setHoverRegion(gi);
  }

  /** Galaxie : les anneaux d'orbite, en traits fins bleu glacé. */
  buildRings(L) {
    if (this.orbitLines) {
      this.group.remove(this.orbitLines);
      this.orbitLines.geometry.dispose();
      this.orbitLines = null;
    }
    if (this.webLines) {
      this.group.remove(this.webLines);
      this.webLines.geometry.dispose();
      this.webLines = null;
    }
    // Toile du noyau : des filaments fins entre des nœuds voisins.
    if (L && L.webLines && L.webLines.length) {
      if (!this.webMat) {
        this.webMat = new THREE.LineBasicMaterial({
          color: new THREE.Color(0.7, 0.86, 1.0),
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthTest: false,
          depthWrite: false,
        });
      }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.BufferAttribute(L.webLines, 3));
      this.webLines = new THREE.LineSegments(wg, this.webMat);
      this.webLines.frustumCulled = false;
      this.webLines.renderOrder = -1;
      this.webLines.visible = false;
      this.group.add(this.webLines);
    }
    if (!L || !L.ringLines || !L.ringLines.length) return;
    if (!this.orbitMat) {
      this.orbitMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(0.78, 0.9, 1.0),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(L.ringLines, 3));
    this.orbitLines = new THREE.LineSegments(g, this.orbitMat);
    this.orbitLines.frustumCulled = false;
    this.orbitLines.renderOrder = -1;
    this.orbitLines.visible = false;
    this.group.add(this.orbitLines);
  }

  /** Nom de la région survolée, à côté de la souris. */
  placeRegionTip() {
    if (!this.regionTip || !this.mouse || !this.regionTip.classList.contains('show')) return;
    const flip = this.mouse.x > this.width - 260;
    this.regionTip.style.transform = `translate(${(this.mouse.x + (flip ? -14 : 14)).toFixed(0)}px,${(this.mouse.y + 16).toFixed(0)}px)${flip ? ' translate(-100%,0)' : ''}`;
  }

  /** Le cortex : apparition (les grains arrivent de loin), luminosité, survol et plongée. */
  updateCortex(dt, t) {
    if (!this.cortexPoints) return;
    const s = this.settings;
    const it = this.intro;
    const want = this.view === 'brain' && this.cortexL && !(it && it.phase === 'seed') ? 1 : 0;
    // Il se forme en ~1,7 s (plus vite en LARP), et se disperse en ~0,6 s quand on quitte le cerveau.
    const speed = want ? (this.arp ? 1.1 : it ? 0.5 : 0.62) : 1.7;
    this.cortexMorph = clamp(this.cortexMorph + (want ? 1 : -1) * dt * speed, 0, 1);
    const u = this.cortexMat.uniforms;
    this.cortexPoints.visible = this.cortexMorph > 0.001;
    if (!this.cortexPoints.visible) return;
    const kf = Math.min(1, dt * 4);
    this.focusAmt += ((this.dive ? 1 : 0) - this.focusAmt) * kf;
    this.hoverAmt += ((this.hoverRegion >= 0 && !this.dive ? 1 : 0) - this.hoverAmt) * Math.min(1, dt * 8);
    u.uTime.value = t;
    u.uMorph.value = this.cortexMorph;
    u.uDrift.value = this.reduceMotion ? 0 : 0.12 * (0.4 + 0.6 * s.breathing);
    u.uSize.value = 0.3 * (0.7 + 0.3 * s.pointSize) * this.introPulse;
    // Distance caméra → milieu du cerveau (pour assombrir l'arrière).
    const cc = (this._cc = this._cc || new THREE.Vector3());
    cc.set(0, this.cortexCenter[1], this.cortexCenter[2]).applyMatrix4(this.group.matrixWorld);
    u.uCenterDist.value = cc.distanceTo(this.camera.position);
    // Poussière discrète (comme une nébuleuse) : ce sont les étoiles, les notes, qui doivent briller.
    u.uAlpha.value = 0.46 * (1 + this.flash * 0.6) * s.brightness * (0.6 + 0.4 * clamp(s.dust, 0, 1));
    u.uSearch.value = this.searchVal;
    u.uSearchFloor.value = this.hl ? 0.12 : 0.3;
    u.uFocus.value = this.dive ? this.dive.gi : -9;
    u.uFocusAmt.value = this.focusAmt;
    if (this.hoverRegion >= 0) u.uHover.value = this.hoverRegion;
    u.uHoverAmt.value = this.hoverAmt;
    if (this.hazeGroup) {
      const base = 0.05 * s.brightness * this.cortexMorph * this.cortexMorph;
      this.hazeGroup.visible = base > 0.002;
      for (const sp of this.hazeGroup.children) {
        const own = this.dive && this.dive.gi === sp.userData.gi;
        sp.material.opacity = base * (own ? 1 - 0.5 * this.focusAmt : 1 - 0.85 * this.focusAmt) * (1 + 0.8 * (sp.userData.gi === this.hoverRegion ? this.hoverAmt : 0));
      }
    }
  }
}

/** Ajoute les méthodes du cerveau à la classe de la vue. */
export function installBrainView(Cls) {
  for (const k of Object.getOwnPropertyNames(BrainView.prototype)) {
    if (k === 'constructor') continue;
    Object.defineProperty(Cls.prototype, k, Object.getOwnPropertyDescriptor(BrainView.prototype, k));
  }
}

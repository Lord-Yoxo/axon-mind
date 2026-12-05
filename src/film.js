// Bouton « Filmer » : enregistre une vidéo verticale (1080 × 1920, pour TikTok, Reels, Shorts) de la
// vue, avec les noms et la pastille de plongée, sur un petit scénario de 16 secondes : la forme tourne,
// la caméra plonge dans le plus gros dossier, puis revient. La vidéo est rangée dans le coffre,
// dossier « Axon Mind ». Ces méthodes s'ajoutent à la vue AxonView.

import { Notice } from 'obsidian';
import { t } from './i18n.js';
import { FLAT_DIVE } from './brain-view.js';

const W = 1080;
const H = 1920;
const DIVE_AT = 5000;
const BACK_AT = 11000;
const END_AT = 16000;
const MIMES = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

class FilmView {
  /** Le bouton : lance l'enregistrement, ou l'arrête (et garde la vidéo) s'il tourne déjà. */
  toggleFilm() {
    if (this.film) return this.stopFilm(true);
    this.startFilm();
  }

  startFilm() {
    const win = this.win;
    const Rec = win && win.MediaRecorder;
    const mime = Rec && MIMES.find((m) => Rec.isTypeSupported && Rec.isTypeSupported(m));
    const comp = this.root.ownerDocument.createElement('canvas');
    if (!Rec || !mime || !comp.captureStream || !this.renderer || !this.model) {
      new Notice(t('filmUnsupported'));
      return;
    }
    if (this.intro) this.skipIntro();
    this.stopArp();
    comp.width = W;
    comp.height = H;
    const stream = comp.captureStream(30);
    let rec;
    try {
      rec = new Rec(stream, { mimeType: mime, videoBitsPerSecond: 14e6 });
    } catch (err) {
      new Notice(t('filmUnsupported'));
      return;
    }
    const chunks = [];
    rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
    this.film = { rec, comp, ctx: comp.getContext('2d'), chunks, mime, t0: performance.now(), dived: false, back: false, keep: true };
    rec.onstop = () => this.saveFilm(chunks, mime);
    // La zone 3D devient verticale (9:16) au centre ; le reste de l'interface se cache.
    this.filmPrev = { pr: this.pixelRatio, width: this.stage.style.width, flex: this.stage.style.flex, margin: this.stage.style.margin, anat: this.anatTarget };
    // Sur le cerveau, le film cadre le cerveau seul : il remplit l'écran du téléphone.
    if (this.view === 'brain') this.anatTarget = 0;
    const h = this.root.clientHeight || 800;
    this.root.classList.add('c3d-filming');
    this.stage.style.flex = '0 0 auto';
    this.stage.style.margin = '0 auto';
    this.stage.style.width = Math.round((h * 9) / 16) + 'px';
    this.pixelRatio = H / h;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.onResize();
    this.recBadge.classList.add('is-on');
    this.btnFilm.classList.add('is-on');
    // Départ : la forme entière, la caméra à sa place.
    if (this.dive) this.exitDive({ fly: false });
    this.clearSelection(false);
    this.userCam = false;
    this.spinHold = false;
    this.snapCamera(this.layout(this.view));
    rec.start(500);
  }

  /** Chaque image : le scénario avance, puis l'image filmée est composée (3D + noms + pastille). */
  filmFrame(now) {
    const f = this.film;
    if (!f) return;
    const el = now - f.t0;
    const canDive = this.view === 'brain' || FLAT_DIVE.has(this.view);
    if (canDive && !f.dived && el > DIVE_AT) {
      f.dived = true;
      const big = [...this.model.groups].sort((a, b) => b.notes.length - a.notes.length)[0];
      if (big) this.diveInto(big.idx);
    }
    if (f.dived && !f.back && el > BACK_AT) {
      f.back = true;
      if (this.dive) this.exitDive();
    }
    if (el > END_AT) return this.stopFilm(true);
    this.filmCompose();
  }

  filmCompose() {
    const f = this.film;
    const g = f.ctx;
    const gl = this.renderer.domElement;
    const box = this.stage.getBoundingClientRect();
    const k = W / Math.max(1, box.width);
    g.globalAlpha = 1;
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    g.drawImage(gl, 0, 0, W, H);
    g.save();
    g.scale(k, k);
    g.textBaseline = 'middle';
    const mono = 'ui-monospace, Consolas, monospace';
    const sans = 'Segoe UI, Inter, sans-serif';
    for (const d of this.labelLayer.querySelectorAll('.c3d-label')) {
      const cs = getComputedStyle(d);
      if (cs.visibility === 'hidden') continue;
      const a = parseFloat(cs.opacity || '1') * parseFloat(getComputedStyle(d.parentElement).opacity || '1');
      if (a < 0.03) continue;
      const isMono = d.classList.contains('c3d-sub') || cs.textTransform === 'uppercase';
      const tEl = d.querySelector('.c3d-label-t');
      const sEl = d.querySelector('.c3d-label-s');
      const dot = d.querySelector('.c3d-dot');
      const txt = tEl ? (cs.textTransform === 'uppercase' ? tEl.textContent.toUpperCase() : tEl.textContent) : d.textContent;
      const font = `${cs.fontWeight} ${cs.fontSize} ${isMono ? mono : sans}`;
      const rot = /rotate\(([-\d.]+)(rad|deg)\)/.exec(d.style.transform || '');
      g.globalAlpha = a;
      g.fillStyle = cs.color;
      g.font = font;
      g.letterSpacing = isMono ? cs.letterSpacing : '0px';
      if (rot) {
        // Noms inclinés (dates) ou en rayon (Roue).
        const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(d.style.transform);
        if (!m) continue;
        const right = /rotate\([^)]*\)\s*translate\(-100%/.test(d.style.transform);
        g.save();
        g.translate(parseFloat(m[1]), parseFloat(m[2]));
        g.rotate(parseFloat(rot[1]) * (rot[2] === 'deg' ? Math.PI / 180 : 1));
        g.textAlign = right ? 'right' : 'left';
        g.fillText(txt + (sEl ? '  ' + sEl.textContent : ''), right ? -4 : 4, 0);
        g.restore();
        g.textAlign = 'left';
        continue;
      }
      const r = d.getBoundingClientRect();
      const y = r.top - box.top + r.height / 2;
      if (d.classList.contains('c3d-sub')) {
        g.globalAlpha = a * 0.6;
        g.fillStyle = 'rgb(10,10,14)';
        g.beginPath();
        g.roundRect(r.left - box.left, r.top - box.top, r.width, r.height, r.height / 2);
        g.fill();
        g.globalAlpha = a;
        g.fillStyle = cs.color;
      }
      if (dot) {
        const dr = dot.getBoundingClientRect();
        g.fillStyle = getComputedStyle(dot).color;
        g.beginPath();
        g.arc(dr.left - box.left + dr.width / 2, dr.top - box.top + dr.height / 2, dr.width / 2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = cs.color;
      }
      if (tEl) {
        const tr = tEl.getBoundingClientRect();
        g.shadowColor = 'rgba(0,0,0,0.9)';
        g.shadowBlur = 6;
        g.fillText(txt, tr.left - box.left, y);
        g.shadowBlur = 0;
      }
      if (sEl) {
        const sr = sEl.getBoundingClientRect();
        g.globalAlpha = a * 0.55;
        g.fillText(sEl.textContent, sr.left - box.left, y);
      }
    }
    // Pastille de la plongée.
    const pill = this.divePill;
    const pa = pill.classList.contains('is-on') ? parseFloat(getComputedStyle(pill).opacity) : 0;
    if (pa > 0.05) {
      const pr = pill.getBoundingClientRect();
      const x = pr.left - box.left;
      const y = pr.top - box.top;
      g.globalAlpha = 0.88 * pa;
      g.letterSpacing = '0px';
      g.fillStyle = 'rgb(10,10,12)';
      g.strokeStyle = 'rgba(255,255,255,0.15)';
      g.beginPath();
      g.roundRect(x, y, pr.width, pr.height, pr.height / 2);
      g.fill();
      g.stroke();
      const my = y + pr.height / 2;
      const part = (sel, font, alpha = 1) => {
        const e = pill.querySelector(sel);
        if (!e) return null;
        const er = e.getBoundingClientRect();
        const es = getComputedStyle(e);
        g.globalAlpha = pa * alpha;
        g.fillStyle = es.color;
        g.font = `${es.fontWeight} ${es.fontSize} ${font}`;
        g.fillText(e.textContent, er.left - box.left, my);
        return er;
      };
      const back = part('.c3d-dive-back-t', sans);
      if (back) {
        g.font = `14px ${sans}`;
        g.fillText('←', back.left - box.left - 18, my);
      }
      part('.c3d-dive-name', sans);
      part('.c3d-dive-count', mono, 0.7);
      const dot = pill.querySelector('.c3d-dot');
      if (dot) {
        const dr = dot.getBoundingClientRect();
        g.globalAlpha = pa;
        g.fillStyle = getComputedStyle(dot).color;
        g.beginPath();
        g.arc(dr.left - box.left + dr.width / 2, dr.top - box.top + dr.height / 2, dr.width / 2, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
    // Signature discrète en bas.
    g.globalAlpha = 0.45;
    g.fillStyle = '#e8eaf0';
    g.font = `500 26px ${mono}`;
    g.letterSpacing = '9px';
    g.textAlign = 'center';
    g.fillText('AXON MIND', W / 2, H - 70);
    g.textAlign = 'left';
    g.letterSpacing = '0px';
    g.globalAlpha = 1;
  }

  /** Fin de l'enregistrement : l'interface revient ; la vidéo est gardée (keep) ou jetée. */
  stopFilm(keep) {
    const f = this.film;
    if (!f) return;
    this.film = null;
    f.keep = keep;
    if (!keep) f.chunks.length = 0;
    try {
      if (f.rec.state !== 'inactive') f.rec.stop();
    } catch (err) {
      /* déjà arrêté */
    }
    const p = this.filmPrev || {};
    this.root.classList.remove('c3d-filming');
    this.stage.style.width = p.width || '';
    this.stage.style.flex = p.flex || '';
    this.stage.style.margin = p.margin || '';
    this.recBadge.classList.remove('is-on');
    this.btnFilm.classList.remove('is-on');
    if (this.dive) this.exitDive({ fly: false });
    if (p.anat != null) this.anatTarget = p.anat;
    this.userCam = false;
    this.applyQuality();
  }

  /** Range la vidéo dans le coffre (dossier « Axon Mind »), ou la propose au téléchargement. */
  async saveFilm(chunks, mime) {
    if (!chunks.length) return;
    const blob = new Blob(chunks, { type: mime.split(';')[0] });
    const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const name = `axon-mind-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.${ext}`;
    const vault = this.app && this.app.vault;
    try {
      if (!vault || !vault.createBinary) throw new Error('no vault');
      const folder = 'Axon Mind';
      if (!vault.getAbstractFileByPath(folder)) await vault.createFolder(folder);
      const path = `${folder}/${name}`;
      await vault.createBinary(path, await blob.arrayBuffer());
      new Notice(t('filmSaved', { path }), 8000);
    } catch (err) {
      // Hors d'un coffre (ou si l'écriture échoue) : téléchargement classique.
      const url = URL.createObjectURL(blob);
      const a = this.root.ownerDocument.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      new Notice(t('filmDownloaded', { name }), 8000);
    }
  }
}

/** Ajoute les méthodes du film à la classe de la vue. */
export function installFilm(Cls) {
  for (const k of Object.getOwnPropertyNames(FilmView.prototype)) {
    if (k === 'constructor') continue;
    Object.defineProperty(Cls.prototype, k, Object.getOwnPropertyDescriptor(FilmView.prototype, k));
  }
}

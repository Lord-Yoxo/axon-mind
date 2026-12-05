import { AxonView } from '../src/view.js';
import { migrateSettings } from '../src/settings.js';
import { setLang } from '../src/i18n.js';
import { Events } from 'obsidian';
import { makeVault } from './vault.js';

const params = new URLSearchParams(location.search);
const files = makeVault(params.get('vault') || 'big');
const resolvedLinks = {};
for (const f of files) resolvedLinks[f.path] = f.links;
const vault = Object.assign(new Events(), {
  getMarkdownFiles: () => files,
  cachedRead: async (f) => f.text,
  // Faux enregistrement (bouton Filmer) : on garde seulement le chemin et la taille.
  getAbstractFileByPath: () => null,
  createFolder: async () => {},
  createBinary: async (path, buf) => {
    window.__film = { path, size: buf.byteLength };
    await fetch('/savebin?name=' + encodeURIComponent(path.split('/').pop()), { method: 'POST', body: buf });
  },
});
const metadataCache = Object.assign(new Events(), {
  resolvedLinks,
  getFileCache: (f) => ({ tags: f.tags.map((t) => ({ tag: '#' + t })) }),
});
const workspace = Object.assign(new Events(), {
  onLayoutReady: (fn) => setTimeout(fn, 0),
  getLeavesOfType: () => [],
  getLeaf: () => ({ openFile: () => {} }),
  revealLeaf: () => {},
});
const app = { vault, metadataCache, workspace };
const saved = JSON.parse(params.get('s') || '{}');
const settings = migrateSettings(Object.assign({ intro: false, language: 'fr' }, saved));
setLang(settings.language);
const plugin = { settings, wordCache: new Map(), saveSettingsSoon: () => {}, app };
const view = new AxonView({ app }, plugin);
document.getElementById('host').appendChild(view.containerEl);
view.containerEl.classList.add('workspace-leaf-content');
view.onOpen();
window.axon = view;

// Capture pleine résolution du canevas (rendu forcé juste avant la lecture).
window.shot = async (name, opts = {}) => {
  const v = window.axon;
  v.renderer.render(v.scene, v.camera);
  const url = v.renderer.domElement.toDataURL('image/png');
  await fetch('/save?name=' + encodeURIComponent(name), { method: 'POST', body: url });
  return name;
};
window.fps = async (ms = 2000) => {
  let n = 0;
  const t0 = performance.now();
  await new Promise((res) => {
    const f = () => {
      n++;
      if (performance.now() - t0 < ms) requestAnimationFrame(f);
      else res();
    };
    requestAnimationFrame(f);
  });
  return Math.round((n * 1000) / (performance.now() - t0));
};

// Fait avancer l'animation sans attendre le navigateur (panneau caché = images au ralenti).
window.advance = (sec = 1, step = 1 / 60) => {
  const v = window.axon;
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
  try {
    let now = Math.max(performance.now(), v.last || 0);
    const n = Math.round(sec / step);
    for (let k = 0; k < n; k++) {
      now += step * 1000;
      v.loop(now);
    }
  } finally {
    window.requestAnimationFrame = raf;
    v.last = performance.now();
  }
};

window.angles = async (prefix, list = [['front', 0], ['side', -Math.PI / 2], ['tq', -0.75]]) => {
  for (const [nm, a] of list) {
    axon.spinY = a;
    axon.group.rotation.y = a;
    advance(0.15);
    await shot(prefix + '_' + nm);
  }
  return 'ok';
};
window.ready = () => new Promise((res) => {
  const t = setInterval(() => {
    if (window.axon && window.axon.model && window.axon.cortexPoints) {
      clearInterval(t);
      res(true);
    }
  }, 50);
});

// Capture d'écran sans fenêtre (Chrome --headless --screenshot) : ?demo=brain | dive:<dossier> | sub:<dossier>:<n>
// prépare la scène tout de suite (avance l'animation à la main) ; les noms et la pastille sont dans la page.
const demo = params.get('demo');
if (demo) {
  window.ready().then(() => {
    document.querySelectorAll('.c3d-vpanel').forEach((e) => (e.style.display = 'none'));
    const [kind, name, sub] = demo.split(':');
    const spin = parseFloat(params.get('spin') || '-0.75');
    if (kind === 'brain') axon.settings.turning = false; // image nette, à l'angle demandé
    axon.spinY = spin;
    axon.group.rotation.y = spin;
    advance(4);
    if (kind !== 'brain') {
      const gi = axon.model.groups.findIndex((g) => g.short === name);
      axon.diveInto(gi);
      advance(2.5);
      if (kind === 'sub') {
        axon.diveInto(gi, parseInt(sub, 10) || 1);
        advance(2.5);
      }
    }
    document.title = 'demo-ready';
  });
}

// Image de vidéo : le canevas 3D, puis les noms et la pastille (qui sont du HTML) redessinés par-dessus.
window.frameShot = async (name) => {
  const v = window.axon;
  v.renderer.render(v.scene, v.camera);
  const gl = v.renderer.domElement;
  const box = gl.getBoundingClientRect();
  const k = gl.width / box.width;
  const c = document.createElement('canvas');
  c.width = gl.width;
  c.height = gl.height;
  const g = c.getContext('2d');
  g.drawImage(gl, 0, 0);
  g.scale(k, k);
  const drawText = (elx, x, y, font, color, alpha, spacing = 0) => {
    g.globalAlpha = alpha;
    g.font = font;
    g.fillStyle = color;
    g.letterSpacing = spacing + 'px';
    g.fillText(elx, x, y);
  };
  for (const d of document.querySelectorAll('.c3d-label')) {
    const cs = getComputedStyle(d);
    const set = d.parentElement;
    const a = parseFloat(cs.opacity || '1') * parseFloat(getComputedStyle(set).opacity || '1');
    if (cs.visibility === 'hidden' || a < 0.03) continue;
    const r = d.getBoundingClientRect();
    const x = r.left - box.left;
    const y = r.top - box.top + r.height / 2;
    const mono = d.classList.contains('c3d-sub') || d.classList.contains('c3d-group');
    // Noms inclinés (dates) ou en rayon (Roue) : on les dessine à leur angle.
    const rot = /rotate\(([-\d.]+)(rad|deg)\)/.exec(d.style.transform || '');
    if (rot) {
      const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(d.style.transform);
      const ang = parseFloat(rot[1]) * (rot[2] === 'deg' ? Math.PI / 180 : 1);
      const right = /rotate\([^)]*\)\s*translate\(-100%/.test(d.style.transform);
      const tEl = d.querySelector('.c3d-label-t');
      const sEl = d.querySelector('.c3d-label-s');
      const txt = (tEl ? tEl.textContent : d.textContent) + (sEl ? '  ' + sEl.textContent : '');
      g.save();
      g.translate(parseFloat(m[1]), parseFloat(m[2]));
      g.rotate(ang);
      g.textAlign = right ? 'right' : 'left';
      g.textBaseline = 'middle';
      g.globalAlpha = a;
      g.font = `${cs.fontWeight} ${cs.fontSize} ${mono ? 'ui-monospace, Consolas, monospace' : 'Segoe UI, sans-serif'}`;
      g.fillStyle = cs.color;
      g.fillText(txt, right ? -4 : 4, 0);
      g.restore();
      g.textAlign = 'left';
      continue;
    }
    const tEl = d.querySelector('.c3d-label-t');
    const sEl = d.querySelector('.c3d-label-s');
    const dot = d.querySelector('.c3d-dot');
    g.textBaseline = 'middle';
    if (d.classList.contains('c3d-sub')) {
      g.globalAlpha = a * 0.6;
      g.fillStyle = 'rgb(10,10,14)';
      g.beginPath();
      g.roundRect(x, r.top - box.top, r.width, r.height, r.height / 2);
      g.fill();
    }
    let cx = x + parseFloat(cs.paddingLeft || '0');
    if (dot) {
      const dr = dot.getBoundingClientRect();
      g.globalAlpha = a;
      g.fillStyle = getComputedStyle(dot).color || '#fff';
      g.beginPath();
      g.arc(dr.left - box.left + dr.width / 2, dr.top - box.top + dr.height / 2, dr.width / 2, 0, Math.PI * 2);
      g.fill();
    }
    if (tEl) {
      const tr = tEl.getBoundingClientRect();
      const ts = getComputedStyle(tEl);
      const txt = ts.textTransform === 'uppercase' || cs.textTransform === 'uppercase' ? tEl.textContent.toUpperCase() : tEl.textContent;
      drawText(txt, tr.left - box.left, y, `${cs.fontWeight} ${cs.fontSize} ${mono ? 'ui-monospace, Consolas, monospace' : 'Segoe UI, sans-serif'}`, ts.color, a, mono ? parseFloat(cs.letterSpacing) || 0 : 0);
    }
    if (sEl) {
      const sr = sEl.getBoundingClientRect();
      drawText(sEl.textContent, sr.left - box.left, y, `${cs.fontSize} ${mono ? 'ui-monospace, Consolas, monospace' : 'Segoe UI, sans-serif'}`, getComputedStyle(sEl).color, a * 0.6);
    }
  }
  const pill = document.querySelector('.c3d-dive.is-on');
  if (pill && parseFloat(getComputedStyle(pill).opacity) > 0.05) {
    const pr = pill.getBoundingClientRect();
    const pa = parseFloat(getComputedStyle(pill).opacity);
    g.globalAlpha = 0.88 * pa;
    g.fillStyle = 'rgb(10,10,12)';
    g.strokeStyle = 'rgba(255,255,255,0.15)';
    g.beginPath();
    g.roundRect(pr.left - box.left, pr.top - box.top, pr.width, pr.height, pr.height / 2);
    g.fill();
    g.stroke();
    g.textBaseline = 'middle';
    const my = pr.top - box.top + pr.height / 2;
    for (const sel of ['.c3d-dive-back-t', '.c3d-dive-name', '.c3d-dive-count']) {
      const e = pill.querySelector(sel);
      if (!e) continue;
      const er = e.getBoundingClientRect();
      const es = getComputedStyle(e);
      drawText(e.textContent, er.left - box.left, my, `${es.fontWeight} ${es.fontSize} ${sel === '.c3d-dive-count' ? 'ui-monospace, Consolas, monospace' : 'Segoe UI, sans-serif'}`, es.color, pa, parseFloat(es.letterSpacing) || 0);
    }
    const back = pill.querySelector('.c3d-dive-back-t');
    if (back) drawText('←', back.getBoundingClientRect().left - box.left - 18, my, '14px Segoe UI, sans-serif', 'rgba(225,228,235,0.85)', pa);
    const dot = pill.querySelector('.c3d-dot');
    if (dot) {
      const dr = dot.getBoundingClientRect();
      g.globalAlpha = pa;
      g.fillStyle = getComputedStyle(dot).color;
      g.beginPath();
      g.arc(dr.left - box.left + dr.width / 2, dr.top - box.top + dr.height / 2, dr.width / 2, 0, Math.PI * 2);
      g.fill();
    }
    const sep = pill.querySelector('.c3d-dive-sep');
    if (sep) {
      const sr = sep.getBoundingClientRect();
      g.globalAlpha = 0.2 * pa;
      g.fillStyle = '#fff';
      g.fillRect(sr.left - box.left, sr.top - box.top, Math.max(1, sr.width), sr.height);
    }
  }
  g.globalAlpha = 1;
  await fetch('/save?name=' + encodeURIComponent(name), { method: 'POST', body: c.toDataURL('image/png') });
  return name;
};

// Horloge simulée (l'image n'avance que quand on appelle run) : captures nettes même si le panneau est caché.
window.fakeClock = () => {
  const v = window.axon;
  window.__T = performance.now();
  performance.now = () => window.__T;
  window.requestAnimationFrame = () => 0;
  document.querySelectorAll('.c3d-vpanel').forEach((e) => (e.style.display = 'none'));
  v.onResize();
  window.run = (n) => {
    for (let i = 0; i < n; i++) {
      window.__T += 1000 / 30;
      v.loop(window.__T);
    }
  };
  return 'ok';
};
window.formShots = async (prefix, keys, frames = 110) => {
  const v = window.axon;
  for (const k of keys) {
    v.setView(k);
    window.run(frames);
    await window.frameShot(prefix + '_' + k);
  }
  return keys;
};

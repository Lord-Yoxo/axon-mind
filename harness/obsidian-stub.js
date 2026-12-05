// Faux module « obsidian » pour le banc d'essai (navigateur, hors Obsidian).
export class Events {
  constructor() { this._h = {}; }
  on(name, fn) { (this._h[name] = this._h[name] || []).push(fn); return { e: this, name, fn }; }
  offref(ref) { const l = this._h[ref.name] || []; const i = l.indexOf(ref.fn); if (i >= 0) l.splice(i, 1); }
  trigger(name, ...a) { for (const fn of this._h[name] || []) fn(...a); }
}
export class ItemView {
  constructor(leaf) {
    this.leaf = leaf;
    this.app = leaf.app;
    this.containerEl = document.createElement('div');
    this.contentEl = document.createElement('div');
    this.containerEl.appendChild(this.contentEl);
  }
  // Comme Obsidian : ce qui est enregistré est détaché à la fermeture de la vue (unload).
  registerEvent(ref) { (this._refs = this._refs || []).push(ref); }
  register(fn) { (this._cbs = this._cbs || []).push(fn); }
  registerDomEvent(el, type, fn) { el.addEventListener(type, fn); this.register(() => el.removeEventListener(type, fn)); }
  async unload() {
    if (this.onClose) await this.onClose();
    for (const r of this._refs || []) if (r && r.e) r.e.offref(r);
    for (const f of this._cbs || []) f();
    this._refs = [];
    this._cbs = [];
  }
}
export const Keymap = { isModEvent: (e) => !!(e && (e.ctrlKey || e.metaKey)) };
export class Plugin {}
export class PluginSettingTab {}
export class Setting {}
export class Notice { constructor(m) { console.log('[Notice]', m); } }
export function setIcon() {}

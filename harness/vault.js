// Faux coffres déterministes : 'big' (~1 500 notes, 14 dossiers), 'small' (~70 notes)
// et 'huge' (~7 000 notes, 16 dossiers, pour tester les gros coffres).
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const BIG = [
  ['Journal', 420], ['Projets', 160], ['Code', 150], ['Design', 118], ['Idées', 120], ['Livres', 87],
  ['Musique', 70], ['Neurosciences', 78], ['Personnes', 70], ['Philosophie', 59], ['Startup', 140],
  ['Santé', 60], ['Ressources', 40], ['Inbox', 12],
];
const SMALL = [
  ['Journal', 15], ['Research', 10], ['Skills', 9], ['Website', 6], ['Templates', 5],
  ['Products', 5], ['Legal', 4], ['Suppliers', 4], ['Shop', 3], ['Content', 2],
  ['Lessons', 1], ['Decisions', 1], ['', 4],
];
const WORDS = ['plan', 'note', 'idée', 'test', 'bilan', 'lecture', 'session', 'brouillon', 'liste', 'résumé', 'carte', 'projet', 'question', 'piste'];
export function makeVault(kind) {
  const r = rng(kind === 'small' ? 7 : kind === 'huge' ? 99 : 42);
  const spec = kind === 'small' ? SMALL : kind === 'huge' ? BIG.map(([f, n]) => [f, n * 4]).concat([['Archives', 600], ['Clients', 300]]) : BIG;
  const files = [];
  const now = Date.UTC(2026, 11, 5);
  for (const [folder, n] of spec) {
    for (let k = 0; k < n; k++) {
      const sub = n > 60 && r() < 0.4 ? '/Sous ' + (1 + Math.floor(r() * 3)) : '';
      const name = `${WORDS[Math.floor(r() * WORDS.length)]} ${folder || 'racine'} ${k + 1}`;
      const path = (folder ? folder + sub + '/' : '') + name + '.md';
      const age = Math.floor(Math.pow(r(), 1.6) * 600);
      const size = Math.floor(200 + Math.pow(r(), 3) * 20000);
      files.push({
        path, basename: name, extension: 'md', folder,
        stat: { mtime: now - age * 864e5 + Math.floor(r() * 3e7), ctime: now - (age + Math.floor(r() * 40)) * 864e5, size },
        tags: r() < 0.5 ? [['idée', 'travail', 'perso', 'lecture', 'à-faire'][Math.floor(r() * 5)]] : [],
        text: `# ${name}\n\nTexte de test pour ${name}. ` + 'lorem ipsum '.repeat(Math.floor(size / 60)),
        links: {},
      });
    }
  }
  // Liens : surtout dans le même dossier, quelques carrefours très liés, des ponts entre dossiers.
  const byFolder = new Map();
  for (const f of files) (byFolder.get(f.folder) || byFolder.set(f.folder, []).get(f.folder)).push(f);
  const hubs = files.filter(() => r() < 0.03);
  for (const f of files) {
    const same = byFolder.get(f.folder);
    const nl = Math.floor(Math.pow(r(), 2) * 6);
    for (let j = 0; j < nl; j++) {
      const t = r() < 0.75 ? same[Math.floor(r() * same.length)] : r() < 0.5 ? hubs[Math.floor(r() * hubs.length)] : files[Math.floor(r() * files.length)];
      if (t && t !== f) f.links[t.path] = 1;
    }
  }
  return files;
}

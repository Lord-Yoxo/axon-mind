// Default settings (saved in the plugin's data.json).

export const DEFAULT_SETTINGS = {
  language: 'en', // en | fr
  view: 'brain',
  colorMode: 'folder', // folder | subfolder | tag | date | size | links | mono
  recordBy: 'same', // same | folder | date  (colour of the record = the spinal cord)
  palette: 'defaut', // defaut | lave | ocean | foret | aurore | matrice | celeste | braise | soleil
  theme: 'original', // original | minuit | graphite | pin | prune | braise
  brightness: 1,
  glow: 0.5, // soft halo around the notes
  larpColors: true, // LARP changes the colour (one hue per form) at each step
  pointSize: 1,
  dust: 0.75,
  links: true,
  linkOpacity: 0.35,
  signals: true,
  signalSpeed: 1,
  clouds: false,
  quality: 'max', // fast | high | max
  turning: true,
  rotationSpeed: 0.35,
  breathing: 0.5,
  labels: 'auto', // auto | on | off
  hideIsolated: false,
  anatomy: 1,
  scaffold: 0.3, // faint body around the spinal cord (0 = none)
  skeleton: 0.7, // ribs, sternum, collarbones, shoulder blades, pelvis and nerves
  showNotes: true,
  showRecord: true,
  wheelStyle: 'slices', // slices | clock
  intro: true,
  showPanel: true,
  showNav: true,
  navOpen: false, // folder navigator column
  side: '', // '' | stats | history | profile  (right column)
  motion: 'auto', // auto (comme le système) | full (toujours animé) | reduced (réduit)
  clickOpens: false, // true = a click opens the note directly instead of showing its card
  splitFolders: '', // top-level folders whose subfolders count as separate folders, comma-separated
};

/** Brings older saved settings (v1 / v2 beta) up to date without losing anything. */
export function migrateSettings(raw) {
  const s = Object.assign({}, DEFAULT_SETTINGS, raw || {});
  if (raw && raw.showNames === false && !raw.labels) s.labels = 'off';
  if (raw && raw.split === false) s.splitFolders = '';
  if (raw && raw.showStats && !raw.side) s.side = 'stats';
  // Anciens noms de la colonne de droite (2.1.0).
  const oldSide = { numbers: 'stats', timeline: 'history', you: 'profile' };
  if (oldSide[s.side]) s.side = oldSide[s.side];
  if (s.language !== 'fr') s.language = 'en';
  if (!['', 'stats', 'history', 'profile'].includes(s.side)) s.side = '';
  if (!['same', 'folder', 'date'].includes(s.recordBy)) s.recordBy = 'same';
  if (!['auto', 'full', 'reduced'].includes(s.motion)) s.motion = 'auto';
  delete s.showNames;
  delete s.showSettings;
  delete s.split;
  delete s.showStats;
  return s;
}

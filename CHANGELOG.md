# Changelog

## 2.5.0

The Brain form, much closer to a star-dust brain, and cleaner everywhere.

- **Look**: dimmer, slightly faded dust with a faint nebula over each region; notes are twinkling stars with a
  white core; very large vaults (thousands of notes) no longer wash the brain out; stars seen side-on fade, so
  big regions keep a clean edge.
- **Dive**: the rest of the brain and the body go dark, the region's dust fades behind its stars, the main notes
  get their names and the others fade, and links unfurl as small curved constellations around the most linked
  notes instead of a web of long lines.
- **Subfolders**: inside a region, each subfolder gets its own corner; their names float over it during a dive,
  and a click dives one level deeper (pill: ← Folder | ● Subfolder). Esc, the pill or a click in the void go back
  up one level.
- **Anatomy**: a real brainstem — the two cerebral peduncles leave the underside of the brain, the pons bulges
  forward with its transverse fibres, then the medulla narrows (median fissure, two olives) and becomes the
  spinal cord; it is denser and lighter, so it reads as a solid volume instead of a faint pipe. The spine now
  fades in inside the medulla instead of starting as a cluster of stars, and the cerebellum gets deeper folia
  and lobules (no more smooth oval edge).
- **Fix**: an animation could jump backwards when two frame timestamps were out of order.
- **New form: Galaxy** (key 9): a nebula in orbits, in ice blue — the biggest folder is a glowing core, every
  other folder has its own tilted orbit ring with its notes and its name; violet nebula behind; it turns and
  tilts slowly.
- **Galaxy core**: bigger and thicker, woven with fine filaments (a node web) so it looks alive even in a small
  vault; violet nebula clearly visible behind.
- **Microscope**: real cells under a fluorescence microscope — flat, irregular outline, sharp membrane, bluish
  nucleus with chromatin, nucleolus, rod-shaped mitochondria; names below each cell, never overlapping.
- **Skeleton in star dust**: about 48,000 ivory grains on the bones (ribs, sternum, collarbones, shoulder blades,
  pelvis) and real vertebrae wrapped around the spine; nerves in one soft hue.
- **Dive everywhere**: Molecule, Microscope, Wheel and Galaxy get the same dive as the Brain (click a cloud,
  slice, arm or folder name).
- **Film** button (key V): a 16-second vertical video (1080 × 1920) for TikTok, Reels or Shorts, with names and
  pill, saved in the vault ("Axon Mind" folder).
- **Hover a note**: its links light up as arcs, the bubble shows the beginning of its text.
- **Living notes**: notes edited in the last 24 hours pulse; writing in a note sends a small wave.
- **Keyboard**: ← / → to go from folder to folder, Enter to dive in.
- **Other forms**: Molecule nebulae no longer overlap (or hide each other's names) and sway instead of turning;
  readable month dates under Curve and Lifelines; taller Lifelines; bigger Wheel; Grid in relief (notes rise
  with their size).
- **Automatic quality** now works in every form (fewer grains, then a slightly lower resolution).
- **Smooth**: the brain is computed in a background thread (no freeze when opening or refreshing) and kept in
  memory (resizing is instant); automatic quality draws fewer grains if the picture gets slow.
- **Reduce motion** setting (Like the system / Always animated / Reduced).
- **Phones**: the left menu stays folded until opened, the dive pill fits the screen.
- **Code**: the view is split (`brain-view.js` for the brain and the dive, `shaders.js` for the GPU programs,
  `cortex-worker.js` and `cortex-async.js` for the background thread); `npm test` checks the brain on several
  vaults.

## 2.4.0

- New Brain form: a real brain of about 170,000 grains of dust (lobes, folds, cerebellum, brainstem), one region
  per folder, notes as stars; hover a region to see its folder, click it to dive in.

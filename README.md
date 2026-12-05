# Axon Mind

![The Brain form: one region per folder, notes as stars](https://raw.githubusercontent.com/Lord-Yoxo/axon-mind/main/docs/brain.webp)

![Diving into a folder: its notes, their links as small constellations, its subfolders](https://raw.githubusercontent.com/Lord-Yoxo/axon-mind/main/docs/brain-dive.webp)

![Axon Mind cycling through its forms (LARP mode)](https://raw.githubusercontent.com/Lord-Yoxo/axon-mind/main/docs/larp.webp)

An Obsidian plugin that shows every note in your vault as a 3D particle cloud (three.js):
a brain of star dust — one region per folder, your notes as stars, click a region to dive in — on a glowing
spine made of your notes in time order, plus molecule, microscope, grid, curve, wheel, flow and lifelines,
with animated transitions.
English by default, French available (*Français disponible* : View panel → Language).

![The Stats panel next to the brain](https://raw.githubusercontent.com/Lord-Yoxo/axon-mind/main/docs/stats.png)

## Install

### Option 1 — with BRAT (easiest, auto-updates)

1. In Obsidian: Settings → Community plugins → Browse → install and enable **BRAT**.
2. Command palette (Ctrl/Cmd + P) → **BRAT: Add a beta plugin for testing**.
3. Paste this and confirm:

   ```
   Lord-Yoxo/axon-mind
   ```

4. Settings → Community plugins → enable **Axon Mind**.

### Option 2 — manually

1. Download `axon-mind-<version>.zip` from the [latest release](https://github.com/Lord-Yoxo/axon-mind/releases/latest) and unzip it.
2. Put the `axon-mind` folder (with `manifest.json`, `main.js`, `styles.css` inside) in
   `<your vault>/.obsidian/plugins/` — the `.obsidian` folder is hidden: show hidden files if needed.
3. Restart Obsidian (or Settings → Community plugins → reload), turn off Restricted mode if asked,
   then enable **Axon Mind**.

Open it with the brain icon in the ribbon, or the command palette → "Axon Mind: Open Axon Mind".

## What you get

- **Intro**: every note collapses into a single point ("Every mind starts as one dot."), "Loading your vault… %",
  an explosion into a close-up of the brain, the camera pulls back to reveal the body, then
  "<n> thoughts. One brain.". Click or press Esc to skip.
- **9 forms** (View panel → Form, or keys 1–9):
  1. **Brain**: a real brain made of about 170,000 grains of star dust — two hemispheres split by the
     longitudinal fissure, frontal, parietal, occipital and temporal lobes, the Sylvian fissure and the central
     sulcus, winding folds (gyri and sulci) you can see as it turns, a cerebellum with its folia and lobules, and a
     brainstem (peduncles, pons, medulla with its olives) that runs into the spine. Each folder owns a **region** of the cortex (its size follows the number
     of notes); inside it, each subfolder gets its own corner. Notes sit on the cortex as softly twinkling
     **stars** (white core, halo in the note's colour): the most linked notes are the biggest. The dust stays dim
     and slightly faded, with a faint nebula over each region, so the stars carry the light. Every grain takes the
     colour of the nearest note, so the brain follows the colour mode (folder, date, links, one colour…) and
     lights up with search. The far side of the brain fades, so it reads as a solid volume.
     **Hover** a region to see its folder; **click** it to **dive in**: the camera flies to the region, the rest
     of the brain and the body go dark, the region's dust fades behind its stars, the main notes get their names
     (the others in a fade), and their links unfurl as small curved constellations around the most linked notes.
     Inside a folder, the names of its **subfolders** float over their corners: click one (or its corner) to dive
     one level deeper. A pill at the top shows where you are (**← Whole brain | ● Folder · n notes**, or
     **← Folder | ● Subfolder** one level down); the pill, a click in the void or Esc go back up one level, and a
     click on another region goes straight there. Clicking a folder in the legend does the
     same. The brain sits on a long glowing **spine**: every note in time
     order, the oldest at the tip, the newest under the brain, bigger notes brighter. Fine luminous fibres (your
     links) run through the brain, and a soft halo (**Glow** slider) gives it volume. A glass-like wire-frame
     body — short neck, broad shoulders, torso — can be shown around it (**Shell** slider), with an ivory
     **skeleton** made of star dust like the brain (ribs, sternum, collarbones, shoulder blades, pelvis, and real
     vertebrae — body, spinous and transverse processes — wrapped around the spine of your notes) and **nerves** branching from the spine to
     the shoulders, along the ribs and down the back (**Skeleton** slider). The **Body** slider goes from brain
     only to the full view; the Notes and Spine switches show or hide each part.
  2. **Molecule**: one glowing nebula per folder — a dense, bright core with the most linked notes, a coloured
     haze around it — spread across the screen so that no nebula hides another, with your [[links]] as
     filaments between them, stars in between and boxed labels (the smaller ones step aside when two overlap).
     It sways slowly instead of turning all the way round.
  3. **Grid**: one block of points per folder, names on the left, seen slightly from the side: each note rises
     with its size, so the biggest notes stand out.
  4. **Curve**: a filled wave of points per day of modification (log scale: the peak stands out, small days
     stay visible), tilted dates, folders on the right.
  5. **Wheel**: two styles (View panel → Wheel style): **Slices** — one coloured slice per folder, filled with
     its notes, names around, the wheel turns; **Clock** — one ring per folder, the time of modification goes
     around the dial.
  6. **Flow**: each note flows from its folder to the folder it links to most.
  7. **Lifelines**: one line per folder; each note lives from its first to its last known date, arcs link the
     days the folder changed.
  8. **Microscope**: each folder is a cell as seen under a fluorescence microscope — flat, with a slightly irregular
     outline drawn by a sharp membrane, its notes as fine dots in the cytoplasm, a bluish oval nucleus (envelope
     and chromatin), a bright nucleolus and a few rod-shaped mitochondria — packed like a sunflower around the
     biggest one in a slowly turning Petri dish, each name below its cell.
  9. **Galaxy**: a nebula in orbits, in ice blue — your biggest folder is a big glowing core (a flattened sphere of
     stars woven together by fine filaments and its links, a white point at the centre); every other folder has its own thin, tilted
     orbit ring, with its notes along an arc of the ring and its name beside it ("Journal · 20 notes"). A violet
     nebula glows behind, and the whole thing slowly turns and tilts, from edge-on to face-on.
  Each form shows a question and its answer computed from your vault. Dates under the Curve and the Lifelines
  are one per month (or every few months), so they stay readable.
- **Dive into any folder**: besides the Brain, in the Molecule, Microscope, Wheel and Galaxy forms — click a
  folder's cloud, slice, arm or name (or its entry in the legend): the camera flies to it, the rest goes dark,
  its main notes get their names and their links unfurl as small constellations. ← Whole view, Esc or a click in
  the void bring you back.
- **Keyboard**: ← / → show the next folder (biggest first) with its name, Enter dives into it, Esc comes back.
- **Hover a note**: its links light up as fine arcs to its neighbours, and the bubble shows the beginning of the
  note's text.
- **Living notes**: notes edited in the last 24 hours pulse gently (the fresher, the stronger), and when you
  write in a note its star sends out a small wave.
- **Film** (top left, or key V): records a 16-second **vertical video** (1080 × 1920, for TikTok, Reels or
  Shorts) — the form turns, dives into your biggest folder and comes back (on the Brain, the brain alone fills
  the frame), with the names, the pill and a small "AXON MIND" signature. The video is saved in your vault, in an
  "Axon Mind" folder (MP4 when the device can, otherwise WebM). Click ● REC, the button again or Esc to stop
  early and keep what was filmed.
- **LARP** (top left, or key L): cycles through the 9 forms, 2 seconds each, on a loop — made for filming.
  With **LARP colours** on (default), each form gets its own single hue — red, green, blue… — and your usual
  colours come back when LARP stops.
- **Focus** (top left, or key F): Axon Mind fills the whole Obsidian window. Click again, F or Esc to go back.
- **Reset view** (or key R): puts the camera back after zooming or rotating.
- **Signals**: glowing beads travel along the links between notes, like nerve impulses.
- **Menu** (left): Mind, Explorer, Stats, History, Profile. The ☰ button hides it; a red dot shows the view
  is live (amber while it updates), with what is highlighted and a **Clear** link.
- **Explorer**: your folder tree with counts; click a folder to highlight its notes, unfold it to see its notes,
  click a note to open its card.
- **Note card** (click a point): title, folder, dates, words, an excerpt, tags, **Open the note**, **Zoom to
  note** (the camera flies to it and stops turning) and its linked notes; the note and its neighbours are
  highlighted. Double-click or Ctrl/Cmd + click opens the note directly (or turn on "Click opens the note" in
  the plugin settings).
- **History** ("Writing history"): one bar per day, week or month — notes created and edited; click a bar to
  highlight those notes (and their part of the spine). "Topics over time" stacks the bars by folder or tag.
  While it is open, the brain is coloured by date (red = old, green = recent).
- **Stats**: notes, links, folders, words, isolated notes, biggest folders, most linked note.
- **Profile**: how many of your notes are linked, words written, busiest day, favourite weekday and hour, hubs,
  short notes and notes without links (one click highlights them).
- Hover a point: note name. Drag: rotate. Scroll: zoom. Right-drag: pan. Search with `/`, Enter opens the card
  of the first match. Esc clears the highlight.
- Bottom: legend (by folder, subfolder or tag — notes · links); click one to highlight it. Under it, the spine's
  colours from oldest to newest.
- **View panel** (right): colour theme, brightness, glow, quality, **Notes by** folder / subfolder / tag / date /
  size / links / **single colour** (the whole scene in one hue of the palette, the most linked notes shining
  white), **Spine by** same as notes / folder / date, 9 palettes, form, Body, Notes / Spine switches,
  Shell, Skeleton, **split into subfolders** (pick which folders count each subfolder as its own folder — none by default),
  labels, hide isolated notes, rotation, speed, breathing, LARP colours, links, signals, clouds, dust, point
  size, language, intro.
- The view updates by itself when a note is created, edited, renamed or deleted.

## Smooth on any machine

- The brain's shape and regions are computed in a **background thread** (Web Worker), so Obsidian never freezes
  while it is drawn ("Drawing the brain…" on the very first opening). They are kept in memory: resizing the
  pane or coming back to the Brain form is instant.
- **Automatic quality**: in every form, if the picture drops under about 40 frames per second for a few
  seconds, fewer grains are drawn (never under 35 %), then the picture is drawn a little less finely. Picking a
  Quality in the View panel starts over.
- Phones and tablets draw half as many grains, the left menu stays folded until you open it, and the dive pill
  fits the screen.
- **Reduce motion** (Settings → Axon Mind): *Like the system* (default) stops the small effects — twinkling,
  breathing, drift, pulsing notes, writing waves — when your system asks for less motion (Windows: Settings → Accessibility → Visual effects →
  Animation effects); rotation and intro keep their own switches. *Reduced* also turns off automatic rotation
  and the intro at launch and makes transitions and camera moves very short. *Always animated* ignores the system.

## Privacy

Everything stays on your computer. Axon Mind reads your notes' paths, dates, sizes, tags, links and word counts
to draw the view, and the beginning of a note's text when you hover it (kept in memory only); it sends nothing
over the network. It stores its own settings (in the plugin's `data.json`) and, only when you use **Film**, the
video in an "Axon Mind" folder of your vault.

## Build from source

Sources live in `src/`. `main.js` is generated (it bundles three.js, MIT licence):

```
npm install
npm run build
npm test
```

`npm test` checks the brain: its 170,000 grains, the regions and subfolders on several fake vaults (69, 1,584 and
more than 7,000 notes, plus edge cases) and the data sent to the background thread. `harness/` holds a test page
that runs the view outside Obsidian (`node harness/build-harness.mjs`, then `node harness/server.mjs` and open
`http://localhost:8766/harness/index.html?vault=big`).

## Licence

MIT.

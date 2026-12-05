import * as esbuild from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const dir = path.dirname(fileURLToPath(import.meta.url));
// Le calcul du cerveau tourne dans un fil séparé : son code est compilé à part puis glissé dans main.js.
const workerOut = await esbuild.build({
  entryPoints: [path.join(dir, '..', 'src/cortex-worker.js')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2020',
  minify: false,
  legalComments: 'none',
  write: false,
  logLevel: 'warning',
});
const workerSrc = workerOut.outputFiles[0].text;

await esbuild.build({
  define: { __CORTEX_WORKER__: JSON.stringify(workerSrc) },
  entryPoints: [path.join(dir, 'entry.js')],
  outfile: path.join(dir, 'bundle.js'),
  bundle: true, format: 'iife', platform: 'browser', target: 'es2020', sourcemap: 'inline',
  alias: { obsidian: path.join(dir, 'obsidian-stub.js') },
  logLevel: 'warning',
});
console.log('harness ok');

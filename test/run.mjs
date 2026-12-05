// Lance les tests : compile test/*.test.mjs avec esbuild (les sources sont des modules du plugin),
// puis les exécute avec le lanceur de tests de Node. Utilisation : npm test
import * as esbuild from 'esbuild';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = path.dirname(fileURLToPath(import.meta.url));
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'axon-test-'));
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.test.mjs'));
const built = [];
for (const f of files) {
  const o = path.join(out, f);
  await esbuild.build({
    entryPoints: [path.join(dir, f)],
    outfile: o,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node18',
    logLevel: 'warning',
  });
  built.push(o);
}
const r = spawnSync(process.execPath, ['--test', ...built], { stdio: 'inherit' });
fs.rmSync(out, { recursive: true, force: true });
process.exit(r.status ?? 1);

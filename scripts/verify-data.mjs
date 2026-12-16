// Run Vite/Vitest without writing cache/config files through the shared node_modules symlink.
// This mirrors vite.config.ts (React + @ alias) without filtering tests.
// Build runs Vite only; run npm run typecheck separately.
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2];
if (!['test', 'build'].includes(mode)) throw new Error('Usage: node scripts/verify-data.mjs test|build');
const dir = await mkdtemp(join(tmpdir(), 'viktio-data-'));
const config = join(dir, 'vite.config.mjs');
await writeFile(config, `import { defineConfig } from ${JSON.stringify(import.meta.resolve('vite'))};
import react from ${JSON.stringify(import.meta.resolve('@vitejs/plugin-react'))};
export default defineConfig({root:${JSON.stringify(root)},plugins:[react()],
resolve:{alias:{'@':${JSON.stringify(join(root, 'src'))}}},cacheDir:${JSON.stringify(join(dir, 'cache'))},
test:{testTimeout:15000,hookTimeout:30000}});`);
try {
  const args = mode === 'test' ? ['test', '--', '--config', config] : ['exec', '--', 'vite', 'build', '--config', config];
  const child = spawn('npm', args, { cwd: root, stdio: 'inherit', env: process.env });
  process.exitCode = await new Promise((resolve, reject) => {
    child.once('error', reject); child.once('exit', code => resolve(code ?? 1));
  });
} finally { await rm(dir, { recursive: true, force: true }); }

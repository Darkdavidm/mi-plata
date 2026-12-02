import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const STATIC_ASSETS = [
  'index.html',
  'styles.css',
  'core.js',
  'icon.svg',
  'manifest.webmanifest',
  'sw.js',
];

async function build() {
  await fs.rm(distDir, { recursive: true, force: true });
  await fs.mkdir(distDir, { recursive: true });

  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src', 'app.js')],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    minify: true,
    sourcemap: false,
    outfile: path.join(distDir, 'app.bundle.js'),
  });

  for (const file of STATIC_ASSETS) {
    await fs.copyFile(path.join(rootDir, file), path.join(distDir, file));
  }

  console.log('Build completado en dist/');
}

build().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

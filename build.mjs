// Bundles src/ into one self-contained floppy.html.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const out = await build({
  entryPoints: ['src/main.js'],
  bundle: true, minify: true, format: 'esm', target: 'es2022',
  loader: { '.woff2': 'dataurl' },
  write: false,
});
const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = readFileSync('src/index.html', 'utf8')
  .replace('<script type="module" src="main.js"></script>', () => `<script type="module">${js}</script>`);
writeFileSync('floppy.html', html);
console.log(`floppy.html ${(html.length / 1024).toFixed(0)} KB`);

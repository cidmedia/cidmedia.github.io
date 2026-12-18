// Bundles the stylesheets in cascade order into one minified file, css/cid.min.css, so each
// page makes one render-blocking request instead of seven. Edit the source files, then rebuild.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORDER = ['variables', 'base', 'components', 'public', 'application-form', 'admin', 'admin-candidate', 'admin-hiring', 'admin-setup', 'animations', 'responsive'];

// Conservative minifier: drops comments and collapses whitespace outside strings.
function minify(css) {
  let out = '';
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '"' || c === "'") { // copy strings verbatim
      const end = css.indexOf(c, i + 1);
      out += css.slice(i, end + 1);
      i = end;
    } else if (c === '/' && css[i + 1] === '*') {
      i = css.indexOf('*/', i + 2) + 1;
    } else if (/\s/.test(c)) {
      while (/\s/.test(css[i + 1] || '')) i++;
      const prev = out.at(-1) || '';
      const next = css[i + 1] || '';
      if (!/[{};,>]/.test(prev) && !/[{};,>]/.test(next)) out += ' ';
    } else out += c;
  }
  return out.replace(/;}/g, '}');
}

const css = ORDER.map((f) => readFileSync(join(root, 'css', `${f}.css`), 'utf8')).join('\n');
const min = minify(css);
writeFileSync(join(root, 'css', 'cid.min.css'), `/* CID – built from css/*.css by tools/build-css.mjs. Do not edit. */\n${min}\n`);
console.log(`CSS bundle: ${(css.length / 1024).toFixed(1)} KB → ${(min.length / 1024).toFixed(1)} KB`);

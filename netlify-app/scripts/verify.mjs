// Build-time verification: required files exist, JS parses, no secrets in tree.
// Runs as `npm run build` locally and on Netlify. Fails the deploy on problems.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const required = [
  'public/index.html', 'public/app.js', 'public/admin.html', 'public/admin.js',
  'public/styles.css', 'public/favicon.svg',
  'lib/core.mjs', 'lib/store-pg.mjs', 'lib/db.mjs',
  'netlify/functions/api.mjs', 'netlify/functions/health.mjs',
  'netlify.toml', 'package.json',
];
let failed = false;
for (const f of required) {
  if (!fs.existsSync(path.join(DIR, f))) { console.error('MISSING ' + f); failed = true; }
}
const migrations = fs.readdirSync(path.join(DIR, 'netlify/database/migrations'))
  .filter((f) => f.endsWith('.sql'));
if (!migrations.length) { console.error('MISSING database migration'); failed = true; }

for (const f of ['lib/core.mjs', 'lib/store-pg.mjs', 'lib/db.mjs',
                 'netlify/functions/api.mjs', 'netlify/functions/health.mjs',
                 'public/app.js', 'public/admin.js']) {
  try { execFileSync(process.execPath, ['--check', path.join(DIR, f)]); }
  catch { console.error('SYNTAX ERROR ' + f); failed = true; }
}

// Secret scan: no assigned ADMIN_CODE / connection strings in the tree.
const skip = new Set(['node_modules', '.netlify']);
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (/\.(mjs|js|json|toml|html|md|sql)$/.test(e.name) && e.name !== 'package-lock.json') {
      const text = fs.readFileSync(full, 'utf8');
      if (/ADMIN_CODE\s*=\s*['"][^'"]+['"]/.test(text) && !full.endsWith('test.mjs')) {
        console.error('POSSIBLE SECRET (ADMIN_CODE assignment) in ' + path.relative(DIR, full)); failed = true;
      }
      if (/postgres(ql)?:\/\/[^\s'"]+:[^\s'"]+@/.test(text)) {
        console.error('POSSIBLE SECRET (DB connection string) in ' + path.relative(DIR, full)); failed = true;
      }
    }
  }
}
walk(DIR);

const pkg = JSON.parse(fs.readFileSync(path.join(DIR, 'package.json'), 'utf8'));
if (!pkg.dependencies || !pkg.dependencies['@netlify/database']) {
  console.error('@netlify/database dependency missing — database will NOT be provisioned');
  failed = true;
}
if (failed) process.exit(1);
console.log('verify: OK (' + migrations.length + ' migration(s), no secrets found)');

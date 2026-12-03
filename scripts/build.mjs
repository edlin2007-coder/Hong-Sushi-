import {copyFileSync, cpSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, '.site');
const pages = ['index.html', 'menu.html', 'contact.html', 'maintenance.html', 'checkstatus.html'];

// Publish the restored source pages directly. Never regenerate a replacement UI.
// Keep a strict allowlist so deployment scripts, credentials and tests stay private.
rmSync(out, {recursive: true, force: true});
mkdirSync(out, {recursive: true});
for (const name of [...pages, 'CNAME', 'robots.txt']) {
  copyFileSync(path.join(root, name), path.join(out, name));
}
for (const name of ['files', 'uploads', 'gdpr']) {
  cpSync(path.join(root, name), path.join(out, name), {recursive: true});
}
writeFileSync(path.join(out, '.nojekyll'), '');
console.log(JSON.stringify({pages: pages.length, originalLayout: true, output: out}));

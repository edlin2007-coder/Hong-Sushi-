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
// Pages otherwise labels the exported .js@timestamp files as octet-stream and
// blocks them with nosniff. A root 404 also disables its default SPA fallback.
if (process.argv.includes('--cloudflare')) {
  for (const name of ['_headers', '404.html']) {
    copyFileSync(path.join(root, 'hosting/cloudflare', name), path.join(out, name));
  }
}
writeFileSync(path.join(out, '.nojekyll'), '');
console.log(JSON.stringify({pages: pages.length, originalLayout: true, cloudflare: process.argv.includes('--cloudflare'), output: out}));

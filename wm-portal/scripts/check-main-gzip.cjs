'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const browserDir = path.join(__dirname, '..', 'dist', 'wm-portal', 'browser');
const maxBytes = 500 * 1024;

if (!fs.existsSync(browserDir)) {
  console.error('Missing dist/wm-portal/browser — run ng build first.');
  process.exit(1);
}

const mainFile = fs
  .readdirSync(browserDir)
  .find((f) => /^main-[0-9a-z]+\.js$/i.test(f));

if (!mainFile) {
  console.error('No main-*.js found in browser output.');
  process.exit(1);
}

const raw = fs.readFileSync(path.join(browserDir, mainFile));
const gz = zlib.gzipSync(raw, { level: 9 });
console.log(`Main bundle: ${mainFile}`);
console.log(`Gzip size:   ${gz.length} bytes (budget < ${maxBytes})`);

if (gz.length >= maxBytes) {
  console.error('FAIL: main bundle gzip size exceeds 500 KB budget.');
  process.exit(1);
}

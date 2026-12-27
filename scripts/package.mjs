import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
const { name, version } = JSON.parse(readFileSync('package.json'));
mkdirSync('dist', { recursive: true });
// ABC Diatype is licensed and kept out of git (the repo is public). The zip
// must carry it: refuse to package a theme that would fall back to Public Sans.
const fonts = 'assets/fonts/diatype';
const faces = existsSync(fonts) ? readdirSync(fonts).filter(f => f.endsWith('.woff2')) : [];
if (faces.length < 8 && !process.env.ALLOW_NO_DIATYPE) {
    console.error(`Missing Diatype WOFF2s in ${fonts}/ (found ${faces.length} of 8). Copy them from the Dinamo order, or set ALLOW_NO_DIATYPE=1.`);
    process.exit(1);
}
const files = readdirSync('.').filter(name => name.endsWith('.hbs') || name === 'package.json');
const target = `dist/${name}-${version}.zip`;
rmSync(target, { force: true });
execFileSync('zip', ['-qr', target, ...files, 'assets', 'partials', '-x', '*.DS_Store']);
console.log(target);

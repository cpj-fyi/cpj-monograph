import {readFileSync} from 'node:fs';
export const writing = JSON.parse(readFileSync('scripts/writing.json'));
export const archive = JSON.parse(readFileSync('scripts/essay-patterns.json'));
for (const [slug, entry] of Object.entries(writing)) {
    if (entry.patterns) archive[slug] = entry.patterns;
}

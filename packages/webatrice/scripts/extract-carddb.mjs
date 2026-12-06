// Extracts real card records from a Cockatrice cards.xml into the slice the
// scenario intent tests import (src/features/game/scenarios/fixtures/carddb/cards.xml).
// Records are copied verbatim (minus <set> printings and format-* legality props, which no
// placement code reads); they are never typed by hand. The tests parse the slice with the
// app's own CockatriceXmlParser.
//
//   node scripts/extract-carddb.mjs [path/to/cards.xml]
//
// Default source: %LOCALAPPDATA%/Cockatrice/Cockatrice/cards.xml.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const NAMES = [
  'Forest', 'Grizzly Bears', 'Sol Ring', 'Lightning Bolt', 'Divination', 'Pacifism', 'Bonesplitter',
  'Jace Beleren', 'Dryad Arbor', 'Bonecrusher Giant // Stomp', 'Valakut Awakening', 'Valakut Stoneforge',
];

const here = dirname(fileURLToPath(import.meta.url));
const src = process.argv[2] ?? join(process.env.LOCALAPPDATA ?? '', 'Cockatrice', 'Cockatrice', 'cards.xml');
const out = join(here, '..', 'src', 'features', 'game', 'scenarios', 'fixtures', 'carddb', 'cards.xml');
const xml = readFileSync(src, 'utf8');

const blocks = new Map();
for (const m of xml.matchAll(/ {8}<card>\n[\s\S]*?\n {8}<\/card>\n/g)) {
  const name = /<name>([^<]*)<\/name>/.exec(m[0])?.[1];
  if (name && NAMES.includes(name) && !blocks.has(name)) {
    blocks.set(name, m[0].replace(/^ {12}<set [^\n]*\n/gm, '').replace(/^ {16}<format-[^\n]*\n/gm, ''));
  }
}
const missing = NAMES.filter((n) => !blocks.has(n));
if (missing.length) {
  throw new Error(`not in ${src}: ${missing.join(', ')}`);
}
const body = NAMES.map((n) => blocks.get(n)).join('');
const head = '<?xml version="1.0" encoding="UTF-8"?>\n<cockatrice_carddatabase version="4">\n    <cards>\n';
writeFileSync(out, `${head}${body}    </cards>\n</cockatrice_carddatabase>\n`);
console.log(`wrote ${NAMES.length} cards to ${out}`);

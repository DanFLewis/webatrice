// Builds .proto-merged/ = vendored pb dir + proto-overlay/. A vendored file of the same name wins over the overlay,
// except files in proto-overlay/override/, which replace the vendored copy (delete them once the pin carries the change).
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const vendor = join(root, '../../vendor/cockatrice/libcockatrice_protocol/libcockatrice/protocol/pb');
const overlay = join(root, 'proto-overlay');
const out = join(root, '.proto-merged');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of readdirSync(vendor).filter((n) => n.endsWith('.proto'))) {
  cpSync(join(vendor, f), join(out, f));
}
for (const f of readdirSync(overlay).filter((n) => n.endsWith('.proto'))) {
  if (!existsSync(join(out, f))) {
    cpSync(join(overlay, f), join(out, f));
  }
}
const overrides = join(overlay, 'override');
if (existsSync(overrides)) {
  for (const f of readdirSync(overrides).filter((n) => n.endsWith('.proto'))) {
    cpSync(join(overrides, f), join(out, f));
  }
}

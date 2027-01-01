/// <reference types="node" />
// Measures where one can walk, after anything in the valley has moved: npm run walkmap. The check (live.check.ts) says when that was forgotten.
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { pack } from './grid.ts';
import { measure } from './scenery.check.ts';

for (const kind of ['rich', 'lite'] as const) { const b = gzipSync(pack(await measure(kind === 'rich')), { level: 9 }); writeFileSync(new URL(`../../../public/models/walk-${kind}.bin`, import.meta.url), b); console.log(`walk-${kind}.bin: ${Math.round(b.length / 1024)} KB`); }

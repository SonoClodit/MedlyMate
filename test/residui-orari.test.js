// C-10: il piano è in ore per materia. Nei sorgenti non restano il collocamento delle sessioni né i suoi testi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const radice = fileURLToPath(new URL('..', import.meta.url));
const file = (d) => readdirSync(join(radice, d), { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && /\.(js|jsx|json|webmanifest)$/.test(f.name)).map((f) => join(f.parentPath, f.name));

test('nessun residuo del collocamento orario nei sorgenti', () => {
  const sorgenti = ['src', 'app/src', 'app/public'].flatMap(file);
  assert.ok(sorgenti.length > 50);
  for (const f of sorgenti) assert.doesNotMatch(readFileSync(f, 'utf8'), /collocaStudio|traslaPiano|prossimaAttivita|prima sessione|Il turno di oggi/, f);
});

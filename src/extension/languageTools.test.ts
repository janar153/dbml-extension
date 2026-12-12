import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expect, it } from 'vitest';
import { completions, references } from './languageTools';

function at(text: string) {
  const offset = text.indexOf('|');
  const lines = text.slice(0, offset).split('\n');
  return { source: text.replace('|', ''), cursor: { offset, line: lines.length - 1, character: lines.at(-1)!.length } };
}

function suggest(line: string) {
  const { source, cursor } = at(`Table users { id int }\nTable sales.users { "user key" int }\nEnum status { paid }\nTable orders {\n ${line}\n}`);
  return completions(source, cursor).map((item) => item.insert);
}

it('suggests references and enum types in incomplete edits', () => {
  expect(suggest('owner int [ref: > |]')).toContain('users');
  expect(suggest('owner int [ref: > users.|]')).toContain('id');
  expect(suggest('owner int [ref: > sales.users.|]')).toEqual(['"user key"']);
  expect(suggest('state st|')).toContain('status');
  expect(suggest('// owner int [ref: > sales.users.|')).toEqual([]);
});

it('separates same-named declarations and columns across schemas', () => {
  for (const table of ['sales.us|ers { id int }', 'sales.users { i|d int }']) {
    const { source, cursor } = at(`Table ${table}\nTable hr.users { id int }\nTable events {\n a int [ref: > sales.users.id]\n b int [ref: > hr.users.id]\n}`);
    const hits = references(source, cursor, undefined, [], false);
    expect(hits.map((hit) => hit.start.line)).toEqual([3]);
    expect(references(source, cursor, undefined, [], true)).toHaveLength(2);
  }
});

it('finds unsaved references from an importing module', () => {
  const root = mkdtempSync(join(tmpdir(), 'dbml-refs-'));
  try {
    const entry = join(root, 'shared.dbml');
    const importer = join(root, 'other.dbml');
    const { source, cursor } = at('Enum sta|tus { paid }');
    writeFileSync(entry, source);
    writeFileSync(importer, '');
    const buffers = new Map([[importer, "use * from './shared'\nTable orders { state status }"]]);
    const hits = references(source, cursor, { root, entry, buffers }, [entry, importer], false);
    expect(hits).toMatchObject([{ file: importer, start: { line: 1, column: 21 } }]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

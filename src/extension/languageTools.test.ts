import { expect, it } from 'vitest';
import { completions } from './languageTools';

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

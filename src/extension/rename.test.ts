import { it, expect } from 'vitest';
import { renameToken, renameIdentifier } from './rename';
import { parseDbml } from './parser';

it('keeps qualified schemas and rejects unsafe replacements and duplicate columns', () => {
  expect(renameToken('sales."a name"')).toEqual({ name: '"a name"', offset: 6 });
  expect(() => renameIdentifier('x.y')).toThrow();
  expect(parseDbml('Table t {\n id int\n id int\n}').error).toBeTruthy();
});

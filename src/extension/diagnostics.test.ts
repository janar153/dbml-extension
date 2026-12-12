import { expect, it } from 'vitest';
import { dbmlIssues } from './parser';

it('maps compiler locations to editor ranges and clears repaired errors', () => {
  expect(dbmlIssues('Table t {\n id\n}')).toContainEqual({
    message: 'A column must have a type', start: { line: 1, column: 1 }, end: { line: 1, column: 3 },
  });
  expect(dbmlIssues('Table t {\n id int\n}')).toEqual([]);
});

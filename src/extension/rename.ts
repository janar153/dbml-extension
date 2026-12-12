import { lex } from './dbmlScan';

/** Compiler spans can include the schema qualifier. Replace only the final identifier. */
export function renameToken(span: string) {
  const token = lex(span).at(-1);
  if (!token || !['ident', 'quoted'].includes(token.kind)) throw Error('Select a DBML identifier.');
  return { name: span.slice(token.start, token.end), offset: token.start };
}

export function renameIdentifier(name: string) {
  if (!/^[\p{L}_][\p{L}\p{N}_]*$/u.test(name)) throw Error('Enter a single DBML identifier.');
  return name;
}

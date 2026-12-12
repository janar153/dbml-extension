import { Filepath, Parser } from '@dbml/core';

export interface OutlineEntry {
  kind: 'table' | 'column' | 'enum' | 'value' | 'tablegroup';
  name: string;
  start: number;
  end: number;
  nameStart: number;
  nameEnd: number;
  children: OutlineEntry[];
}

interface Span { start: number; end: number }

/** Use the recoverable AST so Outline also works during incomplete edits. */
export function outline(source: string): OutlineEntry[] {
  const parser = new Parser();
  const file = new Filepath('/main.dbml');
  parser.setDbmlSource(file, source);
  const items: OutlineEntry[] = [];
  function entry(kind: OutlineEntry['kind'], block: Span, name: Span): OutlineEntry {
    return { kind, name: source.slice(name.start, name.end), start: block.start, end: block.end,
      nameStart: name.start, nameEnd: name.end, children: [] };
  }
  for (const node of parser.DBMLCompiler.parse.ast(file).body) {
    if (!('type' in node) || !('name' in node) || !node.name) continue;
    const kind = node.type?.value.toLowerCase();
    if (kind !== 'table' && kind !== 'enum' && kind !== 'tablegroup') continue;
    const item = entry(kind, node, node.name);
    items.push(item);
    if (kind === 'tablegroup' || !node.body || !('body' in node.body)) continue;
    for (const child of node.body.body) {
      if ('callee' in child && child.callee && source[child.start] !== '~') {
        item.children.push(entry(kind === 'enum' ? 'value' : 'column', child, child.callee));
      }
    }
  }
  return items;
}

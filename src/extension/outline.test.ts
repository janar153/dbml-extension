import { expect, it } from 'vitest';
import { outline } from './outline';

it('maps qualified names, quoted columns, enums and groups to exact source ranges', () => {
  const source = '// Table fake {}\r\nTable sales.orders as o {\r\n "order id" int [pk]\r\n indexes { ("order id") }\r\n}\r\nEnum state { paid }\r\nTableGroup team { sales.orders }';
  const items = outline(source);
  expect(items.map((i) => i.name)).toEqual(['sales.orders', 'state', 'team']);
  expect(items[0]!.children.map((i) => i.name)).toEqual(['"order id"']);
  expect(items[1]!.children[0]?.name).toBe('paid');
  for (const item of items.flatMap((i) => [i, ...i.children])) {
    expect(source.slice(item.nameStart, item.nameEnd)).toBe(item.name);
    expect(source.slice(item.start, item.end)).toContain(item.name);
  }
});

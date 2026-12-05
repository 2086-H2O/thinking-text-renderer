import assert from 'node:assert/strict';
import { compileRules, hidesWholeNode, isConvertedFolded, matchThinking, planRows } from './parse-thinking.mjs';

const rules = compileRules([{ start: '<thinking>', end: '</thinking>', label: '' }]);
const valid = ['<thinking>plan</thinking>', '<thinking>  plan\nsecond line  </thinking>'];
for (const [index, text] of valid.entries()) {
  assert.deepEqual(matchThinking(text, rules), { text: ['plan', '  plan\nsecond line  '][index], label: '' });
}
for (const text of [
  'prefix <thinking>plan</thinking>', '<thinking>plan</thinking> suffix',
  '<thinking>plan', 'plan</thinking>', '<thinking></thinking>', '<thinking> \n </thinking>',
  '<thinking>outer <thinking>inner</thinking></thinking>', '<thinking>body</thinking>\n',
  '<thinking>a</thinking><thinking>b</thinking>', '`<thinking>quoted</thinking>`',
  '```xml\n<thinking>literal</thinking>\n```', null, 17,
]) assert.equal(matchThinking(text, rules), null, String(text));

const custom = compileRules([
  { start: '<[Tt]hink>|<reason>', end: '</[Tt]hink>|</reason>', label: ' Example ' },
  { start: '<Think>', end: '</Think>', label: 'Later' },
]);
assert.deepEqual(matchThinking('<Think>x</Think>', custom), { text: 'x', label: 'Example' });
assert.deepEqual(matchThinking('<reason>y</reason>', custom), { text: 'y', label: 'Example' });
assert.deepEqual(matchThinking('[think]z[/think]', compileRules([
  { start: '\\[think\\]', end: '\\[/think\\]', label: '' },
])), { text: 'z', label: '' });
assert.equal(matchThinking(valid[0], compileRules([])), null);
for (const start of ['', '[', '\\', '^', 'a|', '(a+)+', '\\1', 'x'.repeat(161)]) {
  assert.throws(() => compileRules([{ start, end: '</thinking>', label: '' }]));
}
assert.throws(() => compileRules(Array(13).fill({ start: 'a', end: 'b', label: '' })));

const blocks = Object.freeze([
  { kind: 'text', text: 'before' },
  { kind: 'text', text: valid[0] },
  { kind: 'reasoning', text: 'native' },
  { kind: 'text', text: 'between' },
  { kind: 'tool-call', name: 'read' },
  { kind: 'text', text: valid[1] },
  { kind: 'image', attachment: {} },
  { kind: 'text', text: 'after' },
].map(Object.freeze));
const rows = planRows(blocks, 'settled', undefined, rules);
assert.deepEqual(rows.map(({ kind, index }) => [kind, index]), [
  ['native', 0], ['converted', 1], ['native', 2], ['converted', 5], ['native', 6],
]);
assert.deepEqual(rows.filter(row => row.kind === 'native').flatMap(row => row.blocks), [
  blocks[0], blocks[2], blocks[3], blocks[6], blocks[7],
]);
assert.equal(rows[2].blocks[0], blocks[2]);
assert.equal(rows[2].blocks[1], blocks[3]);
assert.equal(rows[2].blocks.some(block => block.kind === 'tool-call'), false);
assert.deepEqual(planRows([
  { kind: 'text', text: '  \n' },
  { kind: 'text', text: valid[0] },
  { kind: 'text', text: '\n ' },
], 'settled', undefined, rules).map(row => row.kind), ['converted']);
assert.deepEqual(planRows([
  { kind: 'text', text: valid[0] },
  { kind: 'text', text: '  \n' },
], 'settled', undefined, rules).map(row => row.kind), ['converted']);
assert.equal(blocks[1].text, valid[0]);
for (const status of ['running', 'interrupted']) assert.equal(planRows(blocks, status, undefined, rules), null);
assert.equal(planRows(blocks, 'settled', 'reasoning', rules), null);
assert.deepEqual(planRows(blocks, 'settled', 'response', rules), rows);
assert.equal(planRows([blocks[0]], 'settled', undefined, rules), null);
assert.deepEqual(planRows([
  { kind: 'text', text: 'before' },
  { kind: 'text', text: '  \n' },
  { kind: 'text', text: valid[0] },
  { kind: 'text', text: '\n ' },
  { kind: 'text', text: valid[1] },
  { kind: 'text', text: 'after' },
], 'settled', undefined, rules).map(row => row.kind), ['native', 'converted', 'converted', 'native']);

for (const foldable of [true, false]) {
  for (const hasContent of [true, false]) {
    for (const open of [true, false]) {
      assert.equal(isConvertedFolded({ foldable, hasContent, open }), foldable && hasContent && !open);
    }
  }
}
assert.equal(isConvertedFolded(undefined), false);
assert.equal(isConvertedFolded({ foldable: true, hasContent: true }), false);

const convertedOnly = planRows([
  { kind: 'text', text: valid[0] },
  { kind: 'tool-call', name: 'bash' },
], 'settled', undefined, rules);
assert.deepEqual(convertedOnly.map(row => row.kind), ['converted']);
assert.equal(hidesWholeNode(convertedOnly, true), true);
assert.equal(hidesWholeNode(convertedOnly, false), false);
assert.equal(hidesWholeNode(rows, true), false);
assert.equal(hidesWholeNode(null, true), false);
console.log('Parser, settings validation, ordered rendering, turn folding, and immutability checks passed.');

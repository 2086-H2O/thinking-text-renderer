const DEFAULT_RULES = Object.freeze([Object.freeze({ start: '<thinking>', end: '</thinking>', label: '' })]);
const MAX_RULES = 12;

function visibleNativeBlocks(blocks) {
  return blocks.filter(block => block.kind !== 'tool-call'
    && (block.kind !== 'text' || block.text.trim() !== ''));
}

/** Delimiters use a bounded regex subset; the browser never runs backtracking quantifiers. */
export function compileDelimiter(source, side) {
  if (typeof source !== 'string' || !source.length || source.length > 160) throw new Error('length');
  let inClass = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === '\\') {
      if (++i >= source.length || /[0-9k]/u.test(source[i])) throw new Error('syntax');
    } else if (ch === '[' && !inClass) inClass = true;
    else if (ch === ']' && inClass) inClass = false;
    else if (!inClass && '()*+?{}'.includes(ch)) throw new Error('syntax');
  }
  if (inClass) throw new Error('syntax');
  const inner = new RegExp(source, 'u');
  if (inner.test('')) throw new Error('empty');
  const edge = new RegExp(side === 'start' ? `^(?:${source})` : `(?:${source})(?![\\s\\S])`, 'u');
  return { edge, inner };
}

/** Validate the entire form before publishing it. Earlier rules take precedence. */
export function compileRules(rules) {
  if (!Array.isArray(rules) || rules.length > MAX_RULES) throw new Error('rules');
  return rules.map((rule, i) => {
    try {
      if (!rule || typeof rule.label !== 'string' || rule.label.length > 64) throw new Error('label');
      return { start: compileDelimiter(rule.start, 'start'), end: compileDelimiter(rule.end, 'end'), label: rule.label.trim() };
    } catch {
      throw new Error(String(i + 1));
    }
  });
}

/** Accept a single complete wrapper that occupies the entire text block. */
export function matchThinking(text, rules) {
  if (typeof text !== 'string') return null;
  for (const { start, end, label } of rules) {
    const opening = start.edge.exec(text);
    if (!opening?.[0].length) continue;
    const rest = text.slice(opening[0].length);
    const closing = end.edge.exec(rest);
    if (!closing?.[0].length) continue;
    const body = rest.slice(0, closing.index);
    if (!body.trim() || start.inner.test(body) || end.inner.test(body)) continue;
    return { text: body, label };
  }
  return null;
}

/** Match the first complete delimiter pair at the start and preserve its suffix as ordinary text. */
export function matchThinkingPrefix(text, rules) {
  if (typeof text !== 'string') return null;
  for (const { start, end, label } of rules) {
    const opening = start.edge.exec(text);
    if (!opening?.[0].length) continue;
    const rest = text.slice(opening[0].length);
    const closing = end.inner.exec(rest);
    if (!closing?.[0].length) continue;
    const body = rest.slice(0, closing.index);
    if (!body.trim() || start.inner.test(body) || end.inner.test(body)) continue;
    const suffix = rest.slice(closing.index + closing[0].length);
    return { text: body, label, suffix };
  }
  return null;
}

/** Hide converted rows only when the native turn actually offers a fold control. */
export function isConvertedFolded(turnProcess) {
  return turnProcess?.foldable === true && turnProcess.hasContent === true && turnProcess.open === false;
}

/** Check the native blocks that this portion of the Assistant seat can show. */
export function hasNativeRowContent(row, part) {
  return row.kind === 'native' && row.blocks.some(block => block.kind !== 'tool-call'
    && (part !== 'response' || block.kind !== 'reasoning'));
}

/** Let Chat's empty-slot rules remove the seat's gap when nothing remains visible. */
export function hidesWholeNode(rows, folded, part) {
  return folded === true && rows !== null && !rows.some(row => hasNativeRowContent(row, part));
}

/** Disclosures and unchanged native runs, with stable keys in source order. */
export function planRows(blocks, status, part, rules, matchMode = 'whole-block') {
  if (status !== 'settled' || part === 'reasoning') return null;
  let next = 0;
  const rows = [];
  const match = matchMode === 'prefix' ? matchThinkingPrefix : matchThinking;
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i]?.kind !== 'text') continue;
    const result = match(blocks[i].text, rules);
    if (!result) continue;
    if (i > next) {
      const preserved = visibleNativeBlocks(blocks.slice(next, i));
      if (preserved.length) rows.push({ kind: 'native', index: next, blocks: preserved });
    }
    rows.push({ kind: 'converted', index: i, text: result.text, label: result.label });
    if (matchMode === 'prefix' && result.suffix.trim() !== '') {
      rows.push({ kind: 'native', index: i, key: `suffix-${i}`, blocks: [{ kind: 'text', text: result.suffix }] });
    }
    next = i + 1;
  }
  if (!rows.length) return null;
  if (next < blocks.length) {
    const preserved = visibleNativeBlocks(blocks.slice(next));
    if (preserved.length) rows.push({ kind: 'native', index: next, blocks: preserved });
  }
  return rows;
}

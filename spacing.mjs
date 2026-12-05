const flowSelector = '[data-slot="conversation.chat.flow"]';
const nodeSlotSelector = '[data-slot="conversation.chat.node"]';
const groupSelector = '[data-chat-group-key][data-step-process]';
const bodySelector = '[data-step-process-body]';
const convertedSelector = '[data-thinking-converted]';
const orderedSelector = '.ttr-ordered';
const hostGap = '--dsh-chat-flow-gap';
const localGap = 'margin-block-start';
const flows = new WeakMap();

/** A gap belongs to the next visible item. Separators are items; hidden rows are not. */
export function planTightGaps(seats) {
  const pairs = [];
  let previous;
  for (const seat of seats) {
    let first = true;
    for (const row of seat.rows) {
      const current = { row, turn: seat.turn };
      if (previous?.turn !== undefined && previous.turn === seat.turn
        && previous.row.kind !== 'boundary' && row.kind !== 'boundary'
        && (previous.row.kind === 'converted' || row.kind === 'converted')) {
        pairs.push({ target: first ? seat.target : row.target, inner: !first,
          group: row.group ?? previous.row.group });
      }
      first = false;
      previous = current;
    }
  }
  return pairs;
}

function spacingVisible(element) {
  return !element.hasAttribute('hidden') && element.getAttribute('data-chat-motion') !== 'collapse';
}

function directChild(element, selector) {
  return Array.from(element.children).find(child => child.matches(selector));
}

function describeSeat(element) {
  if (!spacingVisible(element)) return null;
  const turn = element.getAttribute('data-chat-turn') ?? undefined;
  const describe = rows => ({ target: element, turn, rows });
  if (element.matches(groupSelector)) {
    return describe([{ kind: 'group', group: directChild(element, bodySelector) }]);
  }
  const slot = directChild(element, nodeSlotSelector);
  const ordered = slot && directChild(slot, orderedSelector);
  if (ordered) {
    return describe(Array.from(ordered.children).filter(spacingVisible).map(target => ({
      target, kind: target.matches(convertedSelector) ? 'converted' : 'boundary',
    })));
  }
  if (element.hasAttribute('data-chat-flow-kind') && (slot ?? element).childNodes.length === 0) return null;
  return describe([{ kind: 'boundary' }]);
}

// Read from the actual group body, where this variable is scoped to process
// members. Reading from a response Seat would return the reply gap instead.
function nativeProcessGap(body) {
  const value = getComputedStyle(body).getPropertyValue(hostGap).trim();
  return /^(?:0|(?:\d+(?:\.\d+)?|\.\d+)px)$/.test(value) ? value : undefined;
}

function startSpacing(flow) {
  let frame = null;
  const applied = new Map();
  const clear = (target, property, value) => {
    if (target.style.getPropertyValue(property) === value) target.style.removeProperty(property);
  };
  const update = () => {
    frame = null;
    const seats = Array.from(flow.children, describeSeat).filter(Boolean);
    const desired = new Map();
    const gaps = new Map();
    const read = body => {
      if (!gaps.has(body)) gaps.set(body, nativeProcessGap(body));
      return gaps.get(body);
    };
    let fallback;
    const getFallback = () => {
      if (fallback === undefined) {
        fallback = null;
        for (const root of flow.children) {
          if (!root.matches(groupSelector)) continue;
          const body = directChild(root, bodySelector);
          if (body && (fallback = read(body))) break;
        }
      }
      return fallback;
    };
    for (const { target, inner, group } of planTightGaps(seats)) {
      const value = (group && read(group)) ?? getFallback();
      if (value) desired.set(target, { property: inner ? localGap : hostGap, value });
    }
    for (const [target, { property, value }] of applied) {
      const next = desired.get(target);
      if (next?.property === property && next.value === value
        && target.style.getPropertyValue(property) === value) continue;
      clear(target, property, value);
      applied.delete(target);
    }
    for (const [target, { property, value }] of desired) {
      if (applied.has(target) || target.style.getPropertyValue(property) !== '') continue;
      target.style.setProperty(property, value);
      applied.set(target, { property, value });
    }
  };
  const queue = () => {
    if (frame === null) frame = requestAnimationFrame(update);
  };
  const observer = new MutationObserver(records => {
    if (records.some(({ target }) => target === flow || target.parentElement === flow
      || target.matches(nodeSlotSelector + ', ' + orderedSelector + ', ' + convertedSelector)
      && target.closest(flowSelector) === flow)) queue();
  });
  observer.observe(flow, { childList: true, subtree: true, attributes: true,
    attributeFilter: ['hidden', 'data-chat-motion', 'data-chat-turn'] });
  const theme = new MutationObserver(queue);
  for (const root of [document.body, document.documentElement]) {
    theme.observe(root, { attributes: true,
      attributeFilter: ['style', 'class', 'data-ds-dark-theme', 'data-ds-theme-source'] });
  }
  window.addEventListener('resize', queue);
  return {
    users: 0, queue,
    dispose() {
      observer.disconnect();
      theme.disconnect();
      window.removeEventListener('resize', queue);
      if (frame !== null) cancelAnimationFrame(frame);
      for (const [target, { property, value }] of applied) clear(target, property, value);
    },
  };
}

/** Share one layout pass per active flow, owned by its converted rows. */
export function watchSpacing(wrapper) {
  const seat = wrapper?.parentElement?.parentElement;
  const flow = seat?.parentElement;
  if (!seat?.matches('[data-chat-flow-kind="assistant-step"]') || !flow?.matches(flowSelector)) return;
  let state = flows.get(flow);
  if (!state) flows.set(flow, state = startSpacing(flow));
  state.users++;
  state.queue();
  return () => {
    if (--state.users !== 0) state.queue();
    else {
      flows.delete(flow);
      state.dispose();
    }
  };
}

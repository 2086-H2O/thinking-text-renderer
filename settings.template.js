const { useId: useThinkingSettingsId, useRef: useThinkingSettingsRef } = require('react');

const thinkingSettingsNamespace = 'thinking-text-renderer.conversion-rules';
const thinkingSettingsMessages = {
  en: {
    heading: 'Conversion rules', loading: 'Loading settings…', unavailable: 'Settings are unavailable.',
    matchMode: 'Text matching', wholeBlock: 'Only convert whole wrapped blocks', prefixMode: 'Also convert the first leading match and keep the rest as reply text',
    rule: 'Rule {number}', start: 'Start pattern', end: 'End pattern', label: 'Disclosure label (optional)',
    add: 'Add rule', remove: 'Remove rule {number}', up: 'Move rule {number} up', down: 'Move rule {number} down',
    empty: 'No rules. Conversion is off.', limit: 'Up to 12 rules.', save: 'Save', saving: 'Saving…', saved: 'Saved.', discard: 'Discard changes',
    readonly: 'Settings are read-only.', changed: 'Settings changed elsewhere. Discard these edits to load the latest rules.',
    refused: 'Could not save. Your edits are still here.',
    invalidPattern: 'Use a nonempty delimiter without groups or repetition. Escape regex punctuation to match it literally.',
    invalidLabel: 'Use at most 64 characters.',
  },
  zh: {
    heading: '转换规则', loading: '正在加载设置…', unavailable: '设置不可用。',
    matchMode: '正文匹配方式', wholeBlock: '仅转换完整包裹的文本块', prefixMode: '也转换块首的第一对匹配，剩余内容保留为正文',
    rule: '规则 {number}', start: '起始模式', end: '结束模式', label: '折叠标题（可选）',
    add: '添加规则', remove: '删除规则 {number}', up: '上移规则 {number}', down: '下移规则 {number}',
    empty: '没有规则，转换已关闭。', limit: '最多 12 条规则。', save: '保存', saving: '正在保存…', saved: '已保存。', discard: '放弃更改',
    readonly: '设置为只读。', changed: '设置已在其他位置更改。放弃当前编辑以加载最新规则。',
    refused: '保存失败，当前编辑仍保留。',
    invalidPattern: '分隔符须非空，不支持分组或重复。如需匹配正则标点，请先转义。',
    invalidLabel: '最多输入 64 个字符。',
  },
};

const thinkingSettingsCss = `
.ttr-settings { color: var(--dsw-alias-label-primary); display: grid; gap: 12px; min-width: 0; }
.ttr-settings h3, .ttr-settings p { margin: 0; }
.ttr-settings h3 { font-size: 14px; font-weight: 600; }
.ttr-settings p { color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.ttr-settings .ttr-settings-error { color: var(--dsw-alias-state-error-primary); }
.ttr-settings .ttr-settings-mode-option { display: flex; align-items: flex-start; gap: 8px; cursor: pointer; }
.ttr-settings .ttr-settings-mode-option input { flex: none; margin: 3px 0 0; accent-color: var(--dsw-alias-brand-primary); }
.ttr-settings fieldset { display: grid; gap: 8px; min-inline-size: 0; margin: 0; padding: 12px 0; border: 0; border-block-end: 1px solid var(--dsw-alias-border-l2); }
.ttr-settings legend { color: var(--dsw-alias-label-secondary); font-weight: 600; padding: 0; }
.ttr-settings-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr)); gap: 8px; }
.ttr-settings label { display: grid; align-content: start; gap: 4px; min-width: 0; overflow-wrap: anywhere; }
.ttr-settings input[type=text] { box-sizing: border-box; width: 100%; font: inherit; color: inherit; background: transparent; padding: 6px 8px; border-radius: 6px; border: 1px solid var(--dsw-alias-border-l2); }
.ttr-settings input[aria-invalid=true] { border-color: var(--dsw-alias-state-error-primary); }
.ttr-settings-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.ttr-settings button { font: inherit; color: inherit; background: transparent; padding: 5px 9px; border-radius: 6px; border: 1px solid var(--dsw-alias-border-l2); }
.ttr-settings button:not(:disabled):hover { background: var(--dsw-alias-interactive-bg-hover); cursor: pointer; }
.ttr-settings button[type=submit]:not(:disabled) { background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); }
.ttr-settings button[type=submit]:not(:disabled):hover { background: var(--dsw-alias-button-primary-hover); }
.ttr-settings button:disabled, .ttr-settings input:disabled { opacity: .55; }
.ttr-settings :is(button,input):focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
`;

function ThinkingSettings({ useThinkingRulesSettings, mutateThinkingRules, t }) {
  const state = useThinkingRulesSettings(value => value);
  const [draft, setDraft] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const submitting = useThinkingSettingsRef(false);
  const nextRow = useThinkingSettingsRef(0);
  const prefix = useThinkingSettingsId();
  const accepted = state.value?.rules ?? DEFAULT_RULES;
  const acceptedMode = state.value?.matchMode ?? 'whole-block';
  const rows = draft?.rows ?? accepted.map((rule, index) => ({ ...rule, id: `accepted-${index}` }));
  const matchMode = draft?.matchMode ?? acceptedMode;
  const stale = draft !== null && draft.revision !== state.revision;
  const saving = feedback === 'saving';
  const disabled = !state.writable || saving || stale;
  const values = rows.map(({ start, end, label }) => ({ start, end, label }));
  const changed = draft !== null && (JSON.stringify(values) !== JSON.stringify(accepted) || matchMode !== acceptedMode);
  let invalid = false;
  try { compileRules(values); } catch { invalid = true; }

  function edit(change) {
    setDraft(previous => ({ revision: previous?.revision ?? state.revision,
      rows: change(previous?.rows ?? rows), matchMode: previous?.matchMode ?? matchMode }));
    setFeedback(null);
  }
  function editMatchMode(value) {
    setDraft(previous => ({ revision: previous?.revision ?? state.revision,
      rows: previous?.rows ?? rows, matchMode: value }));
    setFeedback(null);
  }
  function move(index, direction) {
    edit(current => {
      const next = [...current];
      const other = index + direction;
      [next[index], next[other]] = [next[other], next[index]];
      return next;
    });
  }
  async function save(event) {
    event.preventDefault();
    if (!changed || disabled || invalid || submitting.current) return;
    submitting.current = true;
    setFeedback('saving');
    try {
      const saved = await mutateThinkingRules([
        { op: 'set', path: ['rules'], value: values },
        { op: 'set', path: ['matchMode'], value: matchMode },
      ], draft.revision);
      if (saved) setDraft(null);
      setFeedback(saved ? 'saved' : 'refused');
    } catch {
      setFeedback('refused');
    } finally {
      submitting.current = false;
    }
  }
  function field(row, index, name, maxLength) {
    const id = `${prefix}-${row.id}-${name}`;
    let error;
    if (name === 'label') {
      if (row.label.length > maxLength) error = 'invalidLabel';
    } else {
      try { compileDelimiter(row[name], name); } catch { error = 'invalidPattern'; }
    }
    return h('label', { key: name, htmlFor: id }, t(name),
      h('input', {
        id, type: 'text', value: row[name], maxLength, spellCheck: name === 'label',
        autoCapitalize: name === 'label' ? undefined : 'off', autoComplete: 'off',
        placeholder: name === 'label' ? '思考 (Converted)' : undefined,
        disabled, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-error` : undefined,
        onChange: event => {
          const value = event.currentTarget.value;
          edit(current => current.map((item, i) => i === index ? { ...item, [name]: value } : item));
        },
      }),
      error && h('small', { id: `${id}-error`, className: 'ttr-settings-error' }, t(error)));
  }

  const headingId = `${prefix}-heading`;
  return h('form', { className: 'ttr-settings', onSubmit: save, 'aria-labelledby': headingId },
    h('style', null, thinkingSettingsCss), h('h3', { id: headingId }, t('heading')),
    state.status !== 'ready' ? h('p', { role: 'status' }, t(state.status === 'loading' ? 'loading' : 'unavailable')) : [
      h('fieldset', { key: 'match-mode', className: 'ttr-settings-mode' },
        h('legend', null, t('matchMode')),
        [[ 'whole-block', 'wholeBlock' ], [ 'prefix', 'prefixMode' ]].map(([value, message]) =>
          h('label', { key: value, className: 'ttr-settings-mode-option' },
            h('input', { type: 'radio', name: `${prefix}-match-mode`, value,
              checked: matchMode === value, disabled,
              onChange: () => editMatchMode(value) }),
            h('span', null, t(message))))),
      ...rows.map((row, index) => h('fieldset', { key: row.id },
        h('legend', null, t('rule', { number: index + 1 })),
        h('div', { className: 'ttr-settings-fields' }, field(row, index, 'start', 160), field(row, index, 'end', 160), field(row, index, 'label', 64)),
        h('div', { className: 'ttr-settings-actions' }, [
          ['up', '↑', disabled || index === 0, () => move(index, -1)],
          ['down', '↓', disabled || index === rows.length - 1, () => move(index, 1)],
          ['remove', '×', disabled, () => edit(current => current.filter((_, i) => i !== index))],
        ].map(([action, icon, inactive, invoke]) => {
          const label = t(action, { number: index + 1 });
          return h('button', { key: action, type: 'button', disabled: inactive, onClick: invoke, title: label, 'aria-label': label }, icon);
        })))),
      rows.length === 0 && h('p', { key: 'empty' }, t('empty')),
      h('div', { key: 'add', className: 'ttr-settings-actions' },
        h('button', { type: 'button', disabled: disabled || rows.length >= MAX_RULES, onClick: () => {
          const row = { id: `new-${nextRow.current++}`, start: '', end: '', label: '' };
          edit(current => [...current, row]);
        } }, t('add')),
        rows.length >= MAX_RULES && h('span', null, t('limit'))),
      h('div', { key: 'actions', className: 'ttr-settings-actions' },
        h('button', { type: 'submit', disabled: disabled || !changed || invalid }, t(saving ? 'saving' : 'save')),
        h('button', { type: 'button', disabled: draft === null || saving, onClick: () => {
          setDraft(null);
          setFeedback(null);
        } }, t('discard'))),
      h('p', { key: 'status', role: 'status', className: stale || feedback === 'refused' ? 'ttr-settings-error' : undefined },
        stale ? t('changed') : !state.writable ? t('readonly') : feedback ? t(feedback) : null),
    ]);
}

function registerThinkingSettings(ctx, form) {
  ctx.effect(() => ctx.locale.register(thinkingSettingsNamespace, thinkingSettingsMessages), 'thinking-text-renderer: settings locale');
  return ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
    name: 'plugins.bundle.config', key: 'thinking-text-renderer', locale: thinkingSettingsNamespace,
    inject: () => ({
      hooks: { thinkingRulesSettings: form },
      mutateThinkingRules: (ops, revision) => form.mutate(ops, revision),
    }),
  }, ThinkingSettings));
}

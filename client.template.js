window.__ModuleLoader__.load({
  id: 'thinking-text-renderer',
  factory(require) {
    const { createElement: h, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } = require('react');
    // BUILD: parser
    // BUILD: settings
    // BUILD: spacing

    const chatSeat = 'conversation.chat.node';
    const bodySeat = 'conversation.chat.reasoning.body';
    const imageSeat = 'conversation.chat.message.images';
    const thinkingFactory = 'conversation.chat.reasoning.content';
    const defaultRules = compileRules(DEFAULT_RULES);
    const noRules = [];

    function resolveRules(rules) {
      if (rules === undefined) return defaultRules;
      try { return compileRules(rules); }
      catch { return noRules; }
    }

    function useFoldedDisclosure(useDisclosure, ref, hidden) {
      const disclosure = useDisclosure();
      useEffect(() => {
        const row = ref.current;
        if (!hidden || !disclosure.expanded || !row) return;
        const reset = () => { if (row.hasAttribute('hidden')) disclosure.setExpanded(false); };
        const observer = new MutationObserver(reset);
        observer.observe(row, { attributes: true, attributeFilter: ['hidden'] });
        reset();
        return () => observer.disconnect();
      }, [ref, hidden, disclosure.expanded, disclosure.setExpanded]);
      return disclosure;
    }

    function Converted({ Native, original, text, label }) {
      const { node, t, turnProcess, useGroupAction } = original;
      const setTurnOpen = turnProcess?.setOpen;
      const reveal = useCallback(() => setTurnOpen?.(true), [setTurnOpen]);
      const hidden = isConvertedFolded(turnProcess);
      const ref = useGroupAction(hidden, reveal);
      const useDisclosure = useCallback(() => useFoldedDisclosure(original.useDisclosure, ref, hidden),
        [original.useDisclosure, ref, hidden]);
      const translate = useCallback((key, ...args) => {
        if (key === 'message.think') return label || `${t(key, ...args)} (Converted)`;
        return t(key, ...args);
      }, [t, label]);
      // Only the native renderer receives this synthetic block; Chat's store stays unchanged.
      const viewNode = useMemo(() => ({ ...node, data: {
        ...node.data, finalNode: undefined, blocks: [{ kind: 'reasoning', text }],
      } }), [node, text]);
      return h('div', { ref, 'data-thinking-converted': '', 'data-turn-process-inline': hidden || undefined },
        h(Native, { ...original, node: viewNode, t: translate, useDisclosure, groupPart: undefined, turnProcess: undefined }));
    }

    function wrapNative(Native) {
      return function AssistantStep(props) {
        const { node, groupPart, renderFactorySlot, useThinkingConfig } = props;
        const { blocks, status } = node.data;
        const rules = useThinkingConfig(snapshot => snapshot.value?.rules);
        const compiled = useMemo(() => resolveRules(rules), [rules]);
        const rows = useMemo(() => planRows(blocks, status, groupPart, compiled), [blocks, status, groupPart, compiled]);
        const folded = hidesWholeNode(rows, isConvertedFolded(props.turnProcess));
        const wrapper = useRef(null);
        const trackSpacing = rows !== null && !folded;
        useLayoutEffect(() => {
          if (trackSpacing) return watchSpacing(wrapper.current);
        }, [trackSpacing]);
        // A shadow entry cannot declare the same child slots. Reuse their built-in factories.
        const renderSlot = useMemo(() => (name, data) => {
          if (name === bodySeat) return renderFactorySlot(thinkingFactory, { text: data.text, running: data.running }, {
            fallback: h('div', { className: 'ttr-plain' }, data.text),
          });
          if (name === imageSeat) return renderFactorySlot('conversation.images.content', data);
          throw new Error(`Unsupported Assistant child slot: ${name}`);
        }, [renderFactorySlot]);
        const original = { ...props, renderSlot };
        if (rows === null) return h(Native, original);
        // A converted-only message has no visible row once the Turn folds; leaving
        // the wrapper would keep its flow item non-empty and add another row gap.
        if (folded) return null;
        return h('div', { ref: wrapper, className: 'ttr-ordered' }, rows.map(row => row.kind === 'converted'
          ? h(Converted, { key: row.index, Native, original, text: row.text, label: row.label })
          : row.blocks.some(block => block.kind !== 'tool-call'
              && (groupPart !== 'response' || block.kind !== 'reasoning'))
            ? h('div', { key: row.index },
              h(Native, { ...original, node: { ...node, data: { ...node.data, blocks: row.blocks } } }))
            : null));
      };
    }

    function registerRenderer(ctx, form) {
      return ctx.slots.inject(chatSeat, () => {
        let current, remove;
        const sync = () => {
          const native = ctx.slots.entries(chatSeat).find(entry => entry.options.key === 'assistant-step'
            && entry.locale === 'chat' && typeof entry.inject === 'function'
            && entry.children?.[bodySeat] && entry.children?.[imageSeat]);
          if (native === current) return;
          remove?.();
          remove = undefined;
          current = native;
          if (!native) return;
          const priority = (native.options.priority ?? 0) - 1;
          if (ctx.slots.entries(chatSeat).some(entry => entry.options.key === 'assistant-step'
            && entry !== native && (entry.options.priority ?? 0) <= priority)) return;
          remove = ctx.slots.register({ name: chatSeat, key: 'assistant-step', priority, locale: 'chat',
            inject: (sessionId) => {
              const original = native.inject(sessionId);
              return { ...original, hooks: { ...original.hooks, thinkingConfig: form } };
            },
          }, wrapNative(native.component));
        };
        sync();
        const unsubscribe = ctx.slots.subscribe(chatSeat, sync);
        return () => { unsubscribe(); remove?.(); };
      });
    }

    return {
      inject: ['slots', 'locale', 'configForms'],
      apply(ctx) {
        const form = ctx.configForms.get('thinking-text-renderer');
        registerThinkingSettings(ctx, form);
        ctx.effect(() => {
          const style = document.createElement('style');
          style.textContent = `
            .ttr-ordered { display: flex; flex-direction: column; min-width: 0; }
            .ttr-ordered > :not([hidden]) ~ :not([hidden]) { margin-block-start: 16px; }
            [data-chat-flow-kind="assistant-step"]:has(> [data-slot="conversation.chat.node"] > .ttr-ordered:not(:has(> :not([hidden])))) {
              margin-block-start: 0 !important;
            }
            .ttr-plain { white-space: pre-wrap; overflow-wrap: anywhere; }
          `;
          document.head.appendChild(style);
          return () => style.remove();
        }, 'thinking-text-renderer: styles');
        registerRenderer(ctx, form);
      },
    };
  },
});

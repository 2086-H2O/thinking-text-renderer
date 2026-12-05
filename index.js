import Schema from '@deepseek-ai/schemastery';

export const Config = Schema.object({
  matchMode: Schema.union([
    Schema.const('whole-block'),
    Schema.const('prefix'),
  ]).default('whole-block').volatile(),
  rules: Schema.array(Schema.object({
    start: Schema.string().min(1).max(160).required(),
    end: Schema.string().min(1).max(160).required(),
    label: Schema.string().max(64).default(''),
  })).max(12).default([{ start: '<thinking>', end: '</thinking>', label: '' }]).volatile(),
});

export function apply(ctx) {
  ctx.inject(['settings'], child => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber));
  });
}

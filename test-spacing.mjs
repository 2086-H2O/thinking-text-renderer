import assert from 'node:assert/strict';
import { planTightGaps } from './spacing.mjs';

const turn = '1';
const seat = (target, kinds, at = turn) => ({
  target, turn: at,
  rows: kinds.map((kind, index) => ({ kind, target: `${target}:${index}`,
    ...(kind === 'group' ? { group: `${target}:body` } : {}) })),
});
const group = target => seat(target, ['group']);
const converted = target => seat(target, ['converted']);
const boundary = target => seat(target, ['boundary']);
const pair = (target, group, inner = false) => ({ target, inner, group });

assert.deepEqual(planTightGaps([group('G1'), converted('C'), group('G2')]), [
  pair('C', 'G1:body'), pair('G2', 'G2:body'),
]);
assert.deepEqual(planTightGaps([group('G1'), group('G2')]), []);
assert.deepEqual(planTightGaps([boundary('head'), converted('C'), boundary('tail')]), []);
assert.deepEqual(planTightGaps([boundary('head'), converted('C1'), converted('C2'), group('G')]), [
  pair('C2'), pair('G', 'G:body'),
]);
assert.deepEqual(planTightGaps([group('G'), converted('C1'), converted('C2'), boundary('tail')]), [
  pair('C1', 'G:body'), pair('C2'),
]);
assert.deepEqual(planTightGaps([group('G'), seat('single', ['converted', 'converted']), converted('C')]), [
  pair('single', 'G:body'), pair('single:1', undefined, true), pair('C'),
]);
assert.deepEqual(planTightGaps([
  group('G1'), seat('mixed', ['converted', 'boundary', 'converted', 'converted']), group('G2'),
]), [pair('mixed', 'G1:body'), pair('mixed:3', undefined, true), pair('G2', 'G2:body')]);
assert.deepEqual(planTightGaps([group('G1'), seat('reply', ['boundary', 'converted', 'boundary']), group('G2')]), []);
assert.deepEqual(planTightGaps([group('G1'), seat('folded', []), group('G2')]), []);
assert.deepEqual(planTightGaps([converted('C1'), seat('empty', []), converted('C2')]), [pair('C2')]);
assert.deepEqual(planTightGaps([converted('C1'), seat('C2', ['converted'], '2')]), []);
assert.deepEqual(planTightGaps([
  { target: 'G', rows: [{ kind: 'group' }] }, { target: 'C', rows: [{ kind: 'converted' }] },
]), []);

console.log('Process gap cases passed: boundaries, groups, consecutive blocks, mixed replies, folding, and Turns.');

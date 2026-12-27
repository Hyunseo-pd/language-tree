import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import { progressStyle, reviewPercent } from '../src/lib/testProgress.ts';

const compiled = ts.transpileModule(fs.readFileSync(new URL('../src/lib/cardTest.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function fixture() {
  const writes = [];
  const sdk = {
    doc: (_, ...path) => path.join('/'),
    increment: amount => amount,
    writeBatch: () => ({
      set: (path, data, options) => writes.push([path, data.testCount, options.merge]),
      commit: async () => {},
    }),
  };
  const api = {};
  vm.runInNewContext(compiled, { exports: api, require: name => name === 'firebase/firestore' ? sdk : { db: {} } });
  return { api, writes };
}

test('under half includes unseen words and excludes exactly 50 and above', () => {
  const { api } = fixture();
  const words = ['new', 'low', 'half', 'high'].map(id => ({ id }));
  const counts = new Map([['low', 49], ['half', 50], ['high', 101]]);
  const ids = api.selectTestWords(words, 5, 'underHalf', counts).map(item => item.id);
  assert.deepEqual(Array.from(ids).sort(), ['low', 'new']);
  assert.equal(api.selectTestWords(words.slice(2), 10, 'underHalf', counts).length, 0);
  assert.equal(api.selectTestWords(words, 1, 'underHalf', counts).length, 1);
});

test('a completed test increments all tested words in the existing folder', async () => {
  const { api, writes } = fixture();
  await api.completeCardTest('en', ['known', 'unknown']);
  assert.deepEqual(writes, [
    ['languages/en/studyWords/known', 1, true],
    ['languages/en/studyWords/unknown', 1, true],
  ]);
});

test('tree weight peaks at 70 and visual progress saturates at 100', () => {
  assert.deepEqual(progressStyle(0), { weight: 300, color: 'rgb(109, 152, 60)' });
  assert.deepEqual(progressStyle(70), { weight: 900, color: 'rgb(17, 72, 23)' });
  assert.deepEqual(progressStyle(100), { weight: 300, color: 'rgb(203, 48, 47)' });
  for (let n = 1; n <= 100; n++) {
    assert.equal(progressStyle(n).weight > progressStyle(n - 1).weight, n <= 70);
  }
  assert.deepEqual(progressStyle(120), progressStyle(100));
});

test('review progress uses all current words and keeps extra reviews', () => {
  const words = [{ id: 'a' }, { id: 'b' }];
  const counts = new Map([['a', 50], ['deleted', 100]]);
  assert.equal(reviewPercent([], counts), 0);
  assert.equal(reviewPercent(words, counts), 25);
  counts.set('b', 1);
  assert.equal(reviewPercent(words, counts), 25.5);
  counts.set('b', 200);
  assert.equal(reviewPercent(words, counts), 125);
});

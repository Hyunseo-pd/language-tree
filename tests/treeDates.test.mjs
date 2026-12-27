import assert from 'node:assert/strict';
import test from 'node:test';
import { planTree, treeDates } from '../src/components/wordTreeModel.ts';

test('date rail groups split tiers and skips empty days', () => {
  const times = [...Array(8).fill(+new Date(2026, 0, 9)), +new Date(2026, 0, 12)];
  const tiers = planTree(times.map((time, i) => ({ time, id: String(i), text: 'word' })));
  const dates = treeDates(tiers);
  assert.equal(tiers.length, 3);
  assert.deepEqual(dates.map(d => d.label), ['2026.01.09', '2026.01.12']);
  assert.equal(dates[1].y - dates[0].y, tiers[2].y - tiers[0].y);
  assert.deepEqual(treeDates(planTree([])), []);
});

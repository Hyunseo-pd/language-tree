export const TREE = {
  width: 492, viewport: 962, trunk: 106,
  perTier: 7, tierGap: 84, dayGap: 108, maxReach: 218,
};
export type TreeWord = { id: string; text: string; time: number | null };
type Tier = { day: number; start: number; count: number; y: number; seed: number };
type Point = { x: number; y: number; z: number };
export type Limb = { from: Point; to: Point; width: number };
type Tip = { point: Point; index: number; left: boolean };

// Words arrive in chronological order. Days without words don't consume a tier.
export function planTree(words: TreeWord[]) {
  const tiers: Tier[] = [];
  let previous = -1;
  words.forEach(({ time }, index) => {
    const date = time === null ? null : new Date(time);
    const day = date ? date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate() : 0;
    const last = tiers[tiers.length - 1];
    if (!last || previous !== day || last.count === TREE.perTier) {
      const gap = previous === day ? TREE.tierGap : TREE.dayGap;
      tiers.push({ day, start: index, count: 1, y: last ? last.y + gap : TREE.trunk, seed: day + index * 317 });
    } else {
      last.count++;
    }
    previous = day;
  });
  return tiers;
}

export function firstVisible(tiers: { y: number }[], y: number) {
  let low = 0, high = tiers.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (tiers[mid].y < y) low = mid + 1;
    else high = mid;
  }
  return low;
}

// Stable jitter keeps a twig in the same place when the next word arrives.
function jitter(seed: number, key: number) {
  const value = Math.sin(seed * 0.731 + key * 78.233) * 43758.5453;
  return 2 * (value - Math.floor(value)) - 1;
}

function spine(tier: Tier) {
  return { x: 10 * jitter(tier.seed, 0), y: tier.y, z: 3 * jitter(tier.seed, 90) };
}

export function growTier(tiers: Tier[], level: number) {
  const { seed, y, count, start } = tiers[level];
  const left = level % 2 === 0;
  const sign = left ? -1 : 1;
  const origin = spine(tiers[level]);
  const limbs: Limb[] = [];
  const tips: Tip[] = [];
  const point = (x: number, rise: number, key: number) => ({
    x: sign * (x + 10 * jitter(seed, key)),
    y: y + rise + 7 * jitter(seed, key + 30),
    z: 14 * jitter(seed, key + 70),
  });
  const join = (from: Point, to: Point, width: number) => limbs.push({ from, to, width });
  const tip = (from: Point, slot: number, x: number, rise: number) => {
    const end = point(x, rise, slot + 10);
    join(from, end, 1.9 + 0.4 * jitter(seed, slot + 50));
    tips.push({ point: end, index: start + slot, left });
  };

  join(level ? spine(tiers[level - 1]) : { x: 0, y: 0, z: 0 }, origin, Math.max(5, 15 - level * 1.1));
  const main = point(53, 57, 1);
  join(origin, main, 5);
  tip(main, 0, 109, 119);

  // Two smaller forks fan out from the main shoot. Add each only when needed.
  const outer = point(120, 85, 2);
  const inner = point(49, 112, 3);
  if (count >= 2) {
    join(main, outer, 3.1);
    tip(outer, 1, 187, 116);
  }
  if (count >= 3) {
    join(main, inner, 2.9);
    tip(inner, 2, 48, 162);
  }
  if (count >= 4) tip(outer, 3, 157, 155);
  if (count >= 5) tip(inner, 4, 102, 182);
  if (count >= 6) tip(main, 5, 101, 85);
  if (count >= 7) tip(outer, 6, 196, 206);
  return { limbs, tips };
}

export function treeDates(tiers: Tier[]) {
  return tiers.filter((tier, i) => tier.day !== tiers[i - 1]?.day).map(({ day, y }) => ({
    day, y: y + 135,
    label: day ? String(day).replace(/(....)(..)(..)/, "$1.$2.$3") : "날짜 없음",
  }));
}

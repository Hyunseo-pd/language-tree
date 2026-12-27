import type { WordItem } from "./languageStore";

export type WordChange = { before?: WordItem; after?: WordItem };
type Compare = (a: WordItem, b: WordItem) => number;

// Only apply a patch to its exact predecessor. Weak keys avoid retaining snapshot history.
const patches = new WeakMap<WordItem[], WeakMap<WordItem[], WordChange[]>>();

function position(items: WordItem[], word: WordItem, compare: Compare) {
  let low = 0, high = items.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (compare(items[mid], word) < 0) low = mid + 1;
    else high = mid;
  }
  return low;
}

export function patchWords(previous: WordItem[], changes: WordChange[], compare: Compare) {
  if (!changes.length) return previous;
  const next = previous.slice();
  for (const { before, after } of changes) {
    if (before) {
      const at = position(next, before, compare);
      if (after && compare(before, after) === 0) {
        next[at] = after;
        continue;
      }
      next.splice(at, 1);
    }
    if (after) next.splice(position(next, after, compare), 0, after);
  }
  patches.set(next, new WeakMap([[previous, changes]]));
  return next;
}

// Keep one projection per consumer. Rebuild if React skipped snapshots or a listener restarted.
export function createWordView(compare: Compare, relevant?: (change: WordChange) => boolean) {
  let source: WordItem[] | undefined;
  let sorted: WordItem[] = [];
  let filtered: WordItem[] = [];
  let lastQuery = "";
  return (items: WordItem[], query = "") => {
    const matches = (item: WordItem) => [item.word, item.meaning].some(value =>
      value.normalize("NFC").toLocaleLowerCase().includes(query));
    const changedQuery = lastQuery !== query;
    if (source !== items) {
      const patch = source && patches.get(items)?.get(source);
      if (!patch) {
        sorted = items.slice().sort(compare);
        if (query && !changedQuery) filtered = sorted.filter(matches);
      } else {
        const changes = relevant ? patch.filter(relevant) : patch;
        sorted = patchWords(sorted, changes, compare);
        if (query && !changedQuery) {
          const visible: WordChange[] = [];
          for (const change of changes) {
            const before = change.before && matches(change.before) ? change.before : undefined;
            const after = change.after && matches(change.after) ? change.after : undefined;
            if (before || after) visible.push({ before, after });
          }
          filtered = patchWords(filtered, visible, compare);
        }
      }
      source = items;
    }
    if (changedQuery) filtered = query ? sorted.filter(matches) : [];
    lastQuery = query;
    return query ? filtered : sorted;
  };
}

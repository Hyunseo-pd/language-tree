import { collection, doc, getDocs, increment, onSnapshot, writeBatch, type QuerySnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { WordItem } from "@/lib/languageStore";

export type TestSelection = "random" | "newest" | "oldest" | "underHalf";

function readCounts(snapshot: QuerySnapshot) {
  const counts = new Map<string, number>();
  for (const item of snapshot.docs) {
    const value = item.get("testCount");
    if (Number.isSafeInteger(value) && value > 0) counts.set(item.id, value);
  }
  return counts;
}

function studyWords(languageId: string) {
  return collection(db, "languages", languageId, "studyWords");
}

export async function getTestCounts(languageId: string) {
  return readCounts(await getDocs(studyWords(languageId)));
}

export function subscribeToTestCounts(languageId: string, receive: (counts: Map<string, number>) => void, fail: () => void) {
  return onSnapshot(studyWords(languageId), snapshot => receive(readCounts(snapshot)), fail);
}

export function selectTestWords(words: WordItem[], count: number, selection: TestSelection, counts?: ReadonlyMap<string, number>) {
  const result = selection === "underHalf" ? words.filter(item => (counts?.get(item.id) ?? 0) < 50) : [...words];
  if (selection === "random" || selection === "underHalf") {
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
  } else {
    result.sort((a, b) => {
      const aDate = a.savedAt ?? a.createdAt;
      const bDate = b.savedAt ?? b.createdAt;
      if (aDate === undefined) return bDate === undefined ? a.id.localeCompare(b.id) : 1;
      if (bDate === undefined) return -1;
      return (selection === "newest" ? bDate - aDate : aDate - bDate) || a.id.localeCompare(b.id);
    });
  }
  return result.slice(0, count);
}

export async function completeCardTest(languageId: string, wordIds: string[]) {
  if (!languageId || !wordIds.length || wordIds.length > 50) throw new Error("잘못된 테스트입니다.");
  const batch = writeBatch(db);
  wordIds.forEach((wordId) => batch.set(doc(db, "languages", languageId, "studyWords", wordId), {
    testCount: increment(1),
  }, { merge: true }));
  await batch.commit();
}

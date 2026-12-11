import { WORD_LENGTH } from "./config";

let words: Set<string> | null = null;

async function load(): Promise<Set<string>> {
  if (words) return words;
  // Loaded on demand so the word list stays out of the first page load and the server bundle.
  const { WORDS } = await import("./dictionary-data");
  const set = new Set<string>();
  for (let i = 0; i < WORDS.length; i += WORD_LENGTH) set.add(WORDS.slice(i, i + WORD_LENGTH));
  words = set;
  return set;
}

export function preloadDictionary(): void {
  void load().catch(() => undefined);
}

export async function isValidWord(word: string): Promise<boolean> {
  return (await load()).has(word.toUpperCase());
}

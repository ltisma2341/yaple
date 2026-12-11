export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

/** Uses the phone's share sheet where there is one, the clipboard elsewhere. */
export async function shareText(text: string): Promise<ShareOutcome> {
  const touch = window.matchMedia("(pointer: coarse)").matches;
  if (touch && typeof navigator.share === "function") {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}

export interface WaitForStoredMatchOptions {
  /** Total reads, the first one immediate. */
  attempts?: number;
  delayMs?: number;
}

/**
 * Polls `read` until it returns the stored match. The server archives an
 * authoritative match after the client already knows the result, so the first
 * read can come back empty. Gives up with null; a failing read counts as empty
 * so the UI never shows an error over the result.
 */
export async function waitForStoredMatch<T>(
  read: () => Promise<T | null>,
  { attempts = 6, delayMs = 1000 }: WaitForStoredMatchOptions = {},
): Promise<T | null> {
  for (let i = 0; i < attempts; i++) {
    if (i > 0) await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
    try {
      const found = await read();
      if (found !== null) return found;
    } catch {
      // Retried like a missing row.
    }
  }
  return null;
}

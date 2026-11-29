/** Creates a random, non-guessable identifier (UUID v4). */
export function createId(): string {
  return crypto.randomUUID();
}

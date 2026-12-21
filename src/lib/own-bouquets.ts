/**
 * Remembers which bouquets this browser made, so a sender previewing their own
 * letter isn't recorded as the recipient opening it. Storage can be unavailable
 * (private mode, blocked site data); then we simply don't know.
 */
const key = (id: string) => `daveys-daisies:mine:${id}`;

export function rememberOwnBouquet(id: string): void {
  try {
    localStorage.setItem(key(id), "1");
  } catch {}
}

export function isOwnBouquet(id: string): boolean {
  try {
    return localStorage.getItem(key(id)) !== null;
  } catch {
    return false;
  }
}

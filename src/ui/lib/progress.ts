/**
 * Whether the browser is on its way to another page, for the bar at the top of the screen
 * (`NavigationProgress`). Links report themselves; code that opens a page calls these.
 */

/** Something else went wrong if a page takes longer than this; the bar must not stay for ever. */
const GIVE_UP_MS = 20_000;

let active = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: boolean): void {
  clearTimeout(timer);
  timer = next ? setTimeout(finishProgress, GIVE_UP_MS) : undefined;
  if (active !== next) {
    active = next;
    for (const listener of listeners) {
      listener();
    }
  }
}

export function startProgress(): void {
  set(true);
}

export function finishProgress(): void {
  set(false);
}

export function isInProgress(): boolean {
  return active;
}

export function onProgressChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True when `target` shows another page than `current`; "#part" and mail or phone links don't. */
export function opensAnotherPage(target: string, current: string): boolean {
  const from = new URL(current);
  const to = new URL(target, from);
  return to.origin === from.origin && (to.pathname !== from.pathname || to.search !== from.search);
}

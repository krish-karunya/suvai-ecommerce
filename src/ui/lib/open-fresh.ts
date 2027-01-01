import { startProgress } from "./progress";

/**
 * Opens a page with a full load. After signing in or out, nothing that the browser
 * remembered from before may be shown.
 */
export function openFresh(path: string): void {
  startProgress();
  window.location.assign(path);
}

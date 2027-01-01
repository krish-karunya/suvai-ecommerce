const ANY_ORIGIN = "http://localhost";

/**
 * The page to open after log-in. Only pages below `area` are accepted, because the value
 * comes from the address bar and could point to another site.
 */
export function safeReturnTo(value: string | null | undefined, area: string): string {
  if (!value?.startsWith("/") || !URL.canParse(value, ANY_ORIGIN)) {
    return area;
  }
  const url = new URL(value, ANY_ORIGIN);
  const isInside = url.pathname === area || url.pathname.startsWith(area === "/" ? "/" : `${area}/`);
  return url.origin === ANY_ORIGIN && isInside ? url.pathname + url.search : area;
}

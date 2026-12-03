import type { NextFunction, Request, Response } from 'express';

/**
 * Liest den `Cookie`-Header in `req.cookies` — eigener Ersatz für `cookie-parser`
 * (Abhängigkeits-Regeln, Template 1.20.1). Das SDK holt die Sitzung aus
 * `req.cookies[<Cookie-Name>]` (`requireAuth`, Exchange); mehr braucht die App nicht.
 *
 * Gleiche Semantik wie `cookie-parser` ohne Secret:
 *   - Paare durch `;` getrennt, Name und Wert getrimmt, Paare ohne `=` oder ohne Namen fallen weg.
 *   - Doppelter Name: der ERSTE gewinnt. Der Browser schickt das Cookie mit dem
 *     längeren Pfad zuerst (RFC 6265, 5.4); darauf verlässt sich der Übergang
 *     `path=/` → `path=/apps/<key>/` im SDK (`clearLegacySessionCookie`).
 *   - Wert in Anführungszeichen: die Anführungszeichen fallen weg.
 *   - Prozent-Kodierung wird aufgelöst; ist sie kaputt, bleibt der Rohwert.
 *
 * Bewusst NICHT übernommen: signierte Cookies (`s:`) und JSON-Cookies (`j:`).
 * Die Sitzung ist ein selbst signiertes JWT, und ein Wert bleibt immer ein String.
 *
 * Das Ergebnis hat keinen Prototyp: ein Cookie namens `__proto__` oder
 * `constructor` wird ein gewöhnlicher Eintrag und verändert keine Objekte.
 */
export function parseCookieHeader(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = Object.create(null);
  if (!header) return cookies;
  for (const pair of header.split(';')) {
    const eq = pair.indexOf('=');
    if (eq === -1) continue;
    const name = pair.slice(0, eq).trim();
    if (!name || name in cookies) continue;
    let value = pair.slice(eq + 1).trim();
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    cookies[name] = decode(value);
  }
  return cookies;
}

function decode(value: string): string {
  if (!value.includes('%')) return value;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Express-Middleware: `app.use(readCookies)` vor den Routen (siehe `src/index.ts`). */
export function readCookies(req: Request, _res: Response, next: NextFunction): void {
  req.cookies = parseCookieHeader(req.headers.cookie);
  next();
}

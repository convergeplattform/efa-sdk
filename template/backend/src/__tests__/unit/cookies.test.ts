import { describe, it, expect, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { parseCookieHeader, readCookies } from '../../middleware/cookies';

/**
 * Eigene Cookie-Middleware statt `cookie-parser`. Das SDK liest die Sitzung aus
 * `req.cookies[<Cookie-Name>]`; diese Tests halten die Semantik fest, auf die es
 * sich verlässt (vor allem: bei doppeltem Namen gewinnt der erste).
 */

describe('parseCookieHeader', () => {
  it('liest mehrere Cookies und trimmt Namen und Werte', () => {
    // Act
    const cookies = parseCookieHeader(' app_session = abc.def ;theme=dark;  lang=de ');

    // Assert
    expect({ ...cookies }).toEqual({ app_session: 'abc.def', theme: 'dark', lang: 'de' });
  });

  it('nimmt bei doppeltem Namen den ersten Wert (längerer Pfad kommt zuerst)', () => {
    // Act
    const cookies = parseCookieHeader('app_session=neu; app_session=alt');

    // Assert
    expect(cookies.app_session).toBe('neu');
  });

  it('löst Prozent-Kodierung auf', () => {
    // Act
    const cookies = parseCookieHeader('name=M%C3%BCller%20%26%20S%C3%B6hne');

    // Assert
    expect(cookies.name).toBe('Müller & Söhne');
  });

  it('behält bei kaputter Kodierung den Rohwert', () => {
    // Act
    const cookies = parseCookieHeader('kaputt=%E0%A4%A; ok=1');

    // Assert
    expect(cookies.kaputt).toBe('%E0%A4%A');
    expect(cookies.ok).toBe('1');
  });

  it('entfernt Anführungszeichen um den Wert', () => {
    // Act
    const cookies = parseCookieHeader('a="mit leer"; b="; c=""');

    // Assert
    expect(cookies.a).toBe('mit leer');
    expect(cookies.b).toBe('"');
    expect(cookies.c).toBe('');
  });

  it('übernimmt ein „=“ im Wert unverändert', () => {
    // Act
    const cookies = parseCookieHeader('token=eyJ.a=b==');

    // Assert
    expect(cookies.token).toBe('eyJ.a=b==');
  });

  it('überspringt Paare ohne „=“ und ohne Namen', () => {
    // Act
    const cookies = parseCookieHeader('ohnewert; =nurwert; ;ok=1');

    // Assert
    expect({ ...cookies }).toEqual({ ok: '1' });
  });

  it.each([undefined, ''])('liefert bei fehlendem oder leerem Header (%j) ein leeres Objekt', (header) => {
    // Act
    const cookies = parseCookieHeader(header);

    // Assert
    expect(Object.keys(cookies)).toEqual([]);
  });

  it('macht __proto__ und constructor zu gewöhnlichen Einträgen ohne Prototype-Pollution', () => {
    // Act
    const cookies = parseCookieHeader('__proto__=boese; constructor=x; polluted=nein');

    // Assert
    expect(Object.getPrototypeOf(cookies)).toBeNull();
    expect(Object.keys(cookies)).toEqual(['__proto__', 'constructor', 'polluted']);
    expect(cookies['__proto__']).toBe('boese');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype).not.toHaveProperty('boese');
  });

  it('liest Werte mit j:- und s:-Präfix als String (keine JSON- oder signierten Cookies)', () => {
    // Act
    const cookies = parseCookieHeader('a=j%3A%7B%22x%22%3A1%7D; b=s%3Awert.sig');

    // Assert
    expect(cookies.a).toBe('j:{"x":1}');
    expect(cookies.b).toBe('s:wert.sig');
  });
});

describe('readCookies', () => {
  it('setzt req.cookies aus dem Cookie-Header und ruft next()', () => {
    // Arrange
    const req = { headers: { cookie: 'app_session=t1' } } as Request;
    const next = vi.fn() as NextFunction;

    // Act
    readCookies(req, {} as Response, next);

    // Assert
    expect(req.cookies.app_session).toBe('t1');
    expect(next).toHaveBeenCalledOnce();
  });

  it('setzt ohne Cookie-Header ein leeres req.cookies', () => {
    // Arrange
    const req = { headers: {} } as Request;
    const next = vi.fn() as NextFunction;

    // Act
    readCookies(req, {} as Response, next);

    // Assert
    expect(Object.keys(req.cookies)).toEqual([]);
    expect(next).toHaveBeenCalledOnce();
  });
});

import { describe, it, expect } from 'vitest';
import * as appAuth from '../../middleware/auth';
import * as appAudit from '../../audit';

/**
 * `middleware/auth.ts` und `audit.ts` tragen keine eigene Logik — sie sind die
 * app-seitige Fassade vor `@efa-one/sdk`. Getestet wird deshalb genau eine Sache:
 * die EXPORT-FLÄCHE. Verschwindet oder verschiebt sich ein Symbol beim
 * SDK-Update, fällt das hier auf und nicht erst im Betrieb.
 *
 * Bewusst KEINE Verhaltenstests der Middleware — die liegen im SDK. Ausnahme:
 * zwei Vertragsprüfungen der Service-Guards aus SDK 2.0 (Fabrik liefert eine
 * Middleware, fehlende `allowedCallers` werfen beim Aufbau), damit ein SDK-Update,
 * das diesen Vertrag lockert, hier auffällt.
 */

const ERWARTETE_GUARDS = [
  'requireAdmin',
  'requireAdminOrPermission',
  'requireAuth',
  'requireInternalOrAdminOrPermission',
  'requireInternalOrAuth',
  'requirePermission',
  'requireRegistryKey',
];

/** Aufrufer-Konstanten für `allowedCallers` (ab `@efa-one/sdk` 2.0). */
const ERWARTETE_KONSTANTEN = ['ANY_SERVICE', 'KERNEL_CALLER'];

describe('middleware/auth – Re-Export-Fläche des SDK', () => {
  it('exportiert genau die erwarteten Guards und Konstanten (keiner fehlt, keiner kommt dazu)', () => {
    // Act
    const exporte = Object.keys(appAuth).sort();

    // Assert
    expect(exporte).toEqual([...ERWARTETE_GUARDS, ...ERWARTETE_KONSTANTEN].sort());
  });

  it('exportiert jeden Guard als Funktion', () => {
    // Assert
    for (const name of ERWARTETE_GUARDS) {
      expect(typeof (appAuth as Record<string, unknown>)[name]).toBe('function');
    }
  });

  it('exportiert die Aufrufer-Konstanten mit den Werten des SDK', () => {
    // Assert
    expect(appAuth.ANY_SERVICE).toBe('*');
    expect(appAuth.KERNEL_CALLER).toBe('converge_kernel');
  });

  it('liefert bei den Service-Guards mit allowedCallers eine Express-Middleware zurück', () => {
    // Act
    const guards = [
      appAuth.requireRegistryKey({ allowedCallers: [appAuth.KERNEL_CALLER] }),
      appAuth.requireInternalOrAuth({ allowedCallers: ['converge_chat'] }),
      appAuth.requireInternalOrAdminOrPermission({ allowedCallers: appAuth.ANY_SERVICE }, 'template_app.default'),
    ];

    // Assert – (req, res, next)
    for (const middleware of guards) {
      expect(typeof middleware).toBe('function');
      expect(middleware.length).toBe(3);
    }
  });

  it('wirft beim Aufbau eines Service-Guards ohne allowedCallers', () => {
    // Assert – fehlende Liste fällt beim Start der App auf, nicht erst beim ersten Aufruf
    expect(() => appAuth.requireRegistryKey({} as never)).toThrow(/allowedCallers/);
  });

  it('liefert bei den Factory-Guards eine Express-Middleware zurück', () => {
    // Act
    const middleware = appAuth.requireAdminOrPermission('template_app.default');

    // Assert – (req, res, next)
    expect(typeof middleware).toBe('function');
    expect(middleware.length).toBe(3);
  });
});

describe('audit – Re-Export-Fläche des SDK', () => {
  it('exportiert logAudit als Funktion', () => {
    // Assert
    expect(Object.keys(appAudit)).toEqual(['logAudit']);
    expect(typeof appAudit.logAudit).toBe('function');
  });
});

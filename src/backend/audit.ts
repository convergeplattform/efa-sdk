/**
 * audit.ts – audit client mit Zustell-Retry (Finding #12).
 *
 * Logs events to the kernel audit endpoint (AUDIT_URL env var).
 * If AUDIT_URL is not set, the call is silently skipped (Dev-Default).
 * Never blocks the caller, never throws.
 *
 * Auth: service-to-service via X-Service-Auth-Key (SERVICE_AUTH_KEY env var) — wie
 * alle anderen template-core-Clients. Ein Benutzer-Token geht nicht mit (seit 1.36;
 * vorher optional als Bearer, den der Kernel nie las), der Service-Key trägt
 * die Authentifizierung allein. Weil der Aufruf damit als "intern" gilt, kennt der
 * Kernel den Akteur nicht aus dem Token — die User-Identität MUSS im payload
 * mitkommen (`userId`, optional `userEmail`, `userName`).
 *
 * Reservierte payload-Keys werden auf Top-Level gehoben (der Kernel liest sie
 * dort): `userId`, `userEmail`, `tenant`, `mode`. Der restliche Kontext landet
 * verschachtelt unter `payload` → so füllt er die JSONB-Spalte audit_logs.payload.
 *
 * DURABILITY (Finding #12): früher genau EIN fetch ohne Retry — ein kurzer
 * Kernel-Ausfall verlor das compliance-relevante Event still. Jetzt: bis zu vier
 * Zustellversuche mit Backoff (transiente 5xx/429/Netzwerkfehler). Scheitert die
 * Zustellung endgültig, wird das komplette Event als strukturierte Zeile
 * `AUDIT_DELIVERY_FAILED` nach stderr geschrieben — aus den Container-Logs
 * rekonstruierbar. (Garantierte Zustellung über Neustarts hinweg — Outbox-Tabelle
 * — ist bewusst NICHT hier: siehe BACKLOG „Audit-Outbox".)
 *
 * Usage:
 *   import { logAudit } from '../audit';
 *   logAudit('user.role_changed', { targetId: userId, newRole: 'admin', userId: req.user?.convergeId });
 */

const AUDIT_MAX_ATTEMPTS = 4;
const AUDIT_BACKOFF_MS = [250, 1000, 3000];

function auditDeliveryFailed(event: string, body: string, reason: string): void {
  // Vollständiges Event mitloggen → aus stderr/Container-Logs nachtragbar.
  console.error(JSON.stringify({ level: 'error', msg: 'AUDIT_DELIVERY_FAILED', event, reason, body }));
}

async function deliverAudit(url: string, headers: Record<string, string>, body: string, event: string): Promise<void> {
  for (let attempt = 1; attempt <= AUDIT_MAX_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url, { method: 'POST', headers, body });
      if (res.status < 400) return; // 2xx/202/3xx = zugestellt
      // 4xx außer 429 = Client-Fehler → Retry sinnlos, sofort laut scheitern.
      if (res.status < 500 && res.status !== 429) {
        auditDeliveryFailed(event, body, `http_${res.status}`);
        return;
      }
      // 5xx/429 → weiter zum Retry
    } catch {
      // Netzwerk-/Timeout-Fehler → weiter zum Retry
    }
    if (attempt < AUDIT_MAX_ATTEMPTS) {
      await new Promise((r) => setTimeout(r, AUDIT_BACKOFF_MS[attempt - 1] ?? 3000));
    }
  }
  auditDeliveryFailed(event, body, 'exhausted_retries');
}

/**
 * Schreibt ein Audit-Event an den Kernel (fire-and-forget).
 *
 * @param event   Ereignis, z. B. `'user.role_changed'`.
 * @param payload Kontext; `userId`, `userEmail`, `tenant`, `mode` landen auf Top-Level.
 * @param _token  **@deprecated seit 1.36, wird ignoriert.** Bis 1.35 ging der Wert als
 *                `Authorization: Bearer` an den Kernel. Der Kernel authentifiziert
 *                Audit-Events nur über den Service-Key und las ihn nie; übergeben wurde
 *                meist das `app_session`-Cookie, das so unnötig das Haus verließ. Den
 *                Parameter beim nächsten Anfassen der Aufrufstelle weglassen.
 */
export function logAudit(
  event: string,
  payload: Record<string, unknown>,
  /** @deprecated seit 1.36, wird ignoriert – Audit läuft über den Service-Key. */
  _token?: string,
): void {
  const url = process.env.AUDIT_URL;
  if (!url) return;

  const { userId, userEmail, tenant, mode, ...context } = payload ?? {};

  const body = JSON.stringify({
    eventType: event,
    sourceApp: process.env.APP_NAME ?? 'app',
    timestamp: new Date().toISOString(),
    ...(userId !== undefined ? { userId } : {}),
    ...(userEmail !== undefined ? { userEmail } : {}),
    ...(tenant !== undefined ? { tenant } : {}),
    ...(mode !== undefined ? { mode } : {}),
    payload: context,
  });

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const registryKey = process.env.SERVICE_AUTH_KEY;
  if (registryKey) {
    headers['X-Service-Auth-Key'] = registryKey;
  }

  // Fire-and-forget aus Sicht des Aufrufers: Retry-Zustellung läuft im Hintergrund.
  void deliverAudit(url, headers, body, event);
}

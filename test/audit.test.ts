import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { logAudit } from '../src/backend/audit';

const AUDIT_URL = 'http://kernel.internal/api/audit/event';
const SERVICE_AUTH_KEY = 'test-service-auth-key';

describe('logAudit', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 202 });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('AUDIT_URL', AUDIT_URL);
    vi.stubEnv('SERVICE_AUTH_KEY', SERVICE_AUTH_KEY);
    vi.stubEnv('APP_NAME', 'test-app');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('authenticates with the service key only', () => {
    logAudit('item.deleted', { targetId: 't1', userId: 'u1' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(AUDIT_URL);
    expect(init.headers['X-Service-Auth-Key']).toBe(SERVICE_AUTH_KEY);
    expect(init.headers['Authorization']).toBeUndefined();
    expect(JSON.parse(init.body)).toEqual(expect.objectContaining({
      eventType: 'item.deleted', sourceApp: 'test-app', userId: 'u1', payload: { targetId: 't1' },
    }));
  });

  it('ignores the deprecated token argument: the session cookie never leaves the app (1.36)', () => {
    logAudit('item.deleted', { targetId: 't1' }, 'app-session-cookie-value');
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers['Authorization']).toBeUndefined();
    expect(JSON.stringify(init)).not.toContain('app-session-cookie-value');
  });

  it('does nothing without AUDIT_URL', () => {
    vi.stubEnv('AUDIT_URL', '');
    logAudit('item.deleted', { targetId: 't1' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

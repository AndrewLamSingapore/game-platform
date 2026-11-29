/**
 * Browser transport for P3, deliberately NOT imported by the P2 preview.
 * The server is the only state authority; callers retain one request UUID
 * across retries and reload authoritative snapshots after ambiguous failures.
 */
export class TabletopClientError extends Error {
  constructor(code, status = 0) {
    super(code);
    this.name = 'TabletopClientError';
    this.code = code;
    this.status = status;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function requestTabletop({ url, key, token, body, region = '', fetchImpl = fetch, signal }) {
  let endpoint;
  try {
    const base = new URL(url);
    if (base.protocol !== 'https:' || base.username || base.password || base.pathname !== '/' ||
        base.search || base.hash) throw new Error('invalid_origin');
    endpoint = new URL('/functions/v1/tabletop-action', base).href;
  } catch {
    throw new TabletopClientError('invalid_client_configuration');
  }
  if (typeof key !== 'string' || !key || typeof token !== 'string' || !token ||
      !body || typeof body !== 'object' || Array.isArray(body)) {
    throw new TabletopClientError('invalid_client_configuration');
  }
  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST', cache: 'no-store', credentials: 'omit', signal,
      headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json',
        ...(region ? { 'x-region': region } : {}) },
      body: JSON.stringify(body),
    });
  } catch {
    throw new TabletopClientError('network_uncertain');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || typeof data !== 'object') {
    throw new TabletopClientError(typeof data?.error === 'string' ? data.error : 'invalid_server_reply', response.status);
  }
  if (!UUID.test(data.session_id || '') || !Number.isSafeInteger(data.revision) || !data.state) {
    throw new TabletopClientError('invalid_server_reply', response.status);
  }
  return data;
}

export const startTabletop = (args) => requestTabletop({ ...args,
  body: { operation: 'START', campaign_id: args.campaignId, client_request_id: args.clientRequestId },
});
export const snapshotTabletop = (args) => requestTabletop({ ...args,
  body: { operation: 'SNAPSHOT', session_id: args.sessionId },
});
export const actTabletop = (args) => requestTabletop({ ...args,
  body: { operation: 'ACTION', session_id: args.sessionId,
    client_request_id: args.clientRequestId, expected_revision: args.expectedRevision,
    action: args.action },
});

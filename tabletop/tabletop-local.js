/** Living Worlds P4 local-only launcher. Never imported by hosted production. */
import { createLocalTabletopController } from '../src/tabletop/local-controller.js';
import { announce } from '../src/tabletop/render.js';
import { startTabletopPlay } from './tabletop-play.js';

async function localTransport(body) {
  let response;
  try {
    response = await fetch('/_dev/tabletop', { method: 'POST', cache: 'no-store', credentials: 'omit',
      headers: { Authorization: 'Bearer local-playtest-only', 'Content-Type': 'application/json' },
      body: JSON.stringify(body) });
  } catch {
    throw Object.assign(new Error('network_uncertain'), { code: 'network_uncertain' });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || 'service_unavailable'),
    { code: data.error || 'service_unavailable', status: response.status });
  return data;
}

export async function startLocalPlay(doc) {
  try {
    const response = await fetch('/_dev/config', { cache: 'no-store' });
    if (!response.ok) throw new Error('local_server_unavailable');
    const config = await response.json();
    if (!config.local_playtest) throw new Error('local_server_unavailable');
    const controller = createLocalTabletopController({ transport: localTransport, storage: localStorage,
      idFactory: () => crypto.randomUUID(), campaignId: config.campaign_id });
    await startTabletopPlay(doc, controller, { mode: 'local' });
  } catch {
    doc.querySelector('.preview-indicator').textContent = 'LOCAL PLAYTEST UNAVAILABLE';
    announce(doc, 'Local playtest server unavailable. Start it with npm run dev:tabletop, then reload this page.');
  }
}

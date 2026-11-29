import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { stagingTabletopConfig } from '../api/tabletop-staging-config.js';
import { createStagingTabletopService } from '../src/tabletop/staging-service.js';
import { createTabletopHttpHandler } from '../supabase/functions/_shared/tabletop-service.js';
import { createLocalTabletopRpc, LOCAL_ACTOR_ID, LOCAL_CAMPAIGN_ID } from '../src/tabletop/local-rpc.js';

const stagingUrl = 'https://stagingtabletopref20.supabase.co';
const key = 'sb_publishable_fixture_public_key';
const config = { staging: true, supabaseUrl: stagingUrl, supabaseKey: key, functionRegion: 'ap-southeast-1' };
const memoryStorage = () => {
  const data = new Map();
  return { data, getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)),
    removeItem: k => data.delete(k) };
};

function stagingFixture({ existingCampaign = false, userId = LOCAL_ACTOR_ID, noGuestLogin = false } = {}) {
  const campaigns = existingCampaign ? [{ id: LOCAL_CAMPAIGN_ID, owner_id: userId,
    title: 'The Ashen Gate', world_state: { tabletop_mode: 'ashen-gate-broken-seal' } }] : [];
  const sessions = [];
  const actions = [];
  let actor = noGuestLogin ? null : userId;
  let token = 'verified.jwt';
  const rpc = createLocalTabletopRpc();
  const handler = createTabletopHttpHandler({
    authenticate: async received => received === token ? LOCAL_ACTOR_ID : null,
    rpc: rpc.rpc, allowedOrigin: () => null,
  });
  let loseNextReply = false;
  const fetchImpl = async (url, options) => {
    assert.equal(url, `${stagingUrl}/functions/v1/tabletop-action`);
    assert.equal(options.headers.apikey, key);
    assert.equal(options.headers.Authorization, `Bearer ${token}`);
    const request = JSON.parse(options.body);
    const response = await handler(new Request(url, options));
    if (response.ok && ['START', 'ACTION'].includes(request.operation)) {
      const result = await response.clone().json();
      const previous = sessions.find(row => row.id === result.session_id);
      if (previous) { previous.status = result.state.status; previous.updated_at = String(result.revision); }
      else sessions.push({ id: result.session_id, owner_id: userId, campaign_id: LOCAL_CAMPAIGN_ID,
        status: result.state.status, updated_at: '0' });
    }
    if (loseNextReply && request.operation === 'ACTION') {
      loseNextReply = false;
      throw new Error('socket_closed_after_commit');
    }
    return response;
  };

  function from(table) {
    const query = { table, matches: [], inserted: null };
    const chain = {
      select() { return chain; },
      eq(column, value) { query.matches.push([column, value]); return chain; },
      order() {
        const rows = (table === 'campaigns' ? campaigns : sessions).filter(row =>
          query.matches.every(([column, value]) => row[column] === value));
        return Promise.resolve({ data: rows, error: null });
      },
      insert(row) { query.inserted = row; actions.push({ table, row }); return chain; },
      single() {
        if (table !== 'campaigns' || !query.inserted) throw new Error('unexpected_single');
        const row = { ...query.inserted, id: LOCAL_CAMPAIGN_ID };
        campaigns.push(row);
        return Promise.resolve({ data: row, error: null });
      },
    };
    return chain;
  }
  const db = { auth: {
    async getUser() { return { data: { user: actor ? { id: actor, is_anonymous: true } : null }, error: null }; },
    async signInAnonymously() {
      if (noGuestLogin) return { data: null, error: { code: 'guest_disabled' } };
      actor = userId; return { data: { user: { id: actor } }, error: null };
    },
    async getSession() { return { data: { session: actor ? { access_token: token, user: { id: actor } } : null }, error: null }; },
  }, from };
  return { db, fetchImpl, actions, sessions, campaigns, rpc,
    dropReply() { loseNextReply = true; },
    setToken(next) { token = next; },
    signOut() { actor = null; },
  };
}

test('staging configuration is impossible in production or with the real production project', () => {
  const env = { VERCEL_ENV: 'preview', LIVING_WORLDS_TABLETOP_STAGING_ENABLED: 'true',
    VERCEL_GIT_COMMIT_REF: 'private-tabletop-staging',
    LIVING_WORLDS_TABLETOP_STAGING_PROJECT_REF: 'stagingtabletopref20',
    GAME_SUPABASE_URL: stagingUrl, GAME_SUPABASE_PUBLISHABLE_KEY: key };
  assert.deepEqual(stagingTabletopConfig(env), { staging: true,
    supabaseUrl: stagingUrl, supabaseKey: key, functionRegion: '' });
  assert.equal(stagingTabletopConfig({ ...env, VERCEL_ENV: 'production' }), null);
  assert.equal(stagingTabletopConfig({ ...env, LIVING_WORLDS_TABLETOP_STAGING_ENABLED: 'false' }), null);
  assert.equal(stagingTabletopConfig({ ...env, GAME_SUPABASE_URL: 'https://vtrfgckzpjgtmqsnumur.supabase.co' }), null);
  assert.equal(stagingTabletopConfig({ ...env, GAME_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_not_public' }), null);
  assert.equal(stagingTabletopConfig({ VERCEL_ENV: 'preview' }), null);
});

test('real-guest orchestration creates only a dedicated tabletop campaign and commits via the P3 handler', async () => {
  const fixture = stagingFixture();
  const existingNarrative = { id: randomUUID(), owner_id: LOCAL_ACTOR_ID,
    title: 'Existing Living Worlds Story', world_state: { genre: 'pulp fantasy', location: 'old forest' } };
  fixture.campaigns.push(existingNarrative);
  const untouchedNarrative = structuredClone(existingNarrative);
  const storage = memoryStorage();
  const service = createStagingTabletopService({ db: fixture.db, config, storage,
    idFactory: randomUUID, fetchImpl: fixture.fetchImpl });
  await service.connect();
  assert.equal(service.actorId, LOCAL_ACTOR_ID);
  assert.equal(service.campaignId, null, 'no campaign is created on page load');
  assert.equal(fixture.actions.length, 0);
  const started = await service.start();
  assert.equal(started.revision, 0);
  assert.equal(service.campaignId, LOCAL_CAMPAIGN_ID);
  assert.equal(fixture.actions.length, 1);
  assert.equal(fixture.actions[0].table, 'campaigns');
  assert.equal(fixture.actions[0].row.world_state.tabletop_mode, 'ashen-gate-broken-seal');
  assert.deepEqual(existingNarrative, untouchedNarrative, 'ordinary narrative campaign is not reused or altered');
  const moved = await service.act({ type: 'MOVE', destination: 'lantern-market' });
  assert.equal(moved.revision, 1);
  assert.equal(moved.state.location, 'lantern-market');
  assert.equal(fixture.rpc.statistics().events, 2);
  assert.ok([...storage.data.values()].every(v => !v.includes('deck') && !v.includes('hand') && !v.includes('verified.jwt')));
  assert.ok([...storage.data.keys()].every(k => k.includes(LOCAL_ACTOR_ID)));
  const again = createStagingTabletopService({ db: fixture.db, config, storage,
    idFactory: randomUUID, fetchImpl: fixture.fetchImpl });
  await again.connect();
  assert.equal(again.sessionId, started.session_id);
  assert.deepEqual(again.state, moved.state);
  assert.equal((await again.start()).revision, 1);
  assert.equal(fixture.actions.length, 1, 'returning player does not create another campaign');
  fixture.setToken('refreshed.jwt');
  assert.equal((await again.act({ type: 'END_TURN' })).revision, 2, 'fresh token used for later action');
});

test('lost responses replay the identical action after reload without double-spend', async () => {
  const fixture = stagingFixture({ existingCampaign: true });
  const storage = memoryStorage();
  const options = { db: fixture.db, config, storage, idFactory: randomUUID, fetchImpl: fixture.fetchImpl };
  const service = createStagingTabletopService(options);
  await service.connect();
  await service.start();
  fixture.dropReply();
  await assert.rejects(service.act({ type: 'MOVE', destination: 'lantern-market' }), e => e.code === 'network_uncertain');
  assert.equal(fixture.rpc.statistics().events, 2, 'server committed despite dropped reply');
  const recovered = createStagingTabletopService(options);
  await recovered.connect();
  assert.equal(recovered.state.revision, 1);
  assert.equal(recovered.pending().expected_revision, 0);
  assert.equal((await recovered.resolvePending()).revision, 1);
  assert.equal(recovered.pending(), null);
  assert.equal(fixture.rpc.statistics().events, 2, 'exact receipt returned');
});

test('account changes, missing tokens and unavailable guest login fail closed', async () => {
  const fixture = stagingFixture({ existingCampaign: true });
  const storage = memoryStorage();
  const service = createStagingTabletopService({ db: fixture.db, config, storage,
    idFactory: randomUUID, fetchImpl: fixture.fetchImpl });
  await service.connect();
  await service.start();
  fixture.signOut();
  await assert.rejects(service.act({ type: 'END_TURN' }), e => e.code === 'not_authenticated');
  assert.equal(fixture.rpc.statistics().events, 1);
  assert.ok(service.pending(), 'request ID retained until session can be reauthenticated');
  const unavailable = stagingFixture({ noGuestLogin: true });
  const missing = createStagingTabletopService({ db: unavailable.db, config,
    storage: memoryStorage(), idFactory: randomUUID, fetchImpl: unavailable.fetchImpl });
  await assert.rejects(missing.connect(), e => e.code === 'guest_disabled');
  assert.equal(unavailable.actions.length, 0);
  assert.throws(() => createStagingTabletopService({ db: fixture.db, config: { ...config,
    supabaseUrl: 'https://vtrfgckzpjgtmqsnumur.supabase.co' }, storage, idFactory: randomUUID }),
    e => e.code === 'invalid_staging_configuration');
});

test('release switch is preview-domain + explicit staging query and public route stays noindex', () => {
  const entry = readFileSync(new URL('../tabletop/tabletop.js', import.meta.url), 'utf8');
  const staging = readFileSync(new URL('../tabletop/tabletop-staging.js', import.meta.url), 'utf8');
  const publicHtml = readFileSync(new URL('../tabletop/index.html', import.meta.url), 'utf8');
  assert.match(entry, /living-worlds-\[a-z0-9\]\+-andrew-lam-singapore/);
  assert.match(entry, /get\('play'\) === 'staging'/);
  assert.match(staging, /\/api\/tabletop-staging-config/);
  assert.doesNotMatch(staging, /local-playtest-only|SERVICE_ROLE|sb_secret_/);
  assert.match(publicHtml, /noindex, nofollow/);
  assert.doesNotMatch(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /href="\/tabletop\/"/);
});

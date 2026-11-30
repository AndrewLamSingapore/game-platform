import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPracticeController } from '../src/tabletop/practice-controller.js';
import { DEMO_STAGES } from '../src/tabletop/demo-data.js';
import { startLocalTabletopServer } from '../scripts/tabletop-local-server.mjs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('browser practice plays the canonical full original winning route with no database', async () => {
  const game = createPracticeController();
  assert.equal(game.state, null);
  const start = await game.start();
  assert.equal(start.state.location, 'gatehouse');
  assert.equal(start.revision, 0);
  await assert.rejects(game.act({ type: 'MOVE', destination: 'old-archive' }), /nonadjacent_move/);
  assert.equal(game.state.revision, 0, 'illegal actions do not advance a practice turn');
  for (const action of DEMO_STAGES.find(stage => stage.id === 'victory').actions) await game.act(action);
  assert.equal(game.state.status, 'won');
  assert.equal(game.state.outcome, 'seal_restored');
  assert.equal(game.state.objectives.sealRestored, true);
  const count = game.state.revision;
  await assert.rejects(game.act({ type: 'END_TURN' }), /session_finished/);
  assert.equal(game.state.revision, count);
  await game.act({ type: 'RESTART' });
  assert.equal(game.state.status, 'active');
  assert.equal(game.state.attempt, 2);
  assert.equal(game.state.revision, count + 1);
});

test('practice defeat, restart and page reload boundaries stay deliberately ephemeral', async () => {
  const game = createPracticeController();
  await game.start();
  for (let day = 0; day < 3; day++) await game.act({ type: 'END_TURN' });
  assert.equal(game.state.status, 'lost');
  assert.equal(game.state.day, 3);
  await game.act({ type: 'RESTART' });
  assert.equal(game.state.status, 'active');
  const newPage = createPracticeController();
  assert.equal(newPage.state, null, 'new page has no saved state');
  assert.equal(newPage.sessionId, null);
  await newPage.start();
  assert.equal(newPage.state.revision, 0);
  assert.equal(newPage.state.day, 1);
});

test('practice is a separate public URL; authenticated and read-only gates remain unchanged', () => {
  const controller = read('src/tabletop/practice-controller.js');
  const entry = read('tabletop/tabletop.js');
  const script = read('tabletop/tabletop-practice.js');
  const route = JSON.parse(read('vercel.json')).rewrites;
  assert.ok(route.some(item => item.source === '/tabletop/practice' && item.destination === '/tabletop/index.html'));
  assert.match(entry, /const practicePlay = \/\^\\\/tabletop\\\/practice/);
  assert.match(entry, /else if \(stagingPlay\)/);
  assert.match(script, /createPracticeController/);
  assert.doesNotMatch(controller + script, /fetch\(|localStorage|sessionStorage|createClient|Authorization|service_role/i);
  assert.match(read('index.html'), /href="\/tabletop\/practice"/);
  assert.doesNotMatch(read('index.html'), /href="\/tabletop\/"/);
  assert.match(read('tabletop/index.html'), /No actions are submitted, no progress is saved/);
});

test('local static server can serve only the public practice modules without exposing private project files', async () => {
  const server = await startLocalTabletopServer({ port: 0 });
  try {
    const origin = new URL(server.url).origin;
    for (const path of ['/tabletop/practice', '/tabletop/tabletop-practice.js',
      '/src/tabletop/practice-controller.js', '/supabase/functions/_shared/tabletop-rules.js',
      '/supabase/functions/_shared/tabletop-content.js']) {
      const response = await fetch(origin + path);
      assert.equal(response.status, 200, path);
    }
    for (const path of ['/supabase/functions/tabletop-action/index.ts', '/.env', '/supabase/migrations/20261129111053_tabletop_sessions_v1.sql']) {
      const response = await fetch(origin + path);
      assert.equal(response.status, 404, path);
    }
  } finally { await server.close(); }
});

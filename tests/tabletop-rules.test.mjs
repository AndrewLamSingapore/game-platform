import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACTION_POINTS_PER_DAY,
  CARD_DEFINITIONS,
  CONTENT_VERSION,
  DEFAULT_SEED,
  OBJECTIVES,
  REGIONS,
  RULESET_VERSION,
  SCENARIO_ID,
  STARTING_CARDS,
  cardDefinition,
} from '../supabase/functions/_shared/tabletop-content.js';
import {
  TabletopRuleError,
  applyTabletopAction,
  assertTabletopState,
  createTabletopState,
} from '../supabase/functions/_shared/tabletop-rules.js';

const start = (seed = DEFAULT_SEED) => applyTabletopAction(null, { type: 'START', seed }).state;
const act = (state, type, fields = {}) => applyTabletopAction(state, {
  type, expected_revision: state.revision, ...fields,
}).state;
const rejects = (state, type, fields, code) => {
  const before = JSON.stringify(state);
  assert.throws(() => act(state, type, fields), (error) =>
    error instanceof TabletopRuleError && error.code === code,
  );
  assert.equal(JSON.stringify(state), before, 'rejected actions never mutate state');
};

test('Ashen Gate has six original, connected regions, twelve cards and three objectives', () => {
  assert.equal(Object.keys(REGIONS).length, 6);
  assert.equal(Object.keys(CARD_DEFINITIONS).length, 5);
  assert.equal(STARTING_CARDS.length, 12);
  assert.equal(new Set(STARTING_CARDS).size, 12);
  assert.equal(OBJECTIVES.length, 3);
  assert.deepEqual(Object.values(CARD_DEFINITIONS).map((card) => card.copies), [3, 3, 2, 2, 2]);
  for (const [id, region] of Object.entries(REGIONS)) {
    assert.ok(region.adjacent.length > 0);
    for (const neighbor of region.adjacent) {
      assert.ok(Object.hasOwn(REGIONS, neighbor));
      assert.ok(REGIONS[neighbor].adjacent.includes(id), `${id} and ${neighbor} are bidirectional`);
    }
  }
  const visited = new Set(['gatehouse']);
  for (const region of visited) for (const neighbor of REGIONS[region].adjacent) visited.add(neighbor);
  assert.equal(visited.size, 6);
  for (const instanceId of STARTING_CARDS) assert.ok(cardDefinition(instanceId));
  assert.equal(cardDefinition('focus:4'), null);
  assert.equal(cardDefinition('__proto__:1'), null);
});

test('seeded starts are replayable and carry no wall-clock or AI authority', () => {
  const state = start();
  assert.equal(state.scenarioId, SCENARIO_ID);
  assert.equal(state.rulesetVersion, RULESET_VERSION);
  assert.equal(state.contentVersion, CONTENT_VERSION);
  assert.equal(state.day, 1);
  assert.equal(state.location, 'gatehouse');
  assert.equal(state.actionPoints, ACTION_POINTS_PER_DAY);
  assert.equal(state.revision, 0);
  assert.equal(state.hand.length, 3);
  assert.equal(state.deck.length, 9);
  assert.equal(assertTabletopState(state), true);
  assert.deepEqual(start(), state);
  assert.notDeepEqual(start(19).deck, state.deck);
  assert.throws(() => createTabletopState({ seed: 0 }), { code: 'invalid_seed' });
  assert.throws(() => createTabletopState({ seed: 0x100000000 }), { code: 'invalid_seed' });
  assert.throws(() => applyTabletopAction(state, { type: 'START' }), { code: 'already_started' });
});

test('moves require adjacency and AP, with no mutation on invalid commands', () => {
  let state = start();
  rejects(state, 'MOVE', { destination: 'old-archive' }, 'nonadjacent_move');
  rejects(state, 'MOVE', { destination: 'unmapped-place' }, 'unknown_region');
  rejects(state, 'MOVE', { destination: 'gatehouse' }, 'nonadjacent_move');
  assert.throws(() => applyTabletopAction(state, {
    type: 'MOVE', destination: 'lantern-market', expected_revision: 99,
  }), { code: 'stale_revision' });
  assert.throws(() => applyTabletopAction(state, {
    type: 'MOVE', destination: 'lantern-market', expected_revision: 0, privileged: true,
  }), { code: 'invalid_action' });
  state = act(state, 'MOVE', { destination: 'lantern-market' });
  state = act(state, 'MOVE', { destination: 'watchtower' });
  state = act(state, 'MOVE', { destination: 'whisper-grove' });
  assert.equal(state.actionPoints, 0);
  assert.equal(state.objectives.watchtower, true);
  rejects(state, 'MOVE', { destination: 'old-archive' }, 'insufficient_action_points');
});

test('the two event sites resolve deterministically and a supply cache is one-time', () => {
  let state = start();
  assert.ok(state.hand.some((id) => id.startsWith('guard:')));
  state = act(state, 'MOVE', { destination: 'ashfield-crossing' });
  assert.equal(state.events.guardPending, true);
  rejects(state, 'MOVE', { destination: 'gatehouse' }, 'resolve_crossing_first');
  const waiting = act(state, 'END_TURN');
  assert.equal(waiting.day, 2, 'a sentinel cannot soft-lock the player out of drawing next day');
  assert.equal(waiting.events.guardPending, true);
  const guardId = state.hand.find((id) => id.startsWith('guard:'));
  state = act(state, 'PLAY_CARD', { card_id: guardId });
  assert.equal(state.events.guardPending, false);
  assert.equal(state.events.guardCleared, true);
  state = act(state, 'MOVE', { destination: 'gatehouse' });
  assert.equal(state.actionPoints, 0);

  let grove = start();
  grove = act(grove, 'MOVE', { destination: 'lantern-market' });
  grove = act(grove, 'MOVE', { destination: 'whisper-grove' });
  assert.equal(grove.health, 5);
  assert.equal(grove.events.supplyFound, true);
  grove = act(grove, 'MOVE', { destination: 'lantern-market' });
  grove = act(grove, 'END_TURN');
  grove = act(grove, 'MOVE', { destination: 'whisper-grove' });
  assert.equal(grove.health, 5);
  assert.equal(grove.events.supplyFound, true);
});

test('cards cannot be fabricated, spent twice, or used before their objective', () => {
  let state = start();
  const focus = state.hand.find((id) => id.startsWith('focus:'));
  rejects(state, 'PLAY_CARD', { card_id: focus }, 'ward_key_prerequisite');
  rejects(state, 'PLAY_CARD', { card_id: 'mend:7' }, 'card_not_in_hand');
  rejects(state, 'PLAY_CARD', { card_id: 'guard:9' }, 'card_not_in_hand');
  const scout = state.hand.find((id) => id.startsWith('scout:'));
  state = act(state, 'PLAY_CARD', { card_id: scout });
  assert.equal(state.hand.length, 3, 'scouting replaces its spent card with a draw');
  assert.ok(state.discard.includes(scout));
  rejects(state, 'PLAY_CARD', { card_id: scout }, 'card_not_in_hand');
  assert.equal(state.cardsPlayed, 1);
});

function winningPath() {
  let state = start();
  const trace = [state];
  for (const destination of ['lantern-market', 'watchtower', 'whisper-grove']) {
    state = act(state, 'MOVE', { destination }); trace.push(state);
  }
  state = act(state, 'END_TURN'); trace.push(state);
  state = act(state, 'MOVE', { destination: 'old-archive' }); trace.push(state);
  const focus = state.hand.find((id) => id.startsWith('focus:'));
  assert.ok(focus, 'curated seed gives a Focus card on Day 2');
  state = act(state, 'PLAY_CARD', { card_id: focus }); trace.push(state);
  state = act(state, 'MOVE', { destination: 'whisper-grove' }); trace.push(state);
  state = act(state, 'END_TURN'); trace.push(state);
  for (const destination of ['lantern-market', 'gatehouse']) {
    state = act(state, 'MOVE', { destination }); trace.push(state);
  }
  const mend = state.hand.find((id) => id.startsWith('mend:'));
  assert.ok(mend, 'curated seed gives a Mend card on Day 3');
  state = act(state, 'PLAY_CARD', { card_id: mend }); trace.push(state);
  return trace;
}

test('a complete solo run wins on Day 3 without AI decisions', () => {
  const trace = winningPath();
  const end = trace.at(-1);
  assert.equal(end.status, 'won');
  assert.equal(end.outcome, 'seal_restored');
  assert.deepEqual(end.objectives, { watchtower: true, wardKey: true, sealRestored: true });
  assert.equal(end.location, 'gatehouse');
  assert.equal(end.day, 3);
  assert.equal(end.actionPoints, 0);
  assert.equal(end.moves, 7);
  assert.equal(end.cardsPlayed, 2);
  assert.equal(end.revision, end.history.at(-1).revision);
  assert.deepEqual(winningPath(), trace, 'replaying identical actions produces identical states');
  rejects(end, 'END_TURN', {}, 'session_finished');
});

test('third nightfall is a real failure; a finished attempt can restart safely', () => {
  let state = start();
  state = act(state, 'END_TURN');
  state = act(state, 'END_TURN');
  state = act(state, 'END_TURN');
  assert.equal(state.day, 3);
  assert.equal(state.status, 'lost');
  assert.equal(state.outcome, 'third_nightfall');
  assert.equal(state.actionPoints, 0);
  rejects(state, 'MOVE', { destination: 'lantern-market' }, 'session_finished');
  const oldRevision = state.revision;
  state = act(state, 'RESTART');
  assert.equal(state.attempt, 2);
  assert.equal(state.revision, oldRevision + 1);
  assert.equal(state.status, 'active');
  assert.equal(state.day, 1);
  assert.equal(state.location, 'gatehouse');
  assert.deepEqual(state.hand, start().hand);
  assert.equal(state.history.at(-1).type, 'RESTART');
  rejects(state, 'RESTART', {}, 'session_not_finished');
});

test('discard reshuffle is seeded and never duplicates or loses physical cards', () => {
  const baseline = start();
  const prepared = {
    ...baseline,
    deck: [],
    hand: [...baseline.hand],
    discard: [...baseline.deck],
  };
  assert.equal(assertTabletopState(prepared), true);
  const a = act(prepared, 'END_TURN');
  const b = act(prepared, 'END_TURN');
  assert.deepEqual(a, b);
  assert.equal(a.reshuffleCount, 1);
  assert.equal(a.hand.length, 3);
  assert.equal(new Set([...a.deck, ...a.hand, ...a.discard]).size, 12);
  assert.equal(prepared.reshuffleCount, 0, 'the input state remains unchanged');
});

test('corrupt state and forged card inventory fail closed', () => {
  const state = start();
  assert.throws(() => assertTabletopState({ ...state, rulesetVersion: 'future-rules' }), { code: 'invalid_state_version' });
  assert.throws(() => assertTabletopState({ ...state, deck: [...state.deck, ...state.hand] }), { code: 'invalid_cards' });
  assert.throws(() => assertTabletopState({ ...state, actionPoints: -1 }), { code: 'invalid_state' });
  assert.throws(() => assertTabletopState({ ...state, objectives: { ...state.objectives, wardKey: true } }), { code: 'invalid_state' });
  assert.throws(() => applyTabletopAction(state, { type: 'TELEPORT', expected_revision: state.revision }), { code: 'invalid_action' });
});

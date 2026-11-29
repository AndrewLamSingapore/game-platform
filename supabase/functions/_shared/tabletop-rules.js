/**
 * Living Worlds — pure, deterministic tabletop transition engine.
 *
 * No storage, network, UI, model output, clocks or random APIs are used here.
 * A future authenticated Edge Function owns state loading and atomic commits;
 * callers must never trust a browser-submitted snapshot as authoritative.
 */
import {
  ACTION_POINTS_PER_DAY,
  CARD_DEFINITIONS,
  CONTENT_VERSION,
  DAYS_AVAILABLE,
  DEFAULT_SEED,
  HAND_SIZE,
  MAX_HEALTH,
  OBJECTIVES,
  REGIONS,
  RULESET_VERSION,
  SCENARIO_ID,
  STARTING_CARDS,
  STARTING_HEALTH,
  cardDefinition,
} from './tabletop-content.js';

export class TabletopRuleError extends Error {
  constructor(code) {
    super(code);
    this.name = 'TabletopRuleError';
    this.code = code;
  }
}

const fail = (code) => { throw new TabletopRuleError(code); };
const isInteger = (value, min, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) && value >= min && value <= max;

// Xorshift32 provides a portable *replayable* ordering, not a secret RNG.
function shuffleCards(cards, seed, round) {
  const shuffled = [...cards];
  let cursor = (seed ^ Math.imul(round + 1, 0x9e3779b9)) >>> 0;
  if (cursor === 0) cursor = 0x6d2b79f5;
  for (let index = shuffled.length - 1; index > 0; index--) {
    cursor ^= cursor << 13;
    cursor ^= cursor >>> 17;
    cursor ^= cursor << 5;
    const pick = (cursor >>> 0) % (index + 1);
    [shuffled[index], shuffled[pick]] = [shuffled[pick], shuffled[index]];
  }
  return shuffled;
}

function drawToHand(state, limit = HAND_SIZE) {
  while (state.hand.length < limit) {
    if (state.deck.length === 0) {
      if (state.discard.length === 0) break;
      state.reshuffleCount += 1;
      state.deck = shuffleCards(state.discard, state.seed, state.reshuffleCount);
      state.discard = [];
    }
    state.hand.push(state.deck.shift());
  }
}

/** A seed is a public replay fixture, not a cryptographic random value. */
export function createTabletopState({ seed = DEFAULT_SEED } = {}) {
  if (!isInteger(seed, 1, 0xffffffff)) fail('invalid_seed');
  const deck = shuffleCards(STARTING_CARDS, seed, 0);
  const state = {
    scenarioId: SCENARIO_ID,
    rulesetVersion: RULESET_VERSION,
    contentVersion: CONTENT_VERSION,
    seed,
    reshuffleCount: 0,
    attempt: 1,
    revision: 0,
    status: 'active',
    outcome: null,
    day: 1,
    turnNo: 1,
    actionPoints: ACTION_POINTS_PER_DAY,
    location: 'gatehouse',
    health: STARTING_HEALTH,
    deck,
    hand: [],
    discard: [],
    objectives: { watchtower: false, wardKey: false, sealRestored: false },
    events: { supplyFound: false, guardPending: false, guardCleared: false },
    moves: 0,
    cardsPlayed: 0,
    history: [{ revision: 0, attempt: 1, day: 1, type: 'START', detail: SCENARIO_ID }],
  };
  drawToHand(state);
  return state;
}

/** Validate saved state before deriving a transition. */
export function assertTabletopState(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state) ||
      state.scenarioId !== SCENARIO_ID || state.rulesetVersion !== RULESET_VERSION ||
      state.contentVersion !== CONTENT_VERSION) fail('invalid_state_version');
  if (!isInteger(state.seed, 1, 0xffffffff) || !isInteger(state.revision, 0) ||
      !isInteger(state.reshuffleCount, 0) || !isInteger(state.attempt, 1) ||
      !isInteger(state.day, 1, DAYS_AVAILABLE) || state.turnNo !== state.day ||
      !isInteger(state.actionPoints, 0, ACTION_POINTS_PER_DAY) ||
      !isInteger(state.health, 0, MAX_HEALTH) || !isInteger(state.moves, 0) ||
      !isInteger(state.cardsPlayed, 0) || !Object.hasOwn(REGIONS, state.location) ||
      !['active', 'won', 'lost'].includes(state.status)) fail('invalid_state');
  if (!state.objectives || !state.events || !Array.isArray(state.deck) ||
      !Array.isArray(state.hand) || !Array.isArray(state.discard) ||
      !Array.isArray(state.history) || !state.history.length ||
      state.history.at(-1)?.revision !== state.revision ||
      state.history.at(-1)?.attempt !== state.attempt ||
      state.hand.length > HAND_SIZE) fail('invalid_state');
  const cards = [...state.deck, ...state.hand, ...state.discard];
  if (cards.length !== STARTING_CARDS.length || new Set(cards).size !== cards.length ||
      cards.some((id) => !cardDefinition(id))) fail('invalid_cards');
  if (OBJECTIVES.some(({ id }) => typeof state.objectives[id] !== 'boolean') ||
      ['supplyFound', 'guardPending', 'guardCleared'].some((id) => typeof state.events[id] !== 'boolean') ||
      (state.objectives.wardKey && !state.objectives.watchtower) ||
      (state.objectives.sealRestored && !state.objectives.wardKey) ||
      (state.status === 'won' && (!state.objectives.sealRestored || state.location !== 'gatehouse' || state.outcome !== 'seal_restored')) ||
      (state.status === 'lost' && (state.outcome !== 'third_nightfall' || state.day !== DAYS_AVAILABLE || state.actionPoints !== 0)) ||
      (state.status === 'active' && (state.outcome !== null || state.objectives.sealRestored)) ||
      (state.events.guardPending && (state.location !== 'ashfield-crossing' || state.events.guardCleared))) {
    fail('invalid_state');
  }
  return true;
}

function requireAction(action, type) {
  if (!action || typeof action !== 'object' || Array.isArray(action) ||
      typeof type !== 'string') fail('invalid_action');
  const permitted = {
    START: ['type', 'seed'],
    MOVE: ['type', 'expected_revision', 'destination'],
    PLAY_CARD: ['type', 'expected_revision', 'card_id'],
    END_TURN: ['type', 'expected_revision'],
    RESTART: ['type', 'expected_revision'],
  }[type];
  if (!permitted || Object.keys(action).some((field) => !permitted.includes(field))) fail('invalid_action');
}

function copyState(state) {
  return {
    ...state,
    deck: [...state.deck],
    hand: [...state.hand],
    discard: [...state.discard],
    objectives: { ...state.objectives },
    events: { ...state.events },
    history: [...state.history],
  };
}

function record(state, type, detail) {
  state.revision += 1;
  state.history.push({ revision: state.revision, attempt: state.attempt, day: state.day, type, detail });
  assertTabletopState(state);
  return { state, event: state.history.at(-1) };
}

/**
 * Apply exactly one validated action to trusted persisted state.
 * Invalid moves and cards throw without mutating the input or consuming AP.
 */
export function applyTabletopAction(previous, action) {
  requireAction(action, action?.type);
  if (action.type === 'START') {
    if (previous !== null && previous !== undefined) fail('already_started');
    const state = createTabletopState({ seed: action.seed ?? DEFAULT_SEED });
    return { state, event: state.history[0] };
  }
  assertTabletopState(previous);
  if (!isInteger(action.expected_revision, 0) || action.expected_revision !== previous.revision) {
    fail('stale_revision');
  }

  if (action.type === 'RESTART') {
    if (previous.status === 'active') fail('session_not_finished');
    const fresh = createTabletopState({ seed: previous.seed });
    fresh.attempt = previous.attempt + 1;
    fresh.revision = previous.revision;
    fresh.history = [...previous.history];
    return record(fresh, 'RESTART', 'new_attempt');
  }
  if (previous.status !== 'active') fail('session_finished');

  const state = copyState(previous);
  if (action.type === 'MOVE') {
    if (typeof action.destination !== 'string' || !Object.hasOwn(REGIONS, action.destination)) fail('unknown_region');
    if (state.events.guardPending) fail('resolve_crossing_first');
    if (!REGIONS[state.location].adjacent.includes(action.destination)) fail('nonadjacent_move');
    if (state.actionPoints < 1) fail('insufficient_action_points');
    state.actionPoints -= 1;
    state.location = action.destination;
    state.moves += 1;
    if (state.location === 'watchtower') state.objectives.watchtower = true;
    if (state.location === 'whisper-grove' && !state.events.supplyFound) {
      state.events.supplyFound = true;
      state.health = Math.min(MAX_HEALTH, state.health + 1);
    }
    if (state.location === 'ashfield-crossing' && !state.events.guardCleared) {
      state.events.guardPending = true;
    }
    return record(state, 'MOVE', action.destination);
  }

  if (action.type === 'PLAY_CARD') {
    if (typeof action.card_id !== 'string') fail('unknown_card');
    const cardIndex = state.hand.indexOf(action.card_id);
    const card = cardDefinition(action.card_id);
    if (cardIndex === -1 || !card || !CARD_DEFINITIONS[card.id]) fail('card_not_in_hand');
    if (state.actionPoints < card.cost) fail('insufficient_action_points');
    if (card.id === 'focus' && (state.location !== 'old-archive' || !state.objectives.watchtower || state.objectives.wardKey)) {
      fail('ward_key_prerequisite');
    }
    if (['guard', 'parley'].includes(card.id) && !state.events.guardPending) fail('no_crossing_to_resolve');
    if (card.id === 'mend' && (state.location !== 'gatehouse' || !state.objectives.wardKey)) {
      fail('seal_prerequisite');
    }

    state.actionPoints -= card.cost;
    state.hand.splice(cardIndex, 1);
    state.cardsPlayed += 1;
    if (card.id === 'scout') drawToHand(state);
    if (card.id === 'focus') state.objectives.wardKey = true;
    if (card.id === 'guard' || card.id === 'parley') {
      state.events.guardPending = false;
      state.events.guardCleared = true;
    }
    if (card.id === 'mend') {
      state.objectives.sealRestored = true;
      state.status = 'won';
      state.outcome = 'seal_restored';
    }
    state.discard.push(action.card_id);
    return record(state, 'PLAY_CARD', card.id);
  }

  if (action.type === 'END_TURN') {
    if (state.day === DAYS_AVAILABLE) {
      state.status = 'lost';
      state.outcome = 'third_nightfall';
      state.actionPoints = 0;
      return record(state, 'END_TURN', 'third_nightfall');
    }
    state.day += 1;
    state.turnNo += 1;
    state.actionPoints = ACTION_POINTS_PER_DAY;
    state.discard.push(...state.hand);
    state.hand = [];
    drawToHand(state);
    return record(state, 'END_TURN', 'new_day');
  }

  return fail('invalid_action');
}

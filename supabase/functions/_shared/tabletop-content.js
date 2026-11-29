/**
 * Living Worlds — original Ashen Gate tabletop content.
 *
 * This versioned module is deliberately data-only. The future tabletop Edge
 * Function will import it directly; no AI model may invent mechanical rules.
 */

export const SCENARIO_ID = 'ashen-gate-broken-seal';
export const RULESET_VERSION = 'tabletop-rules-v1';
export const CONTENT_VERSION = 'ashen-gate-content-v1';
export const DAYS_AVAILABLE = 3;
export const ACTION_POINTS_PER_DAY = 3;
export const HAND_SIZE = 3;
export const MAX_HEALTH = 5;
export const STARTING_HEALTH = 4;
// Curated first-play seed: a Focus card arrives on Day 2 and Mend on Day 3.
export const DEFAULT_SEED = 17;

export const REGIONS = Object.freeze({
  gatehouse: Object.freeze({
    id: 'gatehouse', name: 'Gatehouse',
    description: 'An old arch keeps watch over the broken ward.',
    adjacent: Object.freeze(['lantern-market', 'ashfield-crossing']),
  }),
  'lantern-market': Object.freeze({
    id: 'lantern-market', name: 'Lantern Market',
    description: 'Night merchants trade in whispers and candlelight.',
    adjacent: Object.freeze(['gatehouse', 'watchtower', 'whisper-grove']),
  }),
  watchtower: Object.freeze({
    id: 'watchtower', name: 'Watchtower',
    description: 'A fallen bell points the way to the lost ward key.',
    adjacent: Object.freeze(['lantern-market', 'whisper-grove']),
  }),
  'whisper-grove': Object.freeze({
    id: 'whisper-grove', name: 'Whisper Grove',
    description: 'Silver-leafed trees conceal a one-time supply cache.',
    adjacent: Object.freeze(['lantern-market', 'watchtower', 'old-archive']),
  }),
  'old-archive': Object.freeze({
    id: 'old-archive', name: 'Old Archive',
    description: 'The forgotten geometric pattern of the ward waits here.',
    adjacent: Object.freeze(['whisper-grove', 'ashfield-crossing']),
  }),
  'ashfield-crossing': Object.freeze({
    id: 'ashfield-crossing', name: 'Ashfield Crossing',
    description: 'A sentinel demands proof or a promise before passage.',
    adjacent: Object.freeze(['gatehouse', 'old-archive']),
  }),
});

export const CARD_DEFINITIONS = Object.freeze({
  scout: Object.freeze({
    id: 'scout', name: 'Lantern Trace', copies: 3, cost: 1, effect: 'draw',
    description: 'Follow a forgotten trail. Draw one additional card.',
  }),
  focus: Object.freeze({
    id: 'focus', name: 'Quiet Geometry', copies: 3, cost: 1, effect: 'ward-key',
    description: 'After visiting the Watchtower, decipher the key in the Old Archive.',
  }),
  guard: Object.freeze({
    id: 'guard', name: 'Iron Resolve', copies: 2, cost: 1, effect: 'crossing',
    description: 'Withstand the sentinel at Ashfield Crossing.',
  }),
  parley: Object.freeze({
    id: 'parley', name: "Keeper's Promise", copies: 2, cost: 1, effect: 'crossing',
    description: 'Persuade the sentinel to allow passage.',
  }),
  mend: Object.freeze({
    id: 'mend', name: 'Sealweaver Thread', copies: 2, cost: 1, effect: 'restore',
    description: 'Return with the ward key and restore the seal at the Gatehouse.',
  }),
});

export const OBJECTIVES = Object.freeze([
  Object.freeze({ id: 'watchtower', name: 'Find the watchtower clue' }),
  Object.freeze({ id: 'wardKey', name: 'Recover the ward key' }),
  Object.freeze({ id: 'sealRestored', name: 'Restore the Gatehouse seal' }),
]);

/** Unique physical card identifiers; copies share a mechanically fixed effect. */
export const STARTING_CARDS = Object.freeze(
  Object.values(CARD_DEFINITIONS).flatMap((card) =>
    Array.from({ length: card.copies }, (_, index) => `${card.id}:${index + 1}`)),
);

export function cardDefinition(instanceId) {
  if (typeof instanceId !== 'string' || !/^[a-z]+:[1-9][0-9]*$/.test(instanceId)) return null;
  const [id, copy] = instanceId.split(':');
  const card = CARD_DEFINITIONS[id];
  return card && Number(copy) <= card.copies ? card : null;
}

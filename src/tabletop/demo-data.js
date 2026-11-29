/**
 * Living Worlds Tabletop Mode — PUBLIC, READ-ONLY interface fixtures.
 *
 * These samples are intentionally not a game-state store, a rules engine or a
 * network client. Each checkpoint is independently replayed against the real
 * server-side tabletop rules by tests/tabletop-ui.test.mjs.
 */
export const REGIONS = Object.freeze({
  gatehouse: { name: 'Gatehouse', x: 124, y: 294, adjacent: ['lantern-market', 'ashfield-crossing'], description: 'An old arch keeps watch over the broken ward.', kind: 'Ancient refuge' },
  'lantern-market': { name: 'Lantern Market', x: 306, y: 247, adjacent: ['gatehouse', 'watchtower', 'whisper-grove'], description: 'Night merchants trade in whispers and candlelight.', kind: 'Twilight bazaar' },
  watchtower: { name: 'Watchtower', x: 420, y: 94, adjacent: ['lantern-market', 'whisper-grove'], description: 'A fallen bell points the way to the lost ward key.', kind: 'Ruined high ground' },
  'whisper-grove': { name: 'Whisper Grove', x: 542, y: 258, adjacent: ['lantern-market', 'watchtower', 'old-archive'], description: 'Silver-leafed trees conceal a one-time supply cache.', kind: 'Living woodland' },
  'old-archive': { name: 'Old Archive', x: 755, y: 250, adjacent: ['whisper-grove', 'ashfield-crossing'], description: 'The forgotten geometric pattern of the ward waits here.', kind: 'Sealed knowledge' },
  'ashfield-crossing': { name: 'Ashfield Crossing', x: 472, y: 455, adjacent: ['gatehouse', 'old-archive'], description: 'A sentinel demands proof or a promise before passage.', kind: 'Guarded passage' },
});

export const CARDS = Object.freeze({
  scout: { name: 'Lantern Trace', cost: 1, copies: 3, effect: 'draw', type: 'Pathfinding', description: 'Follow a forgotten trail. Draw one additional card.' },
  focus: { name: 'Quiet Geometry', cost: 1, copies: 3, effect: 'ward-key', type: 'Insight', description: 'After visiting the Watchtower, decipher the key in the Old Archive.' },
  guard: { name: 'Iron Resolve', cost: 1, copies: 2, effect: 'crossing', type: 'Courage', description: 'Withstand the sentinel at Ashfield Crossing.' },
  parley: { name: "Keeper's Promise", cost: 1, copies: 2, effect: 'crossing', type: 'Diplomacy', description: 'Persuade the sentinel to allow passage.' },
  mend: { name: 'Sealweaver Thread', cost: 1, copies: 2, effect: 'restore', type: 'Restoration', description: 'Return with the ward key and restore the seal at the Gatehouse.' },
});

export const OBJECTIVES = Object.freeze([
  { id: 'watchtower', name: 'Find the watchtower clue', short: 'Find the clue' },
  { id: 'wardKey', name: 'Recover the ward key', short: 'Recover the ward key' },
  { id: 'sealRestored', name: 'Restore the Gatehouse seal', short: 'Restore the seal' },
]);

function preview(day, actionPoints, location, health, hand, objectives, events, status = 'active', outcome = null, moves = 0, cardsPlayed = 0) {
  return { day, actionPoints, location, health, hand, objectives, events, status, outcome, moves, cardsPlayed };
}

const pending = { watchtower: false, wardKey: false, sealRestored: false };
const uneventful = { supplyFound: false, guardPending: false, guardCleared: false };

/** Each path starts a FRESH seed-17 scenario. These are snapshots, not moves. */
export const DEMO_STAGES = Object.freeze([
  {
    id: 'opening', title: 'At the threshold', label: '01 · Arrival', eyebrow: 'THE BROKEN SEAL',
    story: 'The ward is failing. A faint light still burns in the Gatehouse; beyond it, six paths wait to be understood.',
    actions: [],
    sample: preview(1, 3, 'gatehouse', 4, ['scout:2', 'guard:2', 'focus:2'], pending, uneventful),
  },
  {
    id: 'crossing', title: 'The sentinel waits', label: '02 · Encounter', eyebrow: 'AN ALTERNATE PATH',
    story: 'At Ashfield Crossing a silent sentinel blocks the way. A Guard or Parley card can settle this event.',
    actions: [{ type: 'MOVE', destination: 'ashfield-crossing' }],
    sample: preview(1, 2, 'ashfield-crossing', 4, ['scout:2', 'guard:2', 'focus:2'], pending, { ...uneventful, guardPending: true }, 'active', null, 1),
  },
  {
    id: 'clue', title: 'A bell without a voice', label: '03 · Discovery', eyebrow: 'THE FIRST OBJECTIVE',
    story: 'The Watchtower reveals the pattern of the missing ward key. One objective is complete; the Archive comes next.',
    actions: [{ type: 'MOVE', destination: 'lantern-market' }, { type: 'MOVE', destination: 'watchtower' }],
    sample: preview(1, 1, 'watchtower', 4, ['scout:2', 'guard:2', 'focus:2'], { ...pending, watchtower: true }, uneventful, 'active', null, 2),
  },
  {
    id: 'key', title: 'Geometry remembered', label: '04 · Ward key', eyebrow: 'THE SECOND OBJECTIVE',
    story: 'The Whisper Grove restores your strength. In the Old Archive, Quiet Geometry reveals the ward key.',
    actions: [
      { type: 'MOVE', destination: 'lantern-market' }, { type: 'MOVE', destination: 'watchtower' },
      { type: 'MOVE', destination: 'whisper-grove' }, { type: 'END_TURN' },
      { type: 'MOVE', destination: 'old-archive' }, { type: 'PLAY_CARD', card_id: 'focus:3' },
    ],
    sample: preview(2, 1, 'old-archive', 5, ['scout:1', 'guard:1'], { ...pending, watchtower: true, wardKey: true }, { ...uneventful, supplyFound: true }, 'active', null, 4, 1),
  },
  {
    id: 'victory', title: 'The seal remembers', label: '05 · Victory', eyebrow: 'A COMPLETED RUN',
    story: 'The key returns to the Gatehouse. Sealweaver Thread closes the breach before the third nightfall.',
    actions: [
      { type: 'MOVE', destination: 'lantern-market' }, { type: 'MOVE', destination: 'watchtower' },
      { type: 'MOVE', destination: 'whisper-grove' }, { type: 'END_TURN' },
      { type: 'MOVE', destination: 'old-archive' }, { type: 'PLAY_CARD', card_id: 'focus:3' },
      { type: 'MOVE', destination: 'whisper-grove' }, { type: 'END_TURN' },
      { type: 'MOVE', destination: 'lantern-market' }, { type: 'MOVE', destination: 'gatehouse' },
      { type: 'PLAY_CARD', card_id: 'mend:1' },
    ],
    sample: preview(3, 0, 'gatehouse', 5, ['parley:1', 'mend:2'], { watchtower: true, wardKey: true, sealRestored: true }, { ...uneventful, supplyFound: true }, 'won', 'seal_restored', 7, 2),
  },
  {
    id: 'nightfall', title: 'The third night falls', label: '06 · Defeat', eyebrow: 'AN ALTERNATE ENDING',
    story: 'Three nights pass without restoring the ward. The scenario ends and can be restarted in a future live session.',
    actions: [{ type: 'END_TURN' }, { type: 'END_TURN' }, { type: 'END_TURN' }],
    sample: preview(3, 0, 'gatehouse', 4, ['mend:1', 'parley:1', 'mend:2'], pending, uneventful, 'lost', 'third_nightfall'),
  },
]);

export function cardType(instanceId) {
  if (typeof instanceId !== 'string') return null;
  const match = /^([a-z]+):([1-9][0-9]*)$/.exec(instanceId);
  const card = match ? CARDS[match[1]] : undefined;
  return card && Number(match[2]) <= card.copies ? { ...card, id: match[1] } : null;
}

export function regionDistance(sourceId, destinationId) {
  if (!Object.hasOwn(REGIONS, sourceId) || !Object.hasOwn(REGIONS, destinationId)) return Infinity;
  if (sourceId === destinationId) return 0;
  const seen = new Set([sourceId]);
  const queue = [[sourceId, 0]];
  for (const [current, distance] of queue) {
    for (const neighbor of REGIONS[current].adjacent) {
      if (neighbor === destinationId) return distance + 1;
      if (!seen.has(neighbor)) { seen.add(neighbor); queue.push([neighbor, distance + 1]); }
    }
  }
  return Infinity;
}

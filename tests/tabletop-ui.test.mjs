import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { ACTION_POINTS_PER_DAY, CARD_DEFINITIONS, OBJECTIVES as RULE_OBJECTIVES, REGIONS as RULE_REGIONS, STARTING_HEALTH } from '../supabase/functions/_shared/tabletop-content.js';
import { applyTabletopAction, createTabletopState } from '../supabase/functions/_shared/tabletop-rules.js';
import { CARDS, DEMO_STAGES, OBJECTIVES, REGIONS, cardType, regionDistance } from '../src/tabletop/demo-data.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

function replay(actions) {
  let state = createTabletopState();
  for (const action of actions) {
    state = applyTabletopAction(state, { ...action, expected_revision: state.revision }).state;
  }
  const { day, actionPoints, location, health, hand, objectives, events, status, outcome, moves, cardsPlayed } = state;
  return { day, actionPoints, location, health, hand, objectives, events, status, outcome, moves, cardsPlayed };
}

test('the interface content agrees with canonical original server-side rules', () => {
  assert.deepEqual(Object.keys(REGIONS).sort(), Object.keys(RULE_REGIONS).sort());
  for (const [id, region] of Object.entries(REGIONS)) {
    const canonical = RULE_REGIONS[id];
    assert.equal(region.name, canonical.name);
    assert.equal(region.description, canonical.description);
    assert.deepEqual(region.adjacent, canonical.adjacent);
    assert.ok(Number.isInteger(region.x) && Number.isInteger(region.y));
  }
  assert.deepEqual(Object.keys(CARDS).sort(), Object.keys(CARD_DEFINITIONS).sort());
  for (const [id, card] of Object.entries(CARDS)) {
    const canonical = CARD_DEFINITIONS[id];
    for (const key of ['name', 'cost', 'copies', 'effect', 'description']) assert.equal(card[key], canonical[key], `${id}.${key}`);
  }
  assert.deepEqual(OBJECTIVES.map(({ id, name }) => ({ id, name })), RULE_OBJECTIVES);
  assert.equal(replay([]).actionPoints, ACTION_POINTS_PER_DAY);
  assert.equal(replay([]).health, STARTING_HEALTH);
});

test('each public stage is a rule-verified sample rather than an invented browser state', () => {
  assert.equal(DEMO_STAGES.length, 6);
  const uniqueIds = new Set();
  for (const stage of DEMO_STAGES) {
    assert.ok(!uniqueIds.has(stage.id));
    uniqueIds.add(stage.id);
    assert.deepEqual(stage.sample, replay(stage.actions), `${stage.id} must match actual P1 state transitions`);
    assert.ok(Object.hasOwn(REGIONS, stage.sample.location));
    assert.ok(stage.sample.hand.every((instance) => cardType(instance)));
  }
  assert.equal(DEMO_STAGES.at(-2).sample.status, 'won');
  assert.equal(DEMO_STAGES.at(-1).sample.status, 'lost');
  assert.equal(DEMO_STAGES[1].sample.events.guardPending, true);
});

test('map and card inspection affordances reject unknown content', () => {
  assert.equal(regionDistance('gatehouse', 'gatehouse'), 0);
  assert.equal(regionDistance('gatehouse', 'lantern-market'), 1);
  assert.equal(regionDistance('gatehouse', 'old-archive'), 2);
  assert.equal(regionDistance('gatehouse', '__proto__'), Infinity);
  assert.equal(regionDistance('constructor', 'gatehouse'), Infinity);
  assert.equal(cardType('focus:3').name, 'Quiet Geometry');
  assert.equal(cardType('focus:4'), null);
  assert.equal(cardType('__proto__:1'), null);
  assert.equal(cardType('toString:1'), null);
});

test('preview is a standalone noindex route with all six keyboard-inspectable SVG regions', () => {
  const html = read('tabletop/index.html');
  const css = read('tabletop/tabletop.css');
  const controller = read('tabletop/tabletop.js');
  const renderer = read('src/tabletop/render.js');
  assert.match(html, /<html lang="en">/);
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.match(html, /role="status" aria-live="polite"/);
  assert.match(html, /href="#tabletop-map"/);
  assert.match(html, /No actions are submitted, no progress is saved/);
  assert.match(html, /src="\/tabletop\/tabletop\.js"/);
  assert.match(html, /class="region-list"/);
  assert.match(css, /max-width:700px/);
  assert.match(css, /max-width:390px/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(controller, /event\.key === 'Enter' \|\| event\.key === ' '/);
  assert.match(renderer, /\.setAttribute\('aria-pressed'/);
  assert.doesNotMatch(controller + renderer, /\b(fetch|localStorage|sessionStorage|supabase|applyTabletopAction)\s*\(/);
  const mapRegions = [...html.matchAll(/class="map-place" data-region="([a-z-]+)" role="button" tabindex="0"/g)].map((match) => match[1]);
  assert.deepEqual(mapRegions.sort(), Object.keys(REGIONS).sort());
  assert.doesNotMatch(read('index.html'), /href="\/tabletop\/"/, 'production narrative dashboard has no release link');
});

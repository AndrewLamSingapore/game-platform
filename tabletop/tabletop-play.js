/** Shared tabletop gameplay UI: local fixture or isolated staging authority. */
import { DEMO_STAGES, REGIONS, cardType, regionDistance } from '../src/tabletop/demo-data.js';
import { announce, buildPreviewControls, renderSelection, renderStage } from '../src/tabletop/render.js';

const el = (doc, id) => doc.getElementById(id);
const makeButton = (doc, label, className) => {
  const button = doc.createElement('button');
  button.type = 'button'; button.textContent = label; button.className = className;
  return button;
};
const labelError = error => ({
  local_save_invalid: 'The local journal is invalid or incompatible. Clear it explicitly to start again.',
  local_save_unavailable: 'Device storage is unavailable. The action was not committed.',
  local_save_changed: 'Another tab changed the local save. Reload and resume before playing.',
  local_save_missing: 'The local save is missing. Reload to start again.',
  local_save_full: 'The 256-action local journal is full. Clear it explicitly to begin a new adventure.',
  network_uncertain: 'The connection is uncertain. Retry the same saved request ID before taking another action.',
  pending_request_needs_resolution: 'Resolve the pending request before making another move.',
  nonadjacent_move: 'Move only to a connected adjacent region.',
  insufficient_action_points: 'Not enough action points. End the turn to continue.',
  card_not_in_hand: 'That card is no longer in your hand.',
  unknown_card: 'Select a card in your current hand.',
  session_finished: 'This attempt has ended. Restart to try again.',
  ward_key_prerequisite: 'Visit the Watchtower before using Quiet Geometry at the Archive.',
  no_crossing_to_resolve: 'This card is only used at an unresolved sentinel encounter.',
  resolve_crossing_first: 'Resolve the sentinel encounter before moving again.',
  seal_prerequisite: 'Return with the ward key to restore the Gatehouse seal.',
  stale_revision: 'Another request advanced the session. The latest saved state has been loaded.',
  tabletop_stale_revision: 'Another request advanced the session. The latest saved state has been loaded.',
  not_authenticated: 'Your guest session expired. Reload and sign in before retrying the same action.',
  account_changed_reload_required: 'The player account changed. Reload this page.',
  tabletop_schema_unavailable: 'The staging database has not been commissioned; never use production as a substitute.',
})[error?.code] || `Action not committed: ${error?.code || 'service unavailable'}.`;

export async function startTabletopPlay(doc, controller, { mode = 'local', saveOnDevice = false } = {}) {
  if (!['local', 'staging', 'practice'].includes(mode) || !controller) throw new TypeError('Playable controller required');
  const staging = mode === 'staging';
  const practice = mode === 'practice';
  doc.title = practice ? 'The Broken Seal — Free Practice Adventure | Living Worlds' : `Living Worlds — ${staging ? 'Staging' : 'Local'} Tabletop Playtest`;
  el(doc, 'page-title').textContent = practice ? 'The Broken Seal · Practice Adventure' : `The Broken Seal · ${staging ? 'Staging' : 'Local'} Playtest`;
  doc.querySelector('.preview-indicator').textContent = practice ? (saveOnDevice ? 'DEVICE-LOCAL PRACTICE · SAVE ON' : 'FREE PRACTICE · NO SAVE') : staging ? 'PRIVATE STAGING · NOT PUBLIC' : 'LOCAL PLAYTEST · NOT PRODUCTION';
  const practiceLink = doc.querySelector('.practice-link');
  if (practiceLink) practiceLink.hidden = true;
  doc.querySelector('.release-note p').textContent = practice
    ? saveOnDevice ? 'Play the complete original adventure with a device-local action journal. Start or resume after reload. Use one tab only; no account, cloud save or hosted campaign. Clearing browser data removes progress. The journal is limited to 256 actions.' : 'Play the complete original six-region adventure in this browser. Every move and card follows the deterministic Ashen Gate rules, but this is an isolated practice table: no sign-in, network game actions, cloud storage or saved campaign. Refreshing the page resets progress.'
    : staging
    ? 'This unreleased mode uses real guest authentication and staging-only saved games. It must run against a separate commissioned Supabase project. No production data or accounts are involved.'
    : 'This is a localhost-only development game. Actions run through the original server-side rules and are stored in the local server process. No real account, Supabase project, production session or cloud database is involved. Restarting the server resets progress.';
  doc.querySelector('.chapter-nav-title .eyebrow').textContent = 'ADVENTURE COMMANDS';
  doc.querySelector('.chapter-nav-title small').textContent = practice ? (saveOnDevice ? 'Make moves and play cards; only this device stores your practice actions.' : 'Make moves and play cards; nothing is sent or saved.') : 'Every action waits for a committed server response.';
  doc.querySelector('.hand-notice').textContent = practice ? 'Select a card, then choose Play selected card. Practice rules check costs and quest requirements.' : 'Select a card, then choose Play selected card. The rules server validates the request.';
  doc.querySelector('.tabletop-footer p:last-child').textContent = practice
    ? saveOnDevice ? 'Device-local practice only. No cloud sync, trusted competitive record or connection to saved campaigns.' : 'Self-contained practice only. Reloading clears this adventure; it cannot access or change saved Living Worlds campaigns.'
    : staging
    ? 'Staging only. Progress is saved remotely after the server commits it. Not a public release.'
    : 'Local-only gameplay fixture. Not a public release. Browser reload retains the session while this server process runs.';

  const controls = el(doc, 'stageTabs');
  const practiceHint = practice ? doc.createElement('p') : null;
  if (practiceHint) {
    practiceHint.className = 'hand-notice';
    practiceHint.setAttribute('role', 'status');
    practiceHint.setAttribute('aria-live', 'polite');
    practiceHint.id = 'practice-action-guidance';
    doc.querySelector('.preview-actions').after(practiceHint);
  }
  const startButton = makeButton(doc, 'Start adventure', 'gold-button');
  const refreshButton = makeButton(doc, 'Refresh saved state', 'outline-button');
  const retryButton = makeButton(doc, 'Retry pending action', 'outline-button');
  const endButton = makeButton(doc, 'End turn / Nightfall', 'outline-button');
  const restartButton = makeButton(doc, 'Restart after ending', 'outline-button');
  const moveButton = makeButton(doc, 'Move to selected region', 'gold-button');
  const playButton = makeButton(doc, 'Play selected card', 'gold-button');
  controls.replaceChildren(...(practice ? [startButton, endButton, restartButton] : [startButton, refreshButton, retryButton, endButton, restartButton]));
  controls.classList.add('local-controls');
  doc.querySelector('.preview-actions').replaceChildren(moveButton);
  doc.querySelector('.hand-panel').append(playButton);
  playButton.classList.add('local-play-card');

  let selectedRegion = controller.state?.location || 'gatehouse';
  let selectedCard = null;
  let pendingUI = false;
  const state = () => controller?.state;
  const currentStage = () => state() ? {
    sample: state(), title: `Attempt ${state().attempt} · Revision ${state().revision}`,
    story: `${practice ? 'Latest practice action' : 'Last committed action'}: ${state().history.at(-1)?.type || 'START'} · ${state().history.at(-1)?.detail || 'The Ashen Gate'}.`,
  } : DEMO_STAGES[0];

  function render() {
    const current = state();
    if (current) {
      renderStage(doc, currentStage(), 0, selectCard);
      renderSelection(doc, currentStage(), selectedRegion, selectedCard, { live: true, practice });
    }
    const actionable = !!current && current.status === 'active' && !pendingUI && !controller.pending();
    startButton.disabled = !!current || pendingUI;
    refreshButton.disabled = !controller?.sessionId || pendingUI;
    retryButton.disabled = !controller?.pending() || pendingUI;
    endButton.disabled = !actionable;
    restartButton.disabled = !current || current.status === 'active' || pendingUI || !!controller.pending();
    moveButton.disabled = !actionable || selectedRegion === current.location ||
      regionDistance(current.location, selectedRegion) !== 1 || current.actionPoints < 1 || current.events.guardPending;
    const selectedType = selectedCard ? cardType(selectedCard) : null;
    playButton.disabled = !actionable || !selectedType || !current.hand.includes(selectedCard) ||
      current.actionPoints < selectedType.cost;
    if (practiceHint && typeof controller.inspect === 'function') {
      const action = selectedCard ? { type: 'PLAY_CARD', card_id: selectedCard } : { type: 'MOVE', destination: selectedRegion };
      const chosen = selectedCard || (current && selectedRegion !== current.location);
      if (!current) practiceHint.textContent = 'Start practice to inspect available moves and cards.';
      else if (current.status !== 'active') practiceHint.textContent = 'This attempt has ended. Restart to try again.';
      else if (!chosen) practiceHint.textContent = 'Select a neighboring region or a card to check the rules before committing.';
      else {
        const result = controller.inspect(action);
        practiceHint.textContent = result.allowed ? `Action available · ${result.actionPointsAfter} action points remaining after this move or card.` : labelError(result);
        if (result.allowed && result.consequence) {
          const effect = result.consequence;
          const details = [];
          if (effect.healthDelta) details.push('Health change: ' + (effect.healthDelta > 0 ? '+' : '') + effect.healthDelta);
          if (effect.newlyAchievedObjectives.length) details.push('New objectives: ' + effect.newlyAchievedObjectives.join(', '));
          if (effect.guardPending) details.push('Sentinel encounter remains unresolved');
          if (effect.statusAfter !== 'active') details.push('Attempt would end: ' + effect.statusAfter);
          if (details.length) practiceHint.textContent += ' · ' + details.join(' · ') + '. Preview only.';
        }
        if (!result.allowed) { if (selectedCard) playButton.disabled = true; else moveButton.disabled = true; }
      }
      moveButton.setAttribute('aria-describedby', practiceHint.id);
      playButton.setAttribute('aria-describedby', practiceHint.id);
    }
    startButton.textContent = current ? practice ? 'Practice underway' : 'Session started' : practice ? (saveOnDevice ? 'Start / resume locally' : 'Start practice') : 'Start adventure';
  }

  function selectRegion(regionId) {
    if (!Object.hasOwn(REGIONS, regionId)) return;
    selectedRegion = regionId; selectedCard = null;
    render();
    announce(doc, `Selected ${REGIONS[regionId].name}. ${practice ? 'Choose Move to apply the practice rules.' : 'Choose Move to request a server-validated transition.'}`);
  }

  function selectCard(cardId) {
    if (!state()?.hand.includes(cardId)) return;
    selectedCard = cardId;
    render();
    announce(doc, `Selected ${cardType(cardId).name}. ${practice ? 'Choose Play selected card to apply the practice rules.' : 'Choose Play selected card to submit it.'}`);
  }

  buildPreviewControls(doc, () => {}, selectRegion);
  controls.replaceChildren(...(practice ? [startButton, endButton, restartButton] : [startButton, refreshButton, retryButton, endButton, restartButton]));
  for (const place of doc.querySelectorAll('.map-place')) {
    place.addEventListener('click', () => selectRegion(place.dataset.region));
    place.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectRegion(place.dataset.region); }
    });
  }

  async function run(task, successMessage) {
    if (pendingUI) return;
    pendingUI = true;
    render(); announce(doc, practice ? 'Applying the original practice rules…' : 'Waiting for the rules server to confirm the action…');
    try {
      const response = await task();
      if (response?.state) {
        selectedRegion = response.state.location;
        selectedCard = null;
      }
      announce(doc, `${successMessage} · ${practice ? 'Practice step' : 'Saved revision'} ${response.revision}.`);
    } catch (error) { announce(doc, labelError(error)); }
    finally { pendingUI = false; render(); }
  }

  startButton.addEventListener('click', () => run(() => controller.start(), practice ? 'Practice adventure started' : 'Adventure started'));
  refreshButton.addEventListener('click', () => run(() => controller.refresh(), 'Saved state loaded'));
  retryButton.addEventListener('click', () => run(() => controller.resolvePending(), 'Original request resolved'));
  endButton.addEventListener('click', () => run(() => controller.act({ type: 'END_TURN' }), 'Turn ended'));
  restartButton.addEventListener('click', () => run(() => controller.act({ type: 'RESTART' }), 'New attempt started'));
  moveButton.addEventListener('click', () => run(() => controller.act({ type: 'MOVE', destination: selectedRegion }), 'Move committed'));
  playButton.addEventListener('click', () => run(() => controller.act({ type: 'PLAY_CARD', card_id: selectedCard }), 'Card played'));

  if (controller.sessionId && !controller.state) await run(() => controller.refresh(), 'Recovered saved session');
  else {
    render(); announce(doc, controller.state ? 'Saved adventure ready.' : staging
      ? 'Staging ready. Start adventure to create or resume your private test campaign.'
      : practice ? (saveOnDevice ? 'Device-local table ready. Choose Start / resume locally.' : 'Practice table ready. Start your adventure. Reloading clears progress.')
      : 'Local playtest ready. Start adventure to create a fixture session.');
  }
}

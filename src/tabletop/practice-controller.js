/**
 * Public, disposable practice table. This is NOT a gameplay authority:
 * no identity, network, browser storage, database or persistent session.
 * Hosted/saved tabletop actions must continue through the gated P3 service.
 */
import { applyTabletopAction, createTabletopState } from '../../supabase/functions/_shared/tabletop-rules.js';

export function createPracticeController() {
  let snapshot = null;
  let sessionId = null;
  const reply = event => ({ session_id: sessionId, revision: snapshot.revision, state: structuredClone(snapshot), event: structuredClone(event) });

  return {
    start() {
      if (snapshot) return Promise.resolve(reply(snapshot.history.at(-1)));
      snapshot = createTabletopState();
      sessionId = 'disposable-browser-practice';
      return Promise.resolve(reply(snapshot.history[0]));
    },
    refresh() {
      if (!snapshot) return Promise.reject(Object.assign(new Error('practice_not_started'), { code: 'practice_not_started' }));
      return Promise.resolve(reply(snapshot.history.at(-1)));
    },
    act(action) {
      if (!snapshot) return Promise.reject(Object.assign(new Error('practice_not_started'), { code: 'practice_not_started' }));
      try {
        const result = applyTabletopAction(snapshot, { ...action, expected_revision: snapshot.revision });
        snapshot = result.state;
        return Promise.resolve(reply(result.event));
      } catch (error) {
        return Promise.reject(error);
      }
    },
    /** Non-mutating preview of one action; the exact same rule engine adjudicates actual play. */
    inspect(action) {
      if (!snapshot) return { allowed: false, code: 'practice_not_started' };
      try {
        const result = applyTabletopAction(snapshot, { ...action, expected_revision: snapshot.revision });
        return {
          allowed: true, actionPointsAfter: result.state.actionPoints, dayAfter: result.state.day,
          consequence: {
            healthDelta: result.state.health - snapshot.health,
            newlyAchievedObjectives: Object.keys(result.state.objectives).filter(key => result.state.objectives[key] && !snapshot.objectives[key]),
            guardPending: result.state.events.guardPending,
            statusAfter: result.state.status,
            outcomeAfter: result.state.outcome
          }
        };
      } catch (error) { return { allowed: false, code: error?.code || 'invalid_action' }; }
    },
    pending: () => null,
    resolvePending: () => Promise.reject(Object.assign(new Error('no_pending_request'), { code: 'no_pending_request' })),
    get state() { return snapshot ? structuredClone(snapshot) : null; },
    get sessionId() { return sessionId; },
  };
}

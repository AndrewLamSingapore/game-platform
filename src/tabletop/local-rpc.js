/**
 * Disposable single-process P4 test adapter. This emulates the P3 RPC contract,
 * but IS NOT Postgres, Supabase Auth, durable storage, or a deployable backend.
 * It is intentionally not imported into any production Edge Function.
 */
import { randomUUID } from 'node:crypto';

export const LOCAL_ACTOR_ID = '10000000-0000-4000-8000-000000000001';
export const LOCAL_CAMPAIGN_ID = '20000000-0000-4000-8000-000000000001';

export function createLocalTabletopRpc() {
  const sessions = new Map();
  const receipts = new Map();
  const events = new Map();
  const copy = value => structuredClone(value);
  const key = (sid, rid) => `${sid}/${rid}`;
  const denied = code => ({ data: null, error: { message: code } });

  async function rpc(name, args) {
    if (args.p_actor_id !== LOCAL_ACTOR_ID) return denied('tabletop_forbidden');
    if (name === 'tabletop_start_session') {
      if (args.p_campaign_id !== LOCAL_CAMPAIGN_ID) return denied('tabletop_forbidden');
      for (const [id, row] of sessions) {
        if (row.startRequestId === args.p_request_id) return { data: copy(receipts.get(key(id, args.p_request_id))), error: null };
        if (row.state.status === 'active') return denied('tabletop_active_session_exists');
      }
      const id = randomUUID();
      const state = copy(args.p_initial_state);
      const result = { session_id: id, revision: 0, state: copy(state), event: copy(state.history[0]) };
      sessions.set(id, { state, startRequestId: args.p_request_id });
      receipts.set(key(id, args.p_request_id), copy(result));
      events.set(id, [copy(result.event)]);
      return { data: copy(result), error: null };
    }

    const row = sessions.get(args.p_session_id);
    if (!row) return denied('tabletop_not_found');
    if (name === 'tabletop_session_read') {
      const previous = args.p_request_id && receipts.get(key(args.p_session_id, args.p_request_id));
      return { data: previous ? { receipt: copy(previous) } : {
        session_id: args.p_session_id, revision: row.state.revision, state: copy(row.state),
      }, error: null };
    }
    if (name === 'tabletop_commit_action') {
      const previous = receipts.get(key(args.p_session_id, args.p_request_id));
      if (previous) return { data: copy(previous), error: null };
      if (row.state.revision !== args.p_expected_revision) return denied('tabletop_stale_revision');
      const next = copy(args.p_next_state);
      if (next.revision !== row.state.revision + 1 || next.history.at(-1)?.type !== args.p_action_type) {
        return denied('tabletop_invalid_state');
      }
      const result = { session_id: args.p_session_id, revision: next.revision, state: copy(next), event: copy(next.history.at(-1)) };
      row.state = next;
      events.get(args.p_session_id).push(copy(result.event));
      receipts.set(key(args.p_session_id, args.p_request_id), copy(result));
      return { data: copy(result), error: null };
    }
    return denied('tabletop_backend_unavailable');
  }

  return {
    rpc,
    statistics() { return { sessions: sessions.size, events: [...events.values()].reduce((sum, list) => sum + list.length, 0), receipts: receipts.size }; },
  };
}

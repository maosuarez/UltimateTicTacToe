// Faked Supabase answers for check-layout.mjs, with long names on purpose.
const UID = '00000000-0000-4000-8000-0000000000a1';
export const FRIEND_ID = '00000000-0000-4000-8000-0000000000f0';
export const MATCH_ID = '00000000-0000-4000-8000-00000000c001';
const AT = '2026-05-01T12:00:00Z';
const id = (kind, n) => `00000000-0000-4000-8000-00000000${kind}${String(n).padStart(2, '0')}`;
const NAMES = ['Maximiliano_Fernandez', 'ana', 'TheUltimateChampion', 'player_four', 'christopher_wellington', 'leo', 'magdalena.rodriguez', 'z'];

const profile = (uid, username, rating) => ({
  id: uid, username, display_name: username, rating, avatar_url: null, country_code: 'CO',
  bio: 'I play ultimate tic-tac-toe every evening after work.', created_at: AT, updated_at: AT,
});
const stats = (uid) => ({
  user_id: uid, total_matches: 128, wins: 70, losses: 50, draws: 8, win_streak: 3, best_win_streak: 11,
  total_moves: 5120, average_move_time_ms: 4200, last_match_at: AT, updated_at: AT,
});
const me = profile(UID, 'Maosuper_LongUsername', 1432);
const others = NAMES.map((name, i) => profile(i === 0 ? FRIEND_ID : id('f0', i), name, 1900 - i * 60));
const matches = Array.from({ length: 6 }, (_, i) => ({
  id: i === 0 ? MATCH_ID : id('c0', i + 1), mode: i % 2 ? 'local' : 'online', player_x_id: UID, player_o_id: others[i].id,
  player_x_name: me.username, player_o_name: others[i].username, result: ['x_wins', 'o_wins', 'draw'][i % 3],
  total_moves: 42, duration_seconds: 754, rating_change_x: 8, rating_change_o: -8, is_rated: i % 2 === 0, started_at: AT, ended_at: AT, created_at: AT,
}));
// X and O alternate along a legal line: each move sends the next player to the board of its cell.
const LINE = [[4, 4], [4, 0], [0, 4], [4, 8], [8, 4], [4, 2], [2, 4], [4, 6], [6, 4]];
const moves = LINE.map(([sb, cell], i) => ({
  id: i + 1, match_id: MATCH_ID, move_number: i + 1, player: i % 2 ? 'o' : 'x',
  macro_row: Math.floor(sb / 3), macro_col: sb % 3, micro_row: Math.floor(cell / 3), micro_col: cell % 3, timestamp_ms: i * 3000,
}));
const friendship = (n, status, from, to) => ({ id: id('d0', n), requester_id: from.id, addressee_id: to.id, status, created_at: AT, updated_at: AT, requester: from, addressee: to });
const achievements = ['progression', 'skill', 'streak', 'rating', 'social', 'ai'].flatMap((category, c) => [0, 1, 2].map((n) => ({
  id: `${category}-${n}`, emoji: '🏆', name: 'Unstoppable Grandmaster', description: 'Win ten matches in a row without losing a single board.', category, is_hidden: c === 5,
})));

const tables = {
  profiles: (q) => (q.get('select')?.includes('user_stats')
    ? [...others.slice(0, 5), me, ...others.slice(5)].map((p) => ({ ...p, user_stats: stats(p.id) }))
    : [me, ...others].filter((p) => !q.get('id')?.startsWith('eq.') || q.get('id') === `eq.${p.id}`)),
  user_stats: (q) => [stats(q.get('user_id')?.slice(3) ?? UID)],
  matches: (q) => (q.get('id') ? matches.filter((m) => q.get('id') === `eq.${m.id}`) : matches),
  match_moves: () => moves,
  friendships: (q) => (q.get('status') === 'eq.pending' && q.has('requester_id')
    ? [friendship(10, 'pending', me, others[5])]
    : q.get('status') === 'eq.pending'
    ? [friendship(8, 'pending', others[4], me), friendship(9, 'pending', others[6], me)]
    : others.slice(0, 5).map((p, i) => friendship(i + 1, 'accepted', me, p))),
  rooms: () => others.slice(0, 4).map((p, i) => ({
    id: id('e0', i), code: `ABC12${i}`, host_name: p.username, host_elo: p.rating, time_control: 'rapid', base_seconds: 600, increment_seconds: 5,
    status: 'waiting', is_public: true, created_at: AT,
  })),
  achievements: () => achievements,
  user_achievements: () => achievements.slice(0, 5).map((a) => ({ user_id: UID, achievement_id: a.id, unlocked_at: AT })),
};

const user = {
  id: UID, aud: 'authenticated', role: 'authenticated', email: 'a.rather.long.address@example-mail.com', email_confirmed_at: AT,
  is_anonymous: false, app_metadata: { provider: 'email' }, user_metadata: {}, identities: [], created_at: AT,
};
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json' };

export async function handleSupabase(route) {
  const request = route.request();
  const url = new URL(request.url());
  const send = (body, status = 200) => route.fulfill({ status, headers, body: body === undefined ? '' : JSON.stringify(body) });
  if (request.method() === 'OPTIONS') return send(undefined, 204);
  if (url.pathname.startsWith('/realtime/')) return route.abort();
  if (url.pathname.startsWith('/auth/v1/')) {
    if (url.pathname.endsWith('/user')) return send(user);
    if (url.pathname.endsWith('/logout')) return send(undefined, 204);
    const expires_at = Math.floor(Date.now() / 1000) + 36000;
    return send({
      access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: UID, exp: expires_at, role: 'authenticated' })}.x`,
      refresh_token: 'r', token_type: 'bearer', expires_in: 36000, expires_at, user,
    });
  }
  if (url.pathname.includes('/rpc/')) return send(null);
  const rows = tables[url.pathname.split('/').pop()]?.(url.searchParams) ?? [];
  if (!(request.headers().accept ?? '').includes('vnd.pgrst.object')) return send(rows);
  return rows.length ? send(rows[0]) : send({ code: 'PGRST116', message: 'no rows' }, 406);
}

/** A broker that accepts everything, so that a room stays open waiting for an opponent. */
export async function fakeBroker(context) {
  // No signing key: the client falls back to the shared login below.
  await context.route('**/api/mqtt-token', (r) => r.fulfill({ status: 503, json: { error: 'signing_key_not_configured' } }));
  await context.route('**/api/mqtt-config', (r) => r.fulfill({ json: { host: 'broker.test', wsPort: '443', wsPath: '/mqtt', username: 'u', password: 'p' } }));
  await context.routeWebSocket('wss://broker.test/**', (ws) => ws.onMessage((message) => {
    const packet = Buffer.from(message);
    const type = packet[0] >> 4;
    if (type === 1) ws.send(Buffer.from([0x20, 2, 0, 0])); // CONNECT
    if (type === 8) ws.send(Buffer.from([0x90, 3, packet[2], packet[3], 1])); // SUBSCRIBE
    if (type === 12) ws.send(Buffer.from([0xd0, 0])); // PINGREQ
    if (type === 3) { // PUBLISH, QoS 1
      const header = packet[1] & 0x80 ? 3 : 2;
      const id = header + 2 + packet.readUInt16BE(header);
      ws.send(Buffer.from([0x40, 2, packet[id], packet[id + 1]]));
    }
  }));
}

import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
const from = vi.fn();
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ rpc, from }) }));
vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost:54321');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');

const { supabaseService } = await import('@/services/supabase.service');
const svc = supabaseService.onlineTournaments;

const T = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const tournamentRow = {
  id: T, title: 'Cup', host_id: 'u1', max_participants: 4, is_public: true, games_per_pairing: 12,
  absence_timeout_minutes: 3, status: 'registering',
  champion_participant_id: null, created_at: '2026-09-22T10:00:00Z', started_at: null, completed_at: null,
};
const participantRow = {
  participant_id: 'p1', tournament_id: T, user_id: 'u1', model_hash: 'a'.repeat(64), model_name: 'Alpha',
  signed_by: { user_id: 'u1', display_name: 'Ann' }, wins: 0, losses: 0, draws: 0, registered_at: '2026-09-22T10:00:01Z',
};

/** A chainable, awaitable PostgREST query builder stub resolving with `result`. */
function query(result: { data: unknown; error: unknown }) {
  const q: Record<string, unknown> = {};
  for (const m of ['select', 'order', 'limit', 'in', 'eq']) q[m] = vi.fn(() => q);
  q.single = vi.fn(() => Promise.resolve(result));
  q.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) => Promise.resolve(result).then(resolve, reject);
  return q;
}

beforeEach(() => {
  rpc.mockReset();
  from.mockReset();
});

describe('supabaseService.onlineTournaments', () => {
  it('create sends the RPC args and maps tournament + host entry', async () => {
    rpc.mockResolvedValue({ data: { tournament: tournamentRow, participant: participantRow }, error: null });

    const result = await svc.create({
      title: 'Cup', maxParticipants: 4, isPublic: true, modelHash: 'a'.repeat(64), gamesPerPairing: 12, absenceTimeoutMinutes: 3,
    });

    expect(rpc).toHaveBeenCalledWith('create_online_tournament', {
      p_title: 'Cup', p_max_participants: 4, p_is_public: true, p_model_hash: 'a'.repeat(64),
      p_games_per_pairing: 12, p_absence_timeout_minutes: 3,
    });
    expect(result.tournament).toMatchObject({
      id: T, hostId: 'u1', status: 'registering', participantCount: 1, entrantUserIds: ['u1'],
      gamesPerPairing: 12, absenceTimeoutMinutes: 3,
    });
    expect(result.participant).toMatchObject({ participantId: 'p1', signedBy: { user_id: 'u1', display_name: 'Ann' } });
  });

  it('create without an entry reports zero participants', async () => {
    rpc.mockResolvedValue({ data: { tournament: tournamentRow, participant: null }, error: null });
    const result = await svc.create({
      title: 'Cup', maxParticipants: 4, isPublic: true, modelHash: null, gamesPerPairing: 10, absenceTimeoutMinutes: 5,
    });
    expect(result).toMatchObject({ participant: null, tournament: { participantCount: 0 } });
  });

  it('join maps the signed participant entry', async () => {
    rpc.mockResolvedValue({ data: participantRow, error: null });
    const p = await svc.join(T, 'a'.repeat(64));
    expect(rpc).toHaveBeenCalledWith('join_online_tournament', { p_tournament_id: T, p_model_hash: 'a'.repeat(64) });
    expect(p.modelHash).toBe('a'.repeat(64));
  });

  it.each(['DUPLICATE_PARTICIPANT', 'MODEL_NOT_OWNED', 'UNREGISTERED_MODEL', 'TOURNAMENT_FULL'])(
    'join rejects with the RPC code %s as message',
    async (code) => {
      rpc.mockResolvedValue({ data: null, error: { code: 'P0001', message: code, details: null, hint: null } });
      await expect(svc.join(T, 'a'.repeat(64))).rejects.toEqual({ code: 'P0001', message: code, details: null, hint: null });
    },
  );

  const proof = { seed: 7, budgetVersion: 1, movesHash: 'h' };

  it('reportMatch sends every field and maps the result', async () => {
    rpc.mockResolvedValue({ data: { match_id: 'm1', duplicate: false, completed: true, champion_participant_id: 'p1' }, error: null });
    const moveLog = [{ sb: 4, cell: 4 }];

    const result = await svc.reportMatch({
      tournamentId: T, playerXId: 'p1', playerOId: 'p2', gameIndex: 4, modelXHash: 'a'.repeat(64), modelOHash: 'b'.repeat(64),
      winner: 'X', moveLog, ...proof, timedOut: false,
    });

    expect(rpc).toHaveBeenCalledWith('report_tournament_match', {
      p_tournament_id: T, p_player_x_id: 'p1', p_player_o_id: 'p2', p_game_index: 4, p_model_x_hash: 'a'.repeat(64),
      p_model_o_hash: 'b'.repeat(64), p_winner: 'X', p_move_log: moveLog,
      p_seed: 7, p_budget_version: 1, p_moves_hash: 'h', p_timed_out: false,
    });
    expect(result).toEqual({ matchId: 'm1', duplicate: false, completed: true, championParticipantId: 'p1' });
  });

  it('rejects an unexpected RPC payload with INVALID_RESPONSE', async () => {
    rpc.mockResolvedValue({ data: { match_id: 1 }, error: null });
    await expect(
      svc.reportMatch({ tournamentId: T, playerXId: 'p1', playerOId: 'p2', gameIndex: 0, modelXHash: '', modelOHash: '', winner: 'X', moveLog: [], ...proof, timedOut: false }),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('list reads the embedded entrants (count + who entered)', async () => {
    const q = query({ data: [{ ...tournamentRow, tournament_participants: [{ user_id: 'u1' }, { user_id: 'u2' }, { user_id: 'u3' }] }], error: null });
    from.mockReturnValue(q);

    const list = await svc.list(['registering']);

    expect(from).toHaveBeenCalledWith('online_tournaments');
    expect(q.in).toHaveBeenCalledWith('status', ['registering']);
    expect(list).toEqual([expect.objectContaining({ id: T, participantCount: 3, entrantUserIds: ['u1', 'u2', 'u3'] })]);
  });

  it('listCommunityModels attaches creator display names', async () => {
    const models = query({
      data: [{ model_hash: 'c'.repeat(64), name: 'Gamma', creator_user_id: 'u3', registered_at: '2026-09-20T00:00:00Z', status: 'active', retired_reason: null }],
      error: null,
    });
    const profiles = query({ data: [{ id: 'u3', display_name: 'Cleo' }], error: null });
    from.mockImplementation((table: string) => (table === 'ai_models' ? models : profiles));

    const list = await svc.listCommunityModels();

    // Retired models stay registered but are not offered for play.
    expect(models.eq).toHaveBeenCalledWith('status', 'active');
    expect(profiles.in).toHaveBeenCalledWith('id', ['u3']);
    expect(list).toEqual([
      { modelHash: 'c'.repeat(64), name: 'Gamma', creatorUserId: 'u3', creatorName: 'Cleo', registeredAt: '2026-09-20T00:00:00Z', status: 'active', retiredReason: null },
    ]);
  });

  it('listMatches maps the game index of every recorded game', async () => {
    from.mockReturnValue(query({
      data: [{
        match_id: 'm1', tournament_id: T, player_x_id: 'p2', player_o_id: 'p1', game_index: 3, winner: 'draw',
        move_count: 1, move_log: [{ sb: 4, cell: 4 }], reported_by: 'u1', created_at: '2026-09-22T10:05:00Z',
        seed: 7, budget_version: 1, moves_hash: 'h', verification_status: 'disputed', verified_by: 'u2', verified_at: '2026-09-22T10:06:00Z',
      }],
      error: null,
    }));
    await expect(svc.listMatches(T)).resolves.toEqual([
      expect.objectContaining({ matchId: 'm1', playerXId: 'p2', playerOId: 'p1', gameIndex: 3, reportedBy: 'u1', seed: 7, verificationStatus: 'disputed', verifiedBy: 'u2' }),
    ]);
  });

  it('submitVerification sends the replay and returns the resulting status', async () => {
    rpc.mockResolvedValue({ data: { match_id: 'm1', verification_status: 'verified' }, error: null });
    await expect(svc.submitVerification({ matchId: 'm1', winner: 'X', moveLog: [{ sb: 4, cell: 4 }], budgetVersion: 1 })).resolves.toBe('verified');
    expect(rpc).toHaveBeenCalledWith('submit_game_verification', {
      p_match_id: 'm1', p_winner: 'X', p_move_log: [{ sb: 4, cell: 4 }], p_budget_version: 1,
    });
  });

  it('rejects a tournament row without series settings', async () => {
    const { games_per_pairing: _omitted, ...legacyRow } = tournamentRow;
    from.mockReturnValue(query({ data: { ...legacyRow, tournament_participants: [] }, error: null }));
    await expect(svc.get(T)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('getModel returns the exact registered IR bytes', async () => {
    from.mockReturnValue(query({
      data: { model_hash: 'c'.repeat(64), name: 'Gamma', creator_user_id: 'u3', registered_at: 'x', status: 'retired', retired_reason: 'uses removed block minimax', ir_json: '{"name":"Gamma"}' },
      error: null,
    }));
    await expect(svc.getModel('c'.repeat(64))).resolves.toMatchObject({ irJson: '{"name":"Gamma"}', creatorName: null, status: 'retired', retiredReason: 'uses removed block minimax' });
  });
});

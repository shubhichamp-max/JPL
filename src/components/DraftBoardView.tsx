import React, { useMemo, useState } from 'react';
import { Undo2, Shuffle, Search, CheckCircle2 } from 'lucide-react';
import {
  ROLE_LABELS,
  type League,
  type Player,
  type PlayerRole,
  type Team,
} from '../types/cricket';
import { getDraftTurn } from '../utils/scoring';

interface DraftBoardViewProps {
  league: League;
  teams: Team[];
  players: Player[];
  isCommissioner: boolean;
  onMakePick: (team: Team, player: Player) => Promise<void>;
  onUndoLastPick: (player: Player, team: Team) => Promise<void>;
  onUpdateDraftType: (draftType: 'snake' | 'linear', orderTeamIds?: string[]) => Promise<void>;
}

export const DraftBoardView: React.FC<DraftBoardViewProps> = ({
  league,
  teams,
  players,
  isCommissioner,
  onMakePick,
  onUndoLastPick,
  onUpdateDraftType,
}) => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | PlayerRole>('ALL');
  const [busy, setBusy] = useState(false);

  const effectiveDraft = useMemo(() => {
    const order =
      league.draftState.orderTeamIds.length > 0
        ? league.draftState.orderTeamIds.filter((id) => teams.some((t) => t.id === id))
        : teams.map((t) => t.id);
    return {
      ...league.draftState,
      orderTeamIds: order.length > 0 ? order : teams.map((t) => t.id),
    };
  }, [league.draftState, teams]);

  const teamById = useMemo(() => {
    const map: Record<string, Team> = {};
    teams.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [teams]);

  const turn = getDraftTurn(effectiveDraft, effectiveDraft.currentPick);
  const onClockTeam = turn ? teamById[turn.teamId] || null : null;

  const pickedPlayers = useMemo(
    () =>
      players
        .filter((p) => p.auctionStatus === 'sold' && p.draftPickNumber > 0)
        .sort((a, b) => a.draftPickNumber - b.draftPickNumber),
    [players]
  );

  const availablePlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players
      .filter((p) => p.auctionStatus !== 'sold')
      .filter((p) => (roleFilter === 'ALL' ? true : p.role === roleFilter))
      .filter((p) =>
        q ? p.name.toLowerCase().includes(q) || p.realTeam.toLowerCase().includes(q) : true
      )
      .sort((a, b) => a.setOrder - b.setOrder || a.name.localeCompare(b.name));
  }, [players, search, roleFilter]);

  const lastPick = pickedPlayers[pickedPlayers.length - 1] || null;
  const lastPickTeam = lastPick ? teamById[lastPick.soldToTeamId] || null : null;

  const handleDraft = async (player: Player) => {
    if (!onClockTeam) return;
    setBusy(true);
    try {
      await onMakePick(onClockTeam, player);
    } finally {
      setBusy(false);
    }
  };

  const handleShuffle = async () => {
    const ids = [...effectiveDraft.orderTeamIds];
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    await onUpdateDraftType(effectiveDraft.draftType, ids);
  };

  const rounds = Array.from({ length: Math.min(effectiveDraft.totalRounds, 12) }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#4D5953] mb-1">
            {effectiveDraft.draftType === 'snake' ? 'Snake Draft' : 'Linear Draft'} ·{' '}
            {pickedPlayers.length} Picks Made · {availablePlayers.length} Available
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111A16] leading-tight">
            {league.tournamentPreset} Draft Room
          </h1>
        </div>

        {isCommissioner && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#EBF0EC] rounded-lg">
              {(['snake', 'linear'] as const).map((dt) => (
                <button
                  key={dt}
                  type="button"
                  onClick={() => onUpdateDraftType(dt, effectiveDraft.orderTeamIds)}
                  className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                    effectiveDraft.draftType === dt ? 'bg-white text-[#111A16]' : 'text-[#4D5953]'
                  }`}
                >
                  {dt}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={effectiveDraft.currentPick > 0}
              onClick={handleShuffle}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111A16] bg-[#EBF0EC] hover:bg-[#DFE4DE] rounded-lg disabled:opacity-40 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle Order
            </button>
            {lastPick && lastPickTeam && (
              <button
                type="button"
                onClick={() => onUndoLastPick(lastPick, lastPickTeam)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#B43E32] bg-[#B43E32]/10 hover:bg-[#B43E32]/15 rounded-lg cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo Pick #{lastPick.draftPickNumber}
              </button>
            )}
          </div>
        )}
      </div>

      {/* On The Clock Banner */}
      <section className="bg-[#111A16] text-white rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {turn && onClockTeam ? (
          <>
            <div>
              <p className="text-xs text-[#7BE0B2] font-mono mb-1">
                Round {turn.round} · Pick #{effectiveDraft.currentPick + 1} · On the Clock
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold leading-none">
                {onClockTeam.name}
              </h2>
              <p className="text-xs text-[#B7C4BE] mt-1">
                Manager: {onClockTeam.managerName}
              </p>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto">
              {[1, 2, 3].map((offset) => {
                const next = getDraftTurn(effectiveDraft, effectiveDraft.currentPick + offset);
                const nextTeam = next ? teamById[next.teamId] : null;
                if (!next || !nextTeam) return null;
                return (
                  <div
                    key={offset}
                    className="px-3 py-2 bg-white/8 border border-white/12 rounded-lg text-xs shrink-0"
                  >
                    <div className="text-[10px] text-[#A3B3AC] font-mono">
                      R{next.round} · #{effectiveDraft.currentPick + offset + 1}
                    </div>
                    <div className="font-medium text-white">{nextTeam.shortCode}</div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2 text-[#7BE0B2] text-sm font-semibold">
            <CheckCircle2 className="w-5 h-5" />
            Draft Completed! Head to Teams to pick Captains & Vice-Captains.
          </div>
        )}
      </section>

      {/* Main Split: Draft Board Matrix + Available Pool */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-[#DFE4DE] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DFE4DE]">
            <h2 className="text-sm font-semibold text-[#111A16]">Draft Board Matrix</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F6F7F5] border-b border-[#DFE4DE] text-[#4D5953]">
                  <th className="py-2 px-3 font-mono w-10">Rd</th>
                  {effectiveDraft.orderTeamIds.map((tid) => (
                    <th key={tid} className="py-2 px-2.5 font-semibold text-[#111A16] whitespace-nowrap">
                      {teamById[tid]?.shortCode || tid}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBF0EC]">
                {rounds.map((r) => (
                  <tr key={r}>
                    <td className="py-2 px-3 font-mono text-[#6E7B74]">{r}</td>
                    {effectiveDraft.orderTeamIds.map((tid) => {
                      const n = effectiveDraft.orderTeamIds.length;
                      const teamIndexInOrder = effectiveDraft.orderTeamIds.indexOf(tid);
                      const isRev = effectiveDraft.draftType === 'snake' && r % 2 === 0;
                      const slotIdx = isRev ? n - 1 - teamIndexInOrder : teamIndexInOrder;
                      const pickNum = (r - 1) * n + slotIdx + 1;
                      const picked = pickedPlayers.find((p) => p.draftPickNumber === pickNum);
                      const isCurrent = pickNum === effectiveDraft.currentPick + 1;

                      return (
                        <td
                          key={tid}
                          className={`py-2 px-2.5 border-l border-[#EBF0EC] min-w-[110px] ${
                            isCurrent ? 'bg-[#0F6A46]/10' : ''
                          }`}
                        >
                          {picked ? (
                            <div>
                              <div className="font-medium text-[#111A16] truncate max-w-[120px]">
                                {picked.name}
                              </div>
                              <div className="text-[10px] text-[#6E7B74]">
                                {picked.role} · {picked.realTeam}
                              </div>
                            </div>
                          ) : (
                            <span className="font-mono text-[10px] text-[#A0AAA4]">
                              #{pickNum}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="lg:col-span-5 bg-white border border-[#DFE4DE] rounded-xl overflow-hidden flex flex-col max-h-[600px]">
          <div className="p-4 border-b border-[#DFE4DE] flex gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#6E7B74] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search available players..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-[#C7CFC6] rounded-lg"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'ALL' | PlayerRole)}
              className="px-2 py-1.5 text-xs border border-[#C7CFC6] rounded-lg bg-white"
            >
              <option value="ALL">All</option>
              <option value="BAT">BAT</option>
              <option value="AR">AR</option>
              <option value="WK">WK</option>
              <option value="BOWL">BOWL</option>
            </select>
          </div>
          <div className="divide-y divide-[#EBF0EC] overflow-y-auto flex-1">
            {availablePlayers.map((pl) => (
              <div
                key={pl.id}
                className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-[#F6F7F5]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#111A16] truncate">{pl.name}</div>
                  <div className="text-[11px] text-[#6E7B74]">
                    {ROLE_LABELS[pl.role]} · {pl.realTeam} · {pl.country}
                    {pl.isOverseas ? ' · OS' : ''}
                  </div>
                </div>
                {onClockTeam && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDraft(pl)}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-md whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                  >
                    Draft
                  </button>
                )}
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
};

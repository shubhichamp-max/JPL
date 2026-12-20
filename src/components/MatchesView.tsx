import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Save, Trash2, CheckCircle2, Calendar } from 'lucide-react';
import type { League, Match, MatchPerformance, Player, Team } from '../types/cricket';
import { calculatePerformancePoints, formatPoints, getPlayerOwners } from '../utils/scoring';

interface MatchesViewProps {
  league: League;
  teams: Team[];
  players: Player[];
  matches: Match[];
  performances: MatchPerformance[];
  isCommissioner: boolean;
  onCreateMatch: (payload: {
    matchNumber: number;
    title: string;
    teamA: string;
    teamB: string;
    venue: string;
    matchDate: string;
    notes: string;
  }) => Promise<string>;
  onDeleteMatch: (matchId: string) => Promise<void>;
  onSavePerformances: (
    match: Match,
    entries: Array<Omit<MatchPerformance, 'id' | 'updatedAt'>>
  ) => Promise<void>;
}

type DraftRow = Omit<MatchPerformance, 'id' | 'updatedAt'>;

export const MatchesView: React.FC<MatchesViewProps> = ({
  league,
  teams,
  players,
  matches,
  performances,
  isCommissioner,
  onCreateMatch,
  onDeleteMatch,
  onSavePerformances,
}) => {
  const sortedMatches = useMemo(
    () => [...matches].sort((a, b) => a.matchNumber - b.matchNumber),
    [matches]
  );

  const [selectedMatchId, setSelectedMatchId] = useState(sortedMatches[0]?.id || '');
  const [showNewMatch, setShowNewMatch] = useState(false);
  const [newTeamA, setNewTeamA] = useState('');
  const [newTeamB, setNewTeamB] = useState('');
  const [newVenue, setNewVenue] = useState('');
  const [newDate, setNewDate] = useState(new Date().toISOString().slice(0, 10));
  const [onlyMatchClubs, setOnlyMatchClubs] = useState(true);
  const [drafts, setDrafts] = useState<Record<string, DraftRow>>({});
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (!selectedMatchId && sortedMatches.length > 0) {
      setSelectedMatchId(sortedMatches[0].id);
    }
  }, [sortedMatches, selectedMatchId]);

  const selectedMatch = sortedMatches.find((m) => m.id === selectedMatchId) || null;

  const teamById = useMemo(() => {
    const map: Record<string, Team> = {};
    teams.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [teams]);

  const candidatePlayers = useMemo(() => {
    const sold = players.filter((p) => p.auctionStatus === 'sold');
    const base = sold.length > 0 ? sold : players;
    if (!selectedMatch || !onlyMatchClubs) {
      return [...base].sort((a, b) => a.name.localeCompare(b.name));
    }
    const clubs = new Set([selectedMatch.teamA.toUpperCase(), selectedMatch.teamB.toUpperCase()]);
    const filtered = base.filter((p) => clubs.has(p.realTeam.toUpperCase()));
    return (filtered.length > 0 ? filtered : base).sort((a, b) => a.name.localeCompare(b.name));
  }, [players, selectedMatch, onlyMatchClubs]);

  // Populate draft rows when match changes
  useEffect(() => {
    if (!selectedMatch) {
      setDrafts({});
      return;
    }
    const nextDrafts: Record<string, DraftRow> = {};
    const existingForMatch = performances.filter((pf) => pf.matchId === selectedMatch.id);
    const byPlayer: Record<string, MatchPerformance> = {};
    existingForMatch.forEach((pf) => {
      byPlayer[pf.playerId] = pf;
    });

    players.forEach((pl) => {
      const ex = byPlayer[pl.id];
      nextDrafts[pl.id] = ex
        ? {
            leagueId: league.id,
            matchId: selectedMatch.id,
            playerId: pl.id,
            playerName: pl.name,
            teamId: pl.soldToTeamId || '',
            played: ex.played,
            runs: ex.runs,
            ballsFaced: ex.ballsFaced,
            fours: ex.fours,
            sixes: ex.sixes,
            isOut: ex.isOut,
            wickets: ex.wickets,
            lbwBowledWickets: ex.lbwBowledWickets ?? 0,
            dotBalls: ex.dotBalls ?? 0,
            oversBowled: ex.oversBowled,
            runsConceded: ex.runsConceded,
            maidens: ex.maidens,
            catches: ex.catches,
            stumpings: ex.stumpings,
            runOutsDirect: ex.runOutsDirect,
            runOutsAssist: ex.runOutsAssist,
            isPotm: ex.isPotm,
            basePoints: ex.basePoints,
            effectivePoints: ex.effectivePoints,
          }
        : {
            leagueId: league.id,
            matchId: selectedMatch.id,
            playerId: pl.id,
            playerName: pl.name,
            teamId: pl.soldToTeamId || '',
            played: false,
            runs: 0,
            ballsFaced: 0,
            fours: 0,
            sixes: 0,
            isOut: false,
            wickets: 0,
            lbwBowledWickets: 0,
            dotBalls: 0,
            oversBowled: 0,
            runsConceded: 0,
            maidens: 0,
            catches: 0,
            stumpings: 0,
            runOutsDirect: 0,
            runOutsAssist: 0,
            isPotm: false,
            basePoints: 0,
            effectivePoints: 0,
          };
    });
    setDrafts(nextDrafts);
    setSavedNotice('');
  }, [selectedMatch?.id, performances, players, league.id]);

  const updateRow = <K extends keyof DraftRow>(playerId: string, key: K, value: DraftRow[K]) => {
    setDrafts((prev) => {
      const current = prev[playerId];
      if (!current) return prev;
      const updated: DraftRow = { ...current, [key]: value };
      if (key !== 'played' && key !== 'isOut' && key !== 'isPotm' && Number(value) > 0) {
        updated.played = true;
      }
      if (key === 'isPotm' && value === true) {
        updated.played = true;
        // Clear POTM from other players
        const cleared: Record<string, DraftRow> = {};
        Object.keys(prev).forEach((pid) => {
          cleared[pid] = pid === playerId ? updated : { ...prev[pid], isPotm: false };
        });
        return cleared;
      }
      return { ...prev, [playerId]: updated };
    });
  };

  const handleCreateFixture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamA.trim() || !newTeamB.trim()) return;
    const matchNumber = sortedMatches.length > 0 ? Math.max(...sortedMatches.map((m) => m.matchNumber)) + 1 : 1;
    const a = newTeamA.trim().toUpperCase();
    const b = newTeamB.trim().toUpperCase();
    const newId = await onCreateMatch({
      matchNumber,
      title: `Match ${matchNumber} · ${a} vs ${b}`,
      teamA: a,
      teamB: b,
      venue: newVenue.trim() || 'TBD Venue',
      matchDate: newDate,
      notes: '',
    });
    setSelectedMatchId(newId);
    setNewTeamA('');
    setNewTeamB('');
    setNewVenue('');
    setShowNewMatch(false);
  };

  const handleSaveScorecard = async () => {
    if (!selectedMatch) return;
    const activeEntries = candidatePlayers
      .map((pl) => drafts[pl.id])
      .filter((row): row is DraftRow => Boolean(row && row.played));

    setSaving(true);
    setSavedNotice('');
    try {
      await onSavePerformances(selectedMatch, activeEntries);
      setSavedNotice('Scorecard saved and leaderboard updated.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#4D5953] mb-1">
            {sortedMatches.filter((m) => m.status === 'completed').length} Completed · {sortedMatches.length} Total Fixtures
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111A16] leading-tight">
            Tournament Matches & Scoring
          </h1>
        </div>

        {isCommissioner && (
          <button
            type="button"
            onClick={() => setShowNewMatch((s) => !s)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors whitespace-nowrap self-start cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Match Fixture
          </button>
        )}
      </div>

      {showNewMatch && isCommissioner && (
        <form
          onSubmit={handleCreateFixture}
          className="bg-white border border-[#DFE4DE] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#4D5953] mb-1">Team A</label>
            <input
              type="text"
              required
              maxLength={10}
              value={newTeamA}
              onChange={(e) => setNewTeamA(e.target.value.toUpperCase())}
              placeholder="MI"
              className="w-full px-3 py-2 text-sm font-mono uppercase border border-[#C7CFC6] rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#4D5953] mb-1">Team B</label>
            <input
              type="text"
              required
              maxLength={10}
              value={newTeamB}
              onChange={(e) => setNewTeamB(e.target.value.toUpperCase())}
              placeholder="CSK"
              className="w-full px-3 py-2 text-sm font-mono uppercase border border-[#C7CFC6] rounded-lg"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs text-[#4D5953] mb-1">Venue</label>
            <input
              type="text"
              value={newVenue}
              onChange={(e) => setNewVenue(e.target.value)}
              placeholder="Stadium name"
              className="w-full px-3 py-2 text-sm border border-[#C7CFC6] rounded-lg"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs text-[#4D5953] mb-1">Date</label>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#C7CFC6] rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full px-4 py-2 text-sm font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg cursor-pointer"
            >
              Add
            </button>
          </div>
        </form>
      )}

      {/* Fixture Selector */}
      {sortedMatches.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {sortedMatches.map((m) => {
            const active = selectedMatch?.id === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMatchId(m.id)}
                className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#111A16] text-white border-[#111A16]'
                    : 'bg-white text-[#111A16] border-[#DFE4DE] hover:border-[#0F6A46]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className={active ? 'text-[#A3B3AC]' : 'text-[#6E7B74]'}>
                    {m.matchDate}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      m.status === 'completed'
                        ? active
                          ? 'text-[#7BE0B2]'
                          : 'text-[#0F6A46]'
                        : active
                        ? 'text-[#E6C87E]'
                        : 'text-[#B5842A]'
                    }`}
                  >
                    {m.status === 'completed' ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        Scored
                      </>
                    ) : (
                      <>
                        <Calendar className="w-3 h-3" />
                        Pending
                      </>
                    )}
                  </span>
                </div>
                <div className="font-display text-xl font-bold leading-tight truncate">
                  {m.title}
                </div>
                <div className={`text-xs truncate mt-1 ${active ? 'text-[#C8D2CD]' : 'text-[#6E7B74]'}`}>
                  {m.venue}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-[#DFE4DE] rounded-xl p-10 text-center">
          <Calendar className="w-8 h-8 text-[#6E7B74] mx-auto mb-3" />
          <h2 className="text-base font-semibold text-[#111A16] mb-1">No matches scheduled yet</h2>
          <p className="text-sm text-[#4D5953]">
            Add your first tournament match to start recording runs, wickets, catches, and automatic fantasy points.
          </p>
        </div>
      )}

      {/* Scorecard Entry Table */}
      {selectedMatch && (
        <section className="bg-white border border-[#DFE4DE] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DFE4DE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#111A16]">{selectedMatch.title}</h2>
              <p className="text-xs text-[#6E7B74]">
                {selectedMatch.venue} · {selectedMatch.matchDate} · Points auto-calculate from your league scoring rules
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-[#4D5953] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyMatchClubs}
                  onChange={(e) => setOnlyMatchClubs(e.target.checked)}
                  className="accent-[#0F6A46]"
                />
                Show {selectedMatch.teamA}/{selectedMatch.teamB} only
              </label>
              {isCommissioner && (
                <>
                  <button
                    type="button"
                    onClick={() => onDeleteMatch(selectedMatch.id)}
                    className="p-2 text-[#6E7B74] hover:text-[#B43E32] rounded-lg cursor-pointer"
                    aria-label="Delete match"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveScorecard}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Saving...' : 'Save Scorecard'}
                  </button>
                </>
              )}
            </div>
          </div>

          {savedNotice && (
            <div className="mx-5 mt-4 px-4 py-2 bg-[#0F6A46]/10 border border-[#0F6A46]/25 rounded-lg text-xs font-medium text-[#0F6A46]">
              {savedNotice}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#DFE4DE] bg-[#F6F7F5] font-medium text-[#4D5953]">
                  <th className="py-2.5 px-4">Player</th>
                  <th className="py-2.5 px-2 text-center">XI</th>
                  <th className="py-2.5 px-2 text-right">R</th>
                  <th className="py-2.5 px-2 text-right">4s</th>
                  <th className="py-2.5 px-2 text-right">6s</th>
                  <th className="py-2.5 px-2 text-center">Out</th>
                  <th className="py-2.5 px-2 text-right">W</th>
                  <th className="py-2.5 px-2 text-right" title="LBW or Bowled wickets (+8 bonus)">LBW/B</th>
                  <th className="py-2.5 px-2 text-right" title="Dot balls bowled (+1 in T20)">Dots</th>
                  <th className="py-2.5 px-2 text-right">Ov</th>
                  <th className="py-2.5 px-2 text-right">RC</th>
                  <th className="py-2.5 px-2 text-right">M</th>
                  <th className="py-2.5 px-2 text-right">Ct</th>
                  <th className="py-2.5 px-2 text-right">St</th>
                  <th className="py-2.5 px-2 text-right">RO</th>
                  <th className="py-2.5 px-2 text-center">POTM</th>
                  <th className="py-2.5 px-4 text-right">Pts (Eff)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBF0EC]">
                {candidatePlayers.map((pl) => {
                  const row = drafts[pl.id];
                  if (!row) return null;
                  const owners = getPlayerOwners(pl)
                    .map((id) => teamById[id])
                    .filter(Boolean);
                  const owner = owners[0];
                  const roleTag: 'C' | 'VC' | null = owner
                    ? owner.captainPlayerId === pl.id
                      ? 'C'
                      : owner.viceCaptainPlayerId === pl.id
                      ? 'VC'
                      : null
                    : null;
                  const bd = calculatePerformancePoints(
                    row,
                    league.scoringRules,
                    roleTag,
                    league.format,
                    pl.role
                  );

                  return (
                    <tr key={pl.id} className={row.played ? 'bg-white' : 'bg-[#F6F7F5]/40 text-[#6E7B74]'}>
                      <td className="py-2 px-4 min-w-[170px]">
                        <div className="font-medium text-[#111A16]">
                          {pl.name}
                          {roleTag && (
                            <span className="ml-1.5 font-mono text-[10px] font-semibold text-[#B5842A]">
                              ({roleTag})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#6E7B74]">
                          {pl.realTeam} · {owners.length > 0 ? owners.map((o) => o.shortCode).join(' & ') : 'Unsold'}
                        </div>
                      </td>
                      <td className="py-2 px-2 text-center">
                        <input
                          type="checkbox"
                          disabled={!isCommissioner}
                          checked={row.played}
                          onChange={(e) => updateRow(pl.id, 'played', e.target.checked)}
                          className="accent-[#0F6A46]"
                        />
                      </td>
                      <NumCell disabled={!isCommissioner} value={row.runs} onChange={(v) => updateRow(pl.id, 'runs', v)} />
                      <NumCell disabled={!isCommissioner} value={row.fours} onChange={(v) => updateRow(pl.id, 'fours', v)} />
                      <NumCell disabled={!isCommissioner} value={row.sixes} onChange={(v) => updateRow(pl.id, 'sixes', v)} />
                      <td className="py-2 px-2 text-center">
                        <input
                          type="checkbox"
                          disabled={!isCommissioner}
                          checked={row.isOut}
                          onChange={(e) => updateRow(pl.id, 'isOut', e.target.checked)}
                          className="accent-[#0F6A46]"
                        />
                      </td>
                      <NumCell disabled={!isCommissioner} value={row.wickets} onChange={(v) => updateRow(pl.id, 'wickets', v)} />
                      <NumCell disabled={!isCommissioner} value={row.lbwBowledWickets ?? 0} onChange={(v) => updateRow(pl.id, 'lbwBowledWickets', v)} />
                      <NumCell disabled={!isCommissioner} value={row.dotBalls ?? 0} onChange={(v) => updateRow(pl.id, 'dotBalls', v)} />
                      <NumCell disabled={!isCommissioner} value={row.oversBowled} step="0.1" onChange={(v) => updateRow(pl.id, 'oversBowled', v)} />
                      <NumCell disabled={!isCommissioner} value={row.runsConceded} onChange={(v) => updateRow(pl.id, 'runsConceded', v)} />
                      <NumCell disabled={!isCommissioner} value={row.maidens} onChange={(v) => updateRow(pl.id, 'maidens', v)} />
                      <NumCell disabled={!isCommissioner} value={row.catches} onChange={(v) => updateRow(pl.id, 'catches', v)} />
                      <NumCell disabled={!isCommissioner} value={row.stumpings} onChange={(v) => updateRow(pl.id, 'stumpings', v)} />
                      <NumCell disabled={!isCommissioner} value={row.runOutsDirect} onChange={(v) => updateRow(pl.id, 'runOutsDirect', v)} />
                      <td className="py-2 px-2 text-center">
                        <input
                          type="checkbox"
                          disabled={!isCommissioner}
                          checked={row.isPotm}
                          onChange={(e) => updateRow(pl.id, 'isPotm', e.target.checked)}
                          className="accent-[#B5842A]"
                        />
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-[#0F6A46]">
                          {formatPoints(bd.baseTotal)}
                        </span>
                        {roleTag && row.played && (
                          <span className="text-[#6E7B74] ml-1">
                            ({formatPoints(bd.effectiveTotal)})
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};

const NumCell: React.FC<{
  value: number;
  disabled: boolean;
  step?: string;
  onChange: (v: number) => void;
}> = ({ value, disabled, step = '1', onChange }) => (
  <td className="py-1.5 px-1 text-right">
    <input
      type="number"
      min={0}
      step={step}
      disabled={disabled}
      value={value}
      onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
      className="w-12 px-1.5 py-1 text-right font-mono tabular-nums bg-transparent border border-transparent hover:border-[#C7CFC6] focus:border-[#0F6A46] focus:bg-white rounded focus:outline-none disabled:hover:border-transparent"
    />
  </td>
);

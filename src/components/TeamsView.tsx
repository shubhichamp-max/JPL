import React, { useMemo, useState } from 'react';
import { Plus, Trash2, ChevronDown, ChevronUp, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  ROLE_LABELS,
  TEAM_PALETTE,
  type League,
  type Match,
  type MatchPerformance,
  type Player,
  type Team,
} from '../types/cricket';
import { formatPoints, formatPurse, getSquadCompliance, getTeamSquad } from '../utils/scoring';

interface TeamsViewProps {
  league: League;
  teams: Team[];
  players: Player[];
  matches: Match[];
  performances: MatchPerformance[];
  selectedTeamId: string;
  isCommissioner: boolean;
  onSelectTeam: (teamId: string) => void;
  onAddTeam: (team: { name: string; shortCode: string; managerName: string; color: string }) => Promise<void>;
  onDeleteTeam: (teamId: string) => Promise<void>;
  onUpdateLeadership: (teamId: string, captainId: string, vcId: string) => Promise<void>;
  onReleasePlayer: (player: Player, team: Team) => Promise<void>;
}

export const TeamsView: React.FC<TeamsViewProps> = ({
  league,
  teams,
  players,
  matches,
  performances,
  selectedTeamId,
  isCommissioner,
  onSelectTeam,
  onAddTeam,
  onDeleteTeam,
  onUpdateLeadership,
  onReleasePlayer,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newManager, setNewManager] = useState('');
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);

  const selectedTeam = teams.find((t) => t.id === selectedTeamId) || teams[0] || null;

  const squad = useMemo(() => {
    if (!selectedTeam) return [];
    return getTeamSquad(selectedTeam.id, players).sort(
      (a, b) => b.totalPoints - a.totalPoints
    );
  }, [players, selectedTeam]);

  const compliance = useMemo(
    () => getSquadCompliance(squad, league.auctionRules),
    [squad, league.auctionRules]
  );

  const matchById = useMemo(() => {
    const map: Record<string, Match> = {};
    matches.forEach((m) => {
      map[m.id] = m;
    });
    return map;
  }, [matches]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await onAddTeam({
      name: newName.trim(),
      shortCode: newCode.trim().toUpperCase().slice(0, 5) || 'TM',
      managerName: newManager.trim() || 'Manager',
      color: TEAM_PALETTE[teams.length % TEAM_PALETTE.length],
    });
    setNewName('');
    setNewCode('');
    setNewManager('');
    setShowAddForm(false);
  };

  const getPlayerEffectiveTotal = (player: Player): number => {
    if (!selectedTeam) return player.totalPoints;
    const mult =
      selectedTeam.captainPlayerId === player.id
        ? league.scoringRules.captainMultiplier
        : selectedTeam.viceCaptainPlayerId === player.id
        ? league.scoringRules.viceCaptainMultiplier
        : 1;
    return Math.round(player.totalPoints * mult * 10) / 10;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#4D5953] mb-1">
            {teams.length} Franchises · Squads, Captain Picks & Match-by-Match Scoring
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111A16] leading-tight">
            Team Scoring Details
          </h1>
        </div>
        {isCommissioner && (
          <button
            type="button"
            onClick={() => setShowAddForm((s) => !s)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors whitespace-nowrap self-start cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Franchise
          </button>
        )}
      </div>

      {showAddForm && isCommissioner && (
        <form
          onSubmit={handleAddSubmit}
          className="bg-white border border-[#DFE4DE] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-5">
            <label className="block text-xs text-[#4D5953] mb-1">Franchise Name</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Strike Force XI"
              className="w-full px-3 py-2 text-sm border border-[#C7CFC6] rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#4D5953] mb-1">Short Code</label>
            <input
              type="text"
              required
              maxLength={5}
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.toUpperCase())}
              placeholder="SFX"
              className="w-full px-3 py-2 text-sm font-mono uppercase border border-[#C7CFC6] rounded-lg"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs text-[#4D5953] mb-1">Friend / Manager</label>
            <input
              type="text"
              required
              value={newManager}
              onChange={(e) => setNewManager(e.target.value)}
              placeholder="Manager name"
              className="w-full px-3 py-2 text-sm border border-[#C7CFC6] rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full px-4 py-2 text-sm font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg cursor-pointer"
            >
              Save
            </button>
          </div>
        </form>
      )}

      {/* Team Selector Strip */}
      {teams.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {teams.map((t) => {
            const active = selectedTeam?.id === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTeam(t.id)}
                className={`px-4 py-2.5 rounded-lg border text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2.5 ${
                  active
                    ? 'bg-[#111A16] text-white border-[#111A16]'
                    : 'bg-white text-[#111A16] border-[#DFE4DE] hover:border-[#0F6A46]'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: t.color }} />
                <div>
                  <div className="text-xs font-semibold leading-none">{t.name}</div>
                  <div className={`text-[11px] font-mono tabular-nums mt-1 ${active ? 'text-[#7BE0B2]' : 'text-[#6E7B74]'}`}>
                    {formatPoints(t.totalPoints)} pts
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {selectedTeam ? (
        <div className="space-y-6">
          {/* Team Summary & Captain Selection */}
          <section className="bg-white border border-[#DFE4DE] rounded-xl p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#6E7B74] mb-1">
                  <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: selectedTeam.color }} />
                  <span>{selectedTeam.shortCode}</span>
                  <span aria-hidden="true">·</span>
                  <span>Managed by {selectedTeam.managerName}</span>
                </div>
                <h2 className="font-display text-3xl font-bold text-[#111A16]">
                  {selectedTeam.name}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <div className="text-xs text-[#6E7B74]">Total Points</div>
                  <div className="font-mono text-2xl font-semibold text-[#0F6A46] tabular-nums">
                    {formatPoints(selectedTeam.totalPoints)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6E7B74]">Purse Spent</div>
                  <div className="font-mono text-lg font-semibold text-[#111A16] tabular-nums">
                    {formatPurse(selectedTeam.purseSpent, league.currencyUnit)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6E7B74]">Remaining</div>
                  <div className="font-mono text-lg font-semibold text-[#4D5953] tabular-nums">
                    {formatPurse(Math.max(0, selectedTeam.purseTotal - selectedTeam.purseSpent), league.currencyUnit)}
                  </div>
                </div>
                {league.mode === 'blind_auction' && (
                  <>
                    <div>
                      <div className="text-xs text-[#6E7B74]">Force Tokens</div>
                      <div className="font-mono text-lg font-semibold text-[#B5842A] tabular-nums">
                        {selectedTeam.forceDecisionTokens} / {league.blindRules.forceTokensPerManager}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-[#6E7B74]">Drops Used</div>
                      <div className="font-mono text-lg font-semibold text-[#4D5953] tabular-nums">
                        {selectedTeam.dropsUsed} / {league.blindRules.maxDropsPerManager}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Captain & Vice-Captain + Compliance */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-5 border-t border-[#EBF0EC] items-end">
              <div className="lg:col-span-3">
                <label className="block text-xs font-medium text-[#4D5953] mb-1">
                  Captain ({league.scoringRules.captainMultiplier}× points)
                </label>
                <select
                  value={selectedTeam.captainPlayerId}
                  onChange={(e) =>
                    onUpdateLeadership(
                      selectedTeam.id,
                      e.target.value,
                      e.target.value === selectedTeam.viceCaptainPlayerId ? '' : selectedTeam.viceCaptainPlayerId
                    )
                  }
                  className="w-full px-3 py-2 text-sm border border-[#C7CFC6] rounded-lg bg-white"
                >
                  <option value="">Unassigned</option>
                  {squad.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.role})
                    </option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-3">
                <label className="block text-xs font-medium text-[#4D5953] mb-1">
                  Vice-Captain ({league.scoringRules.viceCaptainMultiplier}× points)
                </label>
                <select
                  value={selectedTeam.viceCaptainPlayerId}
                  onChange={(e) =>
                    onUpdateLeadership(
                      selectedTeam.id,
                      e.target.value === selectedTeam.captainPlayerId ? '' : selectedTeam.captainPlayerId,
                      e.target.value
                    )
                  }
                  className="w-full px-3 py-2 text-sm border border-[#C7CFC6] rounded-lg bg-white"
                >
                  <option value="">Unassigned</option>
                  {squad.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.role})
                    </option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-6 flex flex-wrap items-center justify-between gap-3 bg-[#F6F7F5] border border-[#EBF0EC] rounded-lg px-4 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#4D5953] font-mono tabular-nums">
                  <span>Squad {compliance.total}/{league.auctionRules.maxSquadSize}</span>
                  <span>OS {compliance.overseas}/{league.auctionRules.maxOverseas}</span>
                  <span>BAT {compliance.batsmen}</span>
                  <span>AR {compliance.allRounders}</span>
                  <span>WK {compliance.wicketKeepers}</span>
                  <span>BOWL {compliance.bowlers}</span>
                </div>
                {compliance.isValid ? (
                  <span className="inline-flex items-center gap-1 text-[#0F6A46] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Compliant
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#B5842A] font-medium" title={compliance.warnings.join(', ')}>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {compliance.warnings[0]}
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Squad Scoring Breakdown Table */}
          <section className="bg-white border border-[#DFE4DE] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DFE4DE] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#111A16]">
                Squad Scoring Breakdown ({squad.length} Players)
              </h3>
              {isCommissioner && squad.length === 0 && teams.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteTeam(selectedTeam.id)}
                  className="inline-flex items-center gap-1 text-xs text-[#B43E32] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Empty Team
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#DFE4DE] bg-[#F6F7F5] text-xs font-medium text-[#4D5953]">
                    <th className="py-2.5 px-5">Player</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3 text-right">Price</th>
                    <th className="py-2.5 px-3 text-right">Matches</th>
                    <th className="py-2.5 px-3 text-right">Base Pts</th>
                    <th className="py-2.5 px-3 text-right">Mult</th>
                    <th className="py-2.5 px-3 text-right">Team Pts</th>
                    <th className="py-2.5 px-3 text-right">Share</th>
                    <th className="py-2.5 px-5 text-right">Log</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBF0EC]">
                  {squad.map((p) => {
                    const isC = selectedTeam.captainPlayerId === p.id;
                    const isVC = selectedTeam.viceCaptainPlayerId === p.id;
                    const mult = isC
                      ? league.scoringRules.captainMultiplier
                      : isVC
                      ? league.scoringRules.viceCaptainMultiplier
                      : 1;
                    const eff = getPlayerEffectiveTotal(p);
                    const share =
                      selectedTeam.totalPoints > 0
                        ? Math.max(0, (eff / selectedTeam.totalPoints) * 100)
                        : 0;
                    const isExpanded = expandedPlayerId === p.id;
                    const playerLogs = performances
                      .filter((pf) => pf.playerId === p.id)
                      .sort((a, b) => (matchById[a.matchId]?.matchNumber || 0) - (matchById[b.matchId]?.matchNumber || 0));

                    return (
                      <React.Fragment key={p.id}>
                        <tr className="hover:bg-[#F6F7F5]/70">
                          <td className="py-3 px-5">
                            <div className="font-medium text-[#111A16]">
                              {p.name}
                              {isC && <span className="ml-2 text-xs font-mono font-semibold text-[#B5842A]">(C)</span>}
                              {isVC && <span className="ml-2 text-xs font-mono font-semibold text-[#4D5953]">(VC)</span>}
                              {p.coOwnerTeamIds && p.coOwnerTeamIds.length > 0 && (
                                <span className="ml-2 text-[11px] font-medium text-[#B5842A]">(Shared)</span>
                              )}
                            </div>
                            <div className="text-xs text-[#6E7B74]">
                              {p.realTeam} · {p.country}{p.isOverseas ? ' · Overseas' : ''}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs text-[#4D5953]">{ROLE_LABELS[p.role]}</td>
                          <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-[#4D5953]">
                            {formatPurse(p.soldPrice, league.currencyUnit)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-[#4D5953]">
                            {p.matchesPlayed}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-[#4D5953]">
                            {formatPoints(p.totalPoints)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-[#6E7B74]">
                            {mult}×
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-semibold text-[#0F6A46] tabular-nums">
                            {formatPoints(eff)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-[#4D5953]">
                            {share.toFixed(1)}%
                          </td>
                          <td className="py-3 px-5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setExpandedPlayerId(isExpanded ? null : p.id)}
                              className="inline-flex items-center gap-1 text-xs text-[#4D5953] hover:text-[#111A16] cursor-pointer"
                            >
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-[#F6F7F5]">
                            <td colSpan={9} className="px-5 py-4">
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                <span className="text-xs font-semibold text-[#111A16]">
                                  Match-by-Match Breakdown · {p.name}
                                </span>
                                {isCommissioner && (
                                  <button
                                    type="button"
                                    onClick={() => onReleasePlayer(p, selectedTeam)}
                                    className="text-xs text-[#B43E32] hover:underline cursor-pointer"
                                  >
                                    Release back to Auction Pool
                                  </button>
                                )}
                              </div>
                              {playerLogs.length === 0 ? (
                                <p className="text-xs text-[#6E7B74]">No match performances recorded yet.</p>
                              ) : (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-xs border-collapse">
                                    <thead>
                                      <tr className="text-[#6E7B74] border-b border-[#DFE4DE]">
                                        <th className="py-1.5 text-left">Match</th>
                                        <th className="py-1.5 text-right">Runs (4s/6s)</th>
                                        <th className="py-1.5 text-right">Wkts / Overs</th>
                                        <th className="py-1.5 text-right">Fielding</th>
                                        <th className="py-1.5 text-right">Base</th>
                                        <th className="py-1.5 text-right">Effective</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#EBF0EC]">
                                      {playerLogs.map((pf) => (
                                        <tr key={pf.id}>
                                          <td className="py-1.5 text-[#111A16]">
                                            {matchById[pf.matchId]?.title || pf.matchId}
                                            {pf.isPotm ? ' · POTM' : ''}
                                          </td>
                                          <td className="py-1.5 text-right font-mono tabular-nums">
                                            {pf.runs} ({pf.fours}/{pf.sixes})
                                          </td>
                                          <td className="py-1.5 text-right font-mono tabular-nums">
                                            {pf.wickets}w / {pf.oversBowled}ov
                                          </td>
                                          <td className="py-1.5 text-right font-mono tabular-nums">
                                            {pf.catches}c {pf.stumpings}st {pf.runOutsDirect + pf.runOutsAssist}ro
                                          </td>
                                          <td className="py-1.5 text-right font-mono tabular-nums">
                                            {formatPoints(pf.basePoints)}
                                          </td>
                                          <td className="py-1.5 text-right font-mono font-semibold text-[#0F6A46] tabular-nums">
                                            {formatPoints(pf.effectivePoints)}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  {squad.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-sm text-[#6E7B74]">
                        No players bought by this franchise yet. Head to the Auction tab to place bids.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        <div className="bg-white border border-[#DFE4DE] rounded-xl p-10 text-center text-sm text-[#6E7B74]">
          Add your first franchise to start building squads.
        </div>
      )}
    </div>
  );
};

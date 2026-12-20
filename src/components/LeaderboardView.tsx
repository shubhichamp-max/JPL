import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import { ArrowUpRight } from 'lucide-react';
import { MODE_SHORT_LABELS, type League, type Match, type MatchPerformance, type Player, type Team } from '../types/cricket';
import { formatPoints, formatPurse, getPlayerOwners, getTeamSquad } from '../utils/scoring';

interface LeaderboardViewProps {
  league: League;
  teams: Team[];
  players: Player[];
  matches: Match[];
  performances: MatchPerformance[];
  onInspectTeam: (teamId: string) => void;
  onGoToAuction: () => void;
  onGoToMatches: () => void;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  league,
  teams,
  players,
  matches,
  performances,
  onInspectTeam,
  onGoToAuction,
  onGoToMatches,
}) => {
  const completedMatches = useMemo(
    () =>
      matches
        .filter((m) => m.status === 'completed')
        .sort((a, b) => a.matchNumber - b.matchNumber),
    [matches]
  );

  const standings = useMemo(() => {
    return teams
      .map((team) => {
        const squad = getTeamSquad(team.id, players);
        const captain = squad.find((p) => p.id === team.captainPlayerId);
        const vc = squad.find((p) => p.id === team.viceCaptainPlayerId);
        const avgPoints = squad.length > 0 ? team.totalPoints / squad.length : 0;
        const ptsPerUnit = team.purseSpent > 0 ? team.totalPoints / team.purseSpent : 0;
        return {
          team,
          squadCount: squad.length,
          captainName: captain?.name || '—',
          vcName: vc?.name || '—',
          avgPoints,
          ptsPerUnit,
        };
      })
      .sort((a, b) => b.team.totalPoints - a.team.totalPoints);
  }, [teams, players]);

  const totalPointsAwarded = useMemo(
    () => standings.reduce((sum, s) => sum + s.team.totalPoints, 0),
    [standings]
  );

  const topPlayers = useMemo(() => {
    return players
      .filter((p) => p.totalPoints !== 0 || p.matchesPlayed > 0)
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .slice(0, 10);
  }, [players]);

  const topScorer = topPlayers[0] || null;

  // Cumulative progression chart data across completed matches
  const progressionData = useMemo(() => {
    const running: Record<string, number> = {};
    teams.forEach((t) => {
      running[t.id] = 0;
    });
    const playerOwnersMap: Record<string, string[]> = {};
    players.forEach((p) => {
      const owners = getPlayerOwners(p);
      if (owners.length > 0) {
        playerOwnersMap[p.id] = owners;
      }
    });

    return completedMatches.map((m) => {
      const matchPerfs = performances.filter((pf) => pf.matchId === m.id);
      matchPerfs.forEach((pf) => {
        const owners = playerOwnersMap[pf.playerId] || [];
        owners.forEach((ownerId) => {
          if (ownerId in running) {
            running[ownerId] = Math.round((running[ownerId] + pf.effectivePoints) * 10) / 10;
          }
        });
      });
      const point: Record<string, string | number> = {
        match: `M${m.matchNumber}`,
      };
      teams.forEach((t) => {
        point[t.shortCode] = running[t.id];
      });
      return point;
    });
  }, [completedMatches, performances, teams, players]);

  const valueChartData = useMemo(() => {
    return standings.map((s) => ({
      name: s.team.shortCode,
      points: Math.round(s.team.totalPoints * 10) / 10,
      spent: s.team.purseSpent,
      color: s.team.color,
    }));
  }, [standings]);

  const soldCount = players.filter((p) => p.auctionStatus === 'sold').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#4D5953] mb-1">
            {league.seasonLabel} · {league.format} · Invite Code:{' '}
            <span className="font-mono font-semibold text-[#111A16]">{league.code}</span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111A16] leading-tight">
            {league.name} Leaderboard
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onGoToAuction}
            className="px-3.5 py-2 text-xs font-medium text-[#111A16] bg-[#EBF0EC] hover:bg-[#DFE4DE] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {MODE_SHORT_LABELS[league.mode] || 'Auction'} Room
          </button>
          <button
            type="button"
            onClick={onGoToMatches}
            className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Record Match
          </button>
        </div>
      </div>

      {/* 4-column unboxed summary strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#DFE4DE] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#EBF0EC]">
        <div className="p-5">
          <div className="text-xs text-[#6E7B74] mb-1">Matches Scored</div>
          <div className="font-mono text-2xl font-semibold text-[#111A16] tabular-nums">
            {completedMatches.length} / {matches.length}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#6E7B74] mb-1">Players Sold</div>
          <div className="font-mono text-2xl font-semibold text-[#111A16] tabular-nums">
            {soldCount} / {players.length}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#6E7B74] mb-1">Total Points</div>
          <div className="font-mono text-2xl font-semibold text-[#0F6A46] tabular-nums">
            {formatPoints(totalPointsAwarded)}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#6E7B74] mb-1">Top Performer</div>
          <div className="text-base font-semibold text-[#111A16] truncate">
            {topScorer ? topScorer.name : 'Pending matches'}
          </div>
          {topScorer && (
            <div className="text-xs font-mono text-[#0F6A46] tabular-nums">
              {formatPoints(topScorer.totalPoints)} pts
            </div>
          )}
        </div>
      </section>

      {/* Standings Table */}
      <section className="bg-white border border-[#DFE4DE] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DFE4DE] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#111A16]">Tournament Standings</h2>
          <span className="text-xs text-[#6E7B74]">
            Click any franchise for full player scoring breakdown
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DFE4DE] bg-[#F6F7F5] text-xs font-medium text-[#4D5953]">
                <th className="py-2.5 px-5 w-14">Rank</th>
                <th className="py-2.5 px-3">Franchise & Manager</th>
                <th className="py-2.5 px-3">Captain (C) / VC</th>
                <th className="py-2.5 px-3 text-right">Squad</th>
                <th className="py-2.5 px-3 text-right">Spent</th>
                <th className="py-2.5 px-3 text-right">Pts / {league.currencyUnit}</th>
                <th className="py-2.5 px-3 text-right">Total Points</th>
                <th className="py-2.5 px-5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF0EC]">
              {standings.map((row, idx) => {
                const leaderPts = standings[0]?.team.totalPoints || 0;
                const gap = leaderPts - row.team.totalPoints;
                return (
                  <tr
                    key={row.team.id}
                    onClick={() => onInspectTeam(row.team.id)}
                    className="hover:bg-[#F6F7F5] transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-5 font-mono font-semibold text-[#111A16] tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: row.team.color }}
                        />
                        <div>
                          <div className="font-semibold text-[#111A16]">{row.team.name}</div>
                          <div className="text-xs text-[#6E7B74]">
                            {row.team.shortCode} · {row.team.managerName}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-[#4D5953]">
                      <div>C: <span className="text-[#111A16] font-medium">{row.captainName}</span></div>
                      <div className="text-[#6E7B74]">VC: {row.vcName}</div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums text-[#4D5953]">
                      {row.squadCount}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums text-[#4D5953]">
                      {formatPurse(row.team.purseSpent, league.currencyUnit)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums text-[#4D5953]">
                      {row.team.purseSpent > 0 ? row.ptsPerUnit.toFixed(1) : '—'}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div className="font-mono text-base font-semibold text-[#0F6A46] tabular-nums">
                        {formatPoints(row.team.totalPoints)}
                      </div>
                      {idx > 0 && gap > 0 && (
                        <div className="text-[11px] font-mono text-[#6E7B74] tabular-nums">
                          -{formatPoints(gap)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0F6A46]">
                        View
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </td>
                  </tr>
                );
              })}
              {standings.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-[#6E7B74]">
                    Add teams in the Teams tab to populate your leaderboard.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Charts Grid */}
      {completedMatches.length > 0 && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#DFE4DE] rounded-xl p-5">
            <h2 className="text-sm font-semibold text-[#111A16] mb-1">
              Points Progression by Match
            </h2>
            <p className="text-xs text-[#6E7B74] mb-4">
              Cumulative effective points including captain and vice-captain multipliers
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={progressionData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EBF0EC" />
                  <XAxis dataKey="match" tick={{ fontSize: 11, fill: '#4D5953' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#4D5953' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #DFE4DE',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  {teams.map((t) => (
                    <Line
                      key={t.id}
                      type="monotone"
                      dataKey={t.shortCode}
                      stroke={t.color}
                      strokeWidth={2.2}
                      dot={{ r: 3 }}
                      activeDot={{ r: 5 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#DFE4DE] rounded-xl p-5">
            <h2 className="text-sm font-semibold text-[#111A16] mb-1">
              Total Points Comparison
            </h2>
            <p className="text-xs text-[#6E7B74] mb-4">
              Current team fantasy totals across franchises
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={valueChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EBF0EC" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#4D5953' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#4D5953' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #DFE4DE',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="points" radius={[4, 4, 0, 0]}>
                    {valueChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {/* Top Individual Performers */}
      <section className="bg-white border border-[#DFE4DE] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DFE4DE] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#111A16]">MVP Leaderboard (Base Points)</h2>
          <span className="text-xs text-[#6E7B74]">Top 10 players across all scored matches</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DFE4DE] bg-[#F6F7F5] text-xs font-medium text-[#4D5953]">
                <th className="py-2.5 px-5 w-12">#</th>
                <th className="py-2.5 px-3">Player</th>
                <th className="py-2.5 px-3">Franchise</th>
                <th className="py-2.5 px-3 text-right">Auction Price</th>
                <th className="py-2.5 px-3 text-right">Matches</th>
                <th className="py-2.5 px-3 text-right">ROI (Pts/{league.currencyUnit})</th>
                <th className="py-2.5 px-5 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF0EC]">
              {topPlayers.map((p, idx) => {
                const ownerIds = getPlayerOwners(p);
                const ownerNames = ownerIds
                  .map((oid) => teams.find((t) => t.id === oid)?.name)
                  .filter(Boolean)
                  .join(' & ');
                const roi = p.soldPrice > 0 ? p.totalPoints / p.soldPrice : 0;
                return (
                  <tr key={p.id} className="hover:bg-[#F6F7F5]/70">
                    <td className="py-2.5 px-5 font-mono text-xs text-[#6E7B74] tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-[#111A16]">{p.name}</div>
                      <div className="text-xs text-[#6E7B74]">
                        {p.role} · {p.realTeam}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-[#4D5953]">
                      {ownerNames || 'Unsold'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-[#4D5953]">
                      {p.soldPrice > 0 ? formatPurse(p.soldPrice, league.currencyUnit) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-[#4D5953]">
                      {p.matchesPlayed}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-[#4D5953]">
                      {p.soldPrice > 0 ? roi.toFixed(1) : '—'}
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono font-semibold text-[#0F6A46] tabular-nums">
                      {formatPoints(p.totalPoints)}
                    </td>
                  </tr>
                );
              })}
              {topPlayers.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-[#6E7B74]">
                    Enter match stats in the Matches tab to see individual player rankings.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

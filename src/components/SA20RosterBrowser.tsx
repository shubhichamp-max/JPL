import { useMemo, useState } from 'react';
import { Globe, Search, Shield } from 'lucide-react';
import { SA20_PLAYER_POOL_FULL, SA20_TEAMS } from '../data/sa20Catalog';
import type { PlayerCategory, PlayerRole } from '../types/cricket';

interface SA20RosterBrowserProps {
  compact?: boolean;
}

export function SA20RosterBrowser({ compact = false }: SA20RosterBrowserProps) {
  const [selectedTeam, setSelectedTeam] = useState<string>('ALL');
  const [selectedRole, setSelectedRole] = useState<'ALL' | PlayerRole>('ALL');
  const [natFilter, setNatFilter] = useState<'ALL' | 'LOCAL' | 'OS'>('ALL');
  const [catFilter, setCatFilter] = useState<'ALL' | PlayerCategory>('ALL');
  const [query, setQuery] = useState('');

  const teamCounts = useMemo(() => {
    const counts: Record<string, { total: number; os: number; local: number }> = {};
    SA20_TEAMS.forEach((t) => {
      counts[t.code] = { total: 0, os: 0, local: 0 };
    });
    SA20_PLAYER_POOL_FULL.forEach((p) => {
      if (!counts[p.realTeam]) counts[p.realTeam] = { total: 0, os: 0, local: 0 };
      counts[p.realTeam].total += 1;
      if (p.isOverseas) counts[p.realTeam].os += 1;
      else counts[p.realTeam].local += 1;
    });
    return counts;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SA20_PLAYER_POOL_FULL.filter((p) => {
      if (selectedTeam !== 'ALL' && p.realTeam !== selectedTeam) return false;
      if (selectedRole !== 'ALL' && p.role !== selectedRole) return false;
      if (natFilter === 'LOCAL' && p.isOverseas) return false;
      if (natFilter === 'OS' && !p.isOverseas) return false;
      if (catFilter !== 'ALL' && p.category !== catFilter) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.country.toLowerCase().includes(q) &&
        !p.realTeam.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [selectedTeam, selectedRole, natFilter, catFilter, query]);

  const roleTotals = useMemo(() => {
    const r = { BAT: 0, BOWL: 0, AR: 0, WK: 0, OS: 0, LOCAL: 0 };
    filtered.forEach((p) => {
      r[p.role] += 1;
      if (p.isOverseas) r.OS += 1;
      else r.LOCAL += 1;
    });
    return r;
  }, [filtered]);

  return (
    <div className="bg-white border border-[#DCE0DA] overflow-hidden">
      {/* Summary Header */}
      <div className="px-4 py-3 border-b border-[#DCE0DA] bg-[#F6F7F5] flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0F6A46] flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            Confirmed SA20 Season 4 Squads · All 6 Franchises
          </div>
          <div className="text-xs text-[#5B655F] mt-0.5 tabular-nums">
            Showing <strong className="text-[#161B18]">{filtered.length}</strong> of{' '}
            {SA20_PLAYER_POOL_FULL.length} players · {roleTotals.LOCAL} Local (SA) · {roleTotals.OS} Overseas ·{' '}
            {roleTotals.BAT} BAT · {roleTotals.WK} WK · {roleTotals.AR} AR · {roleTotals.BOWL} BOWL
          </div>
        </div>
      </div>

      {/* Team Tabs */}
      <div className="px-4 py-2.5 border-b border-[#E5E8E3] flex flex-wrap gap-1.5 bg-white">
        <button
          type="button"
          onClick={() => setSelectedTeam('ALL')}
          className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider border transition-colors ${
            selectedTeam === 'ALL'
              ? 'bg-[#111A16] text-white border-[#111A16]'
              : 'bg-white text-[#5B655F] border-[#DCE0DA] hover:border-[#111A16]'
          }`}
        >
          All ({SA20_PLAYER_POOL_FULL.length})
        </button>
        {SA20_TEAMS.map((t) => {
          const c = teamCounts[t.code];
          const active = selectedTeam === t.code;
          return (
            <button
              key={t.code}
              type="button"
              onClick={() => setSelectedTeam(t.code)}
              className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider border transition-colors flex items-center gap-1.5 ${
                active
                  ? 'bg-[#111A16] text-white border-[#111A16]'
                  : 'bg-white text-[#161B18] border-[#DCE0DA] hover:border-[#111A16]'
              }`}
              title={`${t.name} · ${c.local} Local / ${c.os} Overseas`}
            >
              <span
                className="w-2 h-2 inline-block shrink-0"
                style={{ backgroundColor: t.color }}
              />
              {t.code}
              <span className={`tabular-nums text-[10px] ${active ? 'text-[#A9B4AE]' : 'text-[#5B655F]'}`}>
                {c.total}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="px-4 py-2.5 border-b border-[#E5E8E3] bg-[#FAFBFA] grid grid-cols-1 sm:grid-cols-12 gap-2">
        <div className="sm:col-span-5 relative">
          <Search className="w-3.5 h-3.5 text-[#7A847E] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search player, country, or team..."
            className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-[#DCE0DA] text-[#161B18] focus:outline-none focus:border-[#0F6A46]"
          />
        </div>
        <select
          value={selectedRole}
          onChange={(e) => setSelectedRole(e.target.value as 'ALL' | PlayerRole)}
          className="sm:col-span-2 px-2 py-1.5 text-xs bg-white border border-[#DCE0DA] text-[#161B18] focus:outline-none focus:border-[#0F6A46]"
        >
          <option value="ALL">All Roles</option>
          <option value="BAT">Batters</option>
          <option value="WK">Wicket-Keepers</option>
          <option value="AR">All-Rounders</option>
          <option value="BOWL">Bowlers</option>
        </select>
        <select
          value={natFilter}
          onChange={(e) => setNatFilter(e.target.value as 'ALL' | 'LOCAL' | 'OS')}
          className="sm:col-span-3 px-2 py-1.5 text-xs bg-white border border-[#DCE0DA] text-[#161B18] focus:outline-none focus:border-[#0F6A46]"
        >
          <option value="ALL">All Nationalities</option>
          <option value="LOCAL">Local (South Africa)</option>
          <option value="OS">Overseas</option>
        </select>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as 'ALL' | PlayerCategory)}
          className="sm:col-span-2 px-2 py-1.5 text-xs bg-white border border-[#DCE0DA] text-[#161B18] focus:outline-none focus:border-[#0F6A46]"
        >
          <option value="ALL">All Tiers</option>
          <option value="A">Tier A</option>
          <option value="B">Tier B</option>
          <option value="C">Tier C</option>
          <option value="D">Tier D</option>
        </select>
      </div>

      {/* Table */}
      <div className={`overflow-x-auto overflow-y-auto ${compact ? 'max-h-72' : 'max-h-[460px]'}`}>
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 bg-[#F6F7F5] border-b border-[#DCE0DA] z-10">
            <tr className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#5B655F]">
              <th className="px-3 py-2">Player</th>
              <th className="px-2 py-2">Team</th>
              <th className="px-2 py-2">Role</th>
              <th className="px-2 py-2">Nationality</th>
              <th className="px-2 py-2">Cat</th>
              <th className="px-3 py-2 text-right">Base</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEFEA] text-xs">
            {filtered.map((p) => {
              const teamMeta = SA20_TEAMS.find((t) => t.code === p.realTeam);
              return (
                <tr key={`${p.realTeam}-${p.name}`} className="hover:bg-[#F6F7F5]/70">
                  <td className="px-3 py-2">
                    <div className="font-semibold text-[#161B18]">{p.name}</div>
                    {!compact && (
                      <div className="text-[11px] text-[#7A847E]">
                        {p.battingStyle} · {p.bowlingStyle}
                      </div>
                    )}
                  </td>
                  <td className="px-2 py-2 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#161B18]">
                      <span
                        className="w-1.5 h-3.5 inline-block"
                        style={{ backgroundColor: teamMeta?.color || '#5B655F' }}
                      />
                      {p.realTeam}
                    </span>
                  </td>
                  <td className="px-2 py-2 whitespace-nowrap">
                    <span
                      className={`font-mono text-[10px] font-bold px-1.5 py-0.5 border ${
                        p.role === 'BAT'
                          ? 'bg-[#F0F4F1] text-[#0F6A46] border-[#C9DBD0]'
                          : p.role === 'BOWL'
                          ? 'bg-[#FDF2F0] text-[#B43E32] border-[#E8C5C0]'
                          : p.role === 'AR'
                          ? 'bg-[#FAF5E8] text-[#8E6518] border-[#E5D3A6]'
                          : 'bg-[#EFF3F7] text-[#1E3A5F] border-[#C7D3E0]'
                      }`}
                    >
                      {p.role}
                    </span>
                  </td>
                  <td className="px-2 py-2 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#161B18]">
                      {p.isOverseas ? (
                        <Globe className="w-3 h-3 text-[#B5842A]" />
                      ) : (
                        <span className="w-1.5 h-1.5 bg-[#0F6A46] inline-block" />
                      )}
                      {p.isOverseas ? `OS · ${p.country}` : 'Local · SA'}
                    </span>
                  </td>
                  <td className="px-2 py-2 font-mono font-bold text-[11px] text-[#161B18]">
                    {p.category}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-[#5B655F]">
                    {p.basePrice}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#7A847E]">
                  No players match your current filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

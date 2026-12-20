import { useMemo, useState } from 'react';
import { Globe, RotateCcw, Search, Users } from 'lucide-react';
import type { CurrencyUnit, Player, PlayerCategory, PlayerRole, Team } from '../types/cricket';
import { formatPurse } from '../utils/scoring';

type PoolTab = 'remaining' | 'unsold' | 'sold' | 'dropped';

interface PlayerPoolPanelProps {
  players: Player[];
  teams: Team[];
  currencyUnit: CurrencyUnit;
  isCommissioner: boolean;
  onBringBackToPool?: (playerId: string) => void;
  onBringAllUnsoldBack?: () => void;
  onSelectLot?: (playerId: string) => void;
  title?: string;
}

export function PlayerPoolPanel({
  players,
  teams,
  currencyUnit,
  isCommissioner,
  onBringBackToPool,
  onBringAllUnsoldBack,
  onSelectLot,
  title = 'Player Pool & Unsold Tracker',
}: PlayerPoolPanelProps) {
  const [tab, setTab] = useState<PoolTab>('remaining');
  const [roleFilter, setRoleFilter] = useState<'ALL' | PlayerRole>('ALL');
  const [catFilter, setCatFilter] = useState<'ALL' | PlayerCategory>('ALL');
  const [natFilter, setNatFilter] = useState<'ALL' | 'LOCAL' | 'OS'>('ALL');
  const [query, setQuery] = useState('');

  const teamById = useMemo(() => {
    const map: Record<string, Team> = {};
    teams.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [teams]);

  const counts = useMemo(() => {
    return {
      remaining: players.filter((p) => p.auctionStatus === 'available' && !p.isDroppedPool).length,
      unsold: players.filter((p) => p.auctionStatus === 'unsold').length,
      sold: players.filter((p) => p.auctionStatus === 'sold').length,
      dropped: players.filter((p) => p.isDroppedPool && p.auctionStatus !== 'sold').length,
    };
  }, [players]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return players
      .filter((p) => {
        if (tab === 'remaining' && !(p.auctionStatus === 'available' && !p.isDroppedPool)) return false;
        if (tab === 'unsold' && p.auctionStatus !== 'unsold') return false;
        if (tab === 'sold' && p.auctionStatus !== 'sold') return false;
        if (tab === 'dropped' && !(p.isDroppedPool && p.auctionStatus !== 'sold')) return false;
        if (roleFilter !== 'ALL' && p.role !== roleFilter) return false;
        if (catFilter !== 'ALL' && p.category !== catFilter) return false;
        if (natFilter === 'LOCAL' && p.isOverseas) return false;
        if (natFilter === 'OS' && !p.isOverseas) return false;
        if (
          q &&
          !p.name.toLowerCase().includes(q) &&
          !p.realTeam.toLowerCase().includes(q) &&
          !p.country.toLowerCase().includes(q) &&
          !p.setName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.setOrder - b.setOrder || a.name.localeCompare(b.name));
  }, [players, tab, roleFilter, catFilter, natFilter, query]);

  return (
    <div className="bg-white border border-[#DCE0DA]">
      {/* Header + Tabs */}
      <div className="px-4 py-3 border-b border-[#DCE0DA] bg-[#F6F7F5] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#0F6A46]" />
          <h3 className="font-display text-lg font-bold uppercase tracking-tight text-[#161B18]">
            {title}
          </h3>
        </div>
        {tab === 'unsold' && isCommissioner && counts.unsold > 0 && onBringAllUnsoldBack && (
          <button
            type="button"
            onClick={onBringAllUnsoldBack}
            className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider bg-[#0F6A46] text-white hover:bg-[#0B5236] transition-colors inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3 h-3" />
            Bring All Unsold Back ({counts.unsold})
          </button>
        )}
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex border-b border-[#DCE0DA] overflow-x-auto">
        {(
          [
            { id: 'remaining', label: 'Remaining Pool', count: counts.remaining },
            { id: 'unsold', label: 'Unsold', count: counts.unsold },
            { id: 'sold', label: 'Sold', count: counts.sold },
            { id: 'dropped', label: 'Re-Auction Drops', count: counts.dropped },
          ] as Array<{ id: PoolTab; label: string; count: number }>
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.12em] whitespace-nowrap border-b-2 transition-colors flex items-center gap-2 ${
                active
                  ? 'border-[#0F6A46] text-[#161B18] bg-white'
                  : 'border-transparent text-[#5B655F] hover:text-[#161B18] bg-[#FAFBFA]'
              }`}
            >
              {t.label}
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 tabular-nums ${
                  active
                    ? 'bg-[#111A16] text-white'
                    : t.id === 'unsold' && t.count > 0
                    ? 'bg-[#FDF2F0] text-[#B43E32]'
                    : 'bg-[#ECEFEA] text-[#5B655F]'
                }`}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter Row */}
      <div className="px-4 py-2.5 border-b border-[#E5E8E3] bg-[#FAFBFA] grid grid-cols-1 sm:grid-cols-12 gap-2">
        <div className="sm:col-span-5 relative">
          <Search className="w-3.5 h-3.5 text-[#7A847E] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by player, team, country, or set..."
            className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-[#DCE0DA] text-[#161B18] focus:outline-none focus:border-[#0F6A46]"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'ALL' | PlayerRole)}
          className="sm:col-span-2 px-2 py-1.5 text-xs bg-white border border-[#DCE0DA] text-[#161B18]"
        >
          <option value="ALL">All Roles</option>
          <option value="BAT">BAT</option>
          <option value="WK">WK</option>
          <option value="AR">AR</option>
          <option value="BOWL">BOWL</option>
        </select>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as 'ALL' | PlayerCategory)}
          className="sm:col-span-2 px-2 py-1.5 text-xs bg-white border border-[#DCE0DA] text-[#161B18]"
        >
          <option value="ALL">All Cats</option>
          <option value="A">Cat A</option>
          <option value="B">Cat B</option>
          <option value="C">Cat C</option>
          <option value="D">Cat D</option>
          <option value="E">Cat E</option>
        </select>
        <select
          value={natFilter}
          onChange={(e) => setNatFilter(e.target.value as 'ALL' | 'LOCAL' | 'OS')}
          className="sm:col-span-3 px-2 py-1.5 text-xs bg-white border border-[#DCE0DA] text-[#161B18]"
        >
          <option value="ALL">Local & Overseas</option>
          <option value="LOCAL">Local Only</option>
          <option value="OS">Overseas Only</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto max-h-96 overflow-y-auto">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 bg-[#F6F7F5] border-b border-[#DCE0DA] z-10">
            <tr className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#5B655F]">
              <th className="px-3 py-2">Player</th>
              <th className="px-2 py-2">Set</th>
              <th className="px-2 py-2">Role</th>
              <th className="px-2 py-2">Cat</th>
              <th className="px-2 py-2">Nationality</th>
              <th className="px-2 py-2 text-right">{tab === 'sold' ? 'Sold Price' : 'Base'}</th>
              <th className="px-3 py-2 text-right">
                {tab === 'sold' ? 'Team' : isCommissioner ? 'Action' : 'Status'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEFEA] text-xs">
            {filtered.map((p) => {
              const owner = p.soldToTeamId ? teamById[p.soldToTeamId] : undefined;
              return (
                <tr key={p.id} className="hover:bg-[#F6F7F5]/70">
                  <td className="px-3 py-2">
                    <div className="font-semibold text-[#161B18]">{p.name}</div>
                    <div className="text-[10px] font-mono text-[#7A847E]">{p.realTeam}</div>
                  </td>
                  <td className="px-2 py-2 text-[11px] text-[#5B655F] whitespace-nowrap">
                    {p.setName || `Set ${p.setOrder || 1}`}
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
                  <td className="px-2 py-2 font-mono font-bold text-[#161B18]">{p.category}</td>
                  <td className="px-2 py-2 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#161B18]">
                      {p.isOverseas ? (
                        <Globe className="w-3 h-3 text-[#B5842A]" />
                      ) : (
                        <span className="w-1.5 h-1.5 bg-[#0F6A46] inline-block" />
                      )}
                      {p.isOverseas ? `OS · ${p.country}` : 'Local'}
                    </span>
                  </td>
                  <td className="px-2 py-2 text-right font-mono tabular-nums font-semibold text-[#161B18]">
                    {formatPurse(tab === 'sold' ? p.soldPrice : p.basePrice, currencyUnit)}
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {tab === 'sold' ? (
                      <span className="text-[11px] font-semibold text-[#161B18]">
                        {owner?.shortCode || '—'}
                      </span>
                    ) : tab === 'unsold' && isCommissioner && onBringBackToPool ? (
                      <button
                        type="button"
                        onClick={() => onBringBackToPool(p.id)}
                        className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider bg-[#0F6A46] text-white hover:bg-[#0B5236] inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        Back to Pool
                      </button>
                    ) : tab === 'remaining' && isCommissioner && onSelectLot ? (
                      <button
                        type="button"
                        onClick={() => onSelectLot(p.id)}
                        className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider border border-[#111A16] text-[#111A16] hover:bg-[#111A16] hover:text-white transition-colors"
                      >
                        Put Up
                      </button>
                    ) : (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#7A847E]">
                        {tab === 'unsold' ? 'Unsold' : tab === 'dropped' ? 'Drop Pool' : 'Ready'}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#7A847E]">
                  No players in this view.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

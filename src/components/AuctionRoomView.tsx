import React, { useEffect, useMemo, useState } from 'react';
import { Gavel, Shuffle, RotateCcw, Clock, AlertCircle, CheckCircle2, XCircle, Search } from 'lucide-react';
import {
  ROLE_LABELS,
  type Bid,
  type League,
  type Player,
  type PlayerRole,
  type Team,
} from '../types/cricket';
import {
  checkTeamEligibilityForBid,
  computeMaxAllowedBid,
  formatPurse,
  getNextBidAmount,
  getNextBidIncrement,
  getPlayerOwners,
  getTeamSquad,
} from '../utils/scoring';
import { PlayerPoolPanel } from './PlayerPoolPanel';

interface AuctionRoomViewProps {
  league: League;
  teams: Team[];
  players: Player[];
  bids: Bid[];
  isCommissioner: boolean;
  onStartLot: (player: Player) => Promise<void>;
  onPlaceBid: (team: Team, amount: number) => Promise<void>;
  onFinalizeSale: (player: Player, team: Team, price: number) => Promise<void>;
  onMarkUnsold: (playerId: string) => Promise<void>;
  onReAuctionUnsold: () => Promise<void>;
  onBringBackToPool?: (playerId: string) => void;
  onUndoSale?: (player: Player, winningTeam: Team, resetActiveLot?: boolean) => Promise<void>;
  onUndoUnsold?: (playerId: string, resetActiveLot?: boolean) => Promise<void>;
}

export const AuctionRoomView: React.FC<AuctionRoomViewProps> = ({
  league,
  teams,
  players,
  bids,
  isCommissioner,
  onStartLot,
  onPlaceBid,
  onFinalizeSale,
  onMarkUnsold,
  onReAuctionUnsold,
  onBringBackToPool,
  onUndoSale,
  onUndoUnsold,
}) => {
  const [queueFilter, setQueueFilter] = useState<'available' | 'unsold' | 'sold'>('available');
  const [roleFilter, setRoleFilter] = useState<'ALL' | PlayerRole>('ALL');
  const [selectedSetKey, setSelectedSetKey] = useState<string>('');
  const [queueScope, setQueueScope] = useState<'active_set' | 'all_sets'>('active_set');
  const [queueSearch, setQueueSearch] = useState('');
  const [customBid, setCustomBid] = useState('');
  const [selectedBidTeamId, setSelectedBidTeamId] = useState(teams[0]?.id || '');
  const [bidError, setBidError] = useState('');
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!selectedBidTeamId && teams.length > 0) {
      setSelectedBidTeamId(teams[0].id);
    }
  }, [teams, selectedBidTeamId]);

  const activePlayer = useMemo(
    () => players.find((p) => p.id === league.activeLotPlayerId) || null,
    [players, league.activeLotPlayerId]
  );

  const leadingTeam = useMemo(
    () => teams.find((t) => t.id === league.activeBidTeamId) || null,
    [teams, league.activeBidTeamId]
  );

  const hasActiveBid = league.activeBidAmount > 0 && Boolean(leadingTeam);

  const nextBidAmount = activePlayer
    ? getNextBidAmount(
        league.activeBidAmount,
        hasActiveBid,
        activePlayer.basePrice,
        league.auctionRules
      )
    : 0;

  const increment = activePlayer
    ? getNextBidIncrement(
        hasActiveBid ? league.activeBidAmount : activePlayer.basePrice,
        league.auctionRules
      )
    : league.auctionRules.bidIncrementLow;

  const remainingSeconds =
    league.lotStatus === 'bidding' && league.lotEndsAt
      ? Math.max(0, Math.ceil((league.lotEndsAt - nowMs) / 1000))
      : 0;

  const activeLotBids = useMemo(() => {
    if (!activePlayer) return [];
    return bids
      .filter((b) => b.playerId === activePlayer.id)
      .sort((a, b) => b.amount - a.amount || b.createdAt - a.createdAt)
      .slice(0, 12);
  }, [bids, activePlayer]);

  const counts = useMemo(() => {
    let available = 0;
    let sold = 0;
    let unsold = 0;
    players.forEach((p) => {
      if (p.auctionStatus === 'sold') sold += 1;
      else if (p.auctionStatus === 'unsold') unsold += 1;
      else available += 1;
    });
    return { available, sold, unsold };
  }, [players]);

  const setGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        order: number;
        category: string;
        players: Player[];
        available: number;
        sold: number;
        unsold: number;
      }
    >();
    players.forEach((p) => {
      const sName = (p.setName || 'General').trim();
      const sOrder = Number.isFinite(p.setOrder) ? p.setOrder : 99;
      const key = `${sOrder}::${sName}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          name: sName,
          order: sOrder,
          category: p.category || 'B',
          players: [],
          available: 0,
          sold: 0,
          unsold: 0,
        });
      }
      const g = map.get(key)!;
      g.players.push(p);
      if (p.auctionStatus === 'sold') g.sold += 1;
      else if (p.auctionStatus === 'unsold') g.unsold += 1;
      else g.available += 1;
    });
    return Array.from(map.values())
      .map((g) => ({
        ...g,
        players: [...g.players].sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  }, [players]);

  const activeSetGroup = useMemo(() => {
    if (selectedSetKey) {
      const found = setGroups.find((g) => g.key === selectedSetKey);
      if (found) return found;
    }
    return setGroups.find((g) => g.available > 0) || setGroups[0] || null;
  }, [setGroups, selectedSetKey]);

  const queuePlayers = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    const source =
      queueScope === 'active_set' && activeSetGroup ? activeSetGroup.players : players;
    return source
      .filter((p) => {
        if (queueFilter === 'available') return p.auctionStatus === 'available' || p.auctionStatus === 'active';
        return p.auctionStatus === queueFilter;
      })
      .filter((p) => (roleFilter === 'ALL' ? true : p.role === roleFilter))
      .filter((p) =>
        q ? p.name.toLowerCase().includes(q) || p.setName.toLowerCase().includes(q) : true
      )
      .sort((a, b) => a.setOrder - b.setOrder || a.name.localeCompare(b.name));
  }, [players, activeSetGroup, queueScope, queueFilter, roleFilter, queueSearch]);

  const handleQuickBid = async (team: Team, targetAmount: number) => {
    if (!activePlayer || league.lotStatus !== 'bidding') return;
    setBidError('');
    if (hasActiveBid && team.id === leadingTeam?.id) {
      setBidError(`${team.shortCode} already holds the highest bid.`);
      return;
    }
    const minRequired = nextBidAmount;
    if (targetAmount < minRequired - 0.0001) {
      setBidError(`Minimum next bid is ${formatPurse(minRequired, league.currencyUnit)}.`);
      return;
    }
    const check = checkTeamEligibilityForBid(
      team,
      activePlayer,
      targetAmount,
      players,
      league.auctionRules
    );
    if (!check.allowed) {
      setBidError(`${team.name}: ${check.reason}`);
      return;
    }
    setBusy(true);
    try {
      await onPlaceBid(team, Math.round(targetAmount * 100) / 100);
      setCustomBid('');
    } catch (err) {
      setBidError(err instanceof Error ? err.message : 'Bid failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRandomLot = async () => {
    const setPool = activeSetGroup
      ? activeSetGroup.players.filter((p) => p.auctionStatus === 'available')
      : [];
    const pool = setPool.length > 0 ? setPool : players.filter((p) => p.auctionStatus === 'available');
    if (pool.length === 0) return;
    let drawPool = pool;
    if (setPool.length === 0) {
      const minSet = Math.min(...pool.map((p) => p.setOrder));
      drawPool = pool.filter((p) => p.setOrder === minSet);
    }
    const chosen = drawPool[Math.floor(Math.random() * drawPool.length)];
    setBidError('');
    setBusy(true);
    try {
      await onStartLot(chosen);
    } finally {
      setBusy(false);
    }
  };

  const handleSell = async () => {
    if (!activePlayer || !leadingTeam || league.activeBidAmount <= 0) return;
    setBusy(true);
    setBidError('');
    try {
      await onFinalizeSale(activePlayer, leadingTeam, league.activeBidAmount);
    } finally {
      setBusy(false);
    }
  };

  const handleUnsold = async () => {
    if (!activePlayer) return;
    setBusy(true);
    setBidError('');
    try {
      await onMarkUnsold(activePlayer.id);
    } finally {
      setBusy(false);
    }
  };

  const selectedTeam = teams.find((t) => t.id === selectedBidTeamId) || teams[0];

  const timerPct =
    league.auctionRules.timerSeconds > 0
      ? Math.min(100, (remainingSeconds / league.auctionRules.timerSeconds) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Top Row: Stage Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#4D5953] mb-1">
            {counts.sold} Sold · {counts.available} Remaining · {counts.unsold} Unsold · Invite Code:{' '}
            <span className="font-mono font-semibold text-[#111A16]">{league.code}</span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111A16] leading-tight">
            Live Auction Room
          </h1>
        </div>

        {isCommissioner && (
          <div className="flex flex-wrap items-center gap-2">
            {counts.unsold > 0 && league.auctionRules.allowUnsoldReAuction && (
              <button
                type="button"
                disabled={busy}
                onClick={onReAuctionUnsold}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#111A16] bg-[#EBF0EC] hover:bg-[#DFE4DE] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Re-Auction Unsold ({counts.unsold})
              </button>
            )}
            <button
              type="button"
              disabled={busy || counts.available === 0}
              onClick={handleRandomLot}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              {activeSetGroup && activeSetGroup.available > 0
                ? `Random from ${activeSetGroup.name}`
                : 'Draw Next Player'}
            </button>
          </div>
        )}
      </div>

      {/* Sets Selector Strip */}
      {setGroups.length > 0 && (
        <section className="bg-white border border-[#DFE4DE] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#111A16]">
                Auction Sets ({setGroups.length})
              </h2>
              <p className="text-[11px] text-[#6E7B74]">
                Select any set in action — Random Draw pulls exclusively from the highlighted set until it finishes.
              </p>
            </div>
            {activeSetGroup && (
              <span className="text-[11px] font-mono text-[#0F6A46] bg-[#F0F4F1] border border-[#C9DBD0] px-2.5 py-1 rounded">
                Active: {activeSetGroup.name} · {activeSetGroup.available} left
              </span>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {setGroups.map((g) => {
              const isSelected = activeSetGroup?.key === g.key;
              const isDone = g.available === 0;
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => {
                    setSelectedSetKey(g.key);
                    setQueueScope('active_set');
                  }}
                  className={`text-left shrink-0 min-w-[164px] px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#0F6A46] bg-[#0F6A46]/8'
                      : isDone
                      ? 'border-[#EBF0EC] bg-[#F6F7F5] opacity-70 hover:opacity-100'
                      : 'border-[#DFE4DE] bg-white hover:border-[#0F6A46]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-semibold text-[#6E7B74]">
                      Set {g.order} · Cat {g.category}
                    </span>
                    <span
                      className={`font-mono font-semibold ${
                        isDone ? 'text-[#0F6A46]' : 'text-[#B5842A]'
                      }`}
                    >
                      {isDone ? 'Done' : `${g.available} left`}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#111A16] truncate mt-0.5">
                    {g.name}
                  </div>
                  <div className="text-[10px] font-mono text-[#6E7B74] mt-1 tabular-nums">
                    {g.sold} sold · {g.unsold} unsold · {g.players.length} total
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Split: Auction Block + Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols: Active Lot Stage + Paddle Console */}
        <div className="lg:col-span-8 space-y-5">
          {/* Dark Pavilion Active Lot Card */}
          <section className="bg-[#111A16] text-white rounded-xl overflow-hidden">
            {league.lotStatus === 'bidding' && league.lotEndsAt && (
              <div className="h-1 bg-white/10 w-full">
                <div
                  className={`h-full transition-all duration-500 ${
                    remainingSeconds <= 5 ? 'bg-[#B43E32]' : 'bg-[#4CC292]'
                  }`}
                  style={{ width: `${timerPct}%` }}
                />
              </div>
            )}

            <div className="p-6 sm:p-8">
              {!activePlayer ? (
                <div className="py-12 text-center">
                  <Gavel className="w-10 h-10 text-[#6F8279] mx-auto mb-3" />
                  <h2 className="font-display text-3xl font-bold mb-2">
                    No player on the block
                  </h2>
                  <p className="text-sm text-[#B7C4BE] max-w-md mx-auto mb-6">
                    {isCommissioner
                      ? 'Draw the next random player from the current set or select anyone from the queue to open bidding.'
                      : 'Waiting for the commissioner to call the next player to the auction table.'}
                  </p>
                  {isCommissioner && counts.available > 0 && (
                    <button
                      type="button"
                      onClick={handleRandomLot}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F6A46] hover:bg-[#138055] rounded-lg transition-colors cursor-pointer"
                    >
                      <Shuffle className="w-4 h-4" />
                      Call First Player
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#A3B3AC] mb-1.5">
                        {activePlayer.setName} · {ROLE_LABELS[activePlayer.role]} ·{' '}
                        {activePlayer.realTeam || 'Free Agent'} · {activePlayer.country}
                        {activePlayer.isOverseas ? ' (Overseas)' : ''}
                      </p>
                      <h2 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-none">
                        {activePlayer.name}
                      </h2>
                      <p className="text-xs text-[#B7C4BE] mt-2">
                        {activePlayer.battingStyle} · {activePlayer.bowlingStyle} · Base Price{' '}
                        <span className="font-mono text-white">
                          {formatPurse(activePlayer.basePrice, league.currencyUnit)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 text-right shrink-0">
                      {league.lotStatus === 'bidding' ? (
                        <div
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-sm tabular-nums ${
                            remainingSeconds <= 5
                              ? 'bg-[#B43E32]/25 text-[#F6ADA6]'
                              : 'bg-white/10 text-[#E4EAE7]'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          {remainingSeconds}s
                        </div>
                      ) : league.lotStatus === 'sold' ? (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F6A46]/30 text-[#7BE0B2] text-xs font-semibold">
                          <CheckCircle2 className="w-4 h-4" />
                          SOLD
                        </div>
                      ) : league.lotStatus === 'unsold' ? (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#B43E32]/25 text-[#F6ADA6] text-xs font-semibold">
                          <XCircle className="w-4 h-4" />
                          UNSOLD
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Current Bid Display */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-white/15 items-end">
                    <div>
                      <div className="text-xs text-[#A3B3AC] mb-1">
                        {hasActiveBid ? 'Current Highest Bid' : 'Opening Base Bid'}
                      </div>
                      <div className="font-mono text-4xl sm:text-5xl font-semibold tabular-nums leading-none text-[#7BE0B2]">
                        {formatPurse(
                          hasActiveBid ? league.activeBidAmount : activePlayer.basePrice,
                          league.currencyUnit
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-[#A3B3AC] mb-1">Leading Franchise</div>
                      {leadingTeam ? (
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-3 h-3 rounded-xs shrink-0"
                            style={{ backgroundColor: leadingTeam.color }}
                          />
                          <div>
                            <div className="text-lg font-semibold leading-tight">
                              {leadingTeam.name}
                            </div>
                            <div className="text-xs text-[#B7C4BE]">
                              {leadingTeam.managerName}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-sm text-[#8DA097]">No bids yet</div>
                      )}
                    </div>

                    {isCommissioner && league.lotStatus === 'bidding' && (
                      <div className="flex items-center sm:justify-end gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleUnsold}
                          className="px-4 py-2.5 text-xs font-medium text-[#F6ADA6] bg-white/10 hover:bg-[#B43E32]/30 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Unsold
                        </button>
                        <button
                          type="button"
                          disabled={busy || !hasActiveBid}
                          onClick={handleSell}
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-[#111A16] bg-[#7BE0B2] hover:bg-[#61D19E] rounded-lg transition-colors whitespace-nowrap disabled:opacity-40 cursor-pointer"
                        >
                          <Gavel className="w-3.5 h-3.5" />
                          Sold!
                        </button>
                      </div>
                    )}
                    {isCommissioner && league.lotStatus === 'sold' && activePlayer.auctionStatus === 'sold' && onUndoSale && (
                      <div className="flex items-center sm:justify-end gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            const wt = teams.find((t) => t.id === activePlayer.soldToTeamId);
                            if (!wt) return;
                            setBusy(true);
                            try {
                              await onUndoSale(activePlayer, wt, true);
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#F6ADA6] bg-white/10 hover:bg-[#B43E32]/35 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Undo Sold
                        </button>
                      </div>
                    )}
                    {isCommissioner && league.lotStatus === 'unsold' && activePlayer.auctionStatus === 'unsold' && onUndoUnsold && (
                      <div className="flex items-center sm:justify-end gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await onUndoUnsold(activePlayer.id, true);
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#E6C87E] bg-white/10 hover:bg-white/20 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Undo Unsold
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Bidding Paddle Controls */}
          {activePlayer && league.lotStatus === 'bidding' && (
            <section className="bg-white border border-[#DFE4DE] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#111A16]">
                    Place Next Bid ·{' '}
                    <span className="font-mono text-[#0F6A46] tabular-nums">
                      {formatPurse(nextBidAmount, league.currencyUnit)}
                    </span>
                  </h3>
                  <p className="text-xs text-[#6E7B74]">
                    Step increment: +{formatPurse(increment, league.currencyUnit)} · Tap a team paddle to bid instantly
                  </p>
                </div>

                {/* Custom jump bid */}
                {selectedTeam && (
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedBidTeamId}
                      onChange={(e) => setSelectedBidTeamId(e.target.value)}
                      className="px-2.5 py-1.5 text-xs border border-[#C7CFC6] rounded-lg bg-white"
                    >
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.shortCode} · {t.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.25"
                      min={nextBidAmount}
                      value={customBid}
                      onChange={(e) => setCustomBid(e.target.value)}
                      placeholder={`${nextBidAmount}`}
                      className="w-24 px-2.5 py-1.5 text-xs font-mono tabular-nums border border-[#C7CFC6] rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={busy || !customBid}
                      onClick={() => handleQuickBid(selectedTeam, Number(customBid))}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-[#111A16] hover:bg-[#223029] rounded-lg disabled:opacity-40 whitespace-nowrap cursor-pointer"
                    >
                      Jump Bid
                    </button>
                  </div>
                )}
              </div>

              {bidError && (
                <div className="flex items-center gap-2 p-2.5 bg-[#B43E32]/8 border border-[#B43E32]/25 rounded-lg text-xs text-[#B43E32]">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {bidError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {teams.map((team) => {
                  const isLeading = leadingTeam?.id === team.id && hasActiveBid;
                  const eligibility = checkTeamEligibilityForBid(
                    team,
                    activePlayer,
                    nextBidAmount,
                    players,
                    league.auctionRules
                  );
                  const teamPlayers = getTeamSquad(team.id, players);
                  const maxAllowed = computeMaxAllowedBid(
                    team,
                    teamPlayers,
                    league.auctionRules
                  );
                  const remaining = Math.max(0, team.purseTotal - team.purseSpent);

                  return (
                    <button
                      key={team.id}
                      type="button"
                      disabled={busy || isLeading || !eligibility.allowed}
                      onClick={() => handleQuickBid(team, nextBidAmount)}
                      className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        isLeading
                          ? 'border-[#0F6A46] bg-[#0F6A46]/8'
                          : eligibility.allowed
                          ? 'border-[#DFE4DE] bg-white hover:border-[#0F6A46] hover:bg-[#F6F7F5]'
                          : 'border-[#EBF0EC] bg-[#F6F7F5] opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: team.color }}
                          />
                          <span className="text-sm font-semibold text-[#111A16] truncate">
                            {team.name}
                          </span>
                        </div>
                        <span className="text-xs font-mono font-medium text-[#0F6A46] tabular-nums shrink-0">
                          {isLeading ? 'High' : `+Bid`}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[#4D5953] tabular-nums">
                        Left: {formatPurse(remaining, league.currencyUnit)} · Max:{' '}
                        {formatPurse(maxAllowed, league.currencyUnit)}
                      </div>
                      {!eligibility.allowed && !isLeading && (
                        <div className="text-[11px] text-[#B43E32] mt-1 truncate">
                          {eligibility.reason}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Bid History for Active Lot */}
          <section className="bg-white border border-[#DFE4DE] rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[#111A16]">
                {activePlayer ? `Bid History · ${activePlayer.name}` : 'Recent Bid Log'}
              </h3>
              <span className="text-xs font-mono text-[#6E7B74] tabular-nums">
                {activeLotBids.length} bids
              </span>
            </div>
            {activeLotBids.length === 0 ? (
              <p className="text-xs text-[#6E7B74] py-3">
                Bids placed on the active lot will appear here in real time.
              </p>
            ) : (
              <div className="divide-y divide-[#EBF0EC]">
                {activeLotBids.map((b, idx) => (
                  <div key={b.id} className="py-2 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[#6E7B74] w-5">
                        #{activeLotBids.length - idx}
                      </span>
                      <span className="font-medium text-[#111A16]">{b.teamName}</span>
                    </div>
                    <span className="font-mono font-semibold text-[#0F6A46] tabular-nums">
                      {formatPurse(b.amount, league.currencyUnit)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right 4 cols: Player Queue */}
        <aside className="lg:col-span-4 bg-white border border-[#DFE4DE] rounded-xl overflow-hidden flex flex-col max-h-[680px]">
          <div className="p-4 border-b border-[#DFE4DE] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#111A16]">Auction Queue</h3>
              <div className="flex items-center gap-1 text-[10px]">
                <button
                  type="button"
                  onClick={() => setQueueScope('active_set')}
                  className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                    queueScope === 'active_set'
                      ? 'bg-[#0F6A46] text-white'
                      : 'bg-[#EBF0EC] text-[#4D5953]'
                  }`}
                >
                  This Set
                </button>
                <button
                  type="button"
                  onClick={() => setQueueScope('all_sets')}
                  className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                    queueScope === 'all_sets'
                      ? 'bg-[#0F6A46] text-white'
                      : 'bg-[#EBF0EC] text-[#4D5953]'
                  }`}
                >
                  All Sets
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#EBF0EC] rounded-lg">
              {(
                [
                  { id: 'available', label: `Up Next (${counts.available})` },
                  { id: 'unsold', label: `Unsold (${counts.unsold})` },
                  { id: 'sold', label: `Sold (${counts.sold})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setQueueFilter(t.id)}
                  className={`flex-1 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    queueFilter === t.id ? 'bg-white text-[#111A16]' : 'text-[#4D5953]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#6E7B74] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                  placeholder="Search queue..."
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
          </div>

          <div className="divide-y divide-[#EBF0EC] overflow-y-auto flex-1">
            {queuePlayers.map((p, idx) => {
              const prev = queuePlayers[idx - 1];
              const showSetHeader =
                queueScope === 'all_sets' &&
                (!prev || prev.setName !== p.setName || prev.setOrder !== p.setOrder);
              const owners = getPlayerOwners(p)
                .map((oid) => teams.find((t) => t.id === oid))
                .filter(Boolean);
              const isCurrent = p.id === league.activeLotPlayerId && league.lotStatus === 'bidding';
              return (
                <React.Fragment key={p.id}>
                  {showSetHeader && (
                    <div className="px-4 py-1.5 bg-[#F0F4F1] text-[10px] font-bold uppercase tracking-wider text-[#0F6A46]">
                      Set {p.setOrder} · {p.setName}
                    </div>
                  )}
                  <div
                    className={`px-4 py-3 flex items-center justify-between gap-2 ${
                      isCurrent ? 'bg-[#0F6A46]/6' : 'hover:bg-[#F6F7F5]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#111A16] truncate">{p.name}</div>
                      <div className="text-[11px] text-[#6E7B74] truncate">
                        {p.role} · Cat {p.category} · {p.realTeam || 'FA'} · Base {formatPurse(p.basePrice, league.currencyUnit)}
                        {p.isOverseas ? ' · OS' : ''}
                      </div>
                      {p.auctionStatus === 'sold' && owners.length > 0 && (
                        <div className="text-[11px] font-medium text-[#0F6A46] mt-0.5">
                          {owners.map((o) => o!.shortCode).join(' & ')} · {formatPurse(p.soldPrice, league.currencyUnit)}
                        </div>
                      )}
                    </div>

                    {isCommissioner && (
                      <div className="flex items-center gap-1 shrink-0">
                        {p.auctionStatus === 'sold' && onUndoSale && owners[0] && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await onUndoSale(p, owners[0]!, p.id === league.activeLotPlayerId);
                              } finally {
                                setBusy(false);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium text-[#B43E32] bg-[#B43E32]/8 hover:bg-[#B43E32]/15 rounded-md cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Undo
                          </button>
                        )}
                        {p.auctionStatus === 'unsold' && onUndoUnsold && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await onUndoUnsold(p.id, p.id === league.activeLotPlayerId);
                              } finally {
                                setBusy(false);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium text-[#B5842A] bg-[#B5842A]/10 hover:bg-[#B5842A]/20 rounded-md cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Undo
                          </button>
                        )}
                        {p.auctionStatus !== 'sold' && (
                          <button
                            type="button"
                            disabled={busy || isCurrent}
                            onClick={() => onStartLot(p)}
                            className="px-2.5 py-1 text-[11px] font-medium text-[#111A16] bg-[#EBF0EC] hover:bg-[#0F6A46] hover:text-white rounded-md transition-colors whitespace-nowrap disabled:opacity-40 cursor-pointer"
                          >
                            {isCurrent ? 'Live' : 'Nominate'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </React.Fragment>
              );
            })}
            {queuePlayers.length === 0 && (
              <div className="p-8 text-center text-xs text-[#6E7B74]">
                No players match this filter.
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Franchise Purse Summary Board */}
      <section className="bg-white border border-[#DFE4DE] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DFE4DE] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#111A16]">Franchise Purse & Squad Tracker</h2>
          <span className="text-xs text-[#6E7B74]">
            Limits: {league.auctionRules.minSquadSize}–{league.auctionRules.maxSquadSize} players · Max {league.auctionRules.maxOverseas} OS
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DFE4DE] bg-[#F6F7F5] text-xs font-medium text-[#4D5953]">
                <th className="py-2.5 px-5">Franchise</th>
                <th className="py-2.5 px-3 text-right">Purse Left</th>
                <th className="py-2.5 px-3 text-right">Spent</th>
                <th className="py-2.5 px-3 text-right">Max Bid</th>
                <th className="py-2.5 px-3 text-right">Squad</th>
                <th className="py-2.5 px-3 text-right">OS</th>
                <th className="py-2.5 px-5 text-right">BAT / AR / WK / BOWL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF0EC]">
              {teams.map((team) => {
                const squad = getTeamSquad(team.id, players);
                const left = Math.max(0, team.purseTotal - team.purseSpent);
                const maxBid = computeMaxAllowedBid(team, squad, league.auctionRules);
                const bat = squad.filter((p) => p.role === 'BAT').length;
                const ar = squad.filter((p) => p.role === 'AR').length;
                const wk = squad.filter((p) => p.role === 'WK').length;
                const bowl = squad.filter((p) => p.role === 'BOWL').length;
                const os = squad.filter((p) => p.isOverseas).length;

                return (
                  <tr key={team.id} className="hover:bg-[#F6F7F5]/70">
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: team.color }} />
                        <div>
                          <div className="font-medium text-[#111A16]">{team.name}</div>
                          <div className="text-xs text-[#6E7B74]">{team.managerName}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-[#0F6A46] tabular-nums">
                      {formatPurse(left, league.currencyUnit)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-[#4D5953] tabular-nums">
                      {formatPurse(team.purseSpent, league.currencyUnit)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-[#111A16] tabular-nums">
                      {formatPurse(maxBid, league.currencyUnit)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                      {squad.length}/{league.auctionRules.maxSquadSize}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                      {os}/{league.auctionRules.maxOverseas}
                    </td>
                    <td className="py-3 px-5 text-right font-mono text-xs text-[#4D5953] tabular-nums">
                      {bat} / {ar} / {wk} / {bowl}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Remaining Pool & Unsold Tracker */}
      <PlayerPoolPanel
        players={players}
        teams={teams}
        currencyUnit={league.currencyUnit}
        isCommissioner={isCommissioner}
        onBringBackToPool={onBringBackToPool}
        onBringAllUnsoldBack={() => {
          void onReAuctionUnsold();
        }}
        onSelectLot={
          isCommissioner
            ? (playerId) => {
                const pl = players.find((p) => p.id === playerId);
                if (pl) void onStartLot(pl);
              }
            : undefined
        }
        title="Full Remaining Pool & Unsold Players"
      />
    </div>
  );
};

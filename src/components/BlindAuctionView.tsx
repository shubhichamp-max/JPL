import React, { useMemo, useState } from 'react';
import {
  Lock,
  Eye,
  ShieldAlert,
  Gavel,
  ArrowRight,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Shuffle,
  RotateCcw,
  LayoutGrid,
} from 'lucide-react';
import {
  ROLE_LABELS,
  type BlindBundle,
  type League,
  type Player,
  type PlayerCategory,
  type Team,
} from '../types/cricket';
import {
  computeBlindRevealInsights,
  formatPurse,
  getDropMinBid,
  getNextBlindBidAmount,
  getStealCost,
  getTeamSquad,
  isValidBlindBid,
  rankBlindBids,
} from '../utils/scoring';
import { PlayerPoolPanel } from './PlayerPoolPanel';

interface BlindAuctionViewProps {
  league: League;
  teams: Team[];
  players: Player[];
  bundles: BlindBundle[];
  isCommissioner: boolean;
  onActivateBundle: (bundleId: string) => Promise<void>;
  onSubmitBlindBid: (bundle: BlindBundle, team: Team, amount: number) => Promise<void>;
  onConfirmBlindBid: (bundle: BlindBundle, team: Team) => Promise<void>;
  onRevealBundle: (bundle: BlindBundle) => Promise<void>;
  onPlaceTieBreakBid: (bundle: BlindBundle, team: Team, amount: number) => Promise<void>;
  onSettleTieBreak: (bundle: BlindBundle) => Promise<void>;
  onApplyForceDecision: (
    bundle: BlindBundle,
    forcingTeam: Team | null,
    option: '' | 'A' | 'B'
  ) => Promise<void>;
  onResolveBundle: (params: {
    bundle: BlindBundle;
    playerA: Player;
    playerB: Player;
    winnerTeam: Team;
    runnerUpTeams: Team[];
    option: 'A' | 'B';
    winnerPickedPlayerId: string;
    winnerPaid: number;
    runnerUpPaid: number;
    forcedByTeam: Team | null;
  }) => Promise<void>;
  onDropPlayer: (player: Player, team: Team) => Promise<void>;
  onFinalizeDropSale: (player: Player, team: Team, price: number) => Promise<void>;
  onBringBackToPool?: (playerId: string) => void;
  onBringAllUnsoldBack?: () => void;
  onUndoBundleResolution?: (params: {
    bundle: BlindBundle;
    playerA: Player;
    playerB: Player;
  }) => Promise<void>;
  onReorganizeBundleSets?: (
    updates: Array<{
      bundleId: string;
      setName: string;
      phase: 'marquee' | 'open';
      category: PlayerCategory;
      minBid: number;
      playerAId: string;
      playerBId: string;
      setOrder: number;
    }>
  ) => Promise<void>;
}

export const BlindAuctionView: React.FC<BlindAuctionViewProps> = ({
  league,
  teams,
  players,
  bundles,
  isCommissioner,
  onActivateBundle,
  onSubmitBlindBid,
  onConfirmBlindBid,
  onRevealBundle,
  onPlaceTieBreakBid,
  onSettleTieBreak,
  onApplyForceDecision,
  onResolveBundle,
  onDropPlayer,
  onFinalizeDropSale,
  onBringBackToPool,
  onBringAllUnsoldBack,
  onUndoBundleResolution,
  onReorganizeBundleSets,
}) => {
  const [selectedBidTeamId, setSelectedBidTeamId] = useState(teams[0]?.id || '');
  const [bidInput, setBidInput] = useState('');
  const [bidError, setBidError] = useState('');
  const [tieBidInput, setTieBidInput] = useState('');
  const [forceActorTeamId, setForceActorTeamId] = useState('');
  const [bundleFilter, setBundleFilter] = useState<'all' | 'marquee' | 'open' | 'resolved'>('all');
  const [selectedSetName, setSelectedSetName] = useState<string>('');
  const [showResizePanel, setShowResizePanel] = useState(false);
  const [resizeBundleSize, setResizeBundleSize] = useState(5);
  const [dropPanelTeamId, setDropPanelTeamId] = useState(teams[0]?.id || '');
  const [dropSalePrices, setDropSalePrices] = useState<Record<string, string>>({});
  const [dropSaleTeams, setDropSaleTeams] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const sortedBundles = useMemo(
    () => [...bundles].sort((a, b) => a.bundleNumber - b.bundleNumber),
    [bundles]
  );

  const activeBundle = useMemo(() => {
    const byId = sortedBundles.find((b) => b.id === league.blindRules.activeBundleId);
    if (byId) return byId;
    return (
      sortedBundles.find((b) => b.status !== 'resolved' && b.status !== 'upcoming') ||
      sortedBundles.find((b) => b.status === 'upcoming') ||
      sortedBundles[0] ||
      null
    );
  }, [sortedBundles, league.blindRules.activeBundleId]);

  const playerById = useMemo(() => {
    const map: Record<string, Player> = {};
    players.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [players]);

  const teamById = useMemo(() => {
    const map: Record<string, Team> = {};
    teams.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [teams]);

  const resolvedCount = sortedBundles.filter((b) => b.status === 'resolved').length;
  const completedRounds = Math.floor(resolvedCount / 5);
  const droppedPoolPlayers = players.filter((p) => p.isDroppedPool && p.auctionStatus === 'available');

  const bundleSetGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        phase: 'marquee' | 'open';
        category: PlayerCategory;
        bundles: BlindBundle[];
        resolved: number;
        firstBundleNumber: number;
      }
    >();
    sortedBundles.forEach((b) => {
      const sName = (b.setName || `${b.phase === 'marquee' ? 'Marquee' : 'Open'} Set`).trim();
      if (!map.has(sName)) {
        map.set(sName, {
          name: sName,
          phase: b.phase,
          category: b.category,
          bundles: [],
          resolved: 0,
          firstBundleNumber: b.bundleNumber,
        });
      }
      const g = map.get(sName)!;
      g.bundles.push(b);
      if (b.status === 'resolved') g.resolved += 1;
    });
    return Array.from(map.values()).sort((a, b) => a.firstBundleNumber - b.firstBundleNumber);
  }, [sortedBundles]);

  const activeSetGroup = useMemo(() => {
    if (selectedSetName) {
      const found = bundleSetGroups.find((g) => g.name === selectedSetName);
      if (found) return found;
    }
    if (activeBundle) {
      const match = bundleSetGroups.find((g) => g.bundles.some((b) => b.id === activeBundle.id));
      if (match) return match;
    }
    return bundleSetGroups[0] || null;
  }, [bundleSetGroups, selectedSetName, activeBundle]);

  const filteredBundles = useMemo(() => {
    return sortedBundles.filter((b) => {
      if (bundleFilter === 'marquee') return b.phase === 'marquee';
      if (bundleFilter === 'open') return b.phase === 'open';
      if (bundleFilter === 'resolved') return b.status === 'resolved';
      return true;
    });
  }, [sortedBundles, bundleFilter]);

  const handleApplyResize = async (sizePerSet: number) => {
    if (!onReorganizeBundleSets || sortedBundles.length === 0) return;
    const safeSize = Math.max(2, Math.min(20, Math.round(sizePerSet)));
    setBusy(true);
    try {
      const updates = sortedBundles.map((b, idx) => {
        const setIdx = Math.floor(idx / safeSize);
        const setOrder = setIdx + 1;
        const phase: 'marquee' | 'open' = setIdx === 0 || b.category === 'A' ? 'marquee' : 'open';
        return {
          bundleId: b.id,
          setName: `${phase === 'marquee' ? 'Marquee' : 'Open'} Set ${setOrder} (${safeSize})`,
          phase,
          category: b.category,
          minBid: b.minBid,
          playerAId: b.playerAId,
          playerBId: b.playerBId,
          setOrder,
        };
      });
      await onReorganizeBundleSets(updates);
      setSelectedSetName(updates[0]?.setName || '');
      setShowResizePanel(false);
    } finally {
      setBusy(false);
    }
  };

  const pA = activeBundle ? playerById[activeBundle.playerAId] : null;
  const pB = activeBundle ? playerById[activeBundle.playerBId] : null;

  const ranking = useMemo(
    () => (activeBundle ? rankBlindBids(activeBundle.bids) : null),
    [activeBundle]
  );

  const revealInsights = useMemo(
    () =>
      activeBundle
        ? computeBlindRevealInsights(activeBundle, teams, league.blindRules)
        : null,
    [activeBundle, teams, league.blindRules]
  );

  const confirmations = activeBundle?.bidConfirmations || {};
  const confirmedCount = teams.filter((t) => Boolean(confirmations[t.id])).length;
  const submittedCount = teams.filter(
    (t) => Boolean(activeBundle?.bids && activeBundle.bids[t.id] > 0)
  ).length;
  const allConfirmed = teams.length > 0 && confirmedCount === teams.length;

  const bidTeam = teamById[selectedBidTeamId] || teams[0] || null;
  const bidTeamRemaining = bidTeam ? Math.max(0, bidTeam.purseTotal - bidTeam.purseSpent) : 0;
  const bidTeamSavedAmount =
    bidTeam && activeBundle?.bids ? activeBundle.bids[bidTeam.id] || 0 : 0;
  const bidTeamConfirmed = Boolean(bidTeam && confirmations[bidTeam.id]);

  const handleBlindSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBundle || !bidTeam || bidTeamConfirmed) return;
    setBidError('');
    const amt = Number(bidInput);
    const check = isValidBlindBid(amt, activeBundle.minBid, bidTeamRemaining, league.blindRules);
    if (!check.valid) {
      setBidError(check.reason || 'Invalid bid.');
      return;
    }
    setBusy(true);
    try {
      await onSubmitBlindBid(activeBundle, bidTeam, amt);
      setBidInput('');
    } catch (err) {
      setBidError(err instanceof Error ? err.message : 'Could not save bid.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmBid = async (team: Team) => {
    if (!activeBundle) return;
    const saved = activeBundle.bids?.[team.id] || 0;
    if (saved <= 0) {
      setBidError(`Save a sealed bid for ${team.shortCode} before confirming.`);
      return;
    }
    setBidError('');
    setBusy(true);
    try {
      await onConfirmBlindBid(activeBundle, team);
      // Auto-advance selector to next unconfirmed manager for smooth hotseat play
      const nextUnconfirmed = teams.find(
        (t) => t.id !== team.id && !confirmations[t.id]
      );
      if (nextUnconfirmed) setSelectedBidTeamId(nextUnconfirmed.id);
    } catch (err) {
      setBidError(err instanceof Error ? err.message : 'Could not confirm bid.');
    } finally {
      setBusy(false);
    }
  };

  const handleReveal = async () => {
    if (!activeBundle) return;
    setBidError('');
    if (Object.keys(activeBundle.bids || {}).length === 0) {
      setBidError('Submit at least one blind bid before revealing.');
      return;
    }
    setBusy(true);
    try {
      await onRevealBundle(activeBundle);
    } finally {
      setBusy(false);
    }
  };

  const handleTieBid = async (team: Team) => {
    if (!activeBundle) return;
    setBidError('');
    const currentHigh = activeBundle.bidOffHighBid || activeBundle.winnerBid || activeBundle.minBid;
    const minNext = getNextBlindBidAmount(currentHigh, activeBundle.minBid, league.blindRules);
    const amt = tieBidInput ? Number(tieBidInput) : minNext;
    const rem = Math.max(0, team.purseTotal - team.purseSpent);
    const check = isValidBlindBid(amt, minNext, rem, league.blindRules);
    if (!check.valid) {
      setBidError(check.reason || `Bid must be at least ${minNext}.`);
      return;
    }
    setBusy(true);
    try {
      await onPlaceTieBreakBid(activeBundle, team, amt);
      setTieBidInput('');
    } finally {
      setBusy(false);
    }
  };

  const handleChoice = async (option: 'A' | 'B', pickedPlayerId?: string) => {
    if (!activeBundle || !pA || !pB) return;
    const winnerTeam = teamById[activeBundle.winnerTeamId];
    if (!winnerTeam) return;
    const runnerUpTeams = activeBundle.runnerUpTeamIds
      .map((id) => teamById[id])
      .filter((t): t is Team => Boolean(t));
    const stealCost = getStealCost(activeBundle.winnerBid, league.blindRules.stealMultiplier);
    const winnerRem = Math.max(0, winnerTeam.purseTotal - winnerTeam.purseSpent);

    if (option === 'A' && stealCost > winnerRem) {
      setBidError(
        `${winnerTeam.shortCode} needs ${formatPurse(stealCost, 'pts')} for Steal (1.75×), only ${formatPurse(winnerRem, 'pts')} left. Option B (Split) is mandatory.`
      );
      return;
    }

    const forcedByTeam = activeBundle.forcedByTeamId
      ? teamById[activeBundle.forcedByTeamId] || null
      : null;

    setBusy(true);
    setBidError('');
    try {
      await onResolveBundle({
        bundle: activeBundle,
        playerA: pA,
        playerB: pB,
        winnerTeam,
        runnerUpTeams,
        option,
        winnerPickedPlayerId: option === 'B' ? pickedPlayerId || pA.id : '',
        winnerPaid: option === 'A' ? stealCost : activeBundle.winnerBid,
        runnerUpPaid: option === 'B' ? activeBundle.runnerUpBid : 0,
        forcedByTeam,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleNextBundle = async () => {
    const next = sortedBundles.find(
      (b) => b.status === 'upcoming' || (b.id !== activeBundle?.id && b.status !== 'resolved')
    );
    if (!next) return;
    setBusy(true);
    try {
      await onActivateBundle(next.id);
    } finally {
      setBusy(false);
    }
  };

  const dropTeam = teamById[dropPanelTeamId] || teams[0] || null;
  const dropTeamPlayers = dropTeam ? getTeamSquad(dropTeam.id, players) : [];

  const winnerTeamObj = activeBundle ? teamById[activeBundle.winnerTeamId] : null;
  const stealCost = activeBundle
    ? getStealCost(activeBundle.winnerBid, league.blindRules.stealMultiplier)
    : 0;
  const winnerCanSteal = winnerTeamObj
    ? winnerTeamObj.purseTotal - winnerTeamObj.purseSpent >= stealCost
    : false;

  const eligibleForceTeams = activeBundle
    ? activeBundle.runnerUpTeamIds
        .map((id) => teamById[id])
        .filter((t): t is Team => Boolean(t && t.forceDecisionTokens > 0))
    : [];

  const activeForceActor =
    eligibleForceTeams.find((t) => t.id === forceActorTeamId) || eligibleForceTeams[0] || null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#4D5953] mb-1">
            Split or Steal · {resolvedCount}/{sortedBundles.length} Bundles Resolved ·{' '}
            {league.tournamentPreset} 58-Player Pool · Purse{' '}
            <span className="font-mono font-semibold text-[#111A16]">
              {formatPurse(league.auctionRules.pursePerTeam, 'pts')}
            </span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111A16] leading-tight">
            2-Player Bundle Blind Auction
          </h1>
        </div>
        <div className="text-xs font-mono text-[#4D5953] bg-white border border-[#DFE4DE] rounded-lg px-3.5 py-2 self-start">
          Min Bids — A: <strong className="text-[#111A16]">400</strong> · B:{' '}
          <strong className="text-[#111A16]">200</strong> · C:{' '}
          <strong className="text-[#111A16]">50</strong> · Steps: 5 / 10 / 25
        </div>
      </div>

      {/* Full-Set Bundle Overview (5 / 7 / 10+ bundles visible together) */}
      {bundleSetGroups.length > 0 && (
        <section className="bg-white border border-[#DFE4DE] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#111A16]">
                <LayoutGrid className="w-3.5 h-3.5 text-[#0F6A46]" />
                Bundle Sets ({bundleSetGroups.length} sets · {sortedBundles.length} bundles)
              </h2>
              <p className="text-[11px] text-[#6E7B74] mt-0.5">
                View the entire active set at once (5, 7, or 10 bundles together) and pick any bundle to run blind bids.
              </p>
            </div>
            {isCommissioner && onReorganizeBundleSets && (
              <button
                type="button"
                onClick={() => setShowResizePanel((v) => !v)}
                className="px-3 py-1.5 text-[11px] font-semibold text-[#0F6A46] bg-[#F0F4F1] border border-[#C9DBD0] rounded-lg hover:bg-[#E1EAE4] transition-colors cursor-pointer"
              >
                {showResizePanel ? 'Hide Set Sizing' : 'Resize Sets (5 / 7 / 10)'}
              </button>
            )}
          </div>

          {showResizePanel && isCommissioner && onReorganizeBundleSets && (
            <div className="p-3.5 bg-[#F6F7F5] border border-[#DFE4DE] rounded-lg flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-[#111A16]">Bundles per set:</span>
              {[5, 7, 10].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  disabled={busy}
                  onClick={() => handleApplyResize(sz)}
                  className="px-3 py-1 text-xs font-semibold bg-white border border-[#C7CFC6] hover:border-[#0F6A46] hover:text-[#0F6A46] rounded cursor-pointer disabled:opacity-40"
                >
                  {sz} per set
                </button>
              ))}
              <div className="flex items-center gap-1.5 ml-auto">
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={resizeBundleSize}
                  onChange={(e) => setResizeBundleSize(Number(e.target.value))}
                  className="w-16 px-2 py-1 text-xs font-mono border border-[#C7CFC6] rounded bg-white"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleApplyResize(resizeBundleSize)}
                  className="px-3 py-1 text-xs font-semibold bg-[#0F6A46] text-white rounded hover:bg-[#0B5236] cursor-pointer disabled:opacity-40"
                >
                  Apply Custom
                </button>
              </div>
            </div>
          )}

          {/* Set Tabs */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {bundleSetGroups.map((g) => {
              const selected = activeSetGroup?.name === g.name;
              const isDone = g.resolved === g.bundles.length;
              return (
                <button
                  key={g.name}
                  type="button"
                  onClick={() => setSelectedSetName(g.name)}
                  className={`text-left shrink-0 min-w-[165px] px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#0F6A46] bg-[#0F6A46]/8'
                      : 'border-[#DFE4DE] bg-white hover:border-[#0F6A46]/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="uppercase text-[#6E7B74]">
                      {g.bundles.length} bundles · Cat {g.category}
                    </span>
                    <span className={isDone ? 'text-[#0F6A46] font-semibold' : 'text-[#B5842A] font-semibold'}>
                      {g.resolved}/{g.bundles.length}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#111A16] truncate mt-0.5">{g.name}</div>
                </button>
              );
            })}
          </div>

          {/* Active Set Full Bundle Grid */}
          {activeSetGroup && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
              {activeSetGroup.bundles.map((b) => {
                const a = playerById[b.playerAId];
                const plB = playerById[b.playerBId];
                const isActive = activeBundle?.id === b.id;
                const wTeam = teamById[b.winnerTeamId];
                return (
                  <div
                    key={b.id}
                    className={`p-3 rounded-lg border flex flex-col justify-between gap-2 transition-colors ${
                      isActive
                        ? 'border-[#0F6A46] bg-[#0F6A46]/6 ring-1 ring-[#0F6A46]/40'
                        : b.status === 'resolved'
                        ? 'border-[#DFE4DE] bg-[#F6F7F5]'
                        : 'border-[#DFE4DE] bg-white hover:border-[#0F6A46]/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void onActivateBundle(b.id)}
                      className="text-left space-y-1.5 cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="font-semibold text-[#111A16]">
                          #{b.bundleNumber} · Cat {b.category}
                        </span>
                        <span
                          className={
                            b.status === 'resolved'
                              ? 'text-[#0F6A46] font-semibold'
                              : isActive
                              ? 'text-[#B5842A] font-semibold'
                              : 'text-[#6E7B74]'
                          }
                        >
                          {b.status === 'resolved'
                            ? b.chosenOption === 'A'
                              ? 'Steal'
                              : 'Split'
                            : isActive
                            ? 'Active'
                            : 'Upcoming'}
                        </span>
                      </div>
                      <div className="space-y-1">
                        {[a, plB].map((pl, i) => (
                          <div key={i} className="text-xs leading-tight">
                            <span className="font-semibold text-[#111A16]">
                              {pl?.name || `Player ${i === 0 ? 'A' : 'B'}`}
                            </span>
                            {pl && (
                              <span className="block text-[10px] text-[#6E7B74]">
                                {pl.role} · {pl.realTeam}{pl.isOverseas ? ' · OS' : ''}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </button>

                    <div className="pt-2 border-t border-[#EBF0EC] flex items-center justify-between gap-1 text-[10px]">
                      {b.status === 'resolved' && wTeam ? (
                        <span className="text-[#4D5953] truncate">
                          {wTeam.shortCode} ({formatPurse(b.winnerPaid, 'pts')})
                        </span>
                      ) : (
                        <span className="font-mono text-[#6E7B74]">Min {b.minBid}</span>
                      )}
                      {b.status === 'resolved' && isCommissioner && onUndoBundleResolution && a && plB ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await onUndoBundleResolution({ bundle: b, playerA: a, playerB: plB });
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold text-[#B43E32] bg-[#B43E32]/10 hover:bg-[#B43E32]/20 rounded cursor-pointer"
                        >
                          <RotateCcw className="w-2.5 h-2.5" />
                          Undo
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void onActivateBundle(b.id)}
                          className="font-semibold text-[#0F6A46] hover:underline cursor-pointer"
                        >
                          {isActive ? 'Focused' : 'Open'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Main Split: Active Bundle Stage + Bundles Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          {!activeBundle || !pA || !pB ? (
            <div className="bg-white border border-[#DFE4DE] rounded-xl p-10 text-center">
              <Gavel className="w-8 h-8 text-[#6E7B74] mx-auto mb-3" />
              <h2 className="font-display text-2xl font-bold text-[#111A16] mb-1">
                No bundles configured yet
              </h2>
              <p className="text-sm text-[#4D5953]">
                Switch to the Rules tab and load the 58-player SA20 bundle pool to begin Split or Steal.
              </p>
            </div>
          ) : (
            <section className="bg-[#111A16] text-white rounded-xl overflow-hidden">
              {/* Top Bundle Strip */}
              <div className="px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#B7C4BE]">
                  <span className="font-mono font-semibold text-[#7BE0B2]">
                    Bundle #{activeBundle.bundleNumber}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{activeBundle.phase} Phase</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeBundle.setName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-white font-medium">Category {activeBundle.category}</span>
                </div>
                <div className="text-xs font-mono text-[#E6C87E] tabular-nums">
                  Min Bid: {formatPurse(activeBundle.minBid, 'pts')}
                </div>
              </div>

              {/* 2-Player Cards Side by Side */}
              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[pA, pB].map((pl, idx) => (
                  <div
                    key={pl.id}
                    className="bg-white/6 border border-white/12 rounded-lg p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-[#A3B3AC] mb-1">
                        <span>Player {idx === 0 ? 'A' : 'B'} · {pl.realTeam}</span>
                        <span>{pl.country}{pl.isOverseas ? ' · OS' : ''}</span>
                      </div>
                      <h2 className="font-display text-3xl font-bold leading-tight text-white">
                        {pl.name}
                      </h2>
                      <p className="text-xs text-[#C8D2CD] mt-1">
                        {ROLE_LABELS[pl.role]} · {pl.battingStyle}
                      </p>
                    </div>
                    <div className="text-[11px] text-[#8DA097] mt-3 pt-2 border-t border-white/10">
                      {pl.bowlingStyle}
                    </div>
                  </div>
                ))}
              </div>

              {/* Phase-Specific Resolution Body */}
              <div className="px-6 pb-6 space-y-4">
                {bidError && (
                  <div className="flex items-center gap-2 p-3 bg-[#B43E32]/20 border border-[#B43E32]/40 rounded-lg text-xs text-[#F6ADA6]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {bidError}
                  </div>
                )}

                {/* STAGE 1: SEALED BLIND BIDDING (Edit until Confirm, Reveal when ALL confirm) */}
                {activeBundle.status === 'bidding' && (
                  <div className="bg-white/5 border border-white/12 rounded-lg p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-sm font-semibold">
                          <Lock className="w-4 h-4 text-[#7BE0B2]" />
                          Step 1 · Sealed Blind Bids · Confirmed {confirmedCount}/{teams.length}
                        </div>
                        <p className="text-[11px] text-[#A3B3AC] mt-0.5">
                          Amounts remain hidden from everyone. Change your bid freely until you click <strong>Confirm Bid</strong>. Bids reveal automatically once all {teams.length} managers confirm.
                        </p>
                      </div>
                      {isCommissioner && (
                        <button
                          type="button"
                          disabled={busy || submittedCount === 0}
                          onClick={handleReveal}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-[#111A16] bg-[#7BE0B2] hover:bg-[#61D19E] rounded-lg transition-colors disabled:opacity-40 cursor-pointer"
                          title={
                            allConfirmed
                              ? 'All managers confirmed — ready to reveal'
                              : 'Commissioner override reveal before everyone confirms'
                          }
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {allConfirmed ? 'Reveal All Bids' : 'Force Reveal'}
                        </button>
                      )}
                    </div>

                    {/* Confirmation Progress Bar */}
                    <div className="space-y-1">
                      <div className="h-1.5 w-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#7BE0B2] transition-all duration-300"
                          style={{
                            width: `${teams.length > 0 ? (confirmedCount / teams.length) * 100 : 0}%`,
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-mono text-[#8DA097] tabular-nums">
                        <span>{submittedCount} drafts saved</span>
                        <span>{confirmedCount} confirmed & locked</span>
                      </div>
                    </div>

                    {/* Submit / Update Blind Bid Form */}
                    <form onSubmit={handleBlindSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] text-[#A3B3AC] mb-1">Manager</label>
                        <select
                          value={selectedBidTeamId}
                          onChange={(e) => {
                            setSelectedBidTeamId(e.target.value);
                            setBidInput('');
                            setBidError('');
                          }}
                          className="w-full px-3 py-2 text-sm bg-[#1A2620] border border-white/20 rounded-lg text-white"
                        >
                          {teams.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.shortCode} · {t.name} ({formatPurse(Math.max(0, t.purseTotal - t.purseSpent), 'pts')} left)
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] text-[#A3B3AC] mb-1">
                          {bidTeamConfirmed
                            ? 'Bid Confirmed & Locked'
                            : bidTeamSavedAmount > 0
                            ? `Update Secret Bid (draft saved)`
                            : `Secret Bid (min ${activeBundle.minBid})`}
                        </label>
                        <input
                          type="password"
                          inputMode="numeric"
                          disabled={bidTeamConfirmed || busy}
                          value={bidInput}
                          onChange={(e) => setBidInput(e.target.value.replace(/[^0-9]/g, ''))}
                          placeholder={
                            bidTeamConfirmed
                              ? 'Locked'
                              : bidTeamSavedAmount > 0
                              ? 'Enter new amount to change'
                              : `e.g. ${activeBundle.minBid + 200}`
                          }
                          className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#1A2620] border border-white/20 rounded-lg text-white placeholder:text-white/30 disabled:opacity-45"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <button
                          type="submit"
                          disabled={busy || bidTeamConfirmed || !bidInput}
                          className="w-full px-3 py-2 text-xs font-semibold text-white bg-[#1E3A5F] hover:bg-[#284D7D] rounded-lg disabled:opacity-40 cursor-pointer"
                        >
                          {bidTeamSavedAmount > 0 ? 'Update Draft' : 'Save Draft'}
                        </button>
                      </div>
                      <div className="sm:col-span-2">
                        <button
                          type="button"
                          disabled={busy || bidTeamConfirmed || bidTeamSavedAmount <= 0 || !bidTeam}
                          onClick={() => bidTeam && handleConfirmBid(bidTeam)}
                          className="w-full px-3 py-2 text-xs font-semibold text-[#111A16] bg-[#7BE0B2] hover:bg-[#61D19E] rounded-lg disabled:opacity-40 cursor-pointer"
                        >
                          {bidTeamConfirmed ? 'Confirmed' : 'Confirm'}
                        </button>
                      </div>
                    </form>

                    {/* Sealed Status Indicators (NEVER show bid amounts before reveal!) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                      {teams.map((t) => {
                        const hasBid = Boolean(activeBundle.bids && activeBundle.bids[t.id] > 0);
                        const isConfirmed = Boolean(confirmations[t.id]);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setSelectedBidTeamId(t.id);
                              setBidInput('');
                            }}
                            className={`px-3 py-2 rounded-md border text-xs flex items-center justify-between transition-colors ${
                              isConfirmed
                                ? 'border-[#7BE0B2]/50 bg-[#7BE0B2]/12 text-[#7BE0B2]'
                                : hasBid
                                ? 'border-[#E6C87E]/45 bg-[#E6C87E]/10 text-[#F4D996]'
                                : 'border-white/10 bg-white/3 text-[#8DA097] hover:border-white/25'
                            }`}
                          >
                            <span className="font-semibold truncate">{t.shortCode}</span>
                            <span className="font-mono text-[10px] uppercase">
                              {isConfirmed ? 'Confirmed' : hasBid ? 'Draft' : 'Pending'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* STAGE 2: 1ST-PLACE TIE-BREAKER OPEN BID-OFF */}
                {activeBundle.status === 'tiebreak' && (
                  <div className="bg-[#B5842A]/15 border border-[#E6C87E]/40 rounded-lg p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[#F4D996]">
                          Step 2 · 1st-Place Tie-Breaker Bid-Off
                        </div>
                        <p className="text-xs text-[#E5DFD0] mt-0.5">
                          Only tied leaders bid openly in ascending increments. Winner’s final bid becomes official; runner-up keeps their original blind bid (
                          {formatPurse(activeBundle.winnerBid, 'pts')}).
                        </p>
                      </div>
                      {isCommissioner && (
                        <button
                          type="button"
                          disabled={busy || !activeBundle.bidOffHighTeamId}
                          onClick={() => onSettleTieBreak(activeBundle)}
                          className="px-4 py-1.5 text-xs font-semibold text-[#111A16] bg-[#E6C87E] hover:bg-[#D5B566] rounded-lg disabled:opacity-40 cursor-pointer"
                        >
                          Settle Bid-Off
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-black/25 rounded-lg px-4 py-3">
                      <div>
                        <span className="text-[#A3B3AC]">Current Bid-Off High: </span>
                        <span className="font-mono text-base font-semibold text-white tabular-nums">
                          {formatPurse(activeBundle.bidOffHighBid || activeBundle.winnerBid, 'pts')}
                        </span>
                      </div>
                      <div className="text-[#E6C87E]">
                        Leader: {teamById[activeBundle.bidOffHighTeamId]?.name || 'Place opening raise'}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        value={tieBidInput}
                        onChange={(e) => setTieBidInput(e.target.value)}
                        placeholder={`Next: ${getNextBlindBidAmount(activeBundle.bidOffHighBid || activeBundle.winnerBid, activeBundle.minBid, league.blindRules)}`}
                        className="w-36 px-3 py-1.5 text-xs font-mono tabular-nums bg-[#1A2620] border border-white/20 rounded-lg text-white"
                      />
                      {activeBundle.bidOffTeamIds.map((tid) => {
                        const t = teamById[tid];
                        if (!t) return null;
                        const isLead = activeBundle.bidOffHighTeamId === tid;
                        return (
                          <button
                            key={tid}
                            type="button"
                            disabled={busy || isLead}
                            onClick={() => handleTieBid(t)}
                            className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F6A46] hover:bg-[#138055] rounded-lg disabled:opacity-40 cursor-pointer"
                          >
                            Raise for {t.shortCode}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Revealed Bid Ranking Table WITH INSIGHTS (shown in force_check, choose, resolved) */}
                {(activeBundle.status === 'force_check' ||
                  activeBundle.status === 'choose' ||
                  activeBundle.status === 'resolved') &&
                  revealInsights && (
                    <div className="bg-white/5 border border-white/12 rounded-lg overflow-hidden">
                      <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#7BE0B2]">
                          Bid Reveal Results & Strategic Insights
                        </span>
                        {activeBundle.isSecondPlaceTie && (
                          <span className="text-[11px] font-mono font-bold text-[#E6C87E]">
                            2nd / 3rd Place Tie
                          </span>
                        )}
                      </div>

                      {/* KPI Insight Strip */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/10 border-b border-white/10 bg-black/20">
                        <div className="px-3.5 py-2.5">
                          <div className="text-[10px] uppercase tracking-wider text-[#8DA097]">Winning Bid</div>
                          <div className="font-mono text-base font-bold text-[#7BE0B2] tabular-nums">
                            {formatPurse(revealInsights.highestBid, 'pts')}
                          </div>
                        </div>
                        <div className="px-3.5 py-2.5">
                          <div className="text-[10px] uppercase tracking-wider text-[#8DA097]">Spread vs 2nd</div>
                          <div className="font-mono text-base font-bold text-[#E6C87E] tabular-nums">
                            +{formatPurse(revealInsights.spread, 'pts')}
                          </div>
                        </div>
                        <div className="px-3.5 py-2.5">
                          <div className="text-[10px] uppercase tracking-wider text-[#8DA097]">Avg Bid</div>
                          <div className="font-mono text-base font-bold text-white tabular-nums">
                            {formatPurse(revealInsights.averageBid, 'pts')}
                          </div>
                        </div>
                        <div className="px-3.5 py-2.5">
                          <div className="text-[10px] uppercase tracking-wider text-[#8DA097]">Total Demand</div>
                          <div className="font-mono text-base font-bold text-white tabular-nums">
                            {formatPurse(revealInsights.totalVolume, 'pts')}
                          </div>
                        </div>
                      </div>

                      {/* Strategic Callout */}
                      {revealInsights.callout && (
                        <div className="px-4 py-2 bg-[#0F6A46]/15 border-b border-white/10 text-[11px] text-[#DCE6E0]">
                          <span className="font-bold uppercase tracking-wider text-[#7BE0B2] mr-1.5">
                            Insight:
                          </span>
                          {revealInsights.callout}
                        </div>
                      )}

                      {/* Comparison Table */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-black/25 text-[10px] uppercase tracking-[0.12em] text-[#8DA097]">
                            <tr>
                              <th className="px-3 py-2">Rank</th>
                              <th className="px-2 py-2">Manager</th>
                              <th className="px-2 py-2 text-right">Bid</th>
                              <th className="px-2 py-2 text-right">Gap</th>
                              <th className="px-2 py-2 text-right">% Purse</th>
                              <th className="px-2 py-2 text-right">1.75× Steal</th>
                              <th className="px-3 py-2 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/8">
                            {revealInsights.rows.map((row) => (
                              <tr
                                key={row.team.id}
                                className={row.isWinner ? 'bg-[#7BE0B2]/12' : ''}
                              >
                                <td className="px-3 py-2 font-mono text-[#A3B3AC] tabular-nums">
                                  #{row.rank}
                                </td>
                                <td className="px-2 py-2">
                                  <div className="font-semibold text-white">{row.team.name}</div>
                                  <div className="text-[10px] text-[#8DA097]">{row.team.shortCode}</div>
                                </td>
                                <td className="px-2 py-2 text-right font-mono font-bold text-white tabular-nums">
                                  {formatPurse(row.bid, 'pts')}
                                </td>
                                <td className="px-2 py-2 text-right font-mono text-[#A3B3AC] tabular-nums">
                                  {row.gapFromWinner === 0 ? '—' : `-${formatPurse(row.gapFromWinner, 'pts')}`}
                                </td>
                                <td className="px-2 py-2 text-right font-mono text-[#C8D2CD] tabular-nums">
                                  {row.pctOfPurseLeft.toFixed(1)}%
                                </td>
                                <td
                                  className={`px-2 py-2 text-right font-mono tabular-nums ${
                                    row.canAffordSteal ? 'text-[#E6C87E]' : 'text-[#F2A29B]'
                                  }`}
                                >
                                  {formatPurse(row.stealCost, 'pts')}
                                </td>
                                <td className="px-3 py-2 text-right whitespace-nowrap">
                                  <span
                                    className={`font-mono text-[10px] font-bold uppercase ${
                                      row.isWinner
                                        ? 'text-[#7BE0B2]'
                                        : row.isRunnerUp || row.isTiedSecond
                                        ? 'text-[#E6C87E]'
                                        : 'text-[#8DA097]'
                                    }`}
                                  >
                                    {row.statusLabel}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                {/* STAGE 3: FORCE-DECISION BOUNTY CHECK */}
                {activeBundle.status === 'force_check' && winnerTeamObj && (
                  <div className="bg-white/6 border border-[#E6C87E]/40 rounded-lg p-5 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#F4D996]">
                      <ShieldAlert className="w-4 h-4" />
                      Step 3 · Force-Decision Bounty Check
                    </div>
                    <p className="text-xs text-[#E5DFD0] leading-relaxed">
                      Before <strong>{winnerTeamObj.name}</strong> chooses, the 2nd-highest bidder
                      {activeBundle.isSecondPlaceTie ? ' (either tied manager)' : ''} may spend 1 Force-Decision token to force Option A (Steal at{' '}
                      <strong className="font-mono">{formatPurse(stealCost, 'pts')}</strong>) or Option B (Split at{' '}
                      <strong className="font-mono">{formatPurse(activeBundle.winnerBid, 'pts')}</strong>).
                    </p>

                    {eligibleForceTeams.length > 0 && activeForceActor ? (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {eligibleForceTeams.length > 1 && (
                          <select
                            value={activeForceActor.id}
                            onChange={(e) => setForceActorTeamId(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-[#1A2620] border border-white/20 rounded-lg text-white"
                          >
                            {eligibleForceTeams.map((ft) => (
                              <option key={ft.id} value={ft.id}>
                                {ft.shortCode} ({ft.forceDecisionTokens} tokens)
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          disabled={busy || !winnerCanSteal}
                          onClick={() => onApplyForceDecision(activeBundle, activeForceActor, 'A')}
                          className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#B43E32] hover:bg-[#9C352A] rounded-lg disabled:opacity-40 cursor-pointer"
                        >
                          Force Option A: Steal ({formatPurse(stealCost, 'pts')})
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onApplyForceDecision(activeBundle, activeForceActor, 'B')}
                          className="px-3.5 py-1.5 text-xs font-medium text-[#111A16] bg-[#E6C87E] hover:bg-[#D5B566] rounded-lg cursor-pointer"
                        >
                          Force Option B: Split
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onApplyForceDecision(activeBundle, null, '')}
                          className="px-3.5 py-1.5 text-xs font-medium text-[#C8D2CD] bg-white/10 hover:bg-white/15 rounded-lg cursor-pointer"
                        >
                          Pass (Keep Token)
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-[#A3B3AC]">
                          No eligible Force-Decision tokens left for 2nd place.
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onApplyForceDecision(activeBundle, null, '')}
                          className="px-4 py-1.5 text-xs font-medium text-[#111A16] bg-[#7BE0B2] rounded-lg cursor-pointer"
                        >
                          Continue to Winner’s Choice
                        </button>
                      </div>
                    )}
                    {!winnerCanSteal && (
                      <p className="text-[11px] text-[#F2A29B]">
                        Note: {winnerTeamObj.shortCode} does not have {formatPurse(stealCost, 'pts')} left, so Option A cannot be forced or chosen.
                      </p>
                    )}
                  </div>
                )}

                {/* STAGE 4: WINNER CHOOSES OPTION A (STEAL) OR OPTION B (SPLIT) */}
                {activeBundle.status === 'choose' && winnerTeamObj && (
                  <div className="bg-white/6 border border-[#7BE0B2]/40 rounded-lg p-5 space-y-4">
                    <div>
                      <div className="text-sm font-semibold text-[#7BE0B2]">
                        Step 4 · {winnerTeamObj.name}{' '}
                        {activeBundle.forcedOption
                          ? `— Forced Option ${activeBundle.forcedOption}`
                          : '— Choose Split or Steal'}
                      </div>
                      {activeBundle.forcedByTeamId && (
                        <p className="text-xs text-[#E6C87E] mt-0.5">
                          Force-Decision triggered by {teamById[activeBundle.forcedByTeamId]?.name}.
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        disabled={
                          busy ||
                          !winnerCanSteal ||
                          activeBundle.forcedOption === 'B'
                        }
                        onClick={() => handleChoice('A')}
                        className="text-left p-4 rounded-lg border border-white/20 bg-white/8 hover:border-[#7BE0B2] disabled:opacity-35 transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-mono text-[#E6C87E] mb-1">OPTION A · STEAL</div>
                        <div className="text-base font-bold text-white">Keep Both Players</div>
                        <div className="text-xs text-[#C8D2CD] mt-1 font-mono tabular-nums">
                          Pay 1.75× = {formatPurse(stealCost, 'pts')}
                        </div>
                      </button>

                      <div
                        className={`p-4 rounded-lg border border-white/20 bg-white/8 space-y-2.5 ${
                          activeBundle.forcedOption === 'A' ? 'opacity-35 pointer-events-none' : ''
                        }`}
                      >
                        <div>
                          <div className="text-xs font-mono text-[#7BE0B2] mb-1">OPTION B · SPLIT</div>
                          <div className="text-base font-bold text-white">
                            Pick 1 at {formatPurse(activeBundle.winnerBid, 'pts')}
                          </div>
                          <div className="text-[11px] text-[#C8D2CD]">
                            Other goes to{' '}
                            {activeBundle.runnerUpTeamIds.length > 0
                              ? activeBundle.runnerUpTeamIds.map((id) => teamById[id]?.shortCode).join(' & ')
                              : 'unsold'}{' '}
                            at {formatPurse(activeBundle.runnerUpBid, 'pts')}
                          </div>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleChoice('B', pA.id)}
                            className="w-full py-1.5 px-3 text-xs font-medium text-[#111A16] bg-[#7BE0B2] hover:bg-[#61D19E] rounded-md cursor-pointer truncate"
                          >
                            Keep {pA.name}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleChoice('B', pB.id)}
                            className="w-full py-1.5 px-3 text-xs font-medium text-[#111A16] bg-[#7BE0B2] hover:bg-[#61D19E] rounded-md cursor-pointer truncate"
                          >
                            Keep {pB.name}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* STAGE 5: RESOLVED SUMMARY */}
                {activeBundle.status === 'resolved' && winnerTeamObj && (
                  <div className="bg-[#0F6A46]/25 border border-[#7BE0B2]/35 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7BE0B2]">
                        <CheckCircle2 className="w-4 h-4" />
                        Bundle Resolved · {activeBundle.chosenOption === 'A' ? 'Steal (Keep Both)' : 'Split (1 & 1)'}
                        {activeBundle.forcedByTeamId
                          ? ` · Forced by ${teamById[activeBundle.forcedByTeamId]?.shortCode}`
                          : ''}
                      </div>
                      {activeBundle.chosenOption === 'A' ? (
                        <p className="text-sm text-white">
                          <strong>{winnerTeamObj.name}</strong> kept both {pA.name} & {pB.name} for{' '}
                          <span className="font-mono font-semibold text-[#7BE0B2]">
                            {formatPurse(activeBundle.winnerPaid, 'pts')}
                          </span>
                          .
                        </p>
                      ) : (
                        <p className="text-sm text-white">
                          <strong>{winnerTeamObj.name}</strong> took{' '}
                          {playerById[activeBundle.winnerPickedPlayerId]?.name} for{' '}
                          <span className="font-mono font-semibold text-[#7BE0B2]">
                            {formatPurse(activeBundle.winnerPaid, 'pts')}
                          </span>
                          .{' '}
                          {activeBundle.runnerUpTeamIds.length > 0 && (
                            <>
                              Remaining player went to{' '}
                              <strong>
                                {activeBundle.runnerUpTeamIds.map((id) => teamById[id]?.name).join(' & ')}
                              </strong>{' '}
                              at{' '}
                              <span className="font-mono font-semibold text-[#E6C87E]">
                                {formatPurse(activeBundle.runnerUpPaid, 'pts')}
                              </span>
                              .
                            </>
                          )}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isCommissioner && onUndoBundleResolution && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await onUndoBundleResolution({
                                bundle: activeBundle,
                                playerA: pA,
                                playerB: pB,
                              });
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#F6ADA6] bg-white/10 hover:bg-[#B43E32]/35 rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Undo Resolution
                        </button>
                      )}
                      {isCommissioner && sortedBundles.some((b) => b.status === 'upcoming') && (
                        <button
                          type="button"
                          onClick={handleNextBundle}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#111A16] bg-[#7BE0B2] hover:bg-[#61D19E] rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          Next Bundle
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Manager Purse, Force-Decision Tokens & Drops Board */}
          <section className="bg-white border border-[#DFE4DE] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DFE4DE] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#111A16]">
                Manager Purses, Tokens & Drops
              </h2>
              <span className="text-xs text-[#6E7B74]">
                Rounds Completed: {completedRounds} · Re-auction drops every {league.blindRules.reAuctionEveryRounds} rounds
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#DFE4DE] bg-[#F6F7F5] text-xs font-medium text-[#4D5953]">
                    <th className="py-2.5 px-5">Franchise</th>
                    <th className="py-2.5 px-3 text-right">Purse Left</th>
                    <th className="py-2.5 px-3 text-right">Spent</th>
                    <th className="py-2.5 px-3 text-right">Squad</th>
                    <th className="py-2.5 px-3 text-right">Force Tokens</th>
                    <th className="py-2.5 px-5 text-right">Drops Used</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBF0EC]">
                  {teams.map((t) => {
                    const left = Math.max(0, t.purseTotal - t.purseSpent);
                    const squad = getTeamSquad(t.id, players);
                    return (
                      <tr key={t.id} className="hover:bg-[#F6F7F5]/70">
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: t.color }} />
                            <div>
                              <div className="font-medium text-[#111A16]">{t.name}</div>
                              <div className="text-xs text-[#6E7B74]">{t.managerName}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-[#0F6A46] tabular-nums">
                          {formatPurse(left, 'pts')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-[#4D5953] tabular-nums">
                          {formatPurse(t.purseSpent, 'pts')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                          {squad.length}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs font-semibold tabular-nums text-[#B5842A]">
                          {t.forceDecisionTokens} / {league.blindRules.forceTokensPerManager}
                        </td>
                        <td className="py-3 px-5 text-right font-mono text-xs tabular-nums text-[#4D5953]">
                          {t.dropsUsed} / {league.blindRules.maxDropsPerManager}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Drops & Open Re-Auction Pool */}
          <section className="bg-white border border-[#DFE4DE] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#111A16]">
                  Drops & Open Re-Auction Pool
                </h2>
                <p className="text-xs text-[#6E7B74]">
                  No challenges allowed · Max {league.blindRules.maxDropsPerManager} drops per manager · Dropped players restart at 0.5× original price (rounded up)
                </p>
              </div>
              {dropTeam && (
                <select
                  value={dropPanelTeamId}
                  onChange={(e) => setDropPanelTeamId(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-[#C7CFC6] rounded-lg bg-white"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.dropsUsed}/{league.blindRules.maxDropsPerManager} drops)
                    </option>
                  ))}
                </select>
              )}
            </div>

            {dropTeam && dropTeamPlayers.length > 0 && isCommissioner && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {dropTeamPlayers.map((pl) => {
                  const canDrop = dropTeam.dropsUsed < league.blindRules.maxDropsPerManager;
                  const restartMin = getDropMinBid(
                    pl.soldPrice || pl.basePrice,
                    league.blindRules.dropMinMultiplier
                  );
                  return (
                    <div
                      key={pl.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 bg-[#F6F7F5] border border-[#EBF0EC] rounded-lg text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#111A16] truncate">{pl.name}</div>
                        <div className="text-[#6E7B74] font-mono tabular-nums">
                          Sold {formatPurse(pl.soldPrice, 'pts')} → Pool min {formatPurse(restartMin, 'pts')}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canDrop || busy}
                        onClick={() => onDropPlayer(pl, dropTeam)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#B43E32] hover:bg-[#B43E32]/10 rounded disabled:opacity-35 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Drop
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {droppedPoolPlayers.length > 0 && (
              <div className="border-t border-[#EBF0EC] pt-4 space-y-2">
                <div className="text-xs font-semibold text-[#111A16]">
                  Queued for Open Re-Auction ({droppedPoolPlayers.length})
                </div>
                {droppedPoolPlayers.map((dp) => {
                  const targetTeamId = dropSaleTeams[dp.id] || teams[0]?.id || '';
                  const targetTeam = teamById[targetTeamId];
                  const priceVal = Number(dropSalePrices[dp.id] || dp.basePrice);
                  return (
                    <div
                      key={dp.id}
                      className="flex flex-wrap items-center justify-between gap-2 p-3 border border-[#DFE4DE] rounded-lg text-xs"
                    >
                      <div>
                        <span className="font-semibold text-[#111A16]">{dp.name}</span>
                        <span className="text-[#6E7B74] ml-2">
                          {dp.realTeam} · Min Bid{' '}
                          <span className="font-mono text-[#0F6A46]">
                            {formatPurse(dp.basePrice, 'pts')}
                          </span>
                        </span>
                      </div>
                      {isCommissioner && targetTeam && (
                        <div className="flex items-center gap-2">
                          <select
                            value={targetTeamId}
                            onChange={(e) =>
                              setDropSaleTeams((prev) => ({ ...prev, [dp.id]: e.target.value }))
                            }
                            className="px-2 py-1 border border-[#C7CFC6] rounded bg-white"
                          >
                            {teams.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.shortCode}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={dp.basePrice}
                            value={dropSalePrices[dp.id] ?? String(dp.basePrice)}
                            onChange={(e) =>
                              setDropSalePrices((prev) => ({ ...prev, [dp.id]: e.target.value }))
                            }
                            className="w-20 px-2 py-1 font-mono tabular-nums border border-[#C7CFC6] rounded"
                          />
                          <button
                            type="button"
                            disabled={busy || priceVal < dp.basePrice}
                            onClick={() => onFinalizeDropSale(dp, targetTeam, priceVal)}
                            className="px-3 py-1 bg-[#0F6A46] text-white font-medium rounded hover:bg-[#0B5236] cursor-pointer"
                          >
                            Sell
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right 4 cols: All 29 Bundles Queue */}
        <aside className="lg:col-span-4 bg-white border border-[#DFE4DE] rounded-xl overflow-hidden flex flex-col max-h-[780px]">
          <div className="p-4 border-b border-[#DFE4DE] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#111A16]">
                SA20 Bundles ({sortedBundles.length})
              </h3>
              {isCommissioner && sortedBundles.some((b) => b.status === 'upcoming') && (
                <button
                  type="button"
                  onClick={handleNextBundle}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F6A46] hover:underline cursor-pointer"
                >
                  <Shuffle className="w-3 h-3" />
                  Next
                </button>
              )}
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#EBF0EC] rounded-lg">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'marquee', label: 'Marquee' },
                  { id: 'open', label: 'Open' },
                  { id: 'resolved', label: 'Done' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBundleFilter(tab.id)}
                  className={`flex-1 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                    bundleFilter === tab.id ? 'bg-white text-[#111A16]' : 'text-[#4D5953]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#EBF0EC] overflow-y-auto flex-1">
            {filteredBundles.map((b, idx) => {
              const prev = filteredBundles[idx - 1];
              const showSetHeader = !prev || prev.setName !== b.setName;
              const a = playerById[b.playerAId];
              const plB = playerById[b.playerBId];
              const isActive = activeBundle?.id === b.id;
              return (
                <React.Fragment key={b.id}>
                  {showSetHeader && (
                    <div className="px-4 py-1.5 bg-[#F0F4F1] text-[10px] font-bold uppercase tracking-wider text-[#0F6A46]">
                      {b.setName || `${b.phase === 'marquee' ? 'Marquee' : 'Open'} Set`}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => void onActivateBundle(b.id)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      isActive ? 'bg-[#0F6A46]/8' : 'hover:bg-[#F6F7F5]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="font-mono font-semibold text-[#111A16]">
                        #{b.bundleNumber} · Cat {b.category} · Min {b.minBid}
                      </span>
                      <span
                        className={
                          b.status === 'resolved'
                            ? 'text-[#0F6A46] font-medium'
                            : b.status === 'upcoming'
                            ? 'text-[#6E7B74]'
                            : 'text-[#B5842A] font-medium'
                        }
                      >
                        {b.status === 'resolved'
                          ? b.chosenOption === 'A'
                            ? 'Steal'
                            : 'Split'
                          : b.status === 'upcoming'
                          ? 'Upcoming'
                          : 'Live'}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-[#111A16] truncate">
                      {a?.name || 'Player A'} & {plB?.name || 'Player B'}
                    </div>
                    {b.status === 'resolved' && teamById[b.winnerTeamId] && (
                      <div className="text-[11px] text-[#4D5953] mt-0.5 truncate">
                        {teamById[b.winnerTeamId].shortCode} paid{' '}
                        <span className="font-mono">{formatPurse(b.winnerPaid, 'pts')}</span>
                        {b.forcedByTeamId ? ` · Forced by ${teamById[b.forcedByTeamId]?.shortCode}` : ''}
                      </div>
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Full Remaining Pool & Unsold Players Tracker */}
      <PlayerPoolPanel
        players={players}
        teams={teams}
        currencyUnit={league.currencyUnit}
        isCommissioner={isCommissioner}
        onBringBackToPool={onBringBackToPool}
        onBringAllUnsoldBack={onBringAllUnsoldBack}
        title="Remaining Pool, Unsold & Sold Tracker"
      />
    </div>
  );
};

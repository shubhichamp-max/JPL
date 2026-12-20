import React, { useMemo, useState } from 'react';
import { Save, RefreshCw, Plus, Trash2, Search, Download, X } from 'lucide-react';
import {
  DEFAULT_BLIND_RULES,
  DEFAULT_SET_CONFIG,
  DREAM11_ODI_SCORING_RULES,
  DREAM11_T20_SCORING_RULES,
  ROLE_LABELS,
  type AuctionRules,
  type BlindAuctionRules,
  type CricketFormat,
  type CurrencyUnit,
  type League,
  type LeagueMode,
  type LeagueStatus,
  type Player,
  type PlayerRole,
  type ScoringRules,
  type SetConfig,
} from '../types/cricket';
import { calculatePerformancePoints, formatPoints, formatPurse } from '../utils/scoring';
import { STARTER_PLAYER_POOL, type PlayerTemplate } from '../data/playerCatalog';
import { SetBuilderPanel } from './SetBuilderPanel';
import { SA20RosterBrowser } from './SA20RosterBrowser';

interface RulesViewProps {
  league: League;
  players: Player[];
  isCommissioner: boolean;
  onSaveRules: (payload: {
    name: string;
    seasonLabel: string;
    mode: LeagueMode;
    format: CricketFormat;
    currencyUnit: CurrencyUnit;
    status: LeagueStatus;
    auctionRules: AuctionRules;
    scoringRules: ScoringRules;
    blindRules: BlindAuctionRules;
    setConfig?: SetConfig;
  }) => Promise<void>;
  onRecomputeStandings: () => Promise<void>;
  onAddPlayer: (tpl: PlayerTemplate) => Promise<void>;
  onImportStarterPool: () => Promise<void>;
  onImportSA20Pool: () => Promise<void>;
  onDeletePlayer: (playerId: string) => Promise<void>;
  onDeleteLeague?: () => Promise<void>;
}

type RulesSubTab = 'auction' | 'scoring' | 'sets' | 'pool' | 'sa20_roster';

export const RulesView: React.FC<RulesViewProps> = ({
  league,
  players,
  isCommissioner,
  onSaveRules,
  onRecomputeStandings,
  onAddPlayer,
  onImportStarterPool,
  onImportSA20Pool,
  onDeletePlayer,
  onDeleteLeague,
}) => {
  const [subTab, setSubTab] = useState<RulesSubTab>('auction');
  const [name, setName] = useState(league.name);
  const [seasonLabel, setSeasonLabel] = useState(league.seasonLabel);
  const [mode, setMode] = useState<LeagueMode>(league.mode || 'auction');
  const [format, setFormat] = useState<CricketFormat>(league.format);
  const [currencyUnit, setCurrencyUnit] = useState<CurrencyUnit>(league.currencyUnit);
  const [status, setStatus] = useState<LeagueStatus>(league.status);
  const [auctionRules, setAuctionRules] = useState<AuctionRules>({ ...league.auctionRules });
  const [scoringRules, setScoringRules] = useState<ScoringRules>({ ...league.scoringRules });
  const [blindRules, setBlindRules] = useState<BlindAuctionRules>({
    ...DEFAULT_BLIND_RULES,
    ...(league.blindRules || {}),
  });
  const [setConfig, setSetConfig] = useState<SetConfig>({
    ...DEFAULT_SET_CONFIG,
    ...(league.setConfig || {}),
  });
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [recomputing, setRecomputing] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmDeleteText, setConfirmDeleteText] = useState('');
  const [deletingLeague, setDeletingLeague] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Player pool state
  const [poolSearch, setPoolSearch] = useState('');
  const [poolRole, setPoolRole] = useState<'ALL' | PlayerRole>('ALL');
  const [newPlayer, setNewPlayer] = useState<PlayerTemplate>({
    name: '',
    country: 'India',
    isOverseas: false,
    role: 'BAT',
    realTeam: '',
    basePrice: league.auctionRules.defaultBasePrice,
    setOrder: 6,
    setName: 'Custom Set',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium',
  });
  const [addingPlayer, setAddingPlayer] = useState(false);

  // Sample scoring calculator state
  const [sampleStats, setSampleStats] = useState({
    runs: 58,
    ballsFaced: 36,
    fours: 6,
    sixes: 2,
    wickets: 2,
    oversBowled: 4,
    runsConceded: 22,
    maidens: 0,
    catches: 1,
    stumpings: 0,
    runOutsDirect: 0,
    runOutsAssist: 0,
    isPotm: false,
    isOut: true,
    played: true,
  });

  const sampleBreakdown = useMemo(
    () => calculatePerformancePoints(sampleStats, scoringRules, 'C', format, 'AR'),
    [sampleStats, scoringRules, format]
  );

  const filteredPlayers = useMemo(() => {
    const q = poolSearch.trim().toLowerCase();
    return players
      .filter((p) => (poolRole === 'ALL' ? true : p.role === poolRole))
      .filter((p) =>
        q
          ? p.name.toLowerCase().includes(q) ||
            p.realTeam.toLowerCase().includes(q) ||
            p.setName.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => a.setOrder - b.setOrder || a.name.localeCompare(b.name));
  }, [players, poolSearch, poolRole]);

  const handleSave = async () => {
    setSaving(true);
    setSaveMessage('');
    try {
      await onSaveRules({
        name,
        seasonLabel,
        mode,
        format,
        currencyUnit,
        status,
        auctionRules,
        scoringRules,
        blindRules,
        setConfig,
      });
      setSaveMessage('Rules saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleRecompute = async () => {
    setRecomputing(true);
    setSaveMessage('');
    try {
      await onRecomputeStandings();
      setSaveMessage('Standings recalculated with current point rules.');
    } finally {
      setRecomputing(false);
    }
  };

  const handleAddPlayerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlayer.name.trim()) return;
    setAddingPlayer(true);
    try {
      await onAddPlayer({
        ...newPlayer,
        name: newPlayer.name.trim(),
        realTeam: newPlayer.realTeam.trim().toUpperCase() || 'FA',
      });
      setNewPlayer((prev) => ({ ...prev, name: '', realTeam: '' }));
    } finally {
      setAddingPlayer(false);
    }
  };

  const updateAuction = <K extends keyof AuctionRules>(key: K, value: AuctionRules[K]) => {
    setAuctionRules((prev) => ({ ...prev, [key]: value }));
  };

  const updateScoring = <K extends keyof ScoringRules>(key: K, value: ScoringRules[K]) => {
    setScoringRules((prev) => ({ ...prev, [key]: value }));
  };

  const updateBlind = <K extends keyof BlindAuctionRules>(
    key: K,
    value: BlindAuctionRules[K]
  ) => {
    setBlindRules((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#4D5953] mb-1">
            Invite Code: <span className="font-mono font-semibold text-[#111A16]">{league.code}</span> · {format} Format
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111A16] leading-tight">
            League Rules & Player Pool
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EBF0EC] rounded-lg self-start">
          {(
            [
              { id: 'auction', label: 'Auction Rules' },
              { id: 'scoring', label: 'Dream11 Scoring' },
              { id: 'sets', label: 'Sets & Tiers' },
              { id: 'pool', label: `Players (${players.length})` },
              { id: 'sa20_roster', label: 'SA20 Squads' },
            ] as Array<{ id: RulesSubTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === tab.id
                  ? 'bg-white text-[#111A16] shadow-xs'
                  : 'text-[#4D5953] hover:text-[#111A16]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {saveMessage && (
        <div className="px-4 py-2.5 bg-[#0F6A46]/10 border border-[#0F6A46]/25 rounded-lg text-xs font-medium text-[#0F6A46]">
          {saveMessage}
        </div>
      )}

      {/* Auction Rules Tab */}
      {subTab === 'auction' && (
        <div className="bg-white border border-[#DFE4DE] rounded-xl p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 pb-6 border-b border-[#EBF0EC]">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#4D5953] mb-1">League Name</label>
              <input
                type="text"
                disabled={!isCommissioner}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#C7CFC6] rounded-lg disabled:bg-[#F6F7F5]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D5953] mb-1">Season Label</label>
              <input
                type="text"
                disabled={!isCommissioner}
                value={seasonLabel}
                onChange={(e) => setSeasonLabel(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#C7CFC6] rounded-lg disabled:bg-[#F6F7F5]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D5953] mb-1">Mode</label>
              <select
                disabled={!isCommissioner}
                value={mode}
                onChange={(e) => setMode(e.target.value as LeagueMode)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#C7CFC6] rounded-lg disabled:bg-[#F6F7F5]"
              >
                <option value="blind_auction">Blind Auction (Split or Steal)</option>
                <option value="auction">Open Auction</option>
                <option value="draft">Draft (Snake / Linear)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D5953] mb-1">Stage</label>
              <select
                disabled={!isCommissioner}
                value={status}
                onChange={(e) => setStatus(e.target.value as LeagueStatus)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#C7CFC6] rounded-lg disabled:bg-[#F6F7F5]"
              >
                <option value="setup">Setup</option>
                <option value="auction">Live Room</option>
                <option value="tournament">Tournament</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[#111A16]">Purse & Squad Caps</h2>
              <RuleNumberField label={`Purse per Team (${currencyUnit})`} value={auctionRules.pursePerTeam} disabled={!isCommissioner} onChange={(v) => updateAuction('pursePerTeam', v)} step="0.5" />
              <RuleNumberField label="Minimum Squad Size" value={auctionRules.minSquadSize} disabled={!isCommissioner} onChange={(v) => updateAuction('minSquadSize', v)} />
              <RuleNumberField label="Maximum Squad Size" value={auctionRules.maxSquadSize} disabled={!isCommissioner} onChange={(v) => updateAuction('maxSquadSize', v)} />
              <RuleNumberField label="Max Overseas Players" value={auctionRules.maxOverseas} disabled={!isCommissioner} onChange={(v) => updateAuction('maxOverseas', v)} />
              <RuleNumberField label="Max From Same Real Team" value={auctionRules.maxPerRealTeam} disabled={!isCommissioner} onChange={(v) => updateAuction('maxPerRealTeam', v)} />
            </div>

            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[#111A16]">Minimum Role Quotas</h2>
              <RuleNumberField label="Min Batters (BAT)" value={auctionRules.minBatsmen} disabled={!isCommissioner} onChange={(v) => updateAuction('minBatsmen', v)} />
              <RuleNumberField label="Min Bowlers (BOWL)" value={auctionRules.minBowlers} disabled={!isCommissioner} onChange={(v) => updateAuction('minBowlers', v)} />
              <RuleNumberField label="Min All-Rounders (AR)" value={auctionRules.minAllRounders} disabled={!isCommissioner} onChange={(v) => updateAuction('minAllRounders', v)} />
              <RuleNumberField label="Min Wicket-Keepers (WK)" value={auctionRules.minWicketKeepers} disabled={!isCommissioner} onChange={(v) => updateAuction('minWicketKeepers', v)} />
            </div>

            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[#111A16]">Bid Increments & Timer</h2>
              <RuleNumberField label={`Default Base Price (${currencyUnit})`} value={auctionRules.defaultBasePrice} disabled={!isCommissioner} onChange={(v) => updateAuction('defaultBasePrice', v)} step="0.25" />
              <RuleNumberField label={`Low Increment (< ${auctionRules.midThreshold})`} value={auctionRules.bidIncrementLow} disabled={!isCommissioner} onChange={(v) => updateAuction('bidIncrementLow', v)} step="0.25" />
              <RuleNumberField label={`Mid Increment (${auctionRules.midThreshold}–${auctionRules.highThreshold})`} value={auctionRules.bidIncrementMid} disabled={!isCommissioner} onChange={(v) => updateAuction('bidIncrementMid', v)} step="0.25" />
              <RuleNumberField label={`High Increment (≥ ${auctionRules.highThreshold})`} value={auctionRules.bidIncrementHigh} disabled={!isCommissioner} onChange={(v) => updateAuction('bidIncrementHigh', v)} step="0.5" />
              <RuleNumberField label="Bid Countdown Timer (sec)" value={auctionRules.timerSeconds} disabled={!isCommissioner} onChange={(v) => updateAuction('timerSeconds', v)} />
              <label className="flex items-center gap-2 text-xs text-[#4D5953] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isCommissioner}
                  checked={auctionRules.allowUnsoldReAuction}
                  onChange={(e) => updateAuction('allowUnsoldReAuction', e.target.checked)}
                  className="accent-[#0F6A46]"
                />
                Allow unsold players to re-enter auction
              </label>
            </div>
          </div>

          {/* Blind Auction / Split or Steal Specific Rules */}
          <div className="pt-6 border-t border-[#EBF0EC] grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-3.5">
              <h2 className="text-sm font-semibold text-[#111A16]">Split or Steal Min Bids</h2>
              <RuleNumberField label="Category A Min Bid" value={blindRules.catAMinBid} disabled={!isCommissioner} onChange={(v) => updateBlind('catAMinBid', v)} />
              <RuleNumberField label="Category B Min Bid" value={blindRules.catBMinBid} disabled={!isCommissioner} onChange={(v) => updateBlind('catBMinBid', v)} />
              <RuleNumberField label="Category C Min Bid" value={blindRules.catCMinBid} disabled={!isCommissioner} onChange={(v) => updateBlind('catCMinBid', v)} />
            </div>
            <div className="space-y-3.5">
              <h2 className="text-sm font-semibold text-[#111A16]">Steal & Drop Multipliers</h2>
              <RuleNumberField label="Steal Cost Multiplier (×)" value={blindRules.stealMultiplier} disabled={!isCommissioner} step="0.05" onChange={(v) => updateBlind('stealMultiplier', v)} />
              <RuleNumberField label="Drop Min Bid Mult. (×)" value={blindRules.dropMinMultiplier} disabled={!isCommissioner} step="0.05" onChange={(v) => updateBlind('dropMinMultiplier', v)} />
              <RuleNumberField label="Re-Auction Every N Rounds" value={blindRules.reAuctionEveryRounds} disabled={!isCommissioner} onChange={(v) => updateBlind('reAuctionEveryRounds', v)} />
            </div>
            <div className="space-y-3.5">
              <h2 className="text-sm font-semibold text-[#111A16]">Tokens & Drops</h2>
              <RuleNumberField label="Force-Decision Tokens / Mgr" value={blindRules.forceTokensPerManager} disabled={!isCommissioner} onChange={(v) => updateBlind('forceTokensPerManager', v)} />
              <RuleNumberField label="Max Drops / Manager" value={blindRules.maxDropsPerManager} disabled={!isCommissioner} onChange={(v) => updateBlind('maxDropsPerManager', v)} />
              <p className="text-[11px] text-[#6E7B74] leading-relaxed">
                Increments: 50–100 (+5), 100–200 (+10), &gt;200 (+25). Decimals round UP. No challenges allowed.
              </p>
            </div>
          </div>

          {isCommissioner && (
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#EBF0EC]">
              <div className="mr-auto flex items-center gap-3 text-xs text-[#4D5953]">
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as CricketFormat)}
                  className="px-2.5 py-1.5 border border-[#C7CFC6] rounded-md bg-white"
                >
                  <option value="T20">T20</option>
                  <option value="ODI">ODI</option>
                  <option value="TEST">Test</option>
                </select>
                <select
                  value={currencyUnit}
                  onChange={(e) => setCurrencyUnit(e.target.value as CurrencyUnit)}
                  className="px-2.5 py-1.5 border border-[#C7CFC6] rounded-md bg-white"
                >
                  <option value="Cr">Cr</option>
                  <option value="L">Lakhs</option>
                  <option value="pts">Points</option>
                </select>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Auction Rules'}
              </button>
            </div>
          )}

          {isCommissioner && onDeleteLeague && (
            <div className="pt-6 border-t border-[#EBF0EC]">
              <div className="p-4 bg-[#B43E32]/6 border border-[#B43E32]/25 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#B43E32]">Danger Zone · Delete League</h2>
                  <p className="text-xs text-[#4D5953] mt-0.5">
                    Permanently remove this league, all squads, bids, bundles, and match scorecards.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError('');
                    setConfirmDeleteText('');
                    setConfirmDeleteOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#B43E32] bg-white border border-[#B43E32]/40 hover:bg-[#B43E32] hover:text-white rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete League
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Point System Tab */}
      {subTab === 'scoring' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white border border-[#DFE4DE] rounded-xl p-6 space-y-6">
            {/* Dream11 Official Preset Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EBF0EC]">
              <div>
                <h2 className="text-sm font-semibold text-[#111A16]">
                  Official Dream11 Scoring Rules ({format})
                </h2>
                <p className="text-xs text-[#6E7B74]">
                  Switch preset anytime — SR/Economy brackets & non-stacking 25/50/75/100/125 milestones apply automatically.
                </p>
              </div>
              {isCommissioner && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFormat('T20');
                      setScoringRules({ ...DREAM11_T20_SCORING_RULES });
                    }}
                    className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider border ${
                      format === 'T20'
                        ? 'bg-[#111A16] text-white border-[#111A16]'
                        : 'bg-white text-[#5B655F] border-[#DCE0DA] hover:border-[#111A16]'
                    }`}
                  >
                    Dream11 T20
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormat('ODI');
                      setScoringRules({ ...DREAM11_ODI_SCORING_RULES });
                    }}
                    className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider border ${
                      format === 'ODI'
                        ? 'bg-[#111A16] text-white border-[#111A16]'
                        : 'bg-white text-[#5B655F] border-[#DCE0DA] hover:border-[#111A16]'
                    }`}
                  >
                    Dream11 ODI
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="space-y-3.5">
                <h2 className="text-sm font-semibold text-[#111A16]">Batting</h2>
                <RuleNumberField label="Per Run" value={scoringRules.run} disabled={!isCommissioner} onChange={(v) => updateScoring('run', v)} step="0.5" />
                <RuleNumberField label="Four Bonus" value={scoringRules.boundaryFour} disabled={!isCommissioner} onChange={(v) => updateScoring('boundaryFour', v)} />
                <RuleNumberField label="Six Bonus" value={scoringRules.boundarySix} disabled={!isCommissioner} onChange={(v) => updateScoring('boundarySix', v)} />
                <RuleNumberField label="25-Run Bonus" value={scoringRules.twentyFiveBonus ?? 4} disabled={!isCommissioner} onChange={(v) => updateScoring('twentyFiveBonus', v)} />
                <RuleNumberField label="50-Run Bonus" value={scoringRules.fiftyBonus} disabled={!isCommissioner} onChange={(v) => updateScoring('fiftyBonus', v)} />
                <RuleNumberField label="75-Run Bonus" value={scoringRules.seventyFiveBonus ?? 12} disabled={!isCommissioner} onChange={(v) => updateScoring('seventyFiveBonus', v)} />
                <RuleNumberField label="100-Run Bonus" value={scoringRules.hundredBonus} disabled={!isCommissioner} onChange={(v) => updateScoring('hundredBonus', v)} />
                <RuleNumberField label="Duck Penalty" value={scoringRules.duckPenalty} disabled={!isCommissioner} onChange={(v) => updateScoring('duckPenalty', v)} />
              </div>

              <div className="space-y-3.5">
                <h2 className="text-sm font-semibold text-[#111A16]">Bowling</h2>
                <RuleNumberField label="Per Wicket" value={scoringRules.wicket} disabled={!isCommissioner} onChange={(v) => updateScoring('wicket', v)} />
                <RuleNumberField label="LBW / Bowled Bonus" value={scoringRules.lbwBowledBonus ?? 8} disabled={!isCommissioner} onChange={(v) => updateScoring('lbwBowledBonus', v)} />
                <RuleNumberField label="Dot Ball (T20)" value={scoringRules.dotBallPoints ?? 1} disabled={!isCommissioner} onChange={(v) => updateScoring('dotBallPoints', v)} />
                <RuleNumberField label="Maiden Over" value={scoringRules.maidenOver} disabled={!isCommissioner} onChange={(v) => updateScoring('maidenOver', v)} />
                <RuleNumberField label="3-Wicket Haul" value={scoringRules.threeWicketBonus} disabled={!isCommissioner} onChange={(v) => updateScoring('threeWicketBonus', v)} />
                <RuleNumberField label="4-Wicket Haul" value={scoringRules.fourWicketBonus ?? 8} disabled={!isCommissioner} onChange={(v) => updateScoring('fourWicketBonus', v)} />
                <RuleNumberField label="5-Wicket Haul" value={scoringRules.fiveWicketBonus} disabled={!isCommissioner} onChange={(v) => updateScoring('fiveWicketBonus', v)} />
              </div>

              <div className="space-y-3.5">
                <h2 className="text-sm font-semibold text-[#111A16]">Fielding & Multipliers</h2>
                <RuleNumberField label="Catch" value={scoringRules.catchPoints} disabled={!isCommissioner} onChange={(v) => updateScoring('catchPoints', v)} />
                <RuleNumberField label="3-Catch Bonus" value={scoringRules.threeCatchBonus ?? 4} disabled={!isCommissioner} onChange={(v) => updateScoring('threeCatchBonus', v)} />
                <RuleNumberField label="Stumping" value={scoringRules.stumpingPoints} disabled={!isCommissioner} onChange={(v) => updateScoring('stumpingPoints', v)} />
                <RuleNumberField label="Run-Out (Direct)" value={scoringRules.runOutDirect} disabled={!isCommissioner} onChange={(v) => updateScoring('runOutDirect', v)} />
                <RuleNumberField label="Run-Out (Assist)" value={scoringRules.runOutAssist} disabled={!isCommissioner} onChange={(v) => updateScoring('runOutAssist', v)} />
                <RuleNumberField label="Playing XI Bonus" value={scoringRules.playingXIBonus} disabled={!isCommissioner} onChange={(v) => updateScoring('playingXIBonus', v)} />
                <RuleNumberField label="Player of the Match" value={scoringRules.potmBonus} disabled={!isCommissioner} onChange={(v) => updateScoring('potmBonus', v)} />
                <RuleNumberField label="Captain Multiplier (×)" value={scoringRules.captainMultiplier} disabled={!isCommissioner} onChange={(v) => updateScoring('captainMultiplier', v)} step="0.25" />
                <RuleNumberField label="Vice-Capt. Mult. (×)" value={scoringRules.viceCaptainMultiplier} disabled={!isCommissioner} onChange={(v) => updateScoring('viceCaptainMultiplier', v)} step="0.25" />
              </div>
            </div>

            {isCommissioner && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EBF0EC]">
                <button
                  type="button"
                  disabled={recomputing}
                  onClick={handleRecompute}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#111A16] bg-[#EBF0EC] hover:bg-[#DFE4DE] rounded-lg transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${recomputing ? 'animate-spin' : ''}`} />
                  Recalculate Past Matches
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Saving...' : 'Save Point System'}
                </button>
              </div>
            )}
          </div>

          {/* Live Point Calculator Preview */}
          <aside className="lg:col-span-4 bg-[#111A16] text-white rounded-xl p-6 space-y-5">
            <div>
              <p className="text-xs text-[#A3B3AC] mb-1">Interactive Rule Check</p>
              <h2 className="font-display text-2xl font-bold">Live Points Preview</h2>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="text-[#A3B3AC]">Runs</span>
                <input type="number" min={0} value={sampleStats.runs} onChange={(e) => setSampleStats((s) => ({ ...s, runs: Number(e.target.value) }))} className="mt-1 w-full px-2.5 py-1.5 font-mono tabular-nums bg-white/10 border border-white/15 rounded-md text-white" />
              </label>
              <label className="block">
                <span className="text-[#A3B3AC]">Fours / Sixes</span>
                <div className="mt-1 flex gap-1.5">
                  <input type="number" min={0} value={sampleStats.fours} onChange={(e) => setSampleStats((s) => ({ ...s, fours: Number(e.target.value) }))} className="w-1/2 px-2 py-1.5 font-mono tabular-nums bg-white/10 border border-white/15 rounded-md text-white" />
                  <input type="number" min={0} value={sampleStats.sixes} onChange={(e) => setSampleStats((s) => ({ ...s, sixes: Number(e.target.value) }))} className="w-1/2 px-2 py-1.5 font-mono tabular-nums bg-white/10 border border-white/15 rounded-md text-white" />
                </div>
              </label>
              <label className="block">
                <span className="text-[#A3B3AC]">Wickets</span>
                <input type="number" min={0} value={sampleStats.wickets} onChange={(e) => setSampleStats((s) => ({ ...s, wickets: Number(e.target.value) }))} className="mt-1 w-full px-2.5 py-1.5 font-mono tabular-nums bg-white/10 border border-white/15 rounded-md text-white" />
              </label>
              <label className="block">
                <span className="text-[#A3B3AC]">Overs / Runs Given</span>
                <div className="mt-1 flex gap-1.5">
                  <input type="number" min={0} step="0.1" value={sampleStats.oversBowled} onChange={(e) => setSampleStats((s) => ({ ...s, oversBowled: Number(e.target.value) }))} className="w-1/2 px-2 py-1.5 font-mono tabular-nums bg-white/10 border border-white/15 rounded-md text-white" />
                  <input type="number" min={0} value={sampleStats.runsConceded} onChange={(e) => setSampleStats((s) => ({ ...s, runsConceded: Number(e.target.value) }))} className="w-1/2 px-2 py-1.5 font-mono tabular-nums bg-white/10 border border-white/15 rounded-md text-white" />
                </div>
              </label>
              <label className="block">
                <span className="text-[#A3B3AC]">Catches</span>
                <input type="number" min={0} value={sampleStats.catches} onChange={(e) => setSampleStats((s) => ({ ...s, catches: Number(e.target.value) }))} className="mt-1 w-full px-2.5 py-1.5 font-mono tabular-nums bg-white/10 border border-white/15 rounded-md text-white" />
              </label>
              <label className="flex items-end pb-2 gap-2 cursor-pointer">
                <input type="checkbox" checked={sampleStats.isPotm} onChange={(e) => setSampleStats((s) => ({ ...s, isPotm: e.target.checked }))} className="accent-[#4CC292]" />
                <span className="text-[#E4EAE7]">POTM Bonus</span>
              </label>
            </div>

            <div className="border-t border-white/15 pt-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#A3B3AC]">Playing XI</span>
                <span className="font-mono tabular-nums">{formatPoints(sampleBreakdown.appearance)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A3B3AC]">Batting</span>
                <span className="font-mono tabular-nums">{formatPoints(sampleBreakdown.batting)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A3B3AC]">Bowling</span>
                <span className="font-mono tabular-nums">{formatPoints(sampleBreakdown.bowling)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A3B3AC]">Fielding + POTM</span>
                <span className="font-mono tabular-nums">{formatPoints(sampleBreakdown.fielding + sampleBreakdown.potm)}</span>
              </div>
              <div className="flex justify-between pt-3 mt-2 border-t border-white/15 text-base font-semibold">
                <span>Base Total</span>
                <span className="font-mono tabular-nums text-[#7BE0B2]">{formatPoints(sampleBreakdown.baseTotal)} pts</span>
              </div>
              <div className="flex justify-between text-xs text-[#C8D2CD]">
                <span>As Captain ({scoringRules.captainMultiplier}×)</span>
                <span className="font-mono tabular-nums">{formatPoints(sampleBreakdown.effectiveTotal)} pts</span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Player Pool Tab */}
      {subTab === 'pool' && (
        <div className="space-y-6">
          {isCommissioner && (
            <form
              onSubmit={handleAddPlayerSubmit}
              className="bg-white border border-[#DFE4DE] rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-[#111A16]">Add Player to Auction Pool</h2>
                <div className="flex flex-wrap items-center gap-2">
                  {players.length === 0 && (
                    <>
                      <button
                        type="button"
                        onClick={onImportSA20Pool}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#111A16] hover:bg-[#24342C] rounded-lg cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Import SA20 (58 Players / 29 Bundles)
                      </button>
                      <button
                        type="button"
                        onClick={onImportStarterPool}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F6A46] bg-[#0F6A46]/10 hover:bg-[#0F6A46]/15 rounded-lg cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Import {STARTER_PLAYER_POOL.length} Starter Stars
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#4D5953] mb-1">Player Name</label>
                  <input
                    type="text"
                    required
                    value={newPlayer.name}
                    onChange={(e) => setNewPlayer((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Ben Stokes"
                    className="w-full px-3 py-2 text-sm border border-[#C7CFC6] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#4D5953] mb-1">Role</label>
                  <select
                    value={newPlayer.role}
                    onChange={(e) => setNewPlayer((p) => ({ ...p, role: e.target.value as PlayerRole }))}
                    className="w-full px-3 py-2 text-sm border border-[#C7CFC6] rounded-lg bg-white"
                  >
                    <option value="BAT">Batter</option>
                    <option value="BOWL">Bowler</option>
                    <option value="AR">All-Rounder</option>
                    <option value="WK">Wicket-Keeper</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#4D5953] mb-1">Team Code</label>
                  <input
                    type="text"
                    maxLength={10}
                    value={newPlayer.realTeam}
                    onChange={(e) => setNewPlayer((p) => ({ ...p, realTeam: e.target.value.toUpperCase() }))}
                    placeholder="CSK"
                    className="w-full px-3 py-2 text-sm font-mono uppercase border border-[#C7CFC6] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#4D5953] mb-1">Base ({currencyUnit})</label>
                  <input
                    type="number"
                    min={0}
                    step="0.25"
                    value={newPlayer.basePrice}
                    onChange={(e) => setNewPlayer((p) => ({ ...p, basePrice: Number(e.target.value) }))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#C7CFC6] rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingPlayer}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#4D5953]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPlayer.isOverseas}
                    onChange={(e) => setNewPlayer((p) => ({ ...p, isOverseas: e.target.checked }))}
                    className="accent-[#0F6A46]"
                  />
                  Overseas player
                </label>
                <div className="flex items-center gap-2">
                  <span>Country</span>
                  <input
                    type="text"
                    value={newPlayer.country}
                    onChange={(e) => setNewPlayer((p) => ({ ...p, country: e.target.value }))}
                    className="px-2 py-1 border border-[#C7CFC6] rounded-md w-28"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span>Set</span>
                  <input
                    type="text"
                    value={newPlayer.setName}
                    onChange={(e) => setNewPlayer((p) => ({ ...p, setName: e.target.value }))}
                    className="px-2 py-1 border border-[#C7CFC6] rounded-md w-32"
                  />
                </div>
              </div>
            </form>
          )}

          {/* Search & filter bar */}
          <div className="bg-white border border-[#DFE4DE] rounded-xl overflow-hidden">
            <div className="p-4 border-b border-[#DFE4DE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#6E7B74] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={poolSearch}
                  onChange={(e) => setPoolSearch(e.target.value)}
                  placeholder="Search player, club, or set..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#0F6A46]"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#EBF0EC] rounded-lg overflow-x-auto">
                {(['ALL', 'BAT', 'AR', 'WK', 'BOWL'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setPoolRole(r)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      poolRole === r ? 'bg-white text-[#111A16]' : 'text-[#4D5953] hover:text-[#111A16]'
                    }`}
                  >
                    {r === 'ALL' ? 'All' : r}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#DFE4DE] bg-[#F6F7F5] text-xs font-medium text-[#4D5953]">
                    <th className="py-2.5 px-4">Player</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Set</th>
                    <th className="py-2.5 px-3 text-right">Base</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Sold</th>
                    {isCommissioner && <th className="py-2.5 px-4 text-right">Remove</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBF0EC]">
                  {filteredPlayers.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F6F7F5]/70">
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-[#111A16]">{p.name}</div>
                        <div className="text-xs text-[#6E7B74]">
                          {p.realTeam || 'FA'} · {p.country}{p.isOverseas ? ' · Overseas' : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-[#4D5953]">{ROLE_LABELS[p.role]}</td>
                      <td className="py-2.5 px-3 text-xs text-[#4D5953]">{p.setName}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-[#4D5953]">
                        {formatPurse(p.basePrice, currencyUnit)}
                      </td>
                      <td className="py-2.5 px-3 text-xs">
                        <span
                          className={
                            p.auctionStatus === 'sold'
                              ? 'text-[#0F6A46] font-medium'
                              : p.auctionStatus === 'unsold'
                              ? 'text-[#B43E32]'
                              : p.auctionStatus === 'active'
                              ? 'text-[#B5842A] font-medium'
                              : 'text-[#4D5953]'
                          }
                        >
                          {p.auctionStatus.charAt(0).toUpperCase() + p.auctionStatus.slice(1)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-[#111A16]">
                        {p.soldPrice > 0 ? formatPurse(p.soldPrice, currencyUnit) : '—'}
                      </td>
                      {isCommissioner && (
                        <td className="py-2.5 px-4 text-right">
                          {p.auctionStatus !== 'sold' && (
                            <button
                              type="button"
                              onClick={() => onDeletePlayer(p.id)}
                              className="p-1 text-[#6E7B74] hover:text-[#B43E32] cursor-pointer"
                              aria-label={`Remove ${p.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                  {filteredPlayers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm text-[#6E7B74]">
                        No players match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sets & Categories Builder Tab */}
      {subTab === 'sets' && (
        <div className="space-y-4">
          <SetBuilderPanel
            totalPlayers={Math.max(12, players.length || 58)}
            value={setConfig}
            currencyUnit={currencyUnit}
            onChange={setSetConfig}
          />
          {isCommissioner && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Set Blueprint'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Full Confirmed SA20 Squads Browser Tab */}
      {subTab === 'sa20_roster' && <SA20RosterBrowser />}

      {confirmDeleteOpen && onDeleteLeague && (
        <div className="fixed inset-0 z-50 bg-[#111A16]/55 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#DFE4DE] rounded-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#111A16]">
                  Delete “{league.name}”?
                </h3>
                <p className="text-xs text-[#4D5953] mt-1 leading-relaxed">
                  All teams, players, bids, bundles, matches, and scores will be permanently deleted. Type <strong>{league.name}</strong> to confirm.
                </p>
              </div>
              <button
                type="button"
                disabled={deletingLeague}
                onClick={() => setConfirmDeleteOpen(false)}
                className="p-1.5 text-[#6E7B74] hover:text-[#111A16] rounded-md cursor-pointer"
                aria-label="Close delete confirmation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={confirmDeleteText}
              onChange={(e) => setConfirmDeleteText(e.target.value)}
              placeholder={league.name}
              className="w-full px-3 py-2 text-sm border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#B43E32]"
            />
            {deleteError && (
              <div className="p-2.5 bg-[#B43E32]/8 border border-[#B43E32]/25 rounded-lg text-xs text-[#B43E32]">
                {deleteError}
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingLeague}
                onClick={() => setConfirmDeleteOpen(false)}
                className="px-4 py-2 text-xs font-medium text-[#4D5953] hover:text-[#111A16] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingLeague || confirmDeleteText.trim() !== league.name.trim()}
                onClick={async () => {
                  setDeletingLeague(true);
                  setDeleteError('');
                  try {
                    await onDeleteLeague();
                    setConfirmDeleteOpen(false);
                  } catch (err) {
                    setDeleteError(err instanceof Error ? err.message : 'Could not delete league.');
                  } finally {
                    setDeletingLeague(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#B43E32] hover:bg-[#963228] rounded-lg disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deletingLeague ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface RuleNumberFieldProps {
  label: string;
  value: number;
  disabled?: boolean;
  step?: string;
  onChange: (value: number) => void;
}

const RuleNumberField: React.FC<RuleNumberFieldProps> = ({
  label,
  value,
  disabled,
  step = '1',
  onChange,
}) => (
  <div className="flex items-center justify-between gap-3">
    <label className="text-xs text-[#4D5953]">{label}</label>
    <input
      type="number"
      step={step}
      disabled={disabled}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-24 px-2.5 py-1.5 text-sm font-mono tabular-nums text-right bg-white border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#0F6A46] disabled:bg-[#F6F7F5]"
    />
  </div>
);

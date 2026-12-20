import React, { useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import {
  DEFAULT_AUCTION_RULES,
  DEFAULT_BLIND_RULES,
  DEFAULT_SET_CONFIG,
  SA20_AUCTION_RULES,
  TEAM_PALETTE,
  getDream11ScoringForFormat,
  type AuctionRules,
  type BlindAuctionRules,
  type CricketFormat,
  type CurrencyUnit,
  type LeagueMode,
  type ScoringRules,
  type SetConfig,
  type TournamentPreset,
} from '../types/cricket';
import { SA20_PLAYER_POOL_FULL, buildAutoRecommendedSets } from '../data/sa20Catalog';
import { slugifyLeagueName } from '../services/leagueService';
import { SA20RosterBrowser } from './SA20RosterBrowser';
import { SetBuilderPanel } from './SetBuilderPanel';

interface TeamDraft {
  name: string;
  shortCode: string;
  managerName: string;
}

interface LeagueCreateModalProps {
  open: boolean;
  initialSa20PoolSize?: 'full_117' | 'curated_58';
  existingLeagueNames?: string[];
  onClose: () => void;
  onCreate: (payload: {
    name: string;
    seasonLabel: string;
    mode: LeagueMode;
    tournamentPreset: TournamentPreset;
    format: CricketFormat;
    currencyUnit: CurrencyUnit;
    auctionRules: AuctionRules;
    scoringRules: ScoringRules;
    blindRules?: BlindAuctionRules;
    setConfig?: SetConfig;
    sa20PoolSize?: 'full_117' | 'curated_58';
    requireUniqueName?: boolean;
    initialTeams: Array<{ name: string; shortCode: string; managerName: string; color: string }>;
    importStarterPool: boolean;
  }) => Promise<void>;
}

const DEFAULT_TEAMS: TeamDraft[] = [
  { name: 'Cape Town Chargers', shortCode: 'CTC', managerName: 'Rohan' },
  { name: 'Highveld Strikers', shortCode: 'HVS', managerName: 'Ananya' },
  { name: 'Eastern Cape Kings', shortCode: 'ECK', managerName: 'Kabir' },
  { name: 'Kingsmead Blazers', shortCode: 'KMB', managerName: 'Priya' },
];

export const LeagueCreateModal: React.FC<LeagueCreateModalProps> = ({
  open,
  initialSa20PoolSize = 'full_117',
  existingLeagueNames = [],
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [requireUniqueName, setRequireUniqueName] = useState(true);
  const [seasonLabel, setSeasonLabel] = useState('SA20 Season 4 · 2025–26');
  const [mode, setMode] = useState<LeagueMode>('blind_auction');
  const [tournamentPreset, setTournamentPreset] = useState<TournamentPreset>('SA20');
  const [format, setFormat] = useState<CricketFormat>('T20');
  const [currencyUnit, setCurrencyUnit] = useState<CurrencyUnit>('pts');
  const [pursePerTeam, setPursePerTeam] = useState(10000);
  const [minSquadSize, setMinSquadSize] = useState(11);
  const [maxSquadSize, setMaxSquadSize] = useState(18);
  const [maxOverseas, setMaxOverseas] = useState(8);
  const [importStarterPool, setImportStarterPool] = useState(true);
  const [sa20PoolSize, setSa20PoolSize] = useState<'full_117' | 'curated_58'>(initialSa20PoolSize);
  const [showSa20Roster, setShowSa20Roster] = useState(false);
  const [setConfig, setSetConfig] = useState<SetConfig>(() => ({
    ...DEFAULT_SET_CONFIG,
    groupingStrategy: 'marquee',
    sets: buildAutoRecommendedSets(
      initialSa20PoolSize === 'full_117' ? SA20_PLAYER_POOL_FULL.length : 58,
      {
        ...DEFAULT_SET_CONFIG,
        groupingStrategy: 'marquee',
      }
    ),
  }));
  const [teams, setTeams] = useState<TeamDraft[]>(DEFAULT_TEAMS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (!open) return;
    setSa20PoolSize(initialSa20PoolSize);
    setTournamentPreset('SA20');
    setImportStarterPool(true);
    setError('');
    setSetConfig((prev) => ({
      ...prev,
      sets: buildAutoRecommendedSets(
        initialSa20PoolSize === 'full_117' ? SA20_PLAYER_POOL_FULL.length : 58,
        prev
      ),
    }));
  }, [open, initialSa20PoolSize]);

  if (!open) return null;

  const handleSelectPreset = (next: TournamentPreset) => {
    setTournamentPreset(next);
    if (next === 'SA20') {
      setSeasonLabel('SA20 Season 4 · 2025–26');
      setCurrencyUnit('pts');
      setPursePerTeam(SA20_AUCTION_RULES.pursePerTeam);
      setMinSquadSize(SA20_AUCTION_RULES.minSquadSize);
      setMaxSquadSize(SA20_AUCTION_RULES.maxSquadSize);
      setMaxOverseas(SA20_AUCTION_RULES.maxOverseas);
      setFormat('T20');
      setImportStarterPool(true);
    } else if (next === 'T20') {
      setSeasonLabel('Spring T20 2026');
      setCurrencyUnit('Cr');
      setPursePerTeam(DEFAULT_AUCTION_RULES.pursePerTeam);
      setMinSquadSize(DEFAULT_AUCTION_RULES.minSquadSize);
      setMaxSquadSize(DEFAULT_AUCTION_RULES.maxSquadSize);
      setMaxOverseas(DEFAULT_AUCTION_RULES.maxOverseas);
      setFormat('T20');
      setImportStarterPool(true);
    }
  };

  const handleAddTeam = () => {
    if (teams.length >= 12) return;
    setTeams((prev) => [
      ...prev,
      {
        name: `Franchise ${prev.length + 1}`,
        shortCode: `TM${prev.length + 1}`,
        managerName: `Friend ${prev.length + 1}`,
      },
    ]);
  };

  const handleRemoveTeam = (idx: number) => {
    if (teams.length <= 2) return;
    setTeams((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateTeam = (idx: number, field: keyof TeamDraft, value: string) => {
    setTeams((prev) =>
      prev.map((t, i) => (i === idx ? { ...t, [field]: value } : t))
    );
  };

  const nameSlug = slugifyLeagueName(name);
  const localDuplicateExists =
    nameSlug.length >= 2 &&
    existingLeagueNames.some((n) => slugifyLeagueName(n) === nameSlug);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Enter a league name with at least 2 characters.');
      return;
    }
    if (requireUniqueName && localDuplicateExists) {
      setError(`You already have a league named "${name.trim()}". Choose a unique name or turn off the unique-name requirement.`);
      return;
    }
    if (maxSquadSize < minSquadSize) {
      setError('Maximum squad size must be at least the minimum squad size.');
      return;
    }

    setSubmitting(true);
    try {
      const baseRules = tournamentPreset === 'SA20' ? SA20_AUCTION_RULES : DEFAULT_AUCTION_RULES;
      const auctionRules: AuctionRules = {
        ...baseRules,
        pursePerTeam: Number(pursePerTeam) || baseRules.pursePerTeam,
        minSquadSize: Number(minSquadSize) || baseRules.minSquadSize,
        maxSquadSize: Number(maxSquadSize) || baseRules.maxSquadSize,
        maxOverseas: Number(maxOverseas) || baseRules.maxOverseas,
      };
      const scoringRules: ScoringRules = getDream11ScoringForFormat(format);
      const blindRules: BlindAuctionRules = {
        ...DEFAULT_BLIND_RULES,
        catAMinBid: setConfig.categoryMinBids.A ?? DEFAULT_BLIND_RULES.catAMinBid,
        catBMinBid: setConfig.categoryMinBids.B ?? DEFAULT_BLIND_RULES.catBMinBid,
        catCMinBid: setConfig.categoryMinBids.C ?? DEFAULT_BLIND_RULES.catCMinBid,
      };
      const targetCount =
        tournamentPreset === 'SA20'
          ? sa20PoolSize === 'full_117'
            ? SA20_PLAYER_POOL_FULL.length
            : 58
          : 46;
      const finalSetConfig: SetConfig = {
        ...setConfig,
        sets:
          setConfig.sets.length > 0
            ? setConfig.sets
            : buildAutoRecommendedSets(targetCount, setConfig),
      };

      await onCreate({
        name: name.trim(),
        seasonLabel: seasonLabel.trim() || 'Season 2026',
        mode,
        tournamentPreset,
        format,
        currencyUnit,
        auctionRules,
        scoringRules,
        blindRules,
        setConfig: finalSetConfig,
        sa20PoolSize,
        requireUniqueName,
        initialTeams: teams
          .filter((t) => t.name.trim().length > 0)
          .map((t, idx) => ({
            name: t.name.trim(),
            shortCode: t.shortCode.trim().toUpperCase().slice(0, 5) || `T${idx + 1}`,
            managerName: t.managerName.trim() || `Friend ${idx + 1}`,
            color: TEAM_PALETTE[idx % TEAM_PALETTE.length],
          })),
        importStarterPool,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create league.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#111A16]/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-[#DFE4DE] rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DFE4DE]">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#111A16]">
              Create Fantasy League
            </h2>
            <p className="text-xs text-[#4D5953] mt-0.5">
              Define your auction purse, squad caps, and friend franchises. All rules stay editable later.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#4D5953] hover:text-[#111A16] rounded-lg hover:bg-[#EBF0EC] transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3 bg-[#B43E32]/8 border border-[#B43E32]/30 rounded-lg text-xs text-[#B43E32]">
              {error}
            </div>
          )}

          {/* Mode & Tournament Preset */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#4D5953] mb-1.5">
                League Mode
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as LeagueMode)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#0F6A46]"
              >
                <option value="blind_auction">Blind Auction (Split or Steal)</option>
                <option value="auction">Open Auction (Ascending)</option>
                <option value="draft">Draft (Snake / Linear)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D5953] mb-1.5">
                Tournament Preset
              </label>
              <select
                value={tournamentPreset}
                onChange={(e) => handleSelectPreset(e.target.value as TournamentPreset)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#0F6A46]"
              >
                <option value="SA20">SA20 Season 4 (Full 117 Roster or 58 Bundles)</option>
                <option value="T20">T20 Classic (46 players · 100 Cr purse)</option>
                <option value="CUSTOM">Custom Setup</option>
              </select>
            </div>
          </div>

          {/* Immediately visible SA20 Roster Picker */}
          {tournamentPreset === 'SA20' && (
            <div className="p-3.5 bg-[#F0F4F1] border border-[#C9DBD0] rounded-lg space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#0F6A46]">
                    SA20 Player Pool (All 6 Franchises)
                  </div>
                  <div className="text-[11px] text-[#4D5953]">
                    Includes MICT, SEC, PR, DSG, JSK &amp; PC with roles (BAT/WK/AR/BOWL) and Local / Overseas tags.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSa20Roster((v) => !v)}
                  className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider bg-white border border-[#0F6A46] text-[#0F6A46] hover:bg-[#0F6A46] hover:text-white transition-colors rounded cursor-pointer"
                >
                  {showSa20Roster ? 'Hide Squads' : `View All ${SA20_PLAYER_POOL_FULL.length} Players`}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setImportStarterPool(true);
                    setSa20PoolSize('full_117');
                    setSetConfig((prev) => ({
                      ...prev,
                      sets: buildAutoRecommendedSets(SA20_PLAYER_POOL_FULL.length, prev),
                    }));
                  }}
                  className={`text-left p-2.5 rounded border transition-colors cursor-pointer ${
                    importStarterPool && sa20PoolSize === 'full_117'
                      ? 'border-[#0F6A46] bg-white ring-1 ring-[#0F6A46]'
                      : 'border-[#C9DBD0] bg-white/70 hover:bg-white'
                  }`}
                >
                  <div className="text-xs font-bold text-[#111A16]">
                    Full Confirmed Roster ({SA20_PLAYER_POOL_FULL.length} Players)
                  </div>
                  <div className="text-[11px] text-[#5B655F]">
                    All 6 SA20 team squads loaded into your league
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportStarterPool(true);
                    setSa20PoolSize('curated_58');
                    setSetConfig((prev) => ({
                      ...prev,
                      sets: buildAutoRecommendedSets(58, prev),
                    }));
                  }}
                  className={`text-left p-2.5 rounded border transition-colors cursor-pointer ${
                    importStarterPool && sa20PoolSize === 'curated_58'
                      ? 'border-[#0F6A46] bg-white ring-1 ring-[#0F6A46]'
                      : 'border-[#C9DBD0] bg-white/70 hover:bg-white'
                  }`}
                >
                  <div className="text-xs font-bold text-[#111A16]">
                    Curated 58 Players · 29 Bundles
                  </div>
                  <div className="text-[11px] text-[#5B655F]">
                    Exact Split or Steal format (15 Marquee + 14 Open)
                  </div>
                </button>
              </div>
              {showSa20Roster && <SA20RosterBrowser compact />}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#4D5953] mb-1.5">
                League Name
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tournamentPreset === 'SA20' ? 'e.g. SA20 Split or Steal Friends' : 'e.g. Weekend Turf Champions'}
                className={`w-full px-3 py-2 text-sm bg-white border rounded-lg focus:outline-none ${
                  requireUniqueName && localDuplicateExists
                    ? 'border-[#B43E32] focus:border-[#B43E32]'
                    : 'border-[#C7CFC6] focus:border-[#0F6A46]'
                }`}
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-[#4D5953] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requireUniqueName}
                    onChange={(e) => setRequireUniqueName(e.target.checked)}
                    className="accent-[#0F6A46]"
                  />
                  Require unique league name (don’t match an existing league)
                </label>
                {requireUniqueName && nameSlug.length >= 2 && (
                  <span
                    className={`text-[11px] font-medium ${
                      localDuplicateExists ? 'text-[#B43E32]' : 'text-[#0F6A46]'
                    }`}
                  >
                    {localDuplicateExists
                      ? 'Already matches one of your leagues'
                      : 'Checked globally when creating'}
                  </span>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4D5953] mb-1.5">
                Season Label
              </label>
              <input
                type="text"
                maxLength={40}
                value={seasonLabel}
                onChange={(e) => setSeasonLabel(e.target.value)}
                placeholder="Spring T20 2026"
                className="w-full px-3 py-2 text-sm bg-white border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#0F6A46]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4D5953] mb-1.5">
                  Format (Dream11 Scoring)
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as CricketFormat)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#0F6A46]"
                >
                  <option value="T20">T20 (Dream11 T20)</option>
                  <option value="ODI">ODI (Dream11 ODI)</option>
                  <option value="TEST">Test</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4D5953] mb-1.5">
                  Budget Unit
                </label>
                <select
                  value={currencyUnit}
                  onChange={(e) => setCurrencyUnit(e.target.value as CurrencyUnit)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#0F6A46]"
                >
                  <option value="Cr">Cr</option>
                  <option value="L">Lakhs</option>
                  <option value="pts">Points</option>
                </select>
              </div>
            </div>
          </div>

          {/* Dream11 Scoring Note */}
          <div className="px-3.5 py-2.5 bg-[#F0F4F1] border border-[#C9DBD0] text-xs text-[#161B18] flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Official Dream11 {format === 'ODI' ? 'ODI' : 'T20'} Point System</strong> will be applied automatically (runs, 4s/6s, 25/50/75/100 milestones, wickets, LBW/Bowled +8, {format === 'ODI' ? 'no dot balls, ODI SR/Econ' : 'dot ball +1, T20 SR/Econ'}).
            </span>
          </div>

          <div className="border-t border-[#DFE4DE] pt-5">
            <h3 className="text-sm font-semibold text-[#111A16] mb-3">Core Auction Caps</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-[#4D5953] mb-1">Purse ({currencyUnit})</label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  step="any"
                  value={pursePerTeam}
                  onChange={(e) => setPursePerTeam(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#0F6A46]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#4D5953] mb-1">Min Squad</label>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={minSquadSize}
                  onChange={(e) => setMinSquadSize(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#0F6A46]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#4D5953] mb-1">Max Squad</label>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={maxSquadSize}
                  onChange={(e) => setMaxSquadSize(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#0F6A46]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#4D5953] mb-1">Max Overseas</label>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={maxOverseas}
                  onChange={(e) => setMaxOverseas(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#0F6A46]"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[#DFE4DE] pt-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[#111A16]">
                Friend Franchises ({teams.length})
              </h3>
              <button
                type="button"
                onClick={handleAddTeam}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F6A46] hover:text-[#0B5236] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Team
              </button>
            </div>
            <div className="space-y-2">
              {teams.map((t, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Team Name"
                    maxLength={60}
                    value={t.name}
                    onChange={(e) => handleUpdateTeam(idx, 'name', e.target.value)}
                    className="col-span-6 px-3 py-1.5 text-sm bg-white border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#0F6A46]"
                  />
                  <input
                    type="text"
                    placeholder="Code"
                    maxLength={5}
                    value={t.shortCode}
                    onChange={(e) => handleUpdateTeam(idx, 'shortCode', e.target.value.toUpperCase())}
                    className="col-span-2 px-2.5 py-1.5 text-sm font-mono uppercase bg-white border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#0F6A46]"
                  />
                  <input
                    type="text"
                    placeholder="Manager"
                    maxLength={60}
                    value={t.managerName}
                    onChange={(e) => handleUpdateTeam(idx, 'managerName', e.target.value)}
                    className="col-span-3 px-3 py-1.5 text-sm bg-white border border-[#C7CFC6] rounded-lg focus:outline-none focus:border-[#0F6A46]"
                  />
                  <button
                    type="button"
                    disabled={teams.length <= 2}
                    onClick={() => handleRemoveTeam(idx)}
                    className="col-span-1 p-1.5 text-[#6E7B74] hover:text-[#B43E32] disabled:opacity-30 cursor-pointer"
                    aria-label="Remove team"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Pool Import Toggle */}
          <div className="border-t border-[#DFE4DE] pt-5">
            <label className="flex items-start gap-3 p-3.5 bg-[#F6F7F5] border border-[#DFE4DE] rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={importStarterPool}
                onChange={(e) => setImportStarterPool(e.target.checked)}
                className="mt-0.5 accent-[#0F6A46]"
              />
              <div className="flex-1">
                <div className="text-sm font-medium text-[#111A16]">
                  {tournamentPreset === 'SA20'
                    ? sa20PoolSize === 'full_117'
                      ? `Import full confirmed SA20 roster (${SA20_PLAYER_POOL_FULL.length} players) on create`
                      : 'Import curated SA20 pool (58 players · 29 bundles) on create'
                    : 'Load 46-player starter T20 auction pool'}
                </div>
                <div className="text-xs text-[#4D5953]">
                  {tournamentPreset === 'SA20'
                    ? 'Switch between Full 117 and Curated 58 or browse all 6 squads using the SA20 Player Pool card above.'
                    : 'Includes Marquee, Batters, All-Rounders, Wicket-Keepers, and Bowlers sets ready to bid or draft.'}
                </div>
              </div>
            </label>
          </div>

          {/* Set & Category Builder for Auction & Blind Auction */}
          {(mode === 'auction' || mode === 'blind_auction') && (
            <div className="border-t border-[#DFE4DE] pt-5">
              <SetBuilderPanel
                totalPlayers={
                  tournamentPreset === 'SA20'
                    ? sa20PoolSize === 'full_117'
                      ? SA20_PLAYER_POOL_FULL.length
                      : 58
                    : 46
                }
                value={setConfig}
                currencyUnit={currencyUnit}
                onChange={setSetConfig}
                compact
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#DFE4DE]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#4D5953] hover:text-[#111A16] rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Creating League...' : 'Create League'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

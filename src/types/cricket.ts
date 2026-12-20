export type LeagueStatus = 'setup' | 'auction' | 'tournament' | 'completed';
export type LeagueMode = 'auction' | 'draft' | 'blind_auction';
export type TournamentPreset = 'SA20' | 'T20' | 'CUSTOM';
export type CricketFormat = 'T20' | 'ODI' | 'TEST';
export type CurrencyUnit = 'Cr' | 'L' | 'pts';
export type PlayerRole = 'BAT' | 'BOWL' | 'AR' | 'WK';
export type PlayerCategory = 'A' | 'B' | 'C' | 'D' | 'E';
export type AuctionLotStatus = 'idle' | 'bidding' | 'sold' | 'unsold';
export type PlayerAuctionStatus = 'available' | 'active' | 'sold' | 'unsold';
export type MatchStatus = 'scheduled' | 'completed';
export type MemberRole = 'commissioner' | 'manager';
export type BlindBundleStatus =
  | 'upcoming'
  | 'bidding'
  | 'tiebreak'
  | 'force_check'
  | 'choose'
  | 'resolved';

export type SetGroupingStrategy = 'quality' | 'role' | 'marquee';
export type SetAllocationMode = 'all_predefined' | 'hybrid';

export interface SetDefinition {
  id: string;
  name: string;
  setOrder: number;
  category: PlayerCategory;
  type: 'predefined' | 'random';
  playerCount: number;
  description: string;
}

export interface SetConfig {
  groupingStrategy: SetGroupingStrategy;
  allocationMode: SetAllocationMode;
  categoryCount: number;
  setSize: number;
  predefinedSetCount: number;
  categoryMinBids: Record<string, number>;
  sets: SetDefinition[];
}

export interface AuctionRules {
  pursePerTeam: number;
  minSquadSize: number;
  maxSquadSize: number;
  maxOverseas: number;
  minBatsmen: number;
  minBowlers: number;
  minAllRounders: number;
  minWicketKeepers: number;
  bidIncrementLow: number;
  bidIncrementMid: number;
  bidIncrementHigh: number;
  midThreshold: number;
  highThreshold: number;
  defaultBasePrice: number;
  timerSeconds: number;
  allowUnsoldReAuction: boolean;
  maxPerRealTeam: number;
}

export interface BlindAuctionRules {
  catAMinBid: number;
  catBMinBid: number;
  catCMinBid: number;
  incLow: number;
  incMid: number;
  incHigh: number;
  stealMultiplier: number;
  dropMinMultiplier: number;
  forceTokensPerManager: number;
  maxDropsPerManager: number;
  reAuctionEveryRounds: number;
  activeBundleId: string;
  activeDropPlayerId: string;
  activeDropMinBid: number;
  activeDropHighBid: number;
  activeDropHighTeamId: string;
}

export interface DraftState {
  draftType: 'snake' | 'linear';
  currentPick: number;
  totalRounds: number;
  orderTeamIds: string[];
  status: 'setup' | 'active' | 'completed';
}

export interface ScoringRules {
  run: number;
  boundaryFour: number;
  boundarySix: number;
  twentyFiveBonus: number;
  fiftyBonus: number;
  seventyFiveBonus: number;
  hundredBonus: number;
  duckPenalty: number;
  wicket: number;
  lbwBowledBonus: number;
  dotBallPoints: number;
  maidenOver: number;
  threeWicketBonus: number;
  fourWicketBonus: number;
  fiveWicketBonus: number;
  economyBonusGood: number;
  economyBonusPoor: number;
  catchPoints: number;
  threeCatchBonus: number;
  stumpingPoints: number;
  runOutDirect: number;
  runOutAssist: number;
  potmBonus: number;
  captainMultiplier: number;
  viceCaptainMultiplier: number;
  playingXIBonus: number;
  useDream11Brackets: boolean;
}

export interface League {
  id: string;
  name: string;
  code: string;
  ownerId: string;
  status: LeagueStatus;
  mode: LeagueMode;
  tournamentPreset: TournamentPreset;
  seasonLabel: string;
  format: CricketFormat;
  currencyUnit: CurrencyUnit;
  auctionRules: AuctionRules;
  scoringRules: ScoringRules;
  blindRules: BlindAuctionRules;
  draftState: DraftState;
  setConfig: SetConfig;
  activeLotPlayerId: string;
  activeBidAmount: number;
  activeBidTeamId: string;
  lotStatus: AuctionLotStatus;
  lotEndsAt: number | null;
  lotUpdatedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface UserLeagueRef {
  leagueId: string;
  name: string;
  code: string;
  role: MemberRole;
  status: LeagueStatus;
  seasonLabel: string;
  joinedAt: number;
}

export interface LeagueMember {
  uid: string;
  displayName: string;
  teamId: string;
  role: MemberRole;
  joinedAt: number;
}

export interface Team {
  id: string;
  leagueId: string;
  ownerId: string;
  name: string;
  shortCode: string;
  managerName: string;
  color: string;
  purseTotal: number;
  purseSpent: number;
  captainPlayerId: string;
  viceCaptainPlayerId: string;
  squadCount: number;
  overseasCount: number;
  totalPoints: number;
  forceDecisionTokens: number;
  dropsUsed: number;
  createdAt: number;
  updatedAt: number;
}

export interface Player {
  id: string;
  leagueId: string;
  name: string;
  country: string;
  isOverseas: boolean;
  role: PlayerRole;
  realTeam: string;
  basePrice: number;
  setOrder: number;
  setName: string;
  auctionStatus: PlayerAuctionStatus;
  soldPrice: number;
  soldToTeamId: string;
  coOwnerTeamIds: string[];
  category: PlayerCategory;
  bundleNumber: number;
  draftPickNumber: number;
  isDroppedPool: boolean;
  droppedFromTeamId: string;
  battingStyle: string;
  bowlingStyle: string;
  totalPoints: number;
  matchesPlayed: number;
  createdAt: number;
  updatedAt: number;
}

export interface BlindBundle {
  id: string;
  leagueId: string;
  bundleNumber: number;
  phase: 'marquee' | 'open';
  setName: string;
  category: PlayerCategory;
  minBid: number;
  playerAId: string;
  playerBId: string;
  status: BlindBundleStatus;
  bids: Record<string, number>;
  bidConfirmations: Record<string, boolean>;
  bidOffActive: boolean;
  bidOffTeamIds: string[];
  bidOffHighBid: number;
  bidOffHighTeamId: string;
  winnerTeamId: string;
  winnerBid: number;
  runnerUpTeamIds: string[];
  runnerUpBid: number;
  isSecondPlaceTie: boolean;
  forcedByTeamId: string;
  forcedOption: '' | 'A' | 'B';
  chosenOption: '' | 'A' | 'B';
  winnerPickedPlayerId: string;
  winnerPaid: number;
  runnerUpPaid: number;
  resolvedAt: number | null;
  updatedAt: number;
}

export interface Bid {
  id: string;
  leagueId: string;
  playerId: string;
  teamId: string;
  teamName: string;
  bidderUid: string;
  amount: number;
  createdAt: number;
}

export interface Match {
  id: string;
  leagueId: string;
  matchNumber: number;
  title: string;
  teamA: string;
  teamB: string;
  venue: string;
  matchDate: string;
  status: MatchStatus;
  potmPlayerId: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface MatchPerformance {
  id: string;
  leagueId: string;
  matchId: string;
  playerId: string;
  playerName: string;
  teamId: string;
  played: boolean;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  wickets: number;
  lbwBowledWickets?: number;
  dotBalls?: number;
  oversBowled: number;
  runsConceded: number;
  maidens: number;
  catches: number;
  stumpings: number;
  runOutsDirect: number;
  runOutsAssist: number;
  isPotm: boolean;
  basePoints: number;
  effectivePoints: number;
  updatedAt: number;
}

export const DEFAULT_AUCTION_RULES: AuctionRules = {
  pursePerTeam: 100,
  minSquadSize: 11,
  maxSquadSize: 16,
  maxOverseas: 6,
  minBatsmen: 3,
  minBowlers: 3,
  minAllRounders: 2,
  minWicketKeepers: 1,
  bidIncrementLow: 0.25,
  bidIncrementMid: 0.5,
  bidIncrementHigh: 1,
  midThreshold: 2,
  highThreshold: 10,
  defaultBasePrice: 0.5,
  timerSeconds: 30,
  allowUnsoldReAuction: true,
  maxPerRealTeam: 4,
};

export const DEFAULT_BLIND_RULES: BlindAuctionRules = {
  catAMinBid: 400,
  catBMinBid: 200,
  catCMinBid: 50,
  incLow: 5,
  incMid: 10,
  incHigh: 25,
  stealMultiplier: 1.75,
  dropMinMultiplier: 0.5,
  forceTokensPerManager: 2,
  maxDropsPerManager: 2,
  reAuctionEveryRounds: 2,
  activeBundleId: '',
  activeDropPlayerId: '',
  activeDropMinBid: 0,
  activeDropHighBid: 0,
  activeDropHighTeamId: '',
};

export const DEFAULT_DRAFT_STATE: DraftState = {
  draftType: 'snake',
  currentPick: 0,
  totalRounds: 10,
  orderTeamIds: [],
  status: 'setup',
};

export const DEFAULT_SET_CONFIG: SetConfig = {
  groupingStrategy: 'quality',
  allocationMode: 'all_predefined',
  categoryCount: 3,
  setSize: 10,
  predefinedSetCount: 3,
  categoryMinBids: {
    A: 400,
    B: 200,
    C: 50,
    D: 50,
    E: 50,
  },
  sets: [],
};

export const SA20_AUCTION_RULES: AuctionRules = {
  pursePerTeam: 10000,
  minSquadSize: 8,
  maxSquadSize: 16,
  maxOverseas: 7,
  minBatsmen: 2,
  minBowlers: 2,
  minAllRounders: 1,
  minWicketKeepers: 1,
  bidIncrementLow: 5,
  bidIncrementMid: 10,
  bidIncrementHigh: 25,
  midThreshold: 100,
  highThreshold: 200,
  defaultBasePrice: 50,
  timerSeconds: 30,
  allowUnsoldReAuction: true,
  maxPerRealTeam: 6,
};

// Official Dream11 T20 Scoring System
export const DREAM11_T20_SCORING_RULES: ScoringRules = {
  run: 1,
  boundaryFour: 4,
  boundarySix: 6,
  twentyFiveBonus: 4,
  fiftyBonus: 8,
  seventyFiveBonus: 12,
  hundredBonus: 16,
  duckPenalty: -2,
  wicket: 30,
  lbwBowledBonus: 8,
  dotBallPoints: 1,
  maidenOver: 12,
  threeWicketBonus: 4,
  fourWicketBonus: 8,
  fiveWicketBonus: 12,
  economyBonusGood: 6,
  economyBonusPoor: -6,
  catchPoints: 8,
  threeCatchBonus: 4,
  stumpingPoints: 12,
  runOutDirect: 12,
  runOutAssist: 6,
  potmBonus: 25,
  captainMultiplier: 2,
  viceCaptainMultiplier: 1.5,
  playingXIBonus: 4,
  useDream11Brackets: true,
};

// Official Dream11 ODI Scoring System
export const DREAM11_ODI_SCORING_RULES: ScoringRules = {
  run: 1,
  boundaryFour: 4,
  boundarySix: 6,
  twentyFiveBonus: 4,
  fiftyBonus: 8,
  seventyFiveBonus: 12,
  hundredBonus: 16,
  duckPenalty: -3,
  wicket: 30,
  lbwBowledBonus: 8,
  dotBallPoints: 0,
  maidenOver: 12,
  threeWicketBonus: 4,
  fourWicketBonus: 8,
  fiveWicketBonus: 16,
  economyBonusGood: 3,
  economyBonusPoor: -3,
  catchPoints: 8,
  threeCatchBonus: 4,
  stumpingPoints: 12,
  runOutDirect: 12,
  runOutAssist: 6,
  potmBonus: 25,
  captainMultiplier: 2,
  viceCaptainMultiplier: 1.5,
  playingXIBonus: 4,
  useDream11Brackets: true,
};

export const DEFAULT_SCORING_RULES: ScoringRules = { ...DREAM11_T20_SCORING_RULES };

export function getDream11ScoringForFormat(format: CricketFormat): ScoringRules {
  if (format === 'ODI') return { ...DREAM11_ODI_SCORING_RULES };
  return { ...DREAM11_T20_SCORING_RULES };
}

export const CATEGORY_LETTERS: PlayerCategory[] = ['A', 'B', 'C', 'D', 'E'];

export const MODE_LABELS: Record<LeagueMode, string> = {
  auction: 'Open Auction',
  draft: 'Draft',
  blind_auction: 'Blind Auction (Split or Steal)',
};

export const MODE_SHORT_LABELS: Record<LeagueMode, string> = {
  auction: 'Auction',
  draft: 'Draft',
  blind_auction: 'Blind Auction',
};

export const TEAM_PALETTE = [
  '#0F6A46',
  '#1E3A5F',
  '#8B3A2B',
  '#5C4B28',
  '#374151',
  '#5B3A66',
  '#0E5A6D',
  '#6E3B4B',
];

export const ROLE_LABELS: Record<PlayerRole, string> = {
  BAT: 'Batter',
  BOWL: 'Bowler',
  AR: 'All-Rounder',
  WK: 'Wicket-Keeper',
};

export const ROLE_SHORT_LABELS: Record<PlayerRole, string> = {
  BAT: 'BAT',
  BOWL: 'BOWL',
  AR: 'AR',
  WK: 'WK',
};

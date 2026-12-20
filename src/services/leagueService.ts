import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { STARTER_PLAYER_POOL, type PlayerTemplate } from '../data/playerCatalog';
import {
  SA20_PLAYER_POOL_58,
  SA20_PLAYER_POOL_FULL,
  assignPlayersToSets,
  type SA20PlayerTemplate,
} from '../data/sa20Catalog';
import {
  DEFAULT_AUCTION_RULES,
  DEFAULT_BLIND_RULES,
  DEFAULT_DRAFT_STATE,
  DEFAULT_SCORING_RULES,
  DEFAULT_SET_CONFIG,
  TEAM_PALETTE,
  type AuctionRules,
  type Bid,
  type BlindAuctionRules,
  type BlindBundle,
  type CricketFormat,
  type CurrencyUnit,
  type DraftState,
  type League,
  type LeagueMember,
  type LeagueMode,
  type LeagueStatus,
  type Match,
  type MatchPerformance,
  type Player,
  type PlayerCategory,
  type ScoringRules,
  type SetConfig,
  type Team,
  type TournamentPreset,
  type UserLeagueRef,
} from '../types/cricket';
import {
  generateInviteCode,
  getDropMinBid,
  recalculateAllStandings,
  sanitizeId,
} from '../utils/scoring';

function tsToMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'number') return val;
  return Date.now();
}

function nullableTsToMillis(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  return tsToMillis(val);
}

export function mapLeagueDoc(id: string, data: DocumentData): League {
  return {
    id,
    name: String(data.name || ''),
    code: String(data.code || ''),
    ownerId: String(data.ownerId || ''),
    status: (data.status as LeagueStatus) || 'setup',
    mode: (data.mode as LeagueMode) || 'auction',
    tournamentPreset: (data.tournamentPreset as TournamentPreset) || 'T20',
    seasonLabel: String(data.seasonLabel || ''),
    format: (data.format as CricketFormat) || 'T20',
    currencyUnit: (data.currencyUnit as CurrencyUnit) || 'Cr',
    auctionRules: { ...DEFAULT_AUCTION_RULES, ...(data.auctionRules || {}) },
    scoringRules: { ...DEFAULT_SCORING_RULES, ...(data.scoringRules || {}) },
    blindRules: { ...DEFAULT_BLIND_RULES, ...(data.blindRules || {}) },
    setConfig: { ...DEFAULT_SET_CONFIG, ...(data.setConfig || {}) },
    draftState: { ...DEFAULT_DRAFT_STATE, ...(data.draftState || {}) },
    activeLotPlayerId: String(data.activeLotPlayerId || ''),
    activeBidAmount: Number(data.activeBidAmount || 0),
    activeBidTeamId: String(data.activeBidTeamId || ''),
    lotStatus: data.lotStatus || 'idle',
    lotEndsAt: nullableTsToMillis(data.lotEndsAt),
    lotUpdatedAt: nullableTsToMillis(data.lotUpdatedAt),
    createdAt: tsToMillis(data.createdAt),
    updatedAt: tsToMillis(data.updatedAt),
  };
}

export function mapTeamDoc(id: string, data: DocumentData): Team {
  return {
    id,
    leagueId: String(data.leagueId || ''),
    ownerId: String(data.ownerId || ''),
    name: String(data.name || ''),
    shortCode: String(data.shortCode || ''),
    managerName: String(data.managerName || ''),
    color: String(data.color || TEAM_PALETTE[0]),
    purseTotal: Number(data.purseTotal || 0),
    purseSpent: Number(data.purseSpent || 0),
    captainPlayerId: String(data.captainPlayerId || ''),
    viceCaptainPlayerId: String(data.viceCaptainPlayerId || ''),
    squadCount: Number(data.squadCount || 0),
    overseasCount: Number(data.overseasCount || 0),
    totalPoints: Number(data.totalPoints || 0),
    forceDecisionTokens:
      data.forceDecisionTokens !== undefined ? Number(data.forceDecisionTokens) : 2,
    dropsUsed: data.dropsUsed !== undefined ? Number(data.dropsUsed) : 0,
    createdAt: tsToMillis(data.createdAt),
    updatedAt: tsToMillis(data.updatedAt),
  };
}

export function mapPlayerDoc(id: string, data: DocumentData): Player {
  return {
    id,
    leagueId: String(data.leagueId || ''),
    name: String(data.name || ''),
    country: String(data.country || 'South Africa'),
    isOverseas: Boolean(data.isOverseas),
    role: data.role || 'BAT',
    realTeam: String(data.realTeam || ''),
    basePrice: Number(data.basePrice || 0),
    setOrder: Number(data.setOrder || 1),
    setName: String(data.setName || 'General'),
    auctionStatus: data.auctionStatus || 'available',
    soldPrice: Number(data.soldPrice || 0),
    soldToTeamId: String(data.soldToTeamId || ''),
    coOwnerTeamIds: Array.isArray(data.coOwnerTeamIds) ? data.coOwnerTeamIds.map(String) : [],
    category: data.category || 'B',
    bundleNumber: Number(data.bundleNumber || 0),
    draftPickNumber: Number(data.draftPickNumber || 0),
    isDroppedPool: Boolean(data.isDroppedPool),
    droppedFromTeamId: String(data.droppedFromTeamId || ''),
    battingStyle: String(data.battingStyle || ''),
    bowlingStyle: String(data.bowlingStyle || ''),
    totalPoints: Number(data.totalPoints || 0),
    matchesPlayed: Number(data.matchesPlayed || 0),
    createdAt: tsToMillis(data.createdAt),
    updatedAt: tsToMillis(data.updatedAt),
  };
}

export function mapBlindBundleDoc(id: string, data: DocumentData): BlindBundle {
  return {
    id,
    leagueId: String(data.leagueId || ''),
    bundleNumber: Number(data.bundleNumber || 1),
    phase: data.phase === 'open' ? 'open' : 'marquee',
    setName: String(data.setName || ''),
    category: data.category || 'A',
    minBid: Number(data.minBid || 400),
    playerAId: String(data.playerAId || ''),
    playerBId: String(data.playerBId || ''),
    status: data.status || 'upcoming',
    bids: (data.bids && typeof data.bids === 'object') ? (data.bids as Record<string, number>) : {},
    bidConfirmations:
      data.bidConfirmations && typeof data.bidConfirmations === 'object'
        ? (data.bidConfirmations as Record<string, boolean>)
        : {},
    bidOffActive: Boolean(data.bidOffActive),
    bidOffTeamIds: Array.isArray(data.bidOffTeamIds) ? data.bidOffTeamIds.map(String) : [],
    bidOffHighBid: Number(data.bidOffHighBid || 0),
    bidOffHighTeamId: String(data.bidOffHighTeamId || ''),
    winnerTeamId: String(data.winnerTeamId || ''),
    winnerBid: Number(data.winnerBid || 0),
    runnerUpTeamIds: Array.isArray(data.runnerUpTeamIds) ? data.runnerUpTeamIds.map(String) : [],
    runnerUpBid: Number(data.runnerUpBid || 0),
    isSecondPlaceTie: Boolean(data.isSecondPlaceTie),
    forcedByTeamId: String(data.forcedByTeamId || ''),
    forcedOption: data.forcedOption === 'A' || data.forcedOption === 'B' ? data.forcedOption : '',
    chosenOption: data.chosenOption === 'A' || data.chosenOption === 'B' ? data.chosenOption : '',
    winnerPickedPlayerId: String(data.winnerPickedPlayerId || ''),
    winnerPaid: Number(data.winnerPaid || 0),
    runnerUpPaid: Number(data.runnerUpPaid || 0),
    resolvedAt: nullableTsToMillis(data.resolvedAt),
    updatedAt: tsToMillis(data.updatedAt),
  };
}

export function mapBidDoc(id: string, data: DocumentData): Bid {
  return {
    id,
    leagueId: String(data.leagueId || ''),
    playerId: String(data.playerId || ''),
    teamId: String(data.teamId || ''),
    teamName: String(data.teamName || ''),
    bidderUid: String(data.bidderUid || ''),
    amount: Number(data.amount || 0),
    createdAt: tsToMillis(data.createdAt),
  };
}

export function mapMatchDoc(id: string, data: DocumentData): Match {
  return {
    id,
    leagueId: String(data.leagueId || ''),
    matchNumber: Number(data.matchNumber || 1),
    title: String(data.title || ''),
    teamA: String(data.teamA || ''),
    teamB: String(data.teamB || ''),
    venue: String(data.venue || ''),
    matchDate: String(data.matchDate || ''),
    status: data.status === 'completed' ? 'completed' : 'scheduled',
    potmPlayerId: String(data.potmPlayerId || ''),
    notes: String(data.notes || ''),
    createdAt: tsToMillis(data.createdAt),
    updatedAt: tsToMillis(data.updatedAt),
  };
}

export function mapPerformanceDoc(id: string, data: DocumentData): MatchPerformance {
  return {
    id,
    leagueId: String(data.leagueId || ''),
    matchId: String(data.matchId || ''),
    playerId: String(data.playerId || ''),
    playerName: String(data.playerName || ''),
    teamId: String(data.teamId || ''),
    played: Boolean(data.played),
    runs: Number(data.runs || 0),
    ballsFaced: Number(data.ballsFaced || 0),
    fours: Number(data.fours || 0),
    sixes: Number(data.sixes || 0),
    isOut: Boolean(data.isOut),
    wickets: Number(data.wickets || 0),
    lbwBowledWickets: Number(data.lbwBowledWickets || 0),
    oversBowled: Number(data.oversBowled || 0),
    runsConceded: Number(data.runsConceded || 0),
    maidens: Number(data.maidens || 0),
    dotBalls: Number(data.dotBalls || 0),
    catches: Number(data.catches || 0),
    stumpings: Number(data.stumpings || 0),
    runOutsDirect: Number(data.runOutsDirect || 0),
    runOutsAssist: Number(data.runOutsAssist || 0),
    isPotm: Boolean(data.isPotm),
    basePoints: Number(data.basePoints || 0),
    effectivePoints: Number(data.effectivePoints || 0),
    updatedAt: tsToMillis(data.updatedAt),
  };
}

export function mapMemberDoc(id: string, data: DocumentData): LeagueMember {
  return {
    uid: String(data.uid || id),
    displayName: String(data.displayName || 'Manager'),
    teamId: String(data.teamId || ''),
    role: data.role === 'commissioner' ? 'commissioner' : 'manager',
    joinedAt: tsToMillis(data.joinedAt),
  };
}

export function mapUserLeagueRef(id: string, data: DocumentData): UserLeagueRef {
  return {
    leagueId: String(data.leagueId || id),
    name: String(data.name || ''),
    code: String(data.code || ''),
    role: data.role === 'commissioner' ? 'commissioner' : 'manager',
    status: (data.status as LeagueStatus) || 'setup',
    seasonLabel: String(data.seasonLabel || ''),
    joinedAt: tsToMillis(data.joinedAt),
  };
}

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = clampString(user.displayName || user.email?.split('@')[0] || 'Manager', 80);
  const photoURL = (user.photoURL || '').slice(0, 500);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data();
      if (existing.displayName !== displayName || existing.photoURL !== photoURL) {
        await updateDoc(ref, { displayName, photoURL, updatedAt: serverTimestamp() });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createLeague(params: {
  user: User;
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
  initialTeams?: Array<{ name: string; shortCode: string; managerName: string; color?: string }>;
  importStarterPool?: boolean;
}): Promise<string> {
  const safeName = clampString(params.name, 80);
  const requireUnique = params.requireUniqueName !== false;
  const nameSlug = slugifyLeagueName(safeName);
  if (requireUnique) {
    if (nameSlug.length < 2) {
      throw new Error('League name must contain at least 2 letters or numbers.');
    }
    try {
      const existingNameSnap = await getDoc(doc(db, 'leagueNames', nameSlug));
      if (existingNameSnap.exists()) {
        throw new Error(`A league named "${safeName}" already exists. Choose a unique league name.`);
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('already exists')) throw err;
      // Ignore transient read denial and let create check enforce uniqueness
    }
  }
  const leagueId = sanitizeId(`lg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const code = generateInviteCode();
  const safeSeason = clampString(params.seasonLabel || 'Season 2026', 40);
  const displayName = clampString(params.user.displayName || params.user.email?.split('@')[0] || 'Commissioner', 80);
  const teamIds = (params.initialTeams || []).map((_, idx) =>
    sanitizeId(`tm_${idx}_${Date.now().toString(36)}`)
  );
  const safeNum = (val: unknown, fallback: number, min: number, max: number): number => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };
  const baseAuction = params.auctionRules;
  const minSquad = Math.round(safeNum(baseAuction.minSquadSize, 11, 1, 40));
  const maxSquad = Math.round(safeNum(baseAuction.maxSquadSize, Math.max(minSquad, 16), minSquad, 40));
  const midThresh = safeNum(baseAuction.midThreshold, 100, 0, 100000);
  const highThresh = safeNum(baseAuction.highThreshold, Math.max(midThresh, 200), midThresh, 100000);
  const auctionRules: AuctionRules = {
    pursePerTeam: safeNum(baseAuction.pursePerTeam, 10000, 1, 100000),
    minSquadSize: minSquad,
    maxSquadSize: maxSquad,
    maxOverseas: Math.round(safeNum(baseAuction.maxOverseas, 7, 0, 40)),
    minBatsmen: Math.round(safeNum(baseAuction.minBatsmen, 2, 0, 20)),
    minBowlers: Math.round(safeNum(baseAuction.minBowlers, 2, 0, 20)),
    minAllRounders: Math.round(safeNum(baseAuction.minAllRounders, 1, 0, 20)),
    minWicketKeepers: Math.round(safeNum(baseAuction.minWicketKeepers, 1, 0, 20)),
    bidIncrementLow: safeNum(baseAuction.bidIncrementLow, 5, 0.01, 10000),
    bidIncrementMid: safeNum(baseAuction.bidIncrementMid, 10, 0.01, 10000),
    bidIncrementHigh: safeNum(baseAuction.bidIncrementHigh, 25, 0.01, 10000),
    midThreshold: midThresh,
    highThreshold: highThresh,
    defaultBasePrice: safeNum(baseAuction.defaultBasePrice, 50, 0, 100000),
    timerSeconds: Math.round(safeNum(baseAuction.timerSeconds, 30, 10, 300)),
    allowUnsoldReAuction: Boolean(baseAuction.allowUnsoldReAuction),
    maxPerRealTeam: Math.round(safeNum(baseAuction.maxPerRealTeam, 6, 1, 25)),
  };

  const baseScoring = { ...DEFAULT_SCORING_RULES, ...(params.scoringRules || {}) };
  const scoringRules: ScoringRules = {
    run: safeNum(baseScoring.run, 1, -50, 200),
    boundaryFour: safeNum(baseScoring.boundaryFour, 4, -50, 200),
    boundarySix: safeNum(baseScoring.boundarySix, 6, -50, 200),
    twentyFiveBonus: safeNum(baseScoring.twentyFiveBonus, 4, -50, 500),
    fiftyBonus: safeNum(baseScoring.fiftyBonus, 8, -50, 500),
    seventyFiveBonus: safeNum(baseScoring.seventyFiveBonus, 12, -50, 500),
    hundredBonus: safeNum(baseScoring.hundredBonus, 16, -50, 500),
    duckPenalty: safeNum(baseScoring.duckPenalty, -2, -100, 100),
    wicket: safeNum(baseScoring.wicket, 30, -50, 200),
    lbwBowledBonus: safeNum(baseScoring.lbwBowledBonus, 8, -50, 200),
    dotBallPoints: safeNum(baseScoring.dotBallPoints, 1, -50, 50),
    maidenOver: safeNum(baseScoring.maidenOver, 12, -50, 200),
    threeWicketBonus: safeNum(baseScoring.threeWicketBonus, 4, -50, 500),
    fourWicketBonus: safeNum(baseScoring.fourWicketBonus, 8, -50, 500),
    fiveWicketBonus: safeNum(baseScoring.fiveWicketBonus, 12, -50, 500),
    economyBonusGood: safeNum(baseScoring.economyBonusGood, 6, -100, 100),
    economyBonusPoor: safeNum(baseScoring.economyBonusPoor, -6, -100, 100),
    catchPoints: safeNum(baseScoring.catchPoints, 8, -50, 200),
    threeCatchBonus: safeNum(baseScoring.threeCatchBonus, 4, -50, 200),
    stumpingPoints: safeNum(baseScoring.stumpingPoints, 12, -50, 200),
    runOutDirect: safeNum(baseScoring.runOutDirect, 12, -50, 200),
    runOutAssist: safeNum(baseScoring.runOutAssist, 6, -50, 200),
    potmBonus: safeNum(baseScoring.potmBonus, 25, 0, 500),
    captainMultiplier: safeNum(baseScoring.captainMultiplier, 2, 1, 5),
    viceCaptainMultiplier: safeNum(baseScoring.viceCaptainMultiplier, 1.5, 1, 5),
    playingXIBonus: safeNum(baseScoring.playingXIBonus, 4, 0, 50),
    useDream11Brackets: Boolean(baseScoring.useDream11Brackets),
  };

  const baseBlind = { ...DEFAULT_BLIND_RULES, ...(params.blindRules || {}) };
  const blindRules: BlindAuctionRules = {
    catAMinBid: safeNum(baseBlind.catAMinBid, 400, 0, 100000),
    catBMinBid: safeNum(baseBlind.catBMinBid, 200, 0, 100000),
    catCMinBid: safeNum(baseBlind.catCMinBid, 50, 0, 100000),
    incLow: safeNum(baseBlind.incLow, 5, 0.01, 10000),
    incMid: safeNum(baseBlind.incMid, 10, 0.01, 10000),
    incHigh: safeNum(baseBlind.incHigh, 25, 0.01, 10000),
    stealMultiplier: safeNum(baseBlind.stealMultiplier, 1.75, 1, 5),
    dropMinMultiplier: safeNum(baseBlind.dropMinMultiplier, 0.5, 0.1, 2),
    forceTokensPerManager: Math.round(safeNum(baseBlind.forceTokensPerManager, 2, 0, 10)),
    maxDropsPerManager: Math.round(safeNum(baseBlind.maxDropsPerManager, 2, 0, 10)),
    reAuctionEveryRounds: Math.round(safeNum(baseBlind.reAuctionEveryRounds, 2, 1, 10)),
    activeBundleId: clampString(String(baseBlind.activeBundleId || ''), 128),
    activeDropPlayerId: clampString(String(baseBlind.activeDropPlayerId || ''), 128),
    activeDropMinBid: safeNum(baseBlind.activeDropMinBid, 0, 0, 100000),
    activeDropHighBid: safeNum(baseBlind.activeDropHighBid, 0, 0, 100000),
    activeDropHighTeamId: clampString(String(baseBlind.activeDropHighTeamId || ''), 128),
  };

  const baseSet = { ...DEFAULT_SET_CONFIG, ...(params.setConfig || {}) };
  const safeCategoryMinBids: Record<string, number> = {};
  ['A', 'B', 'C', 'D', 'E'].forEach((cat) => {
    const rawVal = baseSet.categoryMinBids?.[cat];
    safeCategoryMinBids[cat] = safeNum(
      rawVal,
      DEFAULT_SET_CONFIG.categoryMinBids[cat] ?? 50,
      0,
      100000
    );
  });
  const setConfig: SetConfig = {
    groupingStrategy:
      baseSet.groupingStrategy === 'role' || baseSet.groupingStrategy === 'marquee'
        ? baseSet.groupingStrategy
        : 'quality',
    allocationMode: baseSet.allocationMode === 'hybrid' ? 'hybrid' : 'all_predefined',
    categoryCount: Math.round(safeNum(baseSet.categoryCount, 3, 2, 5)),
    setSize: Math.round(safeNum(baseSet.setSize, 10, 2, 60)),
    predefinedSetCount: Math.round(safeNum(baseSet.predefinedSetCount, 3, 0, 40)),
    categoryMinBids: safeCategoryMinBids,
    sets: (Array.isArray(baseSet.sets) ? baseSet.sets : []).slice(0, 60).map((s, idx) => ({
      id: clampString(String(s.id || `set_${idx + 1}`), 40),
      name: clampString(String(s.name || `Set ${idx + 1}`), 40),
      setOrder: Math.round(safeNum(s.setOrder, idx + 1, 1, 100)),
      category:
        s.category === 'A' || s.category === 'B' || s.category === 'C' || s.category === 'D' || s.category === 'E'
          ? s.category
          : 'B',
      type: s.type === 'random' ? 'random' : 'predefined',
      playerCount: Math.round(safeNum(s.playerCount, 2, 0, 200)),
      description: clampString(String(s.description || ''), 120),
    })),
  };

  const draftState: DraftState = {
    draftType: 'snake',
    currentPick: 0,
    totalRounds: Math.round(safeNum(auctionRules.minSquadSize, 10, 1, 40)),
    orderTeamIds: teamIds.slice(0, 20),
    status: 'setup',
  };

  // 1. Create the league document first so subsequent rules see exists() cleanly
  const leaguePayload = {
    name: safeName,
    code,
    ownerId: params.user.uid,
    status: 'setup' as const,
    mode: params.mode,
    tournamentPreset: params.tournamentPreset,
    seasonLabel: safeSeason,
    format: params.format,
    currencyUnit: params.currencyUnit,
    auctionRules,
    scoringRules,
    blindRules,
    setConfig,
    draftState,
    activeLotPlayerId: '',
    activeBidAmount: 0,
    activeBidTeamId: '',
    lotStatus: 'idle' as const,
    lotEndsAt: null,
    lotUpdatedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'leagues', leagueId), leaguePayload);
  } catch (error) {
    console.error('League create payload rejected:', {
      leagueId,
      code,
      nameLen: safeName.length,
      seasonLen: safeSeason.length,
      mode: params.mode,
      preset: params.tournamentPreset,
      format: params.format,
      currencyUnit: params.currencyUnit,
      emailVerified: params.user.emailVerified,
      topKeys: Object.keys(leaguePayload),
      auctionRules,
      scoringRules,
      blindRules,
      setConfig,
      draftState,
    });
    handleFirestoreError(error, OperationType.CREATE, `leagues/${leagueId}`);
  }

  // 2. Register commissioner membership (master source of truth for RBAC)
  try {
    await setDoc(doc(db, 'leagues', leagueId, 'members', params.user.uid), {
      uid: params.user.uid,
      displayName,
      teamId: '',
      role: 'commissioner',
      joinedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leagues/${leagueId}/members/${params.user.uid}`);
  }

  // 3. Create invite code lookup
  try {
    await setDoc(doc(db, 'leagueInvites', code), {
      code,
      leagueId,
      leagueName: safeName,
      ownerId: params.user.uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leagueInvites/${code}`);
  }

  // 3b. Reserve unique league name slug when uniqueness is enabled
  if (requireUnique && nameSlug.length >= 2) {
    try {
      await setDoc(doc(db, 'leagueNames', nameSlug), {
        slug: nameSlug,
        leagueId,
        leagueName: safeName,
        ownerId: params.user.uid,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal if a concurrent write raced; primary league doc is created
    }
  }

  // 4. Add to user's saved leagues index
  try {
    await setDoc(doc(db, 'users', params.user.uid, 'leagues', leagueId), {
      leagueId,
      name: safeName,
      code,
      role: 'commissioner',
      status: 'setup',
      seasonLabel: safeSeason,
      joinedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${params.user.uid}/leagues/${leagueId}`);
  }

  if (params.initialTeams && params.initialTeams.length > 0) {
    const teamBatch = writeBatch(db);
    params.initialTeams.forEach((t, idx) => {
      const teamId = teamIds[idx];
      const rawCode = clampString(t.shortCode.toUpperCase().replace(/[^A-Z0-9]/g, ''), 5);
      const safeCode = rawCode.length >= 2 ? rawCode : `T${idx + 1}`;
      teamBatch.set(doc(db, 'leagues', leagueId, 'teams', teamId), {
        leagueId,
        ownerId: params.user.uid,
        name: clampString(t.name, 60),
        shortCode: safeCode,
        managerName: clampString(t.managerName || `Friend ${idx + 1}`, 60),
        color: t.color && /^#[0-9a-fA-F]{6}$/.test(t.color) ? t.color : TEAM_PALETTE[idx % TEAM_PALETTE.length],
        purseTotal: auctionRules.pursePerTeam,
        purseSpent: 0,
        captainPlayerId: '',
        viceCaptainPlayerId: '',
        squadCount: 0,
        overseasCount: 0,
        totalPoints: 0,
        forceDecisionTokens: blindRules.forceTokensPerManager,
        dropsUsed: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    try {
      await teamBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `leagues/${leagueId}/teams`);
    }
  }

  if (params.importStarterPool) {
    if (params.tournamentPreset === 'SA20') {
      if (params.sa20PoolSize === 'full_117') {
        const assigned = assignPlayersToSets(SA20_PLAYER_POOL_FULL, setConfig).map((entry) => ({
          ...entry,
          phase: (entry.category === 'A' ? 'marquee' : 'open') as 'marquee' | 'open',
        }));
        await importSA20PlayersAndBundles(leagueId, assigned, blindRules, setConfig);
      } else {
        await importSA20PlayersAndBundles(leagueId, SA20_PLAYER_POOL_58, blindRules, setConfig);
      }
    } else {
      await importStarterPlayers(leagueId, STARTER_PLAYER_POOL);
    }
  }

  return leagueId;
}

export async function importSA20PlayersAndBundles(
  leagueId: string,
  pool: SA20PlayerTemplate[],
  blindRules: BlindAuctionRules,
  setConfig?: SetConfig
): Promise<void> {
  const playerIdsByBundle: Record<number, string[]> = {};
  const playerOps: Array<{ id: string; data: Record<string, unknown> }> = [];

  pool.forEach((tpl, idx) => {
    const playerId = sanitizeId(`sa20_${String(idx + 1).padStart(3, '0')}_${tpl.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)}`);
    if (!playerIdsByBundle[tpl.bundleNumber]) playerIdsByBundle[tpl.bundleNumber] = [];
    playerIdsByBundle[tpl.bundleNumber].push(playerId);

    playerOps.push({
      id: playerId,
      data: {
        leagueId,
        name: clampString(tpl.name, 80),
        country: clampString(tpl.country, 40),
        isOverseas: Boolean(tpl.isOverseas),
        role: tpl.role,
        realTeam: clampString(tpl.realTeam, 20),
        basePrice: Number(tpl.basePrice),
        setOrder: Number(tpl.setOrder),
        setName: clampString(tpl.setName, 40),
        auctionStatus: 'available',
        soldPrice: 0,
        soldToTeamId: '',
        coOwnerTeamIds: [],
        category: tpl.category,
        bundleNumber: Number(tpl.bundleNumber),
        draftPickNumber: 0,
        isDroppedPool: false,
        droppedFromTeamId: '',
        battingStyle: clampString(tpl.battingStyle, 40),
        bowlingStyle: clampString(tpl.bowlingStyle, 40),
        totalPoints: 0,
        matchesPlayed: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  });

  const bundleOps: Array<{ id: string; data: Record<string, unknown> }> = [];
  Object.keys(playerIdsByBundle)
    .map(Number)
    .sort((a, b) => a - b)
    .forEach((bundleNum) => {
      const ids = playerIdsByBundle[bundleNum];
      if (ids.length < 2) return;
      const sample = pool.find((p) => p.bundleNumber === bundleNum)!;
      const customMin = setConfig?.categoryMinBids?.[sample.category];
      const minBid =
        typeof customMin === 'number' && Number.isFinite(customMin) && customMin >= 0
          ? customMin
          : sample.category === 'A'
          ? blindRules.catAMinBid
          : sample.category === 'B'
          ? blindRules.catBMinBid
          : blindRules.catCMinBid;
      const bundleId = `b_${String(bundleNum).padStart(2, '0')}`;
      bundleOps.push({
        id: bundleId,
        data: {
          leagueId,
          bundleNumber: bundleNum,
          phase: sample.phase,
          setName: clampString(sample.setName, 40),
          category: sample.category,
          minBid,
          playerAId: ids[0],
          playerBId: ids[1],
          status: bundleNum === 1 ? 'bidding' : 'upcoming',
          bids: {},
          bidConfirmations: {},
          bidOffActive: false,
          bidOffTeamIds: [],
          bidOffHighBid: 0,
          bidOffHighTeamId: '',
          winnerTeamId: '',
          winnerBid: 0,
          runnerUpTeamIds: [],
          runnerUpBid: 0,
          isSecondPlaceTie: false,
          forcedByTeamId: '',
          forcedOption: '',
          chosenOption: '',
          winnerPickedPlayerId: '',
          winnerPaid: 0,
          runnerUpPaid: 0,
          resolvedAt: null,
          updatedAt: serverTimestamp(),
        },
      });
    });

  const CHUNK_SIZE = 15;
  try {
    for (let i = 0; i < playerOps.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      playerOps.slice(i, i + CHUNK_SIZE).forEach((op) => {
        batch.set(doc(db, 'leagues', leagueId, 'players', op.id), op.data);
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leagues/${leagueId}/players`);
  }

  try {
    for (let i = 0; i < bundleOps.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      bundleOps.slice(i, i + CHUNK_SIZE).forEach((op) => {
        batch.set(doc(db, 'leagues', leagueId, 'blindBundles', op.id), op.data);
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leagues/${leagueId}/blindBundles`);
  }

  const safeBlindRules: BlindAuctionRules = {
    catAMinBid: Number(blindRules.catAMinBid ?? DEFAULT_BLIND_RULES.catAMinBid),
    catBMinBid: Number(blindRules.catBMinBid ?? DEFAULT_BLIND_RULES.catBMinBid),
    catCMinBid: Number(blindRules.catCMinBid ?? DEFAULT_BLIND_RULES.catCMinBid),
    incLow: Number(blindRules.incLow ?? DEFAULT_BLIND_RULES.incLow),
    incMid: Number(blindRules.incMid ?? DEFAULT_BLIND_RULES.incMid),
    incHigh: Number(blindRules.incHigh ?? DEFAULT_BLIND_RULES.incHigh),
    stealMultiplier: Number(blindRules.stealMultiplier ?? DEFAULT_BLIND_RULES.stealMultiplier),
    dropMinMultiplier: Number(blindRules.dropMinMultiplier ?? DEFAULT_BLIND_RULES.dropMinMultiplier),
    forceTokensPerManager: Number(blindRules.forceTokensPerManager ?? DEFAULT_BLIND_RULES.forceTokensPerManager),
    maxDropsPerManager: Number(blindRules.maxDropsPerManager ?? DEFAULT_BLIND_RULES.maxDropsPerManager),
    reAuctionEveryRounds: Number(blindRules.reAuctionEveryRounds ?? DEFAULT_BLIND_RULES.reAuctionEveryRounds),
    activeBundleId: bundleOps.length > 0 ? 'b_01' : '',
    activeDropPlayerId: String(blindRules.activeDropPlayerId || ''),
    activeDropMinBid: Number(blindRules.activeDropMinBid || 0),
    activeDropHighBid: Number(blindRules.activeDropHighBid || 0),
    activeDropHighTeamId: String(blindRules.activeDropHighTeamId || ''),
  };

  try {
    await updateDoc(doc(db, 'leagues', leagueId), {
      blindRules: safeBlindRules,
      tournamentPreset: 'SA20',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}`);
  }
}

export async function joinLeagueByCode(user: User, rawCode: string): Promise<{ leagueId: string; leagueName: string }> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 6 || code.length > 8) {
    throw new Error('Invite code must be 6 to 8 letters or numbers.');
  }

  let inviteSnap;
  try {
    inviteSnap = await getDoc(doc(db, 'leagueInvites', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `leagueInvites/${code}`);
  }

  if (!inviteSnap.exists()) {
    throw new Error('No league found for that invite code.');
  }

  const invite = inviteSnap.data();
  const leagueId = String(invite.leagueId);
  const leagueName = String(invite.leagueName || 'League');
  const displayName = clampString(user.displayName || user.email?.split('@')[0] || 'Manager', 80);

  try {
    const memberRef = doc(db, 'leagues', leagueId, 'members', user.uid);
    const existingMember = await getDoc(memberRef);
    if (!existingMember.exists()) {
      const batch = writeBatch(db);
      batch.set(memberRef, {
        uid: user.uid,
        displayName,
        teamId: '',
        role: 'manager',
        joinedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', user.uid, 'leagues', leagueId), {
        leagueId,
        name: clampString(leagueName, 80),
        code,
        role: 'manager',
        status: 'setup',
        seasonLabel: 'Season 2026',
        joinedAt: serverTimestamp(),
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leagues/${leagueId}/members/${user.uid}`);
  }

  return { leagueId, leagueName };
}

export async function updateLeagueRulesAndMeta(
  leagueId: string,
  user: User,
  payload: {
    name: string;
    seasonLabel: string;
    mode: LeagueMode;
    format: CricketFormat;
    currencyUnit: CurrencyUnit;
    status: LeagueStatus;
    auctionRules: AuctionRules;
    scoringRules: ScoringRules;
    blindRules?: BlindAuctionRules;
    setConfig?: SetConfig;
  }
): Promise<void> {
  try {
    const batch = writeBatch(db);
    const updateData: Record<string, unknown> = {
      name: clampString(payload.name, 80),
      seasonLabel: clampString(payload.seasonLabel, 40),
      mode: payload.mode,
      format: payload.format,
      currencyUnit: payload.currencyUnit,
      status: payload.status,
      auctionRules: payload.auctionRules,
      scoringRules: payload.scoringRules,
      updatedAt: serverTimestamp(),
    };
    if (payload.blindRules) updateData.blindRules = payload.blindRules;
    if (payload.setConfig) updateData.setConfig = payload.setConfig;

    batch.update(doc(db, 'leagues', leagueId), updateData);
    batch.update(doc(db, 'users', user.uid, 'leagues', leagueId), {
      name: clampString(payload.name, 80),
      status: payload.status,
      seasonLabel: clampString(payload.seasonLabel, 40),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}`);
  }
}

export async function switchLeagueMode(leagueId: string, mode: LeagueMode): Promise<void> {
  try {
    await updateDoc(doc(db, 'leagues', leagueId), {
      mode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}`);
  }
}

export async function addTeam(
  leagueId: string,
  ownerId: string,
  team: {
    name: string;
    shortCode: string;
    managerName: string;
    color: string;
    purseTotal: number;
    forceDecisionTokens?: number;
  }
): Promise<string> {
  const teamId = sanitizeId(`tm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  try {
    await setDoc(doc(db, 'leagues', leagueId, 'teams', teamId), {
      leagueId,
      ownerId,
      name: clampString(team.name, 60),
      shortCode: clampString(team.shortCode.toUpperCase(), 5),
      managerName: clampString(team.managerName, 60),
      color: /^#[0-9a-fA-F]{6}$/.test(team.color) ? team.color : TEAM_PALETTE[0],
      purseTotal: Number(team.purseTotal),
      purseSpent: 0,
      captainPlayerId: '',
      viceCaptainPlayerId: '',
      squadCount: 0,
      overseasCount: 0,
      totalPoints: 0,
      forceDecisionTokens: team.forceDecisionTokens ?? 2,
      dropsUsed: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leagues/${leagueId}/teams/${teamId}`);
  }
  return teamId;
}

export async function updateTeamLeadership(
  leagueId: string,
  teamId: string,
  captainPlayerId: string,
  viceCaptainPlayerId: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'leagues', leagueId, 'teams', teamId), {
      captainPlayerId: clampString(captainPlayerId, 128),
      viceCaptainPlayerId: clampString(viceCaptainPlayerId, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/teams/${teamId}`);
  }
}

export async function deleteTeam(leagueId: string, teamId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'leagues', leagueId, 'teams', teamId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leagues/${leagueId}/teams/${teamId}`);
  }
}

export async function importStarterPlayers(leagueId: string, list: PlayerTemplate[]): Promise<void> {
  const CHUNK_SIZE = 15;
  try {
    for (let i = 0; i < list.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      list.slice(i, i + CHUNK_SIZE).forEach((tpl, localIdx) => {
        const idx = i + localIdx;
        const playerId = sanitizeId(`pl_${idx}_${tpl.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16)}`);
        batch.set(doc(db, 'leagues', leagueId, 'players', playerId), {
          leagueId,
          name: clampString(tpl.name, 80),
          country: clampString(tpl.country, 40),
          isOverseas: Boolean(tpl.isOverseas),
          role: tpl.role,
          realTeam: clampString(tpl.realTeam, 20),
          basePrice: Number(tpl.basePrice),
          setOrder: Number(tpl.setOrder),
          setName: clampString(tpl.setName, 40),
          auctionStatus: 'available',
          soldPrice: 0,
          soldToTeamId: '',
          coOwnerTeamIds: [],
          category: tpl.basePrice >= 1.5 ? 'A' : tpl.basePrice >= 1 ? 'B' : 'C',
          bundleNumber: 0,
          draftPickNumber: 0,
          isDroppedPool: false,
          droppedFromTeamId: '',
          battingStyle: clampString(tpl.battingStyle, 40),
          bowlingStyle: clampString(tpl.bowlingStyle, 40),
          totalPoints: 0,
          matchesPlayed: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leagues/${leagueId}/players`);
  }
}

export async function addPlayer(leagueId: string, tpl: PlayerTemplate): Promise<string> {
  const playerId = sanitizeId(`pl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  try {
    await setDoc(doc(db, 'leagues', leagueId, 'players', playerId), {
      leagueId,
      name: clampString(tpl.name, 80),
      country: clampString(tpl.country, 40),
      isOverseas: Boolean(tpl.isOverseas),
      role: tpl.role,
      realTeam: clampString(tpl.realTeam, 20),
      basePrice: Number(tpl.basePrice),
      setOrder: Number(tpl.setOrder),
      setName: clampString(tpl.setName, 40),
      auctionStatus: 'available',
      soldPrice: 0,
      soldToTeamId: '',
      coOwnerTeamIds: [],
      category: 'B',
      bundleNumber: 0,
      draftPickNumber: 0,
      isDroppedPool: false,
      droppedFromTeamId: '',
      battingStyle: clampString(tpl.battingStyle, 40),
      bowlingStyle: clampString(tpl.bowlingStyle, 40),
      totalPoints: 0,
      matchesPlayed: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leagues/${leagueId}/players/${playerId}`);
  }
  return playerId;
}

export async function deletePlayer(leagueId: string, playerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'leagues', leagueId, 'players', playerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leagues/${leagueId}/players/${playerId}`);
  }
}

// ── Classic Open Auction Operations ──────────────────────────────────────────
export async function startAuctionLot(leagueId: string, player: Player, timerSeconds: number): Promise<void> {
  try {
    const batch = writeBatch(db);
    const endsAt = Timestamp.fromMillis(Date.now() + timerSeconds * 1000);
    batch.update(doc(db, 'leagues', leagueId), {
      status: 'auction',
      activeLotPlayerId: player.id,
      activeBidAmount: 0,
      activeBidTeamId: '',
      lotStatus: 'bidding',
      lotEndsAt: endsAt,
      lotUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', leagueId, 'players', player.id), {
      auctionStatus: 'active',
      soldPrice: 0,
      soldToTeamId: '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}`);
  }
}

export async function placeAuctionBid(params: {
  leagueId: string;
  playerId: string;
  team: Team;
  bidderUid: string;
  amount: number;
  timerSeconds: number;
}): Promise<void> {
  const bidId = sanitizeId(`bd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const endsAt = Timestamp.fromMillis(Date.now() + params.timerSeconds * 1000);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leagues', params.leagueId), {
      activeBidAmount: Number(params.amount),
      activeBidTeamId: params.team.id,
      lotEndsAt: endsAt,
      lotUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'leagues', params.leagueId, 'bids', bidId), {
      leagueId: params.leagueId,
      playerId: params.playerId,
      teamId: params.team.id,
      teamName: clampString(params.team.name, 60),
      bidderUid: params.bidderUid,
      amount: Number(params.amount),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leagues/${params.leagueId}/bids/${bidId}`);
  }
}

export async function finalizeLotSale(params: {
  leagueId: string;
  player: Player;
  winningTeam: Team;
  soldPrice: number;
}): Promise<void> {
  const { leagueId, player, winningTeam, soldPrice } = params;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leagues', leagueId), {
      lotStatus: 'sold',
      lotEndsAt: null,
      lotUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', leagueId, 'players', player.id), {
      auctionStatus: 'sold',
      soldPrice: Number(soldPrice),
      soldToTeamId: winningTeam.id,
      isDroppedPool: false,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', leagueId, 'teams', winningTeam.id), {
      purseSpent: Math.round((winningTeam.purseSpent + soldPrice) * 100) / 100,
      squadCount: winningTeam.squadCount + 1,
      overseasCount: winningTeam.overseasCount + (player.isOverseas ? 1 : 0),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}`);
  }
}

export async function markLotUnsold(leagueId: string, playerId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leagues', leagueId), {
      lotStatus: 'unsold',
      lotEndsAt: null,
      lotUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', leagueId, 'players', playerId), {
      auctionStatus: 'unsold',
      soldPrice: 0,
      soldToTeamId: '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}`);
  }
}

export async function reAuctionUnsoldPlayers(leagueId: string, unsoldPlayers: Player[]): Promise<void> {
  if (unsoldPlayers.length === 0) return;
  try {
    const batch = writeBatch(db);
    unsoldPlayers.forEach((p) => {
      batch.update(doc(db, 'leagues', leagueId, 'players', p.id), {
        auctionStatus: 'available',
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/players`);
  }
}

export async function bringSinglePlayerBackToPool(leagueId: string, playerId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'leagues', leagueId, 'players', playerId), {
      auctionStatus: 'available',
      isDroppedPool: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/players/${playerId}`);
  }
}

export async function releasePlayerFromTeam(leagueId: string, player: Player, team: Team): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leagues', leagueId, 'players', player.id), {
      auctionStatus: 'available',
      soldPrice: 0,
      soldToTeamId: '',
      coOwnerTeamIds: [],
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', leagueId, 'teams', team.id), {
      purseSpent: Math.max(0, Math.round((team.purseSpent - player.soldPrice) * 100) / 100),
      squadCount: Math.max(0, team.squadCount - 1),
      overseasCount: Math.max(0, team.overseasCount - (player.isOverseas ? 1 : 0)),
      captainPlayerId: team.captainPlayerId === player.id ? '' : team.captainPlayerId,
      viceCaptainPlayerId: team.viceCaptainPlayerId === player.id ? '' : team.viceCaptainPlayerId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/players/${player.id}`);
  }
}

// ── Draft Mode Operations ────────────────────────────────────────────────────
export async function updateDraftConfig(leagueId: string, draftState: DraftState): Promise<void> {
  try {
    await updateDoc(doc(db, 'leagues', leagueId), {
      draftState,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}`);
  }
}

export async function makeDraftPick(params: {
  leagueId: string;
  draftState: DraftState;
  team: Team;
  player: Player;
}): Promise<void> {
  const { leagueId, draftState, team, player } = params;
  const pickNumber = draftState.currentPick + 1;
  const maxPicks = draftState.orderTeamIds.length * draftState.totalRounds;
  const nextStatus = pickNumber >= maxPicks ? 'completed' : 'active';
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leagues', leagueId), {
      draftState: {
        ...draftState,
        currentPick: pickNumber,
        status: nextStatus,
      },
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', leagueId, 'players', player.id), {
      auctionStatus: 'sold',
      soldToTeamId: team.id,
      soldPrice: 0,
      draftPickNumber: pickNumber,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', leagueId, 'teams', team.id), {
      squadCount: team.squadCount + 1,
      overseasCount: team.overseasCount + (player.isOverseas ? 1 : 0),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}`);
  }
}

export async function undoDraftPick(params: {
  leagueId: string;
  draftState: DraftState;
  player: Player;
  team: Team;
}): Promise<void> {
  const { leagueId, draftState, player, team } = params;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leagues', leagueId), {
      draftState: {
        ...draftState,
        currentPick: Math.max(0, draftState.currentPick - 1),
        status: 'active',
      },
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', leagueId, 'players', player.id), {
      auctionStatus: 'available',
      soldToTeamId: '',
      soldPrice: 0,
      draftPickNumber: 0,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', leagueId, 'teams', team.id), {
      squadCount: Math.max(0, team.squadCount - 1),
      overseasCount: Math.max(0, team.overseasCount - (player.isOverseas ? 1 : 0)),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}`);
  }
}

// ── Split or Steal Blind Auction Operations ──────────────────────────────────
export async function updateBlindBundleDoc(
  leagueId: string,
  bundleId: string,
  updates: Partial<BlindBundle>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  Object.entries(updates).forEach(([k, v]) => {
    if (k !== 'id' && k !== 'leagueId' && k !== 'bundleNumber' && k !== 'playerAId' && k !== 'playerBId') {
      if (k === 'resolvedAt' && typeof v === 'number') {
        payload[k] = Timestamp.fromMillis(v);
      } else {
        payload[k] = v;
      }
    }
  });
  try {
    await updateDoc(doc(db, 'leagues', leagueId, 'blindBundles', bundleId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/blindBundles/${bundleId}`);
  }
}

export async function activateBlindBundle(
  league: League,
  bundleId: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leagues', league.id), {
      blindRules: { ...league.blindRules, activeBundleId: bundleId },
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', league.id, 'blindBundles', bundleId), {
      status: 'bidding',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${league.id}/blindBundles/${bundleId}`);
  }
}

export async function commitBlindBundleResolution(params: {
  league: League;
  bundle: BlindBundle;
  playerA: Player;
  playerB: Player;
  winnerTeam: Team;
  runnerUpTeams: Team[];
  option: 'A' | 'B';
  winnerPickedPlayerId: string;
  winnerPaid: number;
  runnerUpPaid: number;
  forcedByTeam?: Team | null;
}): Promise<void> {
  const {
    league,
    bundle,
    playerA,
    playerB,
    winnerTeam,
    runnerUpTeams,
    option,
    winnerPickedPlayerId,
    winnerPaid,
    runnerUpPaid,
    forcedByTeam,
  } = params;

  try {
    const batch = writeBatch(db);

    batch.update(doc(db, 'leagues', league.id, 'blindBundles', bundle.id), {
      status: 'resolved',
      chosenOption: option,
      winnerPickedPlayerId: option === 'B' ? winnerPickedPlayerId : '',
      winnerPaid,
      runnerUpPaid: option === 'B' ? runnerUpPaid : 0,
      resolvedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (option === 'A') {
      // Keep Both (Steal) at ceil(1.75x)
      batch.update(doc(db, 'leagues', league.id, 'players', playerA.id), {
        auctionStatus: 'sold',
        soldToTeamId: winnerTeam.id,
        coOwnerTeamIds: [],
        soldPrice: winnerPaid,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'leagues', league.id, 'players', playerB.id), {
        auctionStatus: 'sold',
        soldToTeamId: winnerTeam.id,
        coOwnerTeamIds: [],
        soldPrice: winnerPaid,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'leagues', league.id, 'teams', winnerTeam.id), {
        purseSpent: winnerTeam.purseSpent + winnerPaid,
        squadCount: winnerTeam.squadCount + 2,
        overseasCount:
          winnerTeam.overseasCount + (playerA.isOverseas ? 1 : 0) + (playerB.isOverseas ? 1 : 0),
        updatedAt: serverTimestamp(),
      });
    } else {
      // Split (Option B): Winner gets pickedPlayer at 1x, runnerUpTeam(s) get remaining player at runnerUpPaid
      const picked = winnerPickedPlayerId === playerB.id ? playerB : playerA;
      const passed = picked.id === playerA.id ? playerB : playerA;
      const primaryRunner = runnerUpTeams[0] || null;
      const extraRunners = runnerUpTeams.slice(1).map((t) => t.id);

      batch.update(doc(db, 'leagues', league.id, 'players', picked.id), {
        auctionStatus: 'sold',
        soldToTeamId: winnerTeam.id,
        coOwnerTeamIds: [],
        soldPrice: winnerPaid,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'leagues', league.id, 'teams', winnerTeam.id), {
        purseSpent: winnerTeam.purseSpent + winnerPaid,
        squadCount: winnerTeam.squadCount + 1,
        overseasCount: winnerTeam.overseasCount + (picked.isOverseas ? 1 : 0),
        updatedAt: serverTimestamp(),
      });

      if (primaryRunner) {
        batch.update(doc(db, 'leagues', league.id, 'players', passed.id), {
          auctionStatus: 'sold',
          soldToTeamId: primaryRunner.id,
          coOwnerTeamIds: extraRunners,
          soldPrice: runnerUpPaid,
          updatedAt: serverTimestamp(),
        });
        runnerUpTeams.forEach((rt) => {
          batch.update(doc(db, 'leagues', league.id, 'teams', rt.id), {
            purseSpent: rt.purseSpent + runnerUpPaid,
            squadCount: rt.squadCount + 1,
            overseasCount: rt.overseasCount + (passed.isOverseas ? 1 : 0),
            updatedAt: serverTimestamp(),
          });
        });
      }
    }

    if (forcedByTeam && forcedByTeam.id !== winnerTeam.id && !runnerUpTeams.some((r) => r.id === forcedByTeam.id)) {
      batch.update(doc(db, 'leagues', league.id, 'teams', forcedByTeam.id), {
        forceDecisionTokens: Math.max(0, forcedByTeam.forceDecisionTokens - 1),
        updatedAt: serverTimestamp(),
      });
    } else if (forcedByTeam) {
      // Deduct token from the exact manager who triggered Force Decision
      const spendObj = runnerUpTeams.find((r) => r.id === forcedByTeam.id);
      if (spendObj) {
        batch.update(doc(db, 'leagues', league.id, 'teams', spendObj.id), {
          forceDecisionTokens: Math.max(0, spendObj.forceDecisionTokens - 1),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leagues/${league.id}/blindBundles/${bundle.id}`);
  }
}

export async function dropPlayerToBlindPool(params: {
  league: League;
  player: Player;
  team: Team;
}): Promise<void> {
  const { league, player, team } = params;
  const remainingCoOwners = (player.coOwnerTeamIds || []).filter((id) => id !== team.id);
  const nextPrimary = player.soldToTeamId === team.id ? remainingCoOwners.shift() || '' : player.soldToTeamId;
  const startMin = getDropMinBid(player.soldPrice || player.basePrice, league.blindRules.dropMinMultiplier);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leagues', league.id, 'teams', team.id), {
      dropsUsed: team.dropsUsed + 1,
      squadCount: Math.max(0, team.squadCount - 1),
      overseasCount: Math.max(0, team.overseasCount - (player.isOverseas ? 1 : 0)),
      captainPlayerId: team.captainPlayerId === player.id ? '' : team.captainPlayerId,
      viceCaptainPlayerId: team.viceCaptainPlayerId === player.id ? '' : team.viceCaptainPlayerId,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', league.id, 'players', player.id), {
      auctionStatus: nextPrimary ? 'sold' : 'available',
      soldToTeamId: nextPrimary,
      coOwnerTeamIds: remainingCoOwners,
      isDroppedPool: true,
      droppedFromTeamId: team.id,
      basePrice: startMin,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${league.id}/players/${player.id}`);
  }
}

// ── Matches & Scoring ────────────────────────────────────────────────────────
export async function createMatch(
  leagueId: string,
  payload: {
    matchNumber: number;
    title: string;
    teamA: string;
    teamB: string;
    venue: string;
    matchDate: string;
    notes: string;
  }
): Promise<string> {
  const matchId = sanitizeId(`mt_${payload.matchNumber}_${Date.now().toString(36)}`);
  try {
    await setDoc(doc(db, 'leagues', leagueId, 'matches', matchId), {
      leagueId,
      matchNumber: Number(payload.matchNumber),
      title: clampString(payload.title, 100),
      teamA: clampString(payload.teamA.toUpperCase(), 20),
      teamB: clampString(payload.teamB.toUpperCase(), 20),
      venue: clampString(payload.venue, 80),
      matchDate: clampString(payload.matchDate, 30),
      status: 'scheduled',
      potmPlayerId: '',
      notes: clampString(payload.notes, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leagues/${leagueId}/matches/${matchId}`);
  }
  return matchId;
}

export async function deleteMatch(leagueId: string, matchId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'leagues', leagueId, 'matches', matchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leagues/${leagueId}/matches/${matchId}`);
  }
}

export async function saveMatchPerformancesAndRecompute(params: {
  leagueId: string;
  match: Match;
  entries: Array<Omit<MatchPerformance, 'id' | 'updatedAt'>>;
  allTeams: Team[];
  allPlayers: Player[];
  allExistingPerformances: MatchPerformance[];
  scoringRules: ScoringRules;
  format?: CricketFormat;
}): Promise<void> {
  const {
    leagueId,
    match,
    entries,
    allTeams,
    allPlayers,
    allExistingPerformances,
    scoringRules,
    format = 'T20',
  } = params;
  const potmEntry = entries.find((e) => e.isPotm);
  const kept = allExistingPerformances.filter((p) => p.matchId !== match.id);
  const newPerfs: MatchPerformance[] = entries.map((e) => ({
    ...e,
    id: `${match.id}_${e.playerId}`,
    updatedAt: Date.now(),
  }));
  const merged = [...kept, ...newPerfs];
  const recalc = recalculateAllStandings(allTeams, allPlayers, merged, scoringRules, format);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leagues', leagueId, 'matches', match.id), {
      status: 'completed',
      potmPlayerId: potmEntry ? potmEntry.playerId : '',
      updatedAt: serverTimestamp(),
    });

    newPerfs.forEach((p) => {
      const scores = recalc.perfMap[p.id];
      batch.set(doc(db, 'leagues', leagueId, 'matches', match.id, 'performances', p.playerId), {
        leagueId: p.leagueId,
        matchId: p.matchId,
        playerId: p.playerId,
        playerName: clampString(p.playerName, 80),
        teamId: p.teamId || '',
        played: p.played,
        runs: Number(p.runs),
        ballsFaced: Number(p.ballsFaced),
        fours: Number(p.fours),
        sixes: Number(p.sixes),
        isOut: p.isOut,
        wickets: Number(p.wickets),
        lbwBowledWickets: Number(p.lbwBowledWickets || 0),
        oversBowled: Number(p.oversBowled),
        runsConceded: Number(p.runsConceded),
        maidens: Number(p.maidens),
        dotBalls: Number(p.dotBalls || 0),
        catches: Number(p.catches),
        stumpings: Number(p.stumpings),
        runOutsDirect: Number(p.runOutsDirect),
        runOutsAssist: Number(p.runOutsAssist),
        isPotm: p.isPotm,
        basePoints: scores ? scores.basePoints : p.basePoints,
        effectivePoints: scores ? scores.effectivePoints : p.effectivePoints,
        updatedAt: serverTimestamp(),
      });
    });

    allTeams.forEach((t) => {
      batch.update(doc(db, 'leagues', leagueId, 'teams', t.id), {
        totalPoints: recalc.teamPoints[t.id] ?? 0,
        updatedAt: serverTimestamp(),
      });
    });

    const touchedIds = new Set(entries.map((e) => e.playerId));
    allPlayers.forEach((pl) => {
      if (touchedIds.has(pl.id) || pl.totalPoints !== (recalc.playerPoints[pl.id]?.total ?? 0)) {
        batch.update(doc(db, 'leagues', leagueId, 'players', pl.id), {
          totalPoints: recalc.playerPoints[pl.id]?.total ?? 0,
          matchesPlayed: recalc.playerPoints[pl.id]?.matches ?? 0,
          updatedAt: serverTimestamp(),
        });
      }
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leagues/${leagueId}/matches/${match.id}/performances`);
  }
}

export async function recomputeLeagueStandings(params: {
  leagueId: string;
  teams: Team[];
  players: Player[];
  performances: MatchPerformance[];
  scoringRules: ScoringRules;
  format?: CricketFormat;
}): Promise<void> {
  const { leagueId, teams, players, performances, scoringRules, format = 'T20' } = params;
  const recalc = recalculateAllStandings(teams, players, performances, scoringRules, format);
  try {
    const batch = writeBatch(db);
    teams.forEach((t) => {
      batch.update(doc(db, 'leagues', leagueId, 'teams', t.id), {
        totalPoints: recalc.teamPoints[t.id] ?? 0,
        updatedAt: serverTimestamp(),
      });
    });
    players.forEach((pl) => {
      const next = recalc.playerPoints[pl.id];
      if (next && (pl.totalPoints !== next.total || pl.matchesPlayed !== next.matches)) {
        batch.update(doc(db, 'leagues', leagueId, 'players', pl.id), {
          totalPoints: next.total,
          matchesPlayed: next.matches,
          updatedAt: serverTimestamp(),
        });
      }
    });
    performances.forEach((pf) => {
      const next = recalc.perfMap[pf.id];
      if (next && (pf.basePoints !== next.basePoints || pf.effectivePoints !== next.effectivePoints)) {
        batch.update(doc(db, 'leagues', leagueId, 'matches', pf.matchId, 'performances', pf.playerId), {
          basePoints: next.basePoints,
          effectivePoints: next.effectivePoints,
          updatedAt: serverTimestamp(),
        });
      }
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}`);
  }
}

export async function fetchAllLeaguePerformances(
  leagueId: string,
  matches: Match[]
): Promise<MatchPerformance[]> {
  const results: MatchPerformance[] = [];
  for (const m of matches) {
    try {
      const q = query(
        collection(db, 'leagues', leagueId, 'matches', m.id, 'performances'),
        limit(80)
      );
      const snap = await getDocs(q);
      snap.forEach((d) => {
        results.push(mapPerformanceDoc(d.id, d.data()));
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `leagues/${leagueId}/matches/${m.id}/performances`);
    }
  }
  return results;
}

export async function fetchRecentBids(leagueId: string): Promise<Bid[]> {
  try {
    const q = query(
      collection(db, 'leagues', leagueId, 'bids'),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapBidDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `leagues/${leagueId}/bids`);
  }
}

export function slugifyLeagueName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

export async function checkLeagueNameAvailable(
  rawName: string,
  userLeagueNames: string[] = []
): Promise<{ available: boolean; slug: string; reason?: string }> {
  const trimmed = rawName.trim();
  const slug = slugifyLeagueName(trimmed);
  if (slug.length < 2) {
    return { available: false, slug, reason: 'Enter at least 2 letters or numbers.' };
  }
  const normalizedLocal = new Set(userLeagueNames.map((n) => slugifyLeagueName(n)));
  if (normalizedLocal.has(slug)) {
    return { available: false, slug, reason: `You already have a league named "${trimmed}".` };
  }
  try {
    const snap = await getDoc(doc(db, 'leagueNames', slug));
    if (snap.exists()) {
      return { available: false, slug, reason: `"${trimmed}" is already taken by another league.` };
    }
    return { available: true, slug };
  } catch {
    return { available: true, slug };
  }
}

export async function deleteLeagueCascade(
  user: User,
  ref: { leagueId: string; code?: string; name?: string }
): Promise<void> {
  const { leagueId, code, name } = ref;
  const CHUNK_SIZE = 15;

  const deleteRefsInChunks = async (refs: Array<ReturnType<typeof doc>>) => {
    for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      refs.slice(i, i + CHUNK_SIZE).forEach((r) => batch.delete(r));
      await batch.commit();
    }
  };

  try {
    // 1. Delete match performances & matches
    const matchSnap = await getDocs(query(collection(db, 'leagues', leagueId, 'matches'), limit(200)));
    const perfRefs: Array<ReturnType<typeof doc>> = [];
    for (const mDoc of matchSnap.docs) {
      const pSnap = await getDocs(
        query(collection(db, 'leagues', leagueId, 'matches', mDoc.id, 'performances'), limit(200))
      );
      pSnap.forEach((pd) => perfRefs.push(pd.ref));
    }
    if (perfRefs.length > 0) await deleteRefsInChunks(perfRefs);
    if (matchSnap.docs.length > 0) await deleteRefsInChunks(matchSnap.docs.map((d) => d.ref));

    // 2. Delete players, blindBundles, bids, teams
    for (const sub of ['players', 'blindBundles', 'bids', 'teams'] as const) {
      const snap = await getDocs(query(collection(db, 'leagues', leagueId, sub), limit(500)));
      if (snap.docs.length > 0) await deleteRefsInChunks(snap.docs.map((d) => d.ref));
    }

    // 3. Delete invite code & league name reservation (best-effort if owned)
    if (code) {
      try {
        await deleteDoc(doc(db, 'leagueInvites', code));
      } catch {
        // Ignore if already removed
      }
    }
    if (name) {
      const slug = slugifyLeagueName(name);
      if (slug.length >= 2) {
        try {
          await deleteDoc(doc(db, 'leagueNames', slug));
        } catch {
          // Ignore if not reserved or owned by someone else
        }
      }
    }

    // 4. Delete user league ref & league document FIRST before member doc so owner rules remain valid
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'leagues', leagueId));
    } catch {
      // Ignore if missing
    }

    // 5. Delete members (self last)
    const memberSnap = await getDocs(query(collection(db, 'leagues', leagueId, 'members'), limit(100)));
    const otherMembers = memberSnap.docs.filter((d) => d.id !== user.uid).map((d) => d.ref);
    if (otherMembers.length > 0) await deleteRefsInChunks(otherMembers);
    const selfMember = memberSnap.docs.find((d) => d.id === user.uid);
    if (selfMember) await deleteDoc(selfMember.ref);

    // 6. Delete the league document itself
    await deleteDoc(doc(db, 'leagues', leagueId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leagues/${leagueId}`);
  }
}

export async function undoLotSale(params: {
  leagueId: string;
  player: Player;
  winningTeam: Team;
  resetActiveLot?: boolean;
}): Promise<void> {
  const { leagueId, player, winningTeam, resetActiveLot } = params;
  try {
    const batch = writeBatch(db);
    if (resetActiveLot) {
      batch.update(doc(db, 'leagues', leagueId), {
        activeLotPlayerId: player.id,
        activeBidAmount: 0,
        activeBidTeamId: '',
        lotStatus: 'bidding',
        lotEndsAt: null,
        lotUpdatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'leagues', leagueId, 'players', player.id), {
      auctionStatus: resetActiveLot ? 'active' : 'available',
      soldPrice: 0,
      soldToTeamId: '',
      coOwnerTeamIds: [],
      isDroppedPool: false,
      updatedAt: serverTimestamp(),
    });
    const nextSpent = Math.max(0, Math.round((winningTeam.purseSpent - (player.soldPrice || 0)) * 100) / 100);
    batch.update(doc(db, 'leagues', leagueId, 'teams', winningTeam.id), {
      purseSpent: nextSpent,
      squadCount: Math.max(0, winningTeam.squadCount - 1),
      overseasCount: Math.max(0, winningTeam.overseasCount - (player.isOverseas ? 1 : 0)),
      captainPlayerId: winningTeam.captainPlayerId === player.id ? '' : winningTeam.captainPlayerId,
      viceCaptainPlayerId: winningTeam.viceCaptainPlayerId === player.id ? '' : winningTeam.viceCaptainPlayerId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/players/${player.id}`);
  }
}

export async function undoLotUnsold(params: {
  leagueId: string;
  playerId: string;
  resetActiveLot?: boolean;
}): Promise<void> {
  const { leagueId, playerId, resetActiveLot } = params;
  try {
    const batch = writeBatch(db);
    if (resetActiveLot) {
      batch.update(doc(db, 'leagues', leagueId), {
        activeLotPlayerId: playerId,
        activeBidAmount: 0,
        activeBidTeamId: '',
        lotStatus: 'idle',
        lotEndsAt: null,
        lotUpdatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'leagues', leagueId, 'players', playerId), {
      auctionStatus: 'available',
      soldPrice: 0,
      soldToTeamId: '',
      coOwnerTeamIds: [],
      isDroppedPool: false,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/players/${playerId}`);
  }
}

export async function undoBlindBundleResolution(params: {
  league: League;
  bundle: BlindBundle;
  playerA: Player;
  playerB: Player;
  teams: Team[];
}): Promise<void> {
  const { league, bundle, playerA, playerB, teams } = params;
  const teamById: Record<string, Team> = {};
  teams.forEach((t) => {
    teamById[t.id] = t;
  });

  const winnerTeam = teamById[bundle.winnerTeamId];
  const runnerTeams = (bundle.runnerUpTeamIds || [])
    .map((id) => teamById[id])
    .filter((t): t is Team => Boolean(t));

  try {
    const batch = writeBatch(db);

    // 1. Reset bundle back to bidding (keep submitted bids so managers can edit without retyping, clear locks/resolution)
    batch.update(doc(db, 'leagues', league.id, 'blindBundles', bundle.id), {
      status: 'bidding',
      bidConfirmations: {},
      bidOffActive: false,
      bidOffTeamIds: [],
      bidOffHighBid: 0,
      bidOffHighTeamId: '',
      winnerTeamId: '',
      winnerBid: 0,
      runnerUpTeamIds: [],
      runnerUpBid: 0,
      isSecondPlaceTie: false,
      forcedByTeamId: '',
      forcedOption: '',
      chosenOption: '',
      winnerPickedPlayerId: '',
      winnerPaid: 0,
      runnerUpPaid: 0,
      resolvedAt: null,
      updatedAt: serverTimestamp(),
    });

    // 2. Revert both players to available
    [playerA, playerB].forEach((pl) => {
      batch.update(doc(db, 'leagues', league.id, 'players', pl.id), {
        auctionStatus: 'available',
        soldPrice: 0,
        soldToTeamId: '',
        coOwnerTeamIds: [],
        isDroppedPool: false,
        updatedAt: serverTimestamp(),
      });
    });

    // 3. Refund teams & restore force-decision token if used
    const teamDeltas: Record<
      string,
      { purseRefund: number; squadDelta: number; osDelta: number; tokenDelta: number; clearIds: string[] }
    > = {};
    const ensure = (tid: string) => {
      if (!teamDeltas[tid]) {
        teamDeltas[tid] = { purseRefund: 0, squadDelta: 0, osDelta: 0, tokenDelta: 0, clearIds: [] };
      }
      return teamDeltas[tid];
    };

    if (bundle.forcedByTeamId && teamById[bundle.forcedByTeamId]) {
      ensure(bundle.forcedByTeamId).tokenDelta += 1;
    }

    if (bundle.chosenOption === 'A' && winnerTeam) {
      const d = ensure(winnerTeam.id);
      d.purseRefund += bundle.winnerPaid || 0;
      d.squadDelta -= 2;
      d.osDelta -= (playerA.isOverseas ? 1 : 0) + (playerB.isOverseas ? 1 : 0);
      d.clearIds.push(playerA.id, playerB.id);
    } else if (bundle.chosenOption === 'B') {
      const picked = bundle.winnerPickedPlayerId === playerB.id ? playerB : playerA;
      const passed = picked.id === playerA.id ? playerB : playerA;
      if (winnerTeam) {
        const d = ensure(winnerTeam.id);
        d.purseRefund += bundle.winnerPaid || 0;
        d.squadDelta -= 1;
        d.osDelta -= picked.isOverseas ? 1 : 0;
        d.clearIds.push(picked.id);
      }
      runnerTeams.forEach((rt) => {
        const d = ensure(rt.id);
        d.purseRefund += bundle.runnerUpPaid || 0;
        d.squadDelta -= 1;
        d.osDelta -= passed.isOverseas ? 1 : 0;
        d.clearIds.push(passed.id);
      });
    }

    Object.entries(teamDeltas).forEach(([tid, delta]) => {
      const t = teamById[tid];
      if (!t) return;
      batch.update(doc(db, 'leagues', league.id, 'teams', tid), {
        purseSpent: Math.max(0, Math.round((t.purseSpent - delta.purseRefund) * 100) / 100),
        squadCount: Math.max(0, t.squadCount + delta.squadDelta),
        overseasCount: Math.max(0, t.overseasCount + delta.osDelta),
        forceDecisionTokens: Math.min(10, t.forceDecisionTokens + delta.tokenDelta),
        captainPlayerId: delta.clearIds.includes(t.captainPlayerId) ? '' : t.captainPlayerId,
        viceCaptainPlayerId: delta.clearIds.includes(t.viceCaptainPlayerId) ? '' : t.viceCaptainPlayerId,
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${league.id}/blindBundles/${bundle.id}`);
  }
}

export async function reorganizeBlindBundleSets(
  leagueId: string,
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
): Promise<void> {
  const CHUNK_SIZE = 10;
  try {
    for (let i = 0; i < updates.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      updates.slice(i, i + CHUNK_SIZE).forEach((u) => {
        const safeSetName = clampString(u.setName || 'Set 1', 40);
        batch.update(doc(db, 'leagues', leagueId, 'blindBundles', u.bundleId), {
          setName: safeSetName,
          phase: u.phase,
          category: u.category,
          minBid: Math.max(0, Number(u.minBid) || 0),
          updatedAt: serverTimestamp(),
        });
        [u.playerAId, u.playerBId].forEach((pid) => {
          if (!pid) return;
          batch.update(doc(db, 'leagues', leagueId, 'players', pid), {
            setName: safeSetName,
            setOrder: Math.max(1, Math.min(100, Math.round(u.setOrder))),
            category: u.category,
            updatedAt: serverTimestamp(),
          });
        });
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/blindBundles`);
  }
}

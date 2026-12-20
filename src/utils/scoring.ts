import type {
  AuctionRules,
  BlindAuctionRules,
  BlindBundle,
  CricketFormat,
  CurrencyUnit,
  DraftState,
  MatchPerformance,
  Player,
  ScoringRules,
  Team,
} from '../types/cricket';

export function roundUpToWhole(val: number): number {
  return Math.ceil(val - 1e-9);
}

export function formatPurse(amount: number, unit: CurrencyUnit): string {
  const rounded = Math.round(amount * 100) / 100;
  const formatted = Number.isInteger(rounded)
    ? rounded.toLocaleString('en-US')
    : rounded.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  if (unit === 'pts') return formatted;
  return `${formatted} ${unit}`;
}

export function formatPoints(points: number): string {
  const rounded = Math.round(points * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

export function getPlayerOwners(player: Player): string[] {
  const owners: string[] = [];
  if (player.auctionStatus === 'sold' && player.soldToTeamId) {
    owners.push(player.soldToTeamId);
  }
  if (Array.isArray(player.coOwnerTeamIds)) {
    player.coOwnerTeamIds.forEach((id) => {
      if (id && !owners.includes(id)) owners.push(id);
    });
  }
  return owners;
}

export function teamOwnsPlayer(player: Player, teamId: string): boolean {
  if (!teamId) return false;
  return player.auctionStatus === 'sold' && (
    player.soldToTeamId === teamId ||
    (Array.isArray(player.coOwnerTeamIds) && player.coOwnerTeamIds.includes(teamId))
  );
}

export function getTeamSquad(teamId: string, allPlayers: Player[]): Player[] {
  return allPlayers.filter((p) => teamOwnsPlayer(p, teamId));
}

export function getNextBidIncrement(currentAmount: number, rules: AuctionRules): number {
  if (currentAmount >= rules.highThreshold) return rules.bidIncrementHigh;
  if (currentAmount >= rules.midThreshold) return rules.bidIncrementMid;
  return rules.bidIncrementLow;
}

export function getNextBidAmount(
  currentAmount: number,
  hasActiveBid: boolean,
  basePrice: number,
  rules: AuctionRules
): number {
  if (!hasActiveBid) {
    return Math.round(basePrice * 100) / 100;
  }
  const inc = getNextBidIncrement(currentAmount, rules);
  return Math.round((currentAmount + inc) * 100) / 100;
}

// Blind Auction (Split or Steal) rules helpers
export function getBlindIncrementForAmount(
  amount: number,
  rules: BlindAuctionRules
): number {
  if (amount > 200) return rules.incHigh; // 25 above 200
  if (amount >= 100) return rules.incMid; // 10 from 100 to 200
  return rules.incLow; // 5 from 50 to 100
}

export function getNextBlindBidAmount(
  currentHigh: number,
  minBid: number,
  rules: BlindAuctionRules
): number {
  if (currentHigh <= 0) return minBid;
  if (currentHigh >= 200) return currentHigh + rules.incHigh;
  if (currentHigh >= 100) return currentHigh + rules.incMid;
  return currentHigh + rules.incLow;
}

export function isValidBlindBid(
  amount: number,
  minBid: number,
  remainingPurse: number,
  rules: BlindAuctionRules
): { valid: boolean; reason?: string } {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { valid: false, reason: 'Enter a valid bid amount.' };
  }
  if (!Number.isInteger(amount)) {
    return { valid: false, reason: 'Blind bids must be whole numbers.' };
  }
  if (amount < minBid) {
    return { valid: false, reason: `Minimum bid is ${minBid.toLocaleString('en-US')}.` };
  }
  if (amount > remainingPurse) {
    return {
      valid: false,
      reason: `Exceeds purse left (${Math.floor(remainingPurse).toLocaleString('en-US')}).`,
    };
  }
  if (amount > 200) {
    if (amount % rules.incHigh !== 0) {
      return { valid: false, reason: `Above 200, bids must be multiples of ${rules.incHigh}.` };
    }
  } else if (amount >= 100) {
    if (amount % rules.incMid !== 0) {
      return { valid: false, reason: `Between 100–200, bids must be multiples of ${rules.incMid}.` };
    }
  } else {
    if (amount % rules.incLow !== 0) {
      return { valid: false, reason: `Between 50–100, bids must be multiples of ${rules.incLow}.` };
    }
  }
  return { valid: true };
}

export function getStealCost(winningBid: number, stealMultiplier = 1.75): number {
  return roundUpToWhole(winningBid * stealMultiplier);
}

export function getDropMinBid(originalPrice: number, dropMinMultiplier = 0.5): number {
  return Math.max(50, roundUpToWhole(originalPrice * dropMinMultiplier));
}

export interface BlindRankingResult {
  sorted: Array<{ teamId: string; amount: number }>;
  firstTieTeamIds: string[];
  hasFirstPlaceTie: boolean;
  winnerTeamId: string;
  winnerBid: number;
  runnerUpTeamIds: string[];
  runnerUpBid: number;
  isSecondPlaceTie: boolean;
}

export function rankBlindBids(bids: Record<string, number>): BlindRankingResult {
  const sorted = Object.entries(bids)
    .filter(([, amt]) => Number.isFinite(amt) && amt > 0)
    .map(([teamId, amount]) => ({ teamId, amount }))
    .sort((a, b) => b.amount - a.amount);

  if (sorted.length === 0) {
    return {
      sorted: [],
      firstTieTeamIds: [],
      hasFirstPlaceTie: false,
      winnerTeamId: '',
      winnerBid: 0,
      runnerUpTeamIds: [],
      runnerUpBid: 0,
      isSecondPlaceTie: false,
    };
  }

  const topBid = sorted[0].amount;
  const firstGroup = sorted.filter((e) => e.amount === topBid);
  if (firstGroup.length > 1) {
    return {
      sorted,
      firstTieTeamIds: firstGroup.map((e) => e.teamId),
      hasFirstPlaceTie: true,
      winnerTeamId: '',
      winnerBid: topBid,
      runnerUpTeamIds: [],
      runnerUpBid: 0,
      isSecondPlaceTie: false,
    };
  }

  const remaining = sorted.slice(1);
  if (remaining.length === 0) {
    return {
      sorted,
      firstTieTeamIds: [],
      hasFirstPlaceTie: false,
      winnerTeamId: sorted[0].teamId,
      winnerBid: topBid,
      runnerUpTeamIds: [],
      runnerUpBid: 0,
      isSecondPlaceTie: false,
    };
  }

  const secondBid = remaining[0].amount;
  const secondGroup = remaining.filter((e) => e.amount === secondBid);

  return {
    sorted,
    firstTieTeamIds: [],
    hasFirstPlaceTie: false,
    winnerTeamId: sorted[0].teamId,
    winnerBid: topBid,
    runnerUpTeamIds: secondGroup.map((e) => e.teamId),
    runnerUpBid: secondBid,
    isSecondPlaceTie: secondGroup.length > 1,
  };
}

export interface BlindRevealRow {
  rank: number;
  team: Team;
  bid: number;
  originalBid: number;
  gapFromWinner: number;
  pctOfPurseLeft: number;
  purseRemainingBefore: number;
  stealCost: number;
  canAffordSteal: boolean;
  statusLabel: string;
  isWinner: boolean;
  isRunnerUp: boolean;
  isTiedFirst: boolean;
  isTiedSecond: boolean;
  hasForceToken: boolean;
}

export interface BlindRevealInsights {
  rows: BlindRevealRow[];
  highestBid: number;
  secondBid: number;
  lowestBid: number;
  averageBid: number;
  totalVolume: number;
  spread: number;
  callout: string;
}

export function computeBlindRevealInsights(
  bundle: BlindBundle,
  teams: Team[],
  rules: BlindAuctionRules
): BlindRevealInsights {
  const ranked = rankBlindBids(bundle.bids);
  const effectiveWinnerId = bundle.winnerTeamId || ranked.winnerTeamId;
  const effectiveWinnerBid = bundle.winnerBid > 0 ? bundle.winnerBid : ranked.winnerBid;
  const effectiveRunnerIds =
    bundle.runnerUpTeamIds.length > 0 ? bundle.runnerUpTeamIds : ranked.runnerUpTeamIds;
  const effectiveRunnerBid = bundle.runnerUpBid > 0 ? bundle.runnerUpBid : ranked.runnerUpBid;

  const entries = teams
    .map((team) => {
      const origBid = bundle.bids[team.id] ?? 0;
      const officialBid =
        team.id === effectiveWinnerId && effectiveWinnerBid > origBid
          ? effectiveWinnerBid
          : bundle.bidOffHighTeamId === team.id && bundle.bidOffHighBid > origBid
          ? bundle.bidOffHighBid
          : origBid;
      return { team, originalBid: origBid, bid: officialBid };
    })
    .filter((e) => e.originalBid > 0 || e.bid > 0)
    .sort((a, b) => b.bid - a.bid);

  let currentRank = 0;
  let lastBid = -1;
  const rows: BlindRevealRow[] = entries.map((entry, idx) => {
    if (entry.bid !== lastBid) {
      currentRank = idx + 1;
      lastBid = entry.bid;
    }
    const purseRemainingBefore = Math.max(0, entry.team.purseTotal - entry.team.purseSpent);
    const stealCost = getStealCost(entry.bid, rules.stealMultiplier);
    const isTiedFirst = ranked.hasFirstPlaceTie && ranked.firstTieTeamIds.includes(entry.team.id);
    const isWinner = !ranked.hasFirstPlaceTie
      ? entry.team.id === effectiveWinnerId
      : bundle.winnerTeamId === entry.team.id;
    const isRunnerUp = effectiveRunnerIds.includes(entry.team.id);
    const isTiedSecond = isRunnerUp && effectiveRunnerIds.length >= 2;
    const gapFromWinner = Math.max(0, (entries[0]?.bid || 0) - entry.bid);
    const pctOfPurseLeft =
      purseRemainingBefore > 0
        ? Math.min(100, Math.round((entry.bid / purseRemainingBefore) * 1000) / 10)
        : 0;

    let statusLabel = 'Out';
    if (bundle.status === 'tiebreak' && isTiedFirst) statusLabel = 'Tied 1st (Bid-Off)';
    else if (isWinner) statusLabel = 'Leader';
    else if (isTiedSecond) statusLabel = 'Tied 2nd (Split Eligible)';
    else if (isRunnerUp) statusLabel = '2nd (Force Eligible)';

    return {
      rank: currentRank,
      team: entry.team,
      bid: entry.bid,
      originalBid: entry.originalBid,
      gapFromWinner,
      pctOfPurseLeft,
      purseRemainingBefore,
      stealCost,
      canAffordSteal: purseRemainingBefore >= stealCost,
      statusLabel,
      isWinner,
      isRunnerUp,
      isTiedFirst,
      isTiedSecond,
      hasForceToken: entry.team.forceDecisionTokens > 0,
    };
  });

  const amounts = rows.map((r) => r.bid);
  const highestBid = amounts[0] || 0;
  const secondBid = effectiveRunnerBid || (rows[1]?.bid ?? 0);
  const lowestBid = amounts.length > 0 ? amounts[amounts.length - 1] : 0;
  const totalVolume = amounts.reduce((s, v) => s + v, 0);
  const averageBid = amounts.length > 0 ? Math.round(totalVolume / amounts.length) : 0;
  const spread = Math.max(0, highestBid - secondBid);

  let callout = 'All blind bids revealed.';
  if (ranked.hasFirstPlaceTie && !bundle.winnerTeamId) {
    callout = `Deadlock at the top (${highestBid.toLocaleString('en-US')}) — open ascending bid-off between ${ranked.firstTieTeamIds.length} tied leaders.`;
  } else if (bundle.isSecondPlaceTie || ranked.isSecondPlaceTie) {
    callout = `2nd/3rd place tie at ${secondBid.toLocaleString('en-US')} — if Option B (Split) is executed, all tied runners-up receive the passed player!`;
  } else if (spread >= highestBid * 0.25 && highestBid > 0) {
    callout = `Wide spread (+${spread.toLocaleString('en-US')}) — strong overpay risk if the 2nd bidder forces Option A (1.75× Keep Both).`;
  } else if (spread <= Math.max(25, highestBid * 0.05) && rows.length >= 2) {
    callout = `Razor-thin race (${spread.toLocaleString('en-US')} apart) — expect Force-Decision pressure!`;
  } else if (rows.length >= 2) {
    const leaderRow = rows[0];
    callout = leaderRow.canAffordSteal
      ? `${leaderRow.team.shortCode} leads by ${spread.toLocaleString('en-US')} and can afford a 1.75× steal (${leaderRow.stealCost.toLocaleString('en-US')}).`
      : `${leaderRow.team.shortCode} leads by ${spread.toLocaleString('en-US')} but lacks purse for 1.75× — Option B (Split) is mandatory.`;
  }

  return {
    rows,
    highestBid,
    secondBid,
    lowestBid,
    averageBid,
    totalVolume,
    spread,
    callout,
  };
}

// Draft Helpers
export function getDraftTurn(
  draftState: DraftState,
  pickIndex: number
): { round: number; slot: number; teamId: string } | null {
  const n = draftState.orderTeamIds.length;
  if (n === 0 || pickIndex < 0) return null;
  const round = Math.floor(pickIndex / n) + 1;
  if (round > draftState.totalRounds) return null;
  const rawSlot = pickIndex % n;
  const isReverse = draftState.draftType === 'snake' && round % 2 === 0;
  const teamIdx = isReverse ? n - 1 - rawSlot : rawSlot;
  return {
    round,
    slot: rawSlot + 1,
    teamId: draftState.orderTeamIds[teamIdx],
  };
}

export function computeMaxAllowedBid(
  team: Team,
  teamPlayers: Player[],
  rules: AuctionRules
): number {
  const remainingPurse = Math.max(0, team.purseTotal - team.purseSpent);
  const slotsLeftAfterThis = Math.max(0, rules.minSquadSize - teamPlayers.length - 1);
  const reserveNeeded = slotsLeftAfterThis * rules.defaultBasePrice;
  const maxBid = Math.max(0, remainingPurse - reserveNeeded);
  return Math.round(maxBid * 100) / 100;
}

export interface EligibilityCheck {
  allowed: boolean;
  reason?: string;
}

export function checkTeamEligibilityForBid(
  team: Team,
  player: Player,
  bidAmount: number,
  allPlayers: Player[],
  rules: AuctionRules
): EligibilityCheck {
  const teamPlayers = getTeamSquad(team.id, allPlayers);

  if (teamPlayers.length >= rules.maxSquadSize) {
    return { allowed: false, reason: `Squad full (${rules.maxSquadSize} max)` };
  }

  const overseasCount = teamPlayers.filter((p) => p.isOverseas).length;
  if (player.isOverseas && overseasCount >= rules.maxOverseas) {
    return { allowed: false, reason: `Overseas limit reached (${rules.maxOverseas} max)` };
  }

  const sameRealTeamCount = teamPlayers.filter(
    (p) => p.realTeam && player.realTeam && p.realTeam === player.realTeam
  ).length;
  if (player.realTeam && sameRealTeamCount >= rules.maxPerRealTeam) {
    return {
      allowed: false,
      reason: `Max ${rules.maxPerRealTeam} players from ${player.realTeam}`,
    };
  }

  const remainingPurse = team.purseTotal - team.purseSpent;
  if (bidAmount > remainingPurse + 0.0001) {
    return { allowed: false, reason: 'Insufficient purse remaining' };
  }

  const maxAllowed = computeMaxAllowedBid(team, teamPlayers, rules);
  if (bidAmount > maxAllowed + 0.0001 && bidAmount > rules.defaultBasePrice) {
    return {
      allowed: false,
      reason: `Reserve needed for min ${rules.minSquadSize} squad`,
    };
  }

  return { allowed: true };
}

export function oversToDecimal(overs: number): number {
  const whole = Math.floor(overs);
  const fraction = Math.round((overs - whole) * 10);
  const balls = Math.min(5, Math.max(0, fraction));
  return whole + balls / 6;
}

export interface StatLineInput {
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
}

export interface PointsBreakdown {
  appearance: number;
  batting: number;
  bowling: number;
  fielding: number;
  potm: number;
  baseTotal: number;
  multiplier: number;
  effectiveTotal: number;
}

export function calculatePerformancePoints(
  stats: StatLineInput,
  rules: ScoringRules,
  roleTag: 'C' | 'VC' | null = null,
  format: CricketFormat = 'T20',
  playerRole?: 'BAT' | 'BOWL' | 'AR' | 'WK'
): PointsBreakdown {
  const multiplier =
    roleTag === 'C'
      ? rules.captainMultiplier
      : roleTag === 'VC'
      ? rules.viceCaptainMultiplier
      : 1;

  if (!stats.played) {
    return {
      appearance: 0,
      batting: 0,
      bowling: 0,
      fielding: 0,
      potm: 0,
      baseTotal: 0,
      multiplier,
      effectiveTotal: 0,
    };
  }

  const appearance = rules.playingXIBonus;
  const isOdi = format === 'ODI';
  const useBrackets = rules.useDream11Brackets !== false;
  const isPureBowler = playerRole === 'BOWL';

  // ── Batting ──────────────────────────────────────────────────────────────
  let batting =
    stats.runs * rules.run +
    stats.fours * rules.boundaryFour +
    stats.sixes * rules.boundarySix;

  // Non-stacking run milestones (Dream11 official)
  if (useBrackets) {
    if (isOdi && stats.runs >= 125) {
      batting += 20;
    } else if (stats.runs >= 100) {
      batting += rules.hundredBonus;
    } else if (stats.runs >= 75) {
      batting += rules.seventyFiveBonus ?? 12;
    } else if (stats.runs >= 50) {
      batting += rules.fiftyBonus;
    } else if (stats.runs >= 25) {
      batting += rules.twentyFiveBonus ?? 4;
    } else if (stats.runs === 0 && stats.isOut && !isPureBowler) {
      batting += rules.duckPenalty;
    }
  } else {
    if (stats.runs >= 100) {
      batting += rules.hundredBonus;
    } else if (stats.runs >= 50) {
      batting += rules.fiftyBonus;
    } else if (stats.runs === 0 && stats.isOut && stats.ballsFaced >= 0) {
      batting += rules.duckPenalty;
    }
  }

  // Strike Rate bonus/penalty (Dream11 official, non-bowlers only)
  if (useBrackets && !isPureBowler && stats.ballsFaced > 0) {
    const sr = (stats.runs / stats.ballsFaced) * 100;
    if (isOdi) {
      if (stats.ballsFaced >= 20) {
        if (sr < 40) batting -= 3;
        else if (sr < 50) batting -= 2;
        else if (sr <= 60) batting -= 1;
      }
    } else if (stats.ballsFaced >= 10) {
      if (sr > 170) batting += 6;
      else if (sr > 150) batting += 4;
      else if (sr >= 130) batting += 2;
      else if (sr < 50) batting -= 6;
      else if (sr < 60) batting -= 4;
      else if (sr <= 70) batting -= 2;
    }
  }

  // ── Bowling ──────────────────────────────────────────────────────────────
  const lbwBowled = Math.min(stats.lbwBowledWickets ?? 0, stats.wickets);
  const dotBalls = stats.dotBalls ?? 0;

  let bowling =
    stats.wickets * rules.wicket +
    lbwBowled * (rules.lbwBowledBonus ?? 0) +
    (isOdi ? 0 : dotBalls * (rules.dotBallPoints ?? 0)) +
    stats.maidens * rules.maidenOver;

  if (stats.wickets >= 5) {
    bowling += rules.fiveWicketBonus;
  } else if (useBrackets && stats.wickets >= 4) {
    bowling += rules.fourWicketBonus ?? 8;
  } else if (stats.wickets >= 3) {
    bowling += rules.threeWicketBonus;
  }

  // Economy Rate bonus/penalty (Dream11 official)
  const decimalOvers = oversToDecimal(stats.oversBowled);
  if (decimalOvers > 0) {
    const economy = stats.runsConceded / decimalOvers;
    if (useBrackets) {
      if (isOdi) {
        if (stats.oversBowled >= 5) {
          if (economy < 2.5) bowling += 3;
          else if (economy < 3.5) bowling += 2;
          else if (economy <= 4.5) bowling += 1;
          else if (economy > 9) bowling -= 3;
          else if (economy > 8) bowling -= 2;
          else if (economy >= 7) bowling -= 1;
        }
      } else if (stats.oversBowled >= 2) {
        if (economy < 5) bowling += 6;
        else if (economy < 6) bowling += 4;
        else if (economy <= 7) bowling += 2;
        else if (economy > 12) bowling -= 6;
        else if (economy > 11) bowling -= 4;
        else if (economy >= 10) bowling -= 2;
      }
    } else if (stats.oversBowled >= 2) {
      if (economy < 6) bowling += rules.economyBonusGood;
      else if (economy >= 10) bowling += rules.economyBonusPoor;
    }
  }

  // ── Fielding ─────────────────────────────────────────────────────────────
  let fielding =
    stats.catches * rules.catchPoints +
    stats.stumpings * rules.stumpingPoints +
    stats.runOutsDirect * rules.runOutDirect +
    stats.runOutsAssist * rules.runOutAssist;

  if (useBrackets && stats.catches >= 3) {
    fielding += rules.threeCatchBonus ?? 4;
  }

  const potm = stats.isPotm ? rules.potmBonus : 0;

  const baseTotal = Math.round((appearance + batting + bowling + fielding + potm) * 10) / 10;
  const effectiveTotal = Math.round(baseTotal * multiplier * 10) / 10;

  return {
    appearance,
    batting: Math.round(batting * 10) / 10,
    bowling: Math.round(bowling * 10) / 10,
    fielding: Math.round(fielding * 10) / 10,
    potm,
    baseTotal,
    multiplier,
    effectiveTotal,
  };
}

export interface SquadCompliance {
  total: number;
  overseas: number;
  batsmen: number;
  bowlers: number;
  allRounders: number;
  wicketKeepers: number;
  isValid: boolean;
  warnings: string[];
}

export function getSquadCompliance(teamPlayers: Player[], rules: AuctionRules): SquadCompliance {
  const total = teamPlayers.length;
  const overseas = teamPlayers.filter((p) => p.isOverseas).length;
  const batsmen = teamPlayers.filter((p) => p.role === 'BAT').length;
  const bowlers = teamPlayers.filter((p) => p.role === 'BOWL').length;
  const allRounders = teamPlayers.filter((p) => p.role === 'AR').length;
  const wicketKeepers = teamPlayers.filter((p) => p.role === 'WK').length;

  const warnings: string[] = [];
  if (total < rules.minSquadSize) warnings.push(`Need ${rules.minSquadSize - total} more players`);
  if (total > rules.maxSquadSize) warnings.push(`Exceeds max ${rules.maxSquadSize}`);
  if (overseas > rules.maxOverseas) warnings.push(`Over overseas cap (${overseas}/${rules.maxOverseas})`);
  if (batsmen < rules.minBatsmen) warnings.push(`Need ${rules.minBatsmen - batsmen} more BAT`);
  if (bowlers < rules.minBowlers) warnings.push(`Need ${rules.minBowlers - bowlers} more BOWL`);
  if (allRounders < rules.minAllRounders) warnings.push(`Need ${rules.minAllRounders - allRounders} more AR`);
  if (wicketKeepers < rules.minWicketKeepers) warnings.push(`Need ${rules.minWicketKeepers - wicketKeepers} more WK`);

  return {
    total,
    overseas,
    batsmen,
    bowlers,
    allRounders,
    wicketKeepers,
    isValid: warnings.length === 0,
    warnings,
  };
}

export function recalculateAllStandings(
  teams: Team[],
  players: Player[],
  performances: MatchPerformance[],
  rules: ScoringRules,
  format: CricketFormat = 'T20'
): {
  teamPoints: Record<string, number>;
  playerPoints: Record<string, { total: number; matches: number }>;
  perfMap: Record<string, { basePoints: number; effectivePoints: number }>;
} {
  const playerOwnersMap: Record<string, Team[]> = {};
  const playerById: Record<string, Player> = {};
  const teamById: Record<string, Team> = {};
  teams.forEach((t) => {
    teamById[t.id] = t;
  });
  players.forEach((p) => {
    playerById[p.id] = p;
    const ownerIds = getPlayerOwners(p);
    playerOwnersMap[p.id] = ownerIds.map((id) => teamById[id]).filter((t): t is Team => Boolean(t));
  });

  const teamPoints: Record<string, number> = {};
  teams.forEach((t) => {
    teamPoints[t.id] = 0;
  });

  const playerPoints: Record<string, { total: number; matches: number }> = {};
  players.forEach((p) => {
    playerPoints[p.id] = { total: 0, matches: 0 };
  });

  const perfMap: Record<string, { basePoints: number; effectivePoints: number }> = {};

  performances.forEach((perf) => {
    const ownerTeams = playerOwnersMap[perf.playerId] || [];
    const playerRole = playerById[perf.playerId]?.role;
    const baseBreakdown = calculatePerformancePoints(perf, rules, null, format, playerRole);

    if (!playerPoints[perf.playerId]) {
      playerPoints[perf.playerId] = { total: 0, matches: 0 };
    }
    playerPoints[perf.playerId].total =
      Math.round((playerPoints[perf.playerId].total + baseBreakdown.baseTotal) * 10) / 10;
    if (perf.played) {
      playerPoints[perf.playerId].matches += 1;
    }

    let primaryEffective = baseBreakdown.baseTotal;
    ownerTeams.forEach((ownerTeam, idx) => {
      const roleTag: 'C' | 'VC' | null =
        ownerTeam.captainPlayerId === perf.playerId
          ? 'C'
          : ownerTeam.viceCaptainPlayerId === perf.playerId
          ? 'VC'
          : null;
      const bd = calculatePerformancePoints(perf, rules, roleTag, format, playerRole);
      if (idx === 0) primaryEffective = bd.effectiveTotal;
      teamPoints[ownerTeam.id] =
        Math.round((teamPoints[ownerTeam.id] + bd.effectiveTotal) * 10) / 10;
    });

    perfMap[perf.id] = {
      basePoints: baseBreakdown.baseTotal,
      effectivePoints: primaryEffective,
    };
  });

  return { teamPoints, playerPoints, perfMap };
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 6; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
  return cleaned || `id_${Date.now()}`;
}

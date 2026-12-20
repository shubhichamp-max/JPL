import {
  DEFAULT_AUCTION_RULES,
  DEFAULT_BLIND_RULES,
  DEFAULT_DRAFT_STATE,
  DEFAULT_SCORING_RULES,
  DEFAULT_SET_CONFIG,
  TEAM_PALETTE,
  type Bid,
  type League,
  type Match,
  type MatchPerformance,
  type Player,
  type PlayerRole,
  type Team,
} from '../types/cricket';
import { calculatePerformancePoints, recalculateAllStandings } from '../utils/scoring';

export interface PlayerTemplate {
  name: string;
  country: string;
  isOverseas: boolean;
  role: PlayerRole;
  realTeam: string;
  basePrice: number;
  setOrder: number;
  setName: string;
  battingStyle: string;
  bowlingStyle: string;
}

export const STARTER_PLAYER_POOL: PlayerTemplate[] = [
  // Set 1: Marquee Stars
  { name: 'Virat Kohli', country: 'India', isOverseas: false, role: 'BAT', realTeam: 'RCB', basePrice: 2, setOrder: 1, setName: 'Marquee Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'Jasprit Bumrah', country: 'India', isOverseas: false, role: 'BOWL', realTeam: 'MI', basePrice: 2, setOrder: 1, setName: 'Marquee Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Hardik Pandya', country: 'India', isOverseas: false, role: 'AR', realTeam: 'MI', basePrice: 2, setOrder: 1, setName: 'Marquee Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Rashid Khan', country: 'Afghanistan', isOverseas: true, role: 'BOWL', realTeam: 'GT', basePrice: 2, setOrder: 1, setName: 'Marquee Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak googly' },
  { name: 'Suryakumar Yadav', country: 'India', isOverseas: false, role: 'BAT', realTeam: 'MI', basePrice: 2, setOrder: 1, setName: 'Marquee Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Jos Buttler', country: 'England', isOverseas: true, role: 'WK', realTeam: 'GT', basePrice: 2, setOrder: 1, setName: 'Marquee Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Pat Cummins', country: 'Australia', isOverseas: true, role: 'BOWL', realTeam: 'SRH', basePrice: 2, setOrder: 1, setName: 'Marquee Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Ravindra Jadeja', country: 'India', isOverseas: false, role: 'AR', realTeam: 'CSK', basePrice: 2, setOrder: 1, setName: 'Marquee Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },

  // Set 2: Batters
  { name: 'Rohit Sharma', country: 'India', isOverseas: false, role: 'BAT', realTeam: 'MI', basePrice: 1.5, setOrder: 2, setName: 'Batters Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Shubman Gill', country: 'India', isOverseas: false, role: 'BAT', realTeam: 'GT', basePrice: 1.5, setOrder: 2, setName: 'Batters Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Yashasvi Jaiswal', country: 'India', isOverseas: false, role: 'BAT', realTeam: 'RR', basePrice: 1.5, setOrder: 2, setName: 'Batters Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Legbreak' },
  { name: 'Travis Head', country: 'Australia', isOverseas: true, role: 'BAT', realTeam: 'SRH', basePrice: 1.5, setOrder: 2, setName: 'Batters Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Shreyas Iyer', country: 'India', isOverseas: false, role: 'BAT', realTeam: 'PBKS', basePrice: 1.5, setOrder: 2, setName: 'Batters Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak' },
  { name: 'Ruturaj Gaikwad', country: 'India', isOverseas: false, role: 'BAT', realTeam: 'CSK', basePrice: 1, setOrder: 2, setName: 'Batters Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Rinku Singh', country: 'India', isOverseas: false, role: 'BAT', realTeam: 'KKR', basePrice: 1, setOrder: 2, setName: 'Batters Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Abhishek Sharma', country: 'India', isOverseas: false, role: 'BAT', realTeam: 'SRH', basePrice: 1, setOrder: 2, setName: 'Batters Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { name: 'Sai Sudharsan', country: 'India', isOverseas: false, role: 'BAT', realTeam: 'GT', basePrice: 0.75, setOrder: 2, setName: 'Batters Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Legbreak' },
  { name: 'Tilak Varma', country: 'India', isOverseas: false, role: 'BAT', realTeam: 'MI', basePrice: 0.75, setOrder: 2, setName: 'Batters Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },

  // Set 3: All-Rounders
  { name: 'Andre Russell', country: 'West Indies', isOverseas: true, role: 'AR', realTeam: 'KKR', basePrice: 1.5, setOrder: 3, setName: 'All-Rounders Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Sunil Narine', country: 'West Indies', isOverseas: true, role: 'AR', realTeam: 'KKR', basePrice: 1.5, setOrder: 3, setName: 'All-Rounders Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Axar Patel', country: 'India', isOverseas: false, role: 'AR', realTeam: 'DC', basePrice: 1, setOrder: 3, setName: 'All-Rounders Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { name: 'Glenn Maxwell', country: 'Australia', isOverseas: true, role: 'AR', realTeam: 'PBKS', basePrice: 1, setOrder: 3, setName: 'All-Rounders Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Sam Curran', country: 'England', isOverseas: true, role: 'AR', realTeam: 'CSK', basePrice: 1, setOrder: 3, setName: 'All-Rounders Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm medium-fast' },
  { name: 'Shivam Dube', country: 'India', isOverseas: false, role: 'AR', realTeam: 'CSK', basePrice: 1, setOrder: 3, setName: 'All-Rounders Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'Marcus Stoinis', country: 'Australia', isOverseas: true, role: 'AR', realTeam: 'PBKS', basePrice: 0.75, setOrder: 3, setName: 'All-Rounders Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'Nitish Kumar Reddy', country: 'India', isOverseas: false, role: 'AR', realTeam: 'SRH', basePrice: 0.5, setOrder: 3, setName: 'All-Rounders Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },

  // Set 4: Wicket-Keepers
  { name: 'Rishabh Pant', country: 'India', isOverseas: false, role: 'WK', realTeam: 'LSG', basePrice: 1.5, setOrder: 4, setName: 'Wicket-Keepers Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'KL Rahul', country: 'India', isOverseas: false, role: 'WK', realTeam: 'DC', basePrice: 1.5, setOrder: 4, setName: 'Wicket-Keepers Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Sanju Samson', country: 'India', isOverseas: false, role: 'WK', realTeam: 'RR', basePrice: 1.5, setOrder: 4, setName: 'Wicket-Keepers Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Heinrich Klaasen', country: 'South Africa', isOverseas: true, role: 'WK', realTeam: 'SRH', basePrice: 1.5, setOrder: 4, setName: 'Wicket-Keepers Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Nicholas Pooran', country: 'West Indies', isOverseas: true, role: 'WK', realTeam: 'LSG', basePrice: 1, setOrder: 4, setName: 'Wicket-Keepers Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Ishan Kishan', country: 'India', isOverseas: false, role: 'WK', realTeam: 'SRH', basePrice: 1, setOrder: 4, setName: 'Wicket-Keepers Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Phil Salt', country: 'England', isOverseas: true, role: 'WK', realTeam: 'RCB', basePrice: 0.75, setOrder: 4, setName: 'Wicket-Keepers Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },

  // Set 5: Bowlers
  { name: 'Trent Boult', country: 'New Zealand', isOverseas: true, role: 'BOWL', realTeam: 'MI', basePrice: 1.5, setOrder: 5, setName: 'Bowlers Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast-medium' },
  { name: 'Arshdeep Singh', country: 'India', isOverseas: false, role: 'BOWL', realTeam: 'PBKS', basePrice: 1.5, setOrder: 5, setName: 'Bowlers Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm medium-fast' },
  { name: 'Mohammed Shami', country: 'India', isOverseas: false, role: 'BOWL', realTeam: 'SRH', basePrice: 1.5, setOrder: 5, setName: 'Bowlers Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Kuldeep Yadav', country: 'India', isOverseas: false, role: 'BOWL', realTeam: 'DC', basePrice: 1.25, setOrder: 5, setName: 'Bowlers Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm wrist-spin' },
  { name: 'Yuzvendra Chahal', country: 'India', isOverseas: false, role: 'BOWL', realTeam: 'PBKS', basePrice: 1.25, setOrder: 5, setName: 'Bowlers Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak googly' },
  { name: 'Mitchell Starc', country: 'Australia', isOverseas: true, role: 'BOWL', realTeam: 'DC', basePrice: 1.5, setOrder: 5, setName: 'Bowlers Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast' },
  { name: 'Kagiso Rabada', country: 'South Africa', isOverseas: true, role: 'BOWL', realTeam: 'GT', basePrice: 1.25, setOrder: 5, setName: 'Bowlers Set', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Varun Chakravarthy', country: 'India', isOverseas: false, role: 'BOWL', realTeam: 'KKR', basePrice: 1, setOrder: 5, setName: 'Bowlers Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak googly' },
  { name: 'Mohammed Siraj', country: 'India', isOverseas: false, role: 'BOWL', realTeam: 'GT', basePrice: 1, setOrder: 5, setName: 'Bowlers Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Harshit Rana', country: 'India', isOverseas: false, role: 'BOWL', realTeam: 'KKR', basePrice: 0.5, setOrder: 5, setName: 'Bowlers Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Matheesha Pathirana', country: 'Sri Lanka', isOverseas: true, role: 'BOWL', realTeam: 'CSK', basePrice: 1, setOrder: 5, setName: 'Bowlers Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Bhuvneshwar Kumar', country: 'India', isOverseas: false, role: 'BOWL', realTeam: 'RCB', basePrice: 1, setOrder: 5, setName: 'Bowlers Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast' },
  { name: 'Ravi Bishnoi', country: 'India', isOverseas: false, role: 'BOWL', realTeam: 'LSG', basePrice: 0.75, setOrder: 5, setName: 'Bowlers Set', battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak googly' },
];

export interface DemoBundle {
  league: League;
  teams: Team[];
  players: Player[];
  bids: Bid[];
  matches: Match[];
  performances: MatchPerformance[];
}

export function buildDemoLeagueBundle(): DemoBundle {
  const now = Date.now();
  const leagueId = 'demo-pavilion-2026';

  const league: League = {
    id: leagueId,
    name: 'Pavilion Friends Cup',
    code: 'PAV26X',
    ownerId: 'demo-user',
    status: 'tournament',
    mode: 'auction',
    tournamentPreset: 'T20',
    seasonLabel: 'Spring T20 2026',
    format: 'T20',
    currencyUnit: 'Cr',
    auctionRules: {
      ...DEFAULT_AUCTION_RULES,
      pursePerTeam: 80,
      minSquadSize: 6,
      maxSquadSize: 12,
      maxOverseas: 4,
      minBatsmen: 2,
      minBowlers: 2,
      minAllRounders: 1,
      minWicketKeepers: 1,
    },
    scoringRules: { ...DEFAULT_SCORING_RULES },
    blindRules: { ...DEFAULT_BLIND_RULES },
    draftState: { ...DEFAULT_DRAFT_STATE, orderTeamIds: ['demo-t-1', 'demo-t-2', 'demo-t-3', 'demo-t-4'] },
    setConfig: { ...DEFAULT_SET_CONFIG, sets: [] },
    activeLotPlayerId: 'demo-p-13',
    activeBidAmount: 4.5,
    activeBidTeamId: 'demo-t-2',
    lotStatus: 'bidding',
    lotEndsAt: now + 28000,
    lotUpdatedAt: now - 2000,
    createdAt: now - 86400000 * 14,
    updatedAt: now,
  };

  const teamSpecs = [
    { id: 'demo-t-1', name: 'Maidan Mavericks', shortCode: 'MMV', managerName: 'Rohan Mehta', color: TEAM_PALETTE[0] },
    { id: 'demo-t-2', name: 'Yorker Syndicate', shortCode: 'YSY', managerName: 'Ananya Rao', color: TEAM_PALETTE[1] },
    { id: 'demo-t-3', name: 'Gully Strikers', shortCode: 'GST', managerName: 'Kabir Sen', color: TEAM_PALETTE[2] },
    { id: 'demo-t-4', name: 'Pavilion Royals', shortCode: 'PVR', managerName: 'Priya Nair', color: TEAM_PALETTE[3] },
  ];

  const assignments: Record<number, { teamId: string; price: number }> = {
    0: { teamId: 'demo-t-1', price: 14.5 },
    1: { teamId: 'demo-t-2', price: 15.0 },
    2: { teamId: 'demo-t-3', price: 12.5 },
    3: { teamId: 'demo-t-4', price: 13.0 },
    4: { teamId: 'demo-t-1', price: 12.0 },
    5: { teamId: 'demo-t-2', price: 10.5 },
    6: { teamId: 'demo-t-3', price: 11.0 },
    7: { teamId: 'demo-t-4', price: 9.5 },
    8: { teamId: 'demo-t-4', price: 8.5 },
    9: { teamId: 'demo-t-2', price: 10.0 },
    10: { teamId: 'demo-t-3', price: 9.0 },
    11: { teamId: 'demo-t-1', price: 11.5 },
    14: { teamId: 'demo-t-3', price: 5.5 },
    15: { teamId: 'demo-t-4', price: 7.5 },
    18: { teamId: 'demo-t-1', price: 8.5 },
    19: { teamId: 'demo-t-2', price: 9.0 },
    20: { teamId: 'demo-t-4', price: 6.5 },
    26: { teamId: 'demo-t-1', price: 9.5 },
    27: { teamId: 'demo-t-3', price: 8.0 },
    28: { teamId: 'demo-t-4', price: 8.5 },
    33: { teamId: 'demo-t-2', price: 8.0 },
    34: { teamId: 'demo-t-1', price: 7.5 },
    36: { teamId: 'demo-t-3', price: 7.0 },
    37: { teamId: 'demo-t-2', price: 6.0 },
  };

  const players: Player[] = STARTER_PLAYER_POOL.map((tpl, idx) => {
    const id = `demo-p-${idx}`;
    const sold = assignments[idx];
    return {
      id,
      leagueId,
      ...tpl,
      auctionStatus: sold ? 'sold' : idx === 13 ? 'active' : 'available',
      soldPrice: sold ? sold.price : 0,
      soldToTeamId: sold ? sold.teamId : '',
      coOwnerTeamIds: [],
      category: tpl.basePrice >= 1.5 ? 'A' : tpl.basePrice >= 1 ? 'B' : 'C',
      bundleNumber: 0,
      draftPickNumber: 0,
      isDroppedPool: false,
      droppedFromTeamId: '',
      totalPoints: 0,
      matchesPlayed: 0,
      createdAt: now - 86400000 * 14,
      updatedAt: now,
    };
  });

  const teams: Team[] = teamSpecs.map((spec) => {
    const squad = players.filter((p) => p.soldToTeamId === spec.id);
    const purseSpent = Math.round(squad.reduce((s, p) => s + p.soldPrice, 0) * 100) / 100;
    const captainMap: Record<string, string> = {
      'demo-t-1': 'demo-p-0',
      'demo-t-2': 'demo-p-1',
      'demo-t-3': 'demo-p-2',
      'demo-t-4': 'demo-p-3',
    };
    const vcMap: Record<string, string> = {
      'demo-t-1': 'demo-p-4',
      'demo-t-2': 'demo-p-5',
      'demo-t-3': 'demo-p-10',
      'demo-t-4': 'demo-p-8',
    };
    return {
      ...spec,
      leagueId,
      ownerId: 'demo-user',
      purseTotal: league.auctionRules.pursePerTeam,
      purseSpent,
      captainPlayerId: captainMap[spec.id] || '',
      viceCaptainPlayerId: vcMap[spec.id] || '',
      squadCount: squad.length,
      overseasCount: squad.filter((p) => p.isOverseas).length,
      totalPoints: 0,
      forceDecisionTokens: 2,
      dropsUsed: 0,
      createdAt: now - 86400000 * 14,
      updatedAt: now,
    };
  });

  const matches: Match[] = [
    {
      id: 'demo-m-1',
      leagueId,
      matchNumber: 1,
      title: 'Match 1 · MI vs RCB',
      teamA: 'MI',
      teamB: 'RCB',
      venue: 'Wankhede Stadium, Mumbai',
      matchDate: '2026-04-04',
      status: 'completed',
      potmPlayerId: 'demo-p-1',
      notes: 'Jasprit Bumrah turned the game in the death overs.',
      createdAt: now - 86400000 * 10,
      updatedAt: now - 86400000 * 10,
    },
    {
      id: 'demo-m-2',
      leagueId,
      matchNumber: 2,
      title: 'Match 2 · SRH vs GT',
      teamA: 'SRH',
      teamB: 'GT',
      venue: 'Rajiv Gandhi Intl Stadium',
      matchDate: '2026-04-07',
      status: 'completed',
      potmPlayerId: 'demo-p-11',
      notes: 'High-scoring opener with powerplay fireworks from Travis Head.',
      createdAt: now - 86400000 * 6,
      updatedAt: now - 86400000 * 6,
    },
    {
      id: 'demo-m-3',
      leagueId,
      matchNumber: 3,
      title: 'Match 3 · KKR vs RR',
      teamA: 'KKR',
      teamB: 'RR',
      venue: 'Eden Gardens, Kolkata',
      matchDate: '2026-04-11',
      status: 'completed',
      potmPlayerId: 'demo-p-19',
      notes: 'All-round masterclass by Sunil Narine under lights.',
      createdAt: now - 86400000 * 3,
      updatedAt: now - 86400000 * 3,
    },
    {
      id: 'demo-m-4',
      leagueId,
      matchNumber: 4,
      title: 'Match 4 · DC vs CSK',
      teamA: 'DC',
      teamB: 'CSK',
      venue: 'Arun Jaitley Stadium, Delhi',
      matchDate: '2026-04-15',
      status: 'scheduled',
      potmPlayerId: '',
      notes: 'Upcoming weekend fixture.',
      createdAt: now - 86400000,
      updatedAt: now - 86400000,
    },
  ];

  const rawPerfs: Array<{ matchId: string; playerIdx: number; stats: Partial<MatchPerformance> }> = [
    // Match 1: MI vs RCB
    { matchId: 'demo-m-1', playerIdx: 0, stats: { runs: 68, ballsFaced: 46, fours: 7, sixes: 2, isOut: true, catches: 1 } },
    { matchId: 'demo-m-1', playerIdx: 1, stats: { wickets: 4, oversBowled: 4, runsConceded: 21, maidens: 1, isPotm: true } },
    { matchId: 'demo-m-1', playerIdx: 2, stats: { runs: 34, ballsFaced: 21, fours: 3, sixes: 2, wickets: 1, oversBowled: 3, runsConceded: 28, catches: 1 } },
    { matchId: 'demo-m-1', playerIdx: 4, stats: { runs: 54, ballsFaced: 29, fours: 6, sixes: 3, isOut: false, catches: 1 } },
    { matchId: 'demo-m-1', playerIdx: 8, stats: { runs: 28, ballsFaced: 19, fours: 4, sixes: 1, isOut: true } },
    { matchId: 'demo-m-1', playerIdx: 33, stats: { wickets: 2, oversBowled: 4, runsConceded: 24, maidens: 0, catches: 1 } },

    // Match 2: SRH vs GT
    { matchId: 'demo-m-2', playerIdx: 11, stats: { runs: 89, ballsFaced: 42, fours: 10, sixes: 5, isOut: true, catches: 1, isPotm: true } },
    { matchId: 'demo-m-2', playerIdx: 15, stats: { runs: 47, ballsFaced: 24, fours: 5, sixes: 3, isOut: true, wickets: 1, oversBowled: 2, runsConceded: 17 } },
    { matchId: 'demo-m-2', playerIdx: 3, stats: { runs: 18, ballsFaced: 12, fours: 1, sixes: 1, wickets: 3, oversBowled: 4, runsConceded: 22 } },
    { matchId: 'demo-m-2', playerIdx: 9, stats: { runs: 62, ballsFaced: 41, fours: 6, sixes: 1, isOut: true, catches: 1 } },
    { matchId: 'demo-m-2', playerIdx: 5, stats: { runs: 44, ballsFaced: 31, fours: 5, sixes: 1, isOut: true, catches: 2, stumpings: 1 } },
    { matchId: 'demo-m-2', playerIdx: 6, stats: { wickets: 2, oversBowled: 4, runsConceded: 31, runOutsDirect: 1 } },

    // Match 3: KKR vs RR
    { matchId: 'demo-m-3', playerIdx: 19, stats: { runs: 71, ballsFaced: 38, fours: 8, sixes: 4, isOut: true, wickets: 2, oversBowled: 4, runsConceded: 19, isPotm: true } },
    { matchId: 'demo-m-3', playerIdx: 18, stats: { runs: 29, ballsFaced: 13, fours: 2, sixes: 3, isOut: false, wickets: 1, oversBowled: 2, runsConceded: 22 } },
    { matchId: 'demo-m-3', playerIdx: 14, stats: { runs: 36, ballsFaced: 19, fours: 3, sixes: 2, isOut: false, catches: 2 } },
    { matchId: 'demo-m-3', playerIdx: 10, stats: { runs: 58, ballsFaced: 35, fours: 7, sixes: 2, isOut: true } },
    { matchId: 'demo-m-3', playerIdx: 28, stats: { runs: 41, ballsFaced: 28, fours: 4, sixes: 2, isOut: true, catches: 1, stumpings: 1 } },
    { matchId: 'demo-m-3', playerIdx: 37, stats: { wickets: 3, oversBowled: 4, runsConceded: 27 } },
    { matchId: 'demo-m-3', playerIdx: 26, stats: { runs: 0, ballsFaced: 3, isOut: true, catches: 2 } },
    { matchId: 'demo-m-3', playerIdx: 34, stats: { wickets: 2, oversBowled: 4, runsConceded: 25, catches: 1 } },
  ];

  const performances: MatchPerformance[] = rawPerfs.map((entry, idx) => {
    const player = players[entry.playerIdx];
    const perf: MatchPerformance = {
      id: `${entry.matchId}_${player.id}`,
      leagueId,
      matchId: entry.matchId,
      playerId: player.id,
      playerName: player.name,
      teamId: player.soldToTeamId,
      played: true,
      runs: entry.stats.runs ?? 0,
      ballsFaced: entry.stats.ballsFaced ?? 0,
      fours: entry.stats.fours ?? 0,
      sixes: entry.stats.sixes ?? 0,
      isOut: entry.stats.isOut ?? false,
      wickets: entry.stats.wickets ?? 0,
      oversBowled: entry.stats.oversBowled ?? 0,
      runsConceded: entry.stats.runsConceded ?? 0,
      maidens: entry.stats.maidens ?? 0,
      catches: entry.stats.catches ?? 0,
      stumpings: entry.stats.stumpings ?? 0,
      runOutsDirect: entry.stats.runOutsDirect ?? 0,
      runOutsAssist: entry.stats.runOutsAssist ?? 0,
      isPotm: entry.stats.isPotm ?? false,
      basePoints: 0,
      effectivePoints: 0,
      updatedAt: now - 86400000 * (idx % 5),
    };
    const bd = calculatePerformancePoints(perf, league.scoringRules, null);
    perf.basePoints = bd.baseTotal;
    perf.effectivePoints = bd.effectiveTotal;
    return perf;
  });

  const recalc = recalculateAllStandings(teams, players, performances, league.scoringRules);
  teams.forEach((t) => {
    t.totalPoints = recalc.teamPoints[t.id] ?? 0;
  });
  players.forEach((p) => {
    p.totalPoints = recalc.playerPoints[p.id]?.total ?? 0;
    p.matchesPlayed = recalc.playerPoints[p.id]?.matches ?? 0;
  });
  performances.forEach((perf) => {
    const updated = recalc.perfMap[perf.id];
    if (updated) {
      perf.basePoints = updated.basePoints;
      perf.effectivePoints = updated.effectivePoints;
    }
  });

  const bids: Bid[] = [
    { id: 'demo-b-1', leagueId, playerId: 'demo-p-13', teamId: 'demo-t-1', teamName: 'Maidan Mavericks', bidderUid: 'demo-user', amount: 3.0, createdAt: now - 28000 },
    { id: 'demo-b-2', leagueId, playerId: 'demo-p-13', teamId: 'demo-t-4', teamName: 'Pavilion Royals', bidderUid: 'demo-user', amount: 3.5, createdAt: now - 19000 },
    { id: 'demo-b-3', leagueId, playerId: 'demo-p-13', teamId: 'demo-t-3', teamName: 'Gully Strikers', bidderUid: 'demo-user', amount: 4.0, createdAt: now - 11000 },
    { id: 'demo-b-4', leagueId, playerId: 'demo-p-13', teamId: 'demo-t-2', teamName: 'Yorker Syndicate', bidderUid: 'demo-user', amount: 4.5, createdAt: now - 3000 },
  ];

  return { league, teams, players, bids, matches, performances };
}

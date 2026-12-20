import {
  CATEGORY_LETTERS,
  DEFAULT_BLIND_RULES,
  DEFAULT_SCORING_RULES,
  DEFAULT_SET_CONFIG,
  SA20_AUCTION_RULES,
  TEAM_PALETTE,
  type Bid,
  type BlindBundle,
  type League,
  type LeagueMode,
  type Match,
  type MatchPerformance,
  type Player,
  type PlayerCategory,
  type PlayerRole,
  type SetConfig,
  type SetDefinition,
  type Team,
} from '../types/cricket';
import { calculatePerformancePoints, getStealCost, recalculateAllStandings } from '../utils/scoring';

export interface SA20TeamMeta {
  code: string;
  name: string;
  city: string;
  color: string;
}

export const SA20_TEAMS: SA20TeamMeta[] = [
  { code: 'MICT', name: 'MI Cape Town', city: 'Cape Town', color: '#1E3A5F' },
  { code: 'SEC', name: 'Sunrisers Eastern Cape', city: 'Gqeberha', color: '#8B3A2B' },
  { code: 'PR', name: 'Paarl Royals', city: 'Paarl', color: '#5B3A66' },
  { code: 'DSG', name: "Durban's Super Giants", city: 'Durban', color: '#0E5A6D' },
  { code: 'JSK', name: 'Joburg Super Kings', city: 'Johannesburg', color: '#B5842A' },
  { code: 'PC', name: 'Pretoria Capitals', city: 'Centurion', color: '#0F6A46' },
];

export interface SA20PlayerTemplate {
  name: string;
  country: string;
  isOverseas: boolean;
  role: PlayerRole;
  realTeam: string;
  basePrice: number;
  category: PlayerCategory;
  phase: 'marquee' | 'open';
  setOrder: number;
  setName: string;
  bundleNumber: number;
  battingStyle: string;
  bowlingStyle: string;
}

/**
 * Exact 58 unique SA20 2025-26 players organized into 29 bundles of 2:
 * - Marquee Phase: 3 sets × 10 players (30 players) = 15 bundles (Bundles 1–15)
 *   - Marquee Set 1 (Bundles 1–5): Category A, min bid 400
 *   - Marquee Set 2 (Bundles 6–10): Category A, min bid 400
 *   - Marquee Set 3 (Bundles 11–15): Category B, min bid 200
 * - Open Phase: 2 sets × 14 players (28 players) = 14 bundles (Bundles 16–29)
 *   - Open Set 1 (Bundles 16–22): Category B, min bid 200
 *   - Open Set 2 (Bundles 23–29): Category C, min bid 50
 */
export const SA20_PLAYER_POOL_58: SA20PlayerTemplate[] = [
  // ── MARQUEE SET 1 (Bundles 1–5, Cat A, Min Bid 400) ────────────────────────
  { name: 'Rashid Khan', country: 'Afghanistan', isOverseas: true, role: 'AR', realTeam: 'MICT', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 1, setName: 'Marquee Set 1', bundleNumber: 1, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak googly' },
  { name: 'Quinton de Kock', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'SEC', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 1, setName: 'Marquee Set 1', bundleNumber: 1, battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },

  { name: 'Heinrich Klaasen', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'DSG', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 1, setName: 'Marquee Set 1', bundleNumber: 2, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Kagiso Rabada', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'MICT', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 1, setName: 'Marquee Set 1', bundleNumber: 2, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast' },

  { name: 'Jos Buttler', country: 'England', isOverseas: true, role: 'WK', realTeam: 'DSG', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 1, setName: 'Marquee Set 1', bundleNumber: 3, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Marco Jansen', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'SEC', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 1, setName: 'Marquee Set 1', bundleNumber: 3, battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast' },

  { name: 'Aiden Markram', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'DSG', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 1, setName: 'Marquee Set 1', bundleNumber: 4, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Trent Boult', country: 'New Zealand', isOverseas: true, role: 'BOWL', realTeam: 'MICT', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 1, setName: 'Marquee Set 1', bundleNumber: 4, battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast-medium' },

  { name: 'Ryan Rickelton', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'MICT', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 1, setName: 'Marquee Set 1', bundleNumber: 5, battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Sunil Narine', country: 'West Indies', isOverseas: true, role: 'AR', realTeam: 'DSG', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 1, setName: 'Marquee Set 1', bundleNumber: 5, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },

  // ── MARQUEE SET 2 (Bundles 6–10, Cat A, Min Bid 400) ───────────────────────
  { name: 'Nicholas Pooran', country: 'West Indies', isOverseas: true, role: 'WK', realTeam: 'MICT', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 2, setName: 'Marquee Set 2', bundleNumber: 6, battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Anrich Nortje', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'SEC', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 2, setName: 'Marquee Set 2', bundleNumber: 6, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },

  { name: 'Tristan Stubbs', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'SEC', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 2, setName: 'Marquee Set 2', bundleNumber: 7, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Noor Ahmad', country: 'Afghanistan', isOverseas: true, role: 'BOWL', realTeam: 'DSG', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 2, setName: 'Marquee Set 2', bundleNumber: 7, battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm wrist-spin' },

  { name: 'David Miller', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'PR', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 2, setName: 'Marquee Set 2', bundleNumber: 8, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Dewald Brevis', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'PC', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 2, setName: 'Marquee Set 2', bundleNumber: 8, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak' },

  { name: 'Faf du Plessis', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'JSK', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 2, setName: 'Marquee Set 2', bundleNumber: 9, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak' },
  { name: 'Andre Russell', country: 'West Indies', isOverseas: true, role: 'AR', realTeam: 'PC', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 2, setName: 'Marquee Set 2', bundleNumber: 9, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },

  { name: 'Joe Root', country: 'England', isOverseas: true, role: 'BAT', realTeam: 'PR', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 2, setName: 'Marquee Set 2', bundleNumber: 10, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Lungi Ngidi', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PC', basePrice: 400, category: 'A', phase: 'marquee', setOrder: 2, setName: 'Marquee Set 2', bundleNumber: 10, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },

  // ── MARQUEE SET 3 (Bundles 11–15, Cat B, Min Bid 200) ──────────────────────
  { name: 'Jonny Bairstow', country: 'England', isOverseas: true, role: 'WK', realTeam: 'SEC', basePrice: 200, category: 'B', phase: 'marquee', setOrder: 3, setName: 'Marquee Set 3', bundleNumber: 11, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Keshav Maharaj', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PC', basePrice: 200, category: 'B', phase: 'marquee', setOrder: 3, setName: 'Marquee Set 3', bundleNumber: 11, battingStyle: 'Right-hand bat', bowlingStyle: 'Slow left-arm orthodox' },

  { name: 'Devon Conway', country: 'New Zealand', isOverseas: true, role: 'WK', realTeam: 'DSG', basePrice: 200, category: 'B', phase: 'marquee', setOrder: 3, setName: 'Marquee Set 3', bundleNumber: 12, battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Mitchell Marsh', country: 'Australia', isOverseas: true, role: 'AR', realTeam: 'SEC', basePrice: 200, category: 'B', phase: 'marquee', setOrder: 3, setName: 'Marquee Set 3', bundleNumber: 12, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },

  { name: 'Rassie van der Dussen', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'MICT', basePrice: 200, category: 'B', phase: 'marquee', setOrder: 3, setName: 'Marquee Set 3', bundleNumber: 13, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak' },
  { name: 'Gerald Coetzee', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'DSG', basePrice: 200, category: 'B', phase: 'marquee', setOrder: 3, setName: 'Marquee Set 3', bundleNumber: 13, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },

  { name: 'Phil Salt', country: 'England', isOverseas: true, role: 'WK', realTeam: 'PC', basePrice: 200, category: 'B', phase: 'marquee', setOrder: 3, setName: 'Marquee Set 3', bundleNumber: 14, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Akeal Hosein', country: 'West Indies', isOverseas: true, role: 'BOWL', realTeam: 'JSK', basePrice: 200, category: 'B', phase: 'marquee', setOrder: 3, setName: 'Marquee Set 3', bundleNumber: 14, battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },

  { name: 'Sikandar Raza', country: 'Zimbabwe', isOverseas: true, role: 'AR', realTeam: 'PR', basePrice: 200, category: 'B', phase: 'marquee', setOrder: 3, setName: 'Marquee Set 3', bundleNumber: 15, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Nandre Burger', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'JSK', basePrice: 200, category: 'B', phase: 'marquee', setOrder: 3, setName: 'Marquee Set 3', bundleNumber: 15, battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast' },

  // ── OPEN SET 1 (Bundles 16–22, Cat B, Min Bid 200) ─────────────────────────
  { name: 'Reeza Hendricks', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'MICT', basePrice: 200, category: 'B', phase: 'open', setOrder: 4, setName: 'Open Set 1', bundleNumber: 16, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Adam Milne', country: 'New Zealand', isOverseas: true, role: 'BOWL', realTeam: 'SEC', basePrice: 200, category: 'B', phase: 'open', setOrder: 4, setName: 'Open Set 1', bundleNumber: 16, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },

  { name: 'George Linde', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'MICT', basePrice: 200, category: 'B', phase: 'open', setOrder: 4, setName: 'Open Set 1', bundleNumber: 17, battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { name: 'Donovan Ferreira', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'JSK', basePrice: 200, category: 'B', phase: 'open', setOrder: 4, setName: 'Open Set 1', bundleNumber: 17, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },

  { name: 'Wiaan Mulder', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'JSK', basePrice: 200, category: 'B', phase: 'open', setOrder: 4, setName: 'Open Set 1', bundleNumber: 18, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast' },
  { name: 'Ottniel Baartman', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PR', basePrice: 200, category: 'B', phase: 'open', setOrder: 4, setName: 'Open Set 1', bundleNumber: 18, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },

  { name: 'Mujeeb Ur Rahman', country: 'Afghanistan', isOverseas: true, role: 'BOWL', realTeam: 'PR', basePrice: 200, category: 'B', phase: 'open', setOrder: 4, setName: 'Open Set 1', bundleNumber: 19, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Shai Hope', country: 'West Indies', isOverseas: true, role: 'WK', realTeam: 'PC', basePrice: 200, category: 'B', phase: 'open', setOrder: 4, setName: 'Open Set 1', bundleNumber: 19, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },

  { name: 'Sherfane Rutherford', country: 'West Indies', isOverseas: true, role: 'BAT', realTeam: 'PC', basePrice: 200, category: 'B', phase: 'open', setOrder: 4, setName: 'Open Set 1', bundleNumber: 20, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Corbin Bosch', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'MICT', basePrice: 200, category: 'B', phase: 'open', setOrder: 4, setName: 'Open Set 1', bundleNumber: 20, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },

  { name: 'Kane Williamson', country: 'New Zealand', isOverseas: true, role: 'BAT', realTeam: 'DSG', basePrice: 200, category: 'B', phase: 'open', setOrder: 4, setName: 'Open Set 1', bundleNumber: 21, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Reece Topley', country: 'England', isOverseas: true, role: 'BOWL', realTeam: 'JSK', basePrice: 200, category: 'B', phase: 'open', setOrder: 4, setName: 'Open Set 1', bundleNumber: 21, battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast-medium' },

  { name: 'Rilee Rossouw', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'JSK', basePrice: 200, category: 'B', phase: 'open', setOrder: 4, setName: 'Open Set 1', bundleNumber: 22, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Azmatullah Omarzai', country: 'Afghanistan', isOverseas: true, role: 'AR', realTeam: 'PR', basePrice: 200, category: 'B', phase: 'open', setOrder: 4, setName: 'Open Set 1', bundleNumber: 22, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },

  // ── OPEN SET 2 (Bundles 23–29, Cat C, Min Bid 50) ──────────────────────────
  { name: 'Matthew Breetzke', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'SEC', basePrice: 50, category: 'C', phase: 'open', setOrder: 5, setName: 'Open Set 2', bundleNumber: 23, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'Kwena Maphaka', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'DSG', basePrice: 50, category: 'C', phase: 'open', setOrder: 5, setName: 'Open Set 2', bundleNumber: 23, battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast' },

  { name: 'Lhuan-dre Pretorius', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'PR', basePrice: 50, category: 'C', phase: 'open', setOrder: 5, setName: 'Open Set 2', bundleNumber: 24, battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Nuwan Thushara', country: 'Sri Lanka', isOverseas: true, role: 'BOWL', realTeam: 'MICT', basePrice: 50, category: 'C', phase: 'open', setOrder: 5, setName: 'Open Set 2', bundleNumber: 24, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },

  { name: 'Bjorn Fortuin', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PR', basePrice: 50, category: 'C', phase: 'open', setOrder: 5, setName: 'Open Set 2', bundleNumber: 25, battingStyle: 'Right-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { name: 'James Vince', country: 'England', isOverseas: true, role: 'BAT', realTeam: 'JSK', basePrice: 50, category: 'C', phase: 'open', setOrder: 5, setName: 'Open Set 2', bundleNumber: 25, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },

  { name: 'Senuran Muthusamy', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'SEC', basePrice: 50, category: 'C', phase: 'open', setOrder: 5, setName: 'Open Set 2', bundleNumber: 26, battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { name: 'Imran Tahir', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'JSK', basePrice: 50, category: 'C', phase: 'open', setOrder: 5, setName: 'Open Set 2', bundleNumber: 26, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak googly' },

  { name: 'Tony de Zorzi', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'DSG', basePrice: 50, category: 'C', phase: 'open', setOrder: 5, setName: 'Open Set 2', bundleNumber: 27, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Lizaad Williams', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PC', basePrice: 50, category: 'C', phase: 'open', setOrder: 5, setName: 'Open Set 2', bundleNumber: 27, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast-medium' },

  { name: 'Jordan Hermann', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'SEC', basePrice: 50, category: 'C', phase: 'open', setOrder: 5, setName: 'Open Set 2', bundleNumber: 28, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'Roston Chase', country: 'West Indies', isOverseas: true, role: 'AR', realTeam: 'PC', basePrice: 50, category: 'C', phase: 'open', setOrder: 5, setName: 'Open Set 2', bundleNumber: 28, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },

  { name: 'Kyle Verreynne', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'PR', basePrice: 50, category: 'C', phase: 'open', setOrder: 5, setName: 'Open Set 2', bundleNumber: 29, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'David Wiese', country: 'Namibia', isOverseas: true, role: 'AR', realTeam: 'DSG', basePrice: 50, category: 'C', phase: 'open', setOrder: 5, setName: 'Open Set 2', bundleNumber: 29, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
];

export interface SA20RosterEntry {
  name: string;
  country: string;
  isOverseas: boolean;
  role: PlayerRole;
  realTeam: string;
  category: PlayerCategory;
  basePrice: number;
  battingStyle: string;
  bowlingStyle: string;
}

/**
 * Full confirmed SA20 Season 4 (2025–26) squads across all 6 franchises (117 players).
 * Includes role (BAT/BOWL/AR/WK), nationality (country + isOverseas), and tier (A/B/C/D).
 */
export const SA20_PLAYER_POOL_FULL: SA20RosterEntry[] = [
  // ── MI Cape Town (MICT) — 19 players ──────────────────────────────────────
  { name: 'Rashid Khan', country: 'Afghanistan', isOverseas: true, role: 'AR', realTeam: 'MICT', category: 'A', basePrice: 400, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak googly' },
  { name: 'Trent Boult', country: 'New Zealand', isOverseas: true, role: 'BOWL', realTeam: 'MICT', category: 'A', basePrice: 400, battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast-medium' },
  { name: 'Nicholas Pooran', country: 'West Indies', isOverseas: true, role: 'WK', realTeam: 'MICT', category: 'A', basePrice: 400, battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Kagiso Rabada', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'MICT', category: 'A', basePrice: 400, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Ryan Rickelton', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'MICT', category: 'A', basePrice: 400, battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Rassie van der Dussen', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'MICT', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak' },
  { name: 'Reeza Hendricks', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'MICT', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'George Linde', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'MICT', category: 'B', basePrice: 200, battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { name: 'Corbin Bosch', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'MICT', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Dwaine Pretorius', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'MICT', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast' },
  { name: 'Karim Janat', country: 'Afghanistan', isOverseas: true, role: 'AR', realTeam: 'MICT', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'Tom Moores', country: 'England', isOverseas: true, role: 'WK', realTeam: 'MICT', category: 'C', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Thomas Kaber', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'MICT', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm wrist-spin' },
  { name: 'Dane Piedt', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'MICT', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Jason Smith', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'MICT', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast' },
  { name: 'Jacques Snyman', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'MICT', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Tiaan van Vuuren', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'MICT', category: 'D', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast-medium' },
  { name: 'Tristan Luus', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'MICT', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Daniel Lategan', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'MICT', category: 'D', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },

  // ── Sunrisers Eastern Cape (SEC) — 17 players ─────────────────────────────
  { name: 'Quinton de Kock', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'SEC', category: 'A', basePrice: 400, battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Marco Jansen', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'SEC', category: 'A', basePrice: 400, battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast' },
  { name: 'Anrich Nortje', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'SEC', category: 'A', basePrice: 400, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Tristan Stubbs', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'SEC', category: 'A', basePrice: 400, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Mitchell Marsh', country: 'Australia', isOverseas: true, role: 'AR', realTeam: 'SEC', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Adam Milne', country: 'New Zealand', isOverseas: true, role: 'BOWL', realTeam: 'SEC', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Matthew Breetzke', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'SEC', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'Jordan Hermann', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'SEC', category: 'C', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'Senuran Muthusamy', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'SEC', category: 'C', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { name: 'Lutho Sipamla', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'SEC', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Rishad Hossain', country: 'Bangladesh', isOverseas: true, role: 'BOWL', realTeam: 'SEC', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak googly' },
  { name: 'Lewis Gregory', country: 'England', isOverseas: true, role: 'AR', realTeam: 'SEC', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast' },
  { name: 'Patrick Kruger', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'SEC', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'James Coles', country: 'England', isOverseas: true, role: 'AR', realTeam: 'SEC', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { name: 'Mitchell van Buuren', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'SEC', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak' },
  { name: 'JP King', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'SEC', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'Christopher King', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'SEC', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },

  // ── Paarl Royals (PR) — 21 players ────────────────────────────────────────
  { name: 'David Miller', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'PR', category: 'A', basePrice: 400, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Joe Root', country: 'England', isOverseas: true, role: 'BAT', realTeam: 'PR', category: 'A', basePrice: 400, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Sikandar Raza', country: 'Zimbabwe', isOverseas: true, role: 'AR', realTeam: 'PR', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Ottniel Baartman', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PR', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Mujeeb Ur Rahman', country: 'Afghanistan', isOverseas: true, role: 'BOWL', realTeam: 'PR', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Azmatullah Omarzai', country: 'Afghanistan', isOverseas: true, role: 'AR', realTeam: 'PR', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Lhuan-dre Pretorius', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'PR', category: 'C', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Bjorn Fortuin', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PR', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { name: 'Kyle Verreynne', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'PR', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Rubin Hermann', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'PR', category: 'C', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Gudakesh Motie', country: 'West Indies', isOverseas: true, role: 'BOWL', realTeam: 'PR', category: 'C', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { name: 'Daniel Lawrence', country: 'England', isOverseas: true, role: 'AR', realTeam: 'PR', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Eshan Malinga', country: 'Sri Lanka', isOverseas: true, role: 'BOWL', realTeam: 'PR', category: 'C', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Hardus Viljoen', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PR', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Delano Potgieter', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'PR', category: 'D', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium-fast' },
  { name: 'Okuhle Cele', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PR', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Nqobani Mokoena', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PR', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Keegan Lion-Cachet', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'PR', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Thomas Rew', country: 'England', isOverseas: true, role: 'WK', realTeam: 'PR', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Asa Tribe', country: 'Jersey', isOverseas: true, role: 'BAT', realTeam: 'PR', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Vishen Halamange', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'PR', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak' },

  // ── Durban's Super Giants (DSG) — 20 players ──────────────────────────────
  { name: 'Heinrich Klaasen', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'DSG', category: 'A', basePrice: 400, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Jos Buttler', country: 'England', isOverseas: true, role: 'WK', realTeam: 'DSG', category: 'A', basePrice: 400, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Aiden Markram', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'DSG', category: 'A', basePrice: 400, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Sunil Narine', country: 'West Indies', isOverseas: true, role: 'AR', realTeam: 'DSG', category: 'A', basePrice: 400, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Noor Ahmad', country: 'Afghanistan', isOverseas: true, role: 'BOWL', realTeam: 'DSG', category: 'A', basePrice: 400, battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm wrist-spin' },
  { name: 'Devon Conway', country: 'New Zealand', isOverseas: true, role: 'WK', realTeam: 'DSG', category: 'B', basePrice: 200, battingStyle: 'Left-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Gerald Coetzee', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'DSG', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Kane Williamson', country: 'New Zealand', isOverseas: true, role: 'BAT', realTeam: 'DSG', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Liam Livingstone', country: 'England', isOverseas: true, role: 'AR', realTeam: 'DSG', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak / Offbreak' },
  { name: 'Kwena Maphaka', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'DSG', category: 'C', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast' },
  { name: 'Tony de Zorzi', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'DSG', category: 'C', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'David Wiese', country: 'Namibia', isOverseas: true, role: 'AR', realTeam: 'DSG', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'David Bedingham', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'DSG', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'Daryn Dupavillon', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'DSG', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Eathan Bosch', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'DSG', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Marques Ackerman', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'DSG', category: 'D', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Dayyaan Galiem', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'DSG', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast' },
  { name: 'Evan Jones', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'DSG', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast' },
  { name: 'Andile Simelane', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'DSG', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Gysbert Wege', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'DSG', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },

  // ── Joburg Super Kings (JSK) — 22 players ─────────────────────────────────
  { name: 'Faf du Plessis', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'JSK', category: 'A', basePrice: 400, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak' },
  { name: 'Akeal Hosein', country: 'West Indies', isOverseas: true, role: 'BOWL', realTeam: 'JSK', category: 'B', basePrice: 200, battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { name: 'Nandre Burger', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'JSK', category: 'B', basePrice: 200, battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast' },
  { name: 'Donovan Ferreira', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'JSK', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Wiaan Mulder', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'JSK', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast' },
  { name: 'Reece Topley', country: 'England', isOverseas: true, role: 'BOWL', realTeam: 'JSK', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast-medium' },
  { name: 'Rilee Rossouw', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'JSK', category: 'B', basePrice: 200, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'James Vince', country: 'England', isOverseas: true, role: 'BAT', realTeam: 'JSK', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'Imran Tahir', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'JSK', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak googly' },
  { name: 'Richard Gleeson', country: 'England', isOverseas: true, role: 'BOWL', realTeam: 'JSK', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Leus du Plooy', country: 'Hungary', isOverseas: true, role: 'BAT', realTeam: 'JSK', category: 'C', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { name: 'Daniel Worrall', country: 'England', isOverseas: true, role: 'BOWL', realTeam: 'JSK', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Duan Jansen', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'JSK', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast-medium' },
  { name: 'Prenelan Subrayen', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'JSK', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Rivaldo Moonsamy', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'JSK', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Dian Forrester', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'JSK', category: 'D', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'Shubham Ranjane', country: 'USA', isOverseas: true, role: 'AR', realTeam: 'JSK', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'Janco Smit', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'JSK', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast' },
  { name: 'Steve Stolk', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'JSK', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Neil Timmers', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'JSK', category: 'D', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm orthodox' },
  { name: 'Matthew de Villiers', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'JSK', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
  { name: 'Jarren Bacher', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'JSK', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },

  // ── Pretoria Capitals (PC) — 18 players ───────────────────────────────────
  { name: 'Dewald Brevis', country: 'South Africa', isOverseas: false, role: 'BAT', realTeam: 'PC', category: 'A', basePrice: 400, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak' },
  { name: 'Lungi Ngidi', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PC', category: 'A', basePrice: 400, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Keshav Maharaj', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PC', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { name: 'Phil Salt', country: 'England', isOverseas: true, role: 'WK', realTeam: 'PC', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Shai Hope', country: 'West Indies', isOverseas: true, role: 'WK', realTeam: 'PC', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Sherfane Rutherford', country: 'West Indies', isOverseas: true, role: 'BAT', realTeam: 'PC', category: 'B', basePrice: 200, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Will Jacks', country: 'England', isOverseas: true, role: 'AR', realTeam: 'PC', category: 'B', basePrice: 200, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Lizaad Williams', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PC', category: 'C', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast-medium' },
  { name: 'Roston Chase', country: 'West Indies', isOverseas: true, role: 'AR', realTeam: 'PC', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Tymal Mills', country: 'England', isOverseas: true, role: 'BOWL', realTeam: 'PC', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast' },
  { name: 'Jordan Cox', country: 'England', isOverseas: true, role: 'WK', realTeam: 'PC', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Will Smeed', country: 'England', isOverseas: true, role: 'BAT', realTeam: 'PC', category: 'C', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak' },
  { name: 'Connor Esterhuizen', country: 'South Africa', isOverseas: false, role: 'WK', realTeam: 'PC', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Wicket-keeper' },
  { name: 'Bryce Parsons', country: 'South Africa', isOverseas: false, role: 'AR', realTeam: 'PC', category: 'D', basePrice: 50, battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox' },
  { name: 'Gideon Peters', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PC', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  { name: 'Codi Yusuf', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PC', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast' },
  { name: 'Junaid Dawood', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PC', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak' },
  { name: 'Bayanda Majola', country: 'South Africa', isOverseas: false, role: 'BOWL', realTeam: 'PC', category: 'D', basePrice: 50, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
];

export function buildAutoRecommendedSets(
  totalPlayers: number,
  config: Omit<SetConfig, 'sets'>
): SetDefinition[] {
  const safeTotal = Math.max(4, totalPlayers);
  const safeSetSize = Math.max(2, Math.min(safeTotal, config.setSize || 10));
  const safeCats = Math.max(2, Math.min(5, config.categoryCount || 3));
  const letters = CATEGORY_LETTERS.slice(0, safeCats);

  const rawSets: SetDefinition[] = [];
  if (config.groupingStrategy === 'role') {
    const roles: Array<{ code: PlayerRole; label: string }> = [
      { code: 'BAT', label: 'Batters' },
      { code: 'WK', label: 'Wicket-Keepers' },
      { code: 'AR', label: 'All-Rounders' },
      { code: 'BOWL', label: 'Bowlers' },
    ];
    const perRole = Math.max(2, Math.floor(safeTotal / roles.length));
    roles.forEach((r, idx) => {
      const cat = letters[Math.min(idx, letters.length - 1)];
      rawSets.push({
        id: `set_${idx + 1}`,
        name: `${r.label} Set`,
        setOrder: idx + 1,
        category: cat,
        type: 'predefined',
        playerCount: idx === roles.length - 1 ? safeTotal - perRole * (roles.length - 1) : perRole,
        description: `All ${r.label.toLowerCase()} grouped together (${r.code})`,
      });
    });
  } else if (config.groupingStrategy === 'marquee') {
    const marqueeCount = Math.min(safeTotal, Math.max(safeSetSize, Math.round(safeTotal * 0.35)));
    const marqueeSetCount = Math.max(1, Math.ceil(marqueeCount / safeSetSize));
    const remTotal = Math.max(0, safeTotal - marqueeCount);
    const nonMarqueeSetCount = remTotal > 0 ? Math.max(1, Math.ceil(remTotal / safeSetSize)) : 0;

    let order = 1;
    let remainingMarquee = marqueeCount;
    for (let i = 0; i < marqueeSetCount; i += 1) {
      const count = i === marqueeSetCount - 1 ? remainingMarquee : Math.min(safeSetSize, remainingMarquee);
      remainingMarquee -= count;
      rawSets.push({
        id: `set_${order}`,
        name: `Marquee Set ${i + 1}`,
        setOrder: order,
        category: 'A',
        type: 'predefined',
        playerCount: count,
        description: `Top-tier marquee stars (Cat A)`,
      });
      order += 1;
    }

    let remainingNon = remTotal;
    for (let i = 0; i < nonMarqueeSetCount; i += 1) {
      const count = i === nonMarqueeSetCount - 1 ? remainingNon : Math.min(safeSetSize, remainingNon);
      remainingNon -= count;
      const catIdx = Math.min(letters.length - 1, 1 + Math.floor((i / Math.max(1, nonMarqueeSetCount)) * (letters.length - 1)));
      rawSets.push({
        id: `set_${order}`,
        name: `Non-Marquee Set ${i + 1}`,
        setOrder: order,
        category: letters[catIdx],
        type: config.allocationMode === 'hybrid' ? 'random' : 'predefined',
        playerCount: count,
        description:
          config.allocationMode === 'hybrid'
            ? `Random draw from remaining pool (Cat ${letters[catIdx]})`
            : `Core & squad depth players (Cat ${letters[catIdx]})`,
      });
      order += 1;
    }
  } else {
    // Quality breakdown (A, B, C, D...)
    const setCount = Math.max(1, Math.ceil(safeTotal / safeSetSize));
    let remaining = safeTotal;
    for (let i = 0; i < setCount; i += 1) {
      const count = i === setCount - 1 ? remaining : Math.min(safeSetSize, remaining);
      remaining -= count;
      const catIdx = Math.min(letters.length - 1, Math.floor((i / setCount) * letters.length));
      const cat = letters[catIdx];
      rawSets.push({
        id: `set_${i + 1}`,
        name: `Category ${cat} · Set ${i + 1}`,
        setOrder: i + 1,
        category: cat,
        type: 'predefined',
        playerCount: count,
        description: `Tier ${cat} player pool`,
      });
    }
  }

  // Apply hybrid predefined vs random split
  if (config.allocationMode === 'hybrid') {
    const keepPre = Math.max(1, Math.min(rawSets.length - 1, config.predefinedSetCount || 1));
    return rawSets.map((s, idx) =>
      idx < keepPre
        ? { ...s, type: 'predefined' }
        : {
            ...s,
            type: 'random',
            name: s.name.includes('Random') ? s.name : `Random Set ${idx - keepPre + 1} (${s.category})`,
            description: `Randomly drawn from remaining pool (Cat ${s.category})`,
          }
    );
  }

  return rawSets.map((s) => ({ ...s, type: 'predefined' }));
}

export function assignPlayersToSets<
  T extends {
    name: string;
    role: PlayerRole;
    category: PlayerCategory;
    basePrice: number;
  }
>(
  entries: T[],
  setConfig: SetConfig
): Array<T & { setOrder: number; setName: string; bundleNumber: number }> {
  const activeSets =
    setConfig.sets && setConfig.sets.length > 0
      ? setConfig.sets
      : buildAutoRecommendedSets(entries.length, setConfig);

  const catRank: Record<PlayerCategory, number> = { A: 1, B: 2, C: 3, D: 4, E: 5 };
  const roleOrder: Record<PlayerRole, number> = { BAT: 1, WK: 2, AR: 3, BOWL: 4 };

  const ordered = [...entries].sort((a, b) => {
    if (setConfig.groupingStrategy === 'role') {
      const rDiff = roleOrder[a.role] - roleOrder[b.role];
      if (rDiff !== 0) return rDiff;
    }
    const cDiff = catRank[a.category] - catRank[b.category];
    if (cDiff !== 0) return cDiff;
    return b.basePrice - a.basePrice;
  });

  // Separate predefined vs random sets
  const predefinedSets = activeSets.filter((s) => s.type === 'predefined');
  const randomSets = activeSets.filter((s) => s.type === 'random');

  const assigned: Array<T & { setOrder: number; setName: string; bundleNumber: number }> = [];
  let cursor = 0;

  predefinedSets.forEach((s) => {
    const take = ordered.slice(cursor, cursor + s.playerCount);
    cursor += take.length;
    take.forEach((entry) => {
      const minBid = setConfig.categoryMinBids[s.category] ?? entry.basePrice;
      assigned.push({
        ...entry,
        category: s.category,
        basePrice: minBid,
        setOrder: s.setOrder,
        setName: s.name,
        bundleNumber: 0,
      });
    });
  });

  const remaining = ordered.slice(cursor);
  // Deterministic-feeling shuffle for random sets
  for (let i = remaining.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
  }

  let rCursor = 0;
  randomSets.forEach((s, idx) => {
    const take =
      idx === randomSets.length - 1
        ? remaining.slice(rCursor)
        : remaining.slice(rCursor, rCursor + s.playerCount);
    rCursor += take.length;
    take.forEach((entry) => {
      const minBid = setConfig.categoryMinBids[s.category] ?? entry.basePrice;
      assigned.push({
        ...entry,
        category: s.category,
        basePrice: minBid,
        setOrder: s.setOrder,
        setName: s.name,
        bundleNumber: 0,
      });
    });
  });

  // Safety catch for any unassigned players if counts differed
  if (rCursor < remaining.length && predefinedSets.length > 0 && randomSets.length === 0) {
    const lastSet = predefinedSets[predefinedSets.length - 1];
    remaining.slice(rCursor).forEach((entry) => {
      assigned.push({
        ...entry,
        category: lastSet.category,
        basePrice: setConfig.categoryMinBids[lastSet.category] ?? entry.basePrice,
        setOrder: lastSet.setOrder,
        setName: lastSet.name,
        bundleNumber: 0,
      });
    });
  }

  // Assign bundle numbers in pairs (for blind auction)
  assigned.forEach((item, idx) => {
    item.bundleNumber = Math.floor(idx / 2) + 1;
  });

  return assigned;
}

export interface SA20DemoBundle {
  league: League;
  teams: Team[];
  players: Player[];
  bundles: BlindBundle[];
  bids: Bid[];
  matches: Match[];
  performances: MatchPerformance[];
}

export function buildSA20BundlesFromPlayers(leagueId: string, players: Player[]): BlindBundle[] {
  const byBundle: Record<number, Player[]> = {};
  players.forEach((p) => {
    if (p.bundleNumber > 0) {
      if (!byBundle[p.bundleNumber]) byBundle[p.bundleNumber] = [];
      byBundle[p.bundleNumber].push(p);
    }
  });

  return Object.keys(byBundle)
    .map(Number)
    .sort((a, b) => a - b)
    .filter((num) => byBundle[num].length >= 2)
    .map((num) => {
      const [pA, pB] = byBundle[num];
      const category = pA.category || (num <= 10 ? 'A' : num <= 22 ? 'B' : 'C');
      const minBid = category === 'A' ? 400 : category === 'B' ? 200 : 50;
      const phase: 'marquee' | 'open' = num <= 15 ? 'marquee' : 'open';
      return {
        id: `b_${String(num).padStart(2, '0')}`,
        leagueId,
        bundleNumber: num,
        phase,
        setName: pA.setName || (phase === 'marquee' ? 'Marquee Set' : 'Open Set'),
        category,
        minBid,
        playerAId: pA.id,
        playerBId: pB.id,
        status: 'upcoming',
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
        updatedAt: Date.now(),
      };
    });
}

export function buildSA20DemoBundle(initialMode: LeagueMode = 'blind_auction'): SA20DemoBundle {
  const now = Date.now();
  const leagueId = 'demo-sa20-2026';

  const players: Player[] = SA20_PLAYER_POOL_58.map((tpl, idx) => ({
    id: `sa20-p-${String(idx + 1).padStart(2, '0')}`,
    leagueId,
    name: tpl.name,
    country: tpl.country,
    isOverseas: tpl.isOverseas,
    role: tpl.role,
    realTeam: tpl.realTeam,
    basePrice: tpl.basePrice,
    setOrder: tpl.setOrder,
    setName: tpl.setName,
    auctionStatus: 'available',
    soldPrice: 0,
    soldToTeamId: '',
    coOwnerTeamIds: [],
    category: tpl.category,
    bundleNumber: tpl.bundleNumber,
    draftPickNumber: 0,
    isDroppedPool: false,
    droppedFromTeamId: '',
    battingStyle: tpl.battingStyle,
    bowlingStyle: tpl.bowlingStyle,
    totalPoints: 0,
    matchesPlayed: 0,
    createdAt: now - 86400000 * 7,
    updatedAt: now,
  }));

  const teamSpecs = [
    { id: 'sa20-t-1', name: 'Cape Town Crushers', shortCode: 'CTC', managerName: 'Shubham', color: TEAM_PALETTE[0] },
    { id: 'sa20-t-2', name: 'Jozi Yorkers', shortCode: 'JZY', managerName: 'Rohan', color: TEAM_PALETTE[1] },
    { id: 'sa20-t-3', name: 'Durban Daredevils', shortCode: 'DBD', managerName: 'Ananya', color: TEAM_PALETTE[2] },
    { id: 'sa20-t-4', name: 'Paarl Panthers', shortCode: 'PLP', managerName: 'Kabir', color: TEAM_PALETTE[3] },
  ];

  const teams: Team[] = teamSpecs.map((spec) => ({
    ...spec,
    leagueId,
    ownerId: 'demo-user',
    purseTotal: 10000,
    purseSpent: 0,
    captainPlayerId: '',
    viceCaptainPlayerId: '',
    squadCount: 0,
    overseasCount: 0,
    totalPoints: 0,
    forceDecisionTokens: 2,
    dropsUsed: 0,
    createdAt: now - 86400000 * 7,
    updatedAt: now,
  }));

  const bundles = buildSA20BundlesFromPlayers(leagueId, players);

  // Pre-resolve Bundle 1 (Split) & Bundle 2 (Steal) so user immediately sees Split or Steal in action!
  // Bundle 1: Rashid Khan + Quinton de Kock — Winner CTC (1,200) splits; picks Rashid, QDK goes to JZY (950)
  const b1 = bundles[0];
  b1.status = 'resolved';
  b1.bids = { 'sa20-t-1': 1200, 'sa20-t-2': 950, 'sa20-t-3': 825, 'sa20-t-4': 700 };
  b1.winnerTeamId = 'sa20-t-1';
  b1.winnerBid = 1200;
  b1.runnerUpTeamIds = ['sa20-t-2'];
  b1.runnerUpBid = 950;
  b1.chosenOption = 'B';
  b1.winnerPickedPlayerId = b1.playerAId;
  b1.winnerPaid = 1200;
  b1.runnerUpPaid = 950;
  b1.resolvedAt = now - 3600000 * 2;
  players[0].auctionStatus = 'sold';
  players[0].soldToTeamId = 'sa20-t-1';
  players[0].soldPrice = 1200;
  players[1].auctionStatus = 'sold';
  players[1].soldToTeamId = 'sa20-t-2';
  players[1].soldPrice = 950;
  teams[0].purseSpent += 1200;
  teams[1].purseSpent += 950;

  // Bundle 2: Heinrich Klaasen + Kagiso Rabada — Forced Steal! DBD forces PLP to Keep Both at 1.75x (1,100 -> 1,925)
  const b2 = bundles[1];
  const b2StealCost = getStealCost(1100, 1.75);
  b2.status = 'resolved';
  b2.bids = { 'sa20-t-4': 1100, 'sa20-t-3': 1025, 'sa20-t-1': 900, 'sa20-t-2': 850 };
  b2.winnerTeamId = 'sa20-t-4';
  b2.winnerBid = 1100;
  b2.runnerUpTeamIds = ['sa20-t-3'];
  b2.runnerUpBid = 1025;
  b2.forcedByTeamId = 'sa20-t-3';
  b2.forcedOption = 'A';
  b2.chosenOption = 'A';
  b2.winnerPaid = b2StealCost;
  b2.runnerUpPaid = 0;
  b2.resolvedAt = now - 3600000;
  players[2].auctionStatus = 'sold';
  players[2].soldToTeamId = 'sa20-t-4';
  players[2].soldPrice = b2StealCost;
  players[3].auctionStatus = 'sold';
  players[3].soldToTeamId = 'sa20-t-4';
  players[3].soldPrice = b2StealCost;
  teams[3].purseSpent += b2StealCost;
  teams[2].forceDecisionTokens = 1; // DBD spent 1 Force-Decision token

  // Bundle 3 is LIVE for blind bidding! (Jos Buttler + Marco Jansen, min bid 400)
  // Two managers have already submitted sealed bids (1 confirmed, 1 draft)
  const b3 = bundles[2];
  b3.status = 'bidding';
  b3.bids = { 'sa20-t-2': 1050, 'sa20-t-3': 975 };
  b3.bidConfirmations = { 'sa20-t-2': true, 'sa20-t-3': false };

  // Captains for demo teams
  teams[0].captainPlayerId = players[0].id; // Rashid Khan
  teams[1].captainPlayerId = players[1].id; // Quinton de Kock
  teams[3].captainPlayerId = players[2].id; // Heinrich Klaasen
  teams[3].viceCaptainPlayerId = players[3].id; // Kagiso Rabada

  teams.forEach((t) => {
    const squad = players.filter((p) => p.auctionStatus === 'sold' && p.soldToTeamId === t.id);
    t.squadCount = squad.length;
    t.overseasCount = squad.filter((p) => p.isOverseas).length;
  });

  const league: League = {
    id: leagueId,
    name: 'SA20 Split or Steal Cup',
    code: 'SA20SS',
    ownerId: 'demo-user',
    status: 'auction',
    mode: initialMode,
    tournamentPreset: 'SA20',
    seasonLabel: 'SA20 Season 4 · 2025–26',
    format: 'T20',
    currencyUnit: 'pts',
    auctionRules: { ...SA20_AUCTION_RULES },
    scoringRules: { ...DEFAULT_SCORING_RULES },
    blindRules: {
      ...DEFAULT_BLIND_RULES,
      activeBundleId: b3.id,
    },
    draftState: {
      draftType: 'snake',
      currentPick: 0,
      totalRounds: 10,
      orderTeamIds: teams.map((t) => t.id),
      status: 'active',
    },
    setConfig: {
      ...DEFAULT_SET_CONFIG,
      groupingStrategy: 'marquee',
      allocationMode: 'all_predefined',
      categoryCount: 3,
      setSize: 10,
      predefinedSetCount: 3,
      sets: [
        { id: 's1', name: 'Marquee Set 1', setOrder: 1, category: 'A', type: 'predefined', playerCount: 10, description: 'Cat A · Bundles 1–5' },
        { id: 's2', name: 'Marquee Set 2', setOrder: 2, category: 'A', type: 'predefined', playerCount: 10, description: 'Cat A · Bundles 6–10' },
        { id: 's3', name: 'Marquee Set 3', setOrder: 3, category: 'B', type: 'predefined', playerCount: 10, description: 'Cat B · Bundles 11–15' },
        { id: 's4', name: 'Open Set 1', setOrder: 4, category: 'B', type: 'predefined', playerCount: 14, description: 'Cat B · Bundles 16–22' },
        { id: 's5', name: 'Open Set 2', setOrder: 5, category: 'C', type: 'predefined', playerCount: 14, description: 'Cat C · Bundles 23–29' },
      ],
    },
    activeLotPlayerId: players[4].id,
    activeBidAmount: 0,
    activeBidTeamId: '',
    lotStatus: 'idle',
    lotEndsAt: null,
    lotUpdatedAt: null,
    createdAt: now - 86400000 * 7,
    updatedAt: now,
  };

  const matches: Match[] = [
    {
      id: 'sa20-m-1',
      leagueId,
      matchNumber: 1,
      title: 'Match 1 · MICT vs SEC',
      teamA: 'MICT',
      teamB: 'SEC',
      venue: 'Newlands, Cape Town',
      matchDate: '2026-01-09',
      status: 'completed',
      potmPlayerId: players[0].id,
      notes: 'SA20 opening night at Newlands.',
      createdAt: now - 86400000 * 5,
      updatedAt: now - 86400000 * 5,
    },
    {
      id: 'sa20-m-2',
      leagueId,
      matchNumber: 2,
      title: 'Match 2 · DSG vs PR',
      teamA: 'DSG',
      teamB: 'PR',
      venue: 'Kingsmead, Durban',
      matchDate: '2026-01-11',
      status: 'completed',
      potmPlayerId: players[2].id,
      notes: 'Klaasen hammered a blistering half-century at Kingsmead.',
      createdAt: now - 86400000 * 3,
      updatedAt: now - 86400000 * 3,
    },
    {
      id: 'sa20-m-3',
      leagueId,
      matchNumber: 3,
      title: 'Match 3 · JSK vs PC',
      teamA: 'JSK',
      teamB: 'PC',
      venue: 'The Wanderers, Johannesburg',
      matchDate: '2026-01-14',
      status: 'scheduled',
      potmPlayerId: '',
      notes: 'High-altitude Highveld derby.',
      createdAt: now - 86400000,
      updatedAt: now - 86400000,
    },
    {
      id: 'sa20-m-4',
      leagueId,
      matchNumber: 4,
      title: 'Match 4 · SEC vs DSG',
      teamA: 'SEC',
      teamB: 'DSG',
      venue: "St George's Park, Gqeberha",
      matchDate: '2026-01-16',
      status: 'scheduled',
      potmPlayerId: '',
      notes: 'Defending champions host Durban.',
      createdAt: now - 86400000,
      updatedAt: now - 86400000,
    },
  ];

  const rawPerfs: Array<{ matchId: string; playerIdx: number; stats: Partial<MatchPerformance> }> = [
    { matchId: 'sa20-m-1', playerIdx: 0, stats: { runs: 28, ballsFaced: 14, fours: 2, sixes: 2, wickets: 3, oversBowled: 4, runsConceded: 20, isPotm: true } },
    { matchId: 'sa20-m-1', playerIdx: 1, stats: { runs: 64, ballsFaced: 42, fours: 7, sixes: 2, isOut: true, catches: 1, stumpings: 1 } },
    { matchId: 'sa20-m-1', playerIdx: 3, stats: { wickets: 2, oversBowled: 4, runsConceded: 23, catches: 1 } },
    { matchId: 'sa20-m-2', playerIdx: 2, stats: { runs: 76, ballsFaced: 39, fours: 6, sixes: 5, isOut: false, catches: 2, isPotm: true } },
  ];

  const performances: MatchPerformance[] = rawPerfs.map((entry) => {
    const p = players[entry.playerIdx];
    const perf: MatchPerformance = {
      id: `${entry.matchId}_${p.id}`,
      leagueId,
      matchId: entry.matchId,
      playerId: p.id,
      playerName: p.name,
      teamId: p.soldToTeamId,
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
      updatedAt: now,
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
  performances.forEach((pf) => {
    const next = recalc.perfMap[pf.id];
    if (next) {
      pf.basePoints = next.basePoints;
      pf.effectivePoints = next.effectivePoints;
    }
  });

  return { league, teams, players, bundles, bids: [], matches, performances };
}

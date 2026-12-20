import React, { useState } from 'react';
import { ArrowRight, Plus, KeyRound, Play, Trophy, Trash2, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { UserLeagueRef } from '../types/cricket';

interface LandingViewProps {
  user: User | null;
  authReady: boolean;
  leagues: UserLeagueRef[];
  loadingLeagues: boolean;
  onSignIn: () => void;
  onOpenCreate: () => void;
  onOpenCreateSA20Full: () => void;
  onBrowseSA20Roster: () => void;
  onOpenLeague: (leagueId: string) => void;
  onDeleteLeague?: (lg: UserLeagueRef) => Promise<void>;
  onJoinByCode: (code: string) => Promise<void>;
  onStartDemo: () => void;
  onStartSA20Demo: () => void;
}

const HERO_IMG = '/src/assets/images/hero_cricket_stadium_1797779274427.jpg';
const GAVEL_IMG = '/src/assets/images/auction_gavel_desk_1797779275101.jpg';
const PITCH_IMG = '/src/assets/images/cricket_pitch_aerial_1797779273376.jpg';
const TROPHY_IMG = '/src/assets/images/trophy_pavilion_cup_1797779276316.jpg';

const STATUS_LABEL: Record<string, string> = {
  setup: 'Setup',
  auction: 'Live Room',
  tournament: 'Tournament Active',
  completed: 'Completed',
};

export const LandingView: React.FC<LandingViewProps> = ({
  user,
  authReady,
  leagues,
  loadingLeagues,
  onSignIn,
  onOpenCreate,
  onOpenCreateSA20Full,
  onBrowseSA20Roster,
  onOpenLeague,
  onDeleteLeague,
  onJoinByCode,
  onStartDemo,
  onStartSA20Demo,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);
  const [confirmDeleteLeague, setConfirmDeleteLeague] = useState<UserLeagueRef | null>(null);
  const [deletingLeague, setDeletingLeague] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const handleConfirmDelete = async () => {
    if (!confirmDeleteLeague || !onDeleteLeague) return;
    setDeletingLeague(true);
    setDeleteError('');
    try {
      await onDeleteLeague(confirmDeleteLeague);
      setConfirmDeleteLeague(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not delete league.');
    } finally {
      setDeletingLeague(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError('');
    if (!joinCode.trim()) return;
    setJoining(true);
    try {
      await onJoinByCode(joinCode);
      setJoinCode('');
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Unable to join league.');
    } finally {
      setJoining(false);
    }
  };

  if (user) {
    return (
      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* League Hub Header */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 bg-white border border-[#DFE4DE] rounded-xl p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#0F6A46] mb-2">
                {user.displayName || 'League Commissioner'} · Auction · Draft · Blind Auction
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#111A16] leading-[1.05] tracking-tight mb-4">
                Your Fantasy Cricket Leagues
              </h1>
              <p className="text-sm sm:text-base text-[#4D5953] max-w-xl leading-relaxed">
                Launch an SA20 Split or Steal 2-player bundle blind auction, an open ascending auction, or a snake/linear draft—then track tournament points and team standings all season.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenCreateSA20Full}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Start with SA20 Roster (117)
              </button>
              <button
                type="button"
                onClick={onOpenCreate}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#111A16] hover:bg-[#24342C] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Custom League
              </button>
              <button
                type="button"
                onClick={onBrowseSA20Roster}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0F6A46] bg-[#F0F4F1] border border-[#C9DBD0] hover:bg-[#E1EAE4] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                View 6 SA20 Squads
              </button>
              <button
                type="button"
                onClick={onStartSA20Demo}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#111A16] bg-[#EBF0EC] hover:bg-[#DFE4DE] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                SA20 Demo
              </button>
              <button
                type="button"
                onClick={onStartDemo}
                className="inline-flex items-center gap-2 px-3 py-2.5 text-xs font-medium text-[#4D5953] hover:text-[#111A16] underline underline-offset-2 whitespace-nowrap cursor-pointer"
              >
                T20 Demo
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#111A16] text-white rounded-xl p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs text-[#A3B3AC] mb-2">Join With Code</p>
              <h2 className="font-display text-3xl font-bold leading-tight mb-3">
                Enter a friend’s league room
              </h2>
              <p className="text-sm text-[#C8D2CD] leading-relaxed">
                Ask the league commissioner for the 6-character invite code shown in their auction header or rules tab.
              </p>
            </div>

            <form onSubmit={handleJoin} className="mt-6 space-y-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <KeyRound className="w-4 h-4 text-[#8DA097] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    maxLength={8}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="e.g. PAV26X"
                    className="w-full pl-9 pr-3 py-2.5 text-sm font-mono tracking-wider uppercase bg-white/10 border border-white/20 rounded-lg text-white placeholder:text-white/40 focus:outline-none focus:border-[#4CC292]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={joining || !joinCode.trim()}
                  className="px-4 py-2.5 text-sm font-medium bg-[#0F6A46] hover:bg-[#138055] text-white rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  {joining ? 'Joining...' : 'Join'}
                </button>
              </div>
              {joinError && <p className="text-xs text-[#F2A29B]">{joinError}</p>}
            </form>
          </div>
        </section>

        {/* Saved Leagues List */}
        <section>
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="font-display text-2xl font-bold text-[#111A16]">
              Active & Past Leagues
            </h2>
            <span className="text-xs text-[#6E7B74] font-mono tabular-nums">
              {leagues.length} {leagues.length === 1 ? 'league' : 'leagues'}
            </span>
          </div>

          {loadingLeagues ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-36 bg-white border border-[#DFE4DE] rounded-xl p-6 animate-pulse"
                />
              ))}
            </div>
          ) : leagues.length === 0 ? (
            <div className="bg-white border border-[#DFE4DE] rounded-xl p-10 text-center">
              <Trophy className="w-8 h-8 text-[#6E7B74] mx-auto mb-3" />
              <h3 className="text-base font-semibold text-[#111A16] mb-1">
                No leagues yet
              </h3>
              <p className="text-sm text-[#4D5953] max-w-md mx-auto mb-5">
                Create your first fantasy cricket league for SA20 or T20 Classic, or preview the interactive SA20 Split or Steal blind auction.
              </p>
              <button
                type="button"
                onClick={onOpenCreate}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Create First League
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {leagues.map((lg) => (
                <div
                  key={lg.leagueId}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenLeague(lg.leagueId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenLeague(lg.leagueId);
                    }
                  }}
                  className="text-left bg-white border border-[#DFE4DE] hover:border-[#0F6A46] rounded-xl p-6 transition-colors group cursor-pointer flex flex-col justify-between min-h-[156px] relative"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 text-xs text-[#6E7B74]">
                        <span>{STATUS_LABEL[lg.status] || lg.status}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{lg.role}</span>
                      </div>
                      {lg.role === 'commissioner' && onDeleteLeague && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteError('');
                            setConfirmDeleteLeague(lg);
                          }}
                          className="p-1.5 text-[#6E7B74] hover:text-[#B43E32] hover:bg-[#B43E32]/10 rounded-md transition-colors cursor-pointer"
                          aria-label={`Delete league ${lg.name}`}
                          title="Delete league"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <h3 className="font-display text-2xl font-bold text-[#111A16] group-hover:text-[#0F6A46] transition-colors truncate">
                      {lg.name}
                    </h3>
                    <p className="text-xs text-[#4D5953] mt-1">{lg.seasonLabel}</p>
                  </div>

                  <div className="flex items-center justify-between pt-4 mt-4 border-t border-[#EBF0EC]">
                    <span className="text-xs font-mono text-[#4D5953]">
                      Code: <strong className="text-[#111A16]">{lg.code}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0F6A46]">
                      Open
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {confirmDeleteLeague && (
          <div className="fixed inset-0 z-50 bg-[#111A16]/55 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="bg-white border border-[#DFE4DE] rounded-xl w-full max-w-md p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-2xl font-bold text-[#111A16]">
                    Delete League?
                  </h3>
                  <p className="text-xs text-[#4D5953] mt-1 leading-relaxed">
                    This permanently deletes <strong>{confirmDeleteLeague.name}</strong> ({confirmDeleteLeague.code}) along with all teams, players, bids, bundles, matches, and scores. This cannot be undone.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={deletingLeague}
                  onClick={() => setConfirmDeleteLeague(null)}
                  className="p-1.5 text-[#6E7B74] hover:text-[#111A16] rounded-md cursor-pointer"
                  aria-label="Close delete dialog"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {deleteError && (
                <div className="p-2.5 bg-[#B43E32]/8 border border-[#B43E32]/25 rounded-lg text-xs text-[#B43E32]">
                  {deleteError}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={deletingLeague}
                  onClick={() => setConfirmDeleteLeague(null)}
                  className="px-4 py-2 text-xs font-medium text-[#4D5953] hover:text-[#111A16] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingLeague}
                  onClick={() => void handleConfirmDelete()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#B43E32] hover:bg-[#963228] rounded-lg disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {deletingLeague ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    );
  }

  // Signed-out editorial landing view
  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-16">
      {/* Split Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-5 flex flex-col justify-between py-2">
          <div>
            <p className="text-xs font-medium text-[#0F6A46] mb-3">
              SA20 Ready · Auction, Draft & Split-or-Steal Blind Auction
            </p>
            <h1 className="font-display text-5xl sm:text-6xl font-bold text-[#111A16] leading-[0.98] tracking-tight mb-5">
              Run your cricket auction by your own rules.
            </h1>
            <p className="text-base text-[#4D5953] leading-relaxed max-w-md mb-8">
              Play live Open Auction, Snake/Linear Draft, or the SA20 2-Player Bundle Blind Auction with Force-Decision tokens, 1.75× steals, tie-breakers, and dropped-player pools—synced straight to your tournament leaderboard.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStartSA20Demo}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Try SA20 Split or Steal
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={!authReady}
                onClick={onSignIn}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#111A16] bg-[#EBF0EC] hover:bg-[#DFE4DE] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                Sign in with Google
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onBrowseSA20Roster}
                className="text-xs font-semibold text-[#0F6A46] hover:underline underline-offset-2 cursor-pointer"
              >
                Browse Full SA20 Squads (117 Players)
              </button>
              <button
                type="button"
                onClick={onStartDemo}
                className="text-xs font-medium text-[#4D5953] hover:text-[#0F6A46] underline underline-offset-2 cursor-pointer"
              >
                Or preview Classic T20 Open Auction
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-8 mt-8 border-t border-[#DFE4DE]">
            <div>
              <div className="font-mono text-xl font-semibold text-[#111A16] tabular-nums">3 Modes</div>
              <div className="text-xs text-[#4D5953] mt-0.5">Auction, Draft & Blind</div>
            </div>
            <div>
              <div className="font-mono text-xl font-semibold text-[#111A16] tabular-nums">117 / 6</div>
              <div className="text-xs text-[#4D5953] mt-0.5">SA20 players &amp; squads</div>
            </div>
            <div>
              <div className="font-mono text-xl font-semibold text-[#111A16] tabular-nums">10,000</div>
              <div className="text-xs text-[#4D5953] mt-0.5">Manager starting purse</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 relative rounded-xl overflow-hidden bg-[#111A16] min-h-[340px] lg:min-h-[460px]">
          <img
            src={HERO_IMG}
            alt="Twilight floodlit cricket stadium seen from the pavilion balcony"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111A16]/85 via-[#111A16]/25 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 text-white">
            <p className="text-xs text-[#C8D2CD] mb-1">SA20 Season 4 · Split or Steal Edition</p>
            <p className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              29 two-player bundles, Force-Decision tokens, and live tournament scoring.
            </p>
          </div>
        </div>
      </section>

      {/* Three-Stage Workflow */}
      <section id="workflow" className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <article id="auction-rules" className="bg-white border border-[#DFE4DE] rounded-xl overflow-hidden flex flex-col">
          <div className="aspect-[4/3] bg-[#EBF0EC] overflow-hidden">
            <img
              src={GAVEL_IMG}
              alt="Dark walnut auction gavel beside a red leather cricket ball"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 flex-1">
            <p className="text-xs text-[#6E7B74] mb-1.5">01 · Define Auction Rules</p>
            <h2 className="font-display text-2xl font-bold text-[#111A16] mb-2">
              Enforce purses & squad caps
            </h2>
            <p className="text-sm text-[#4D5953] leading-relaxed">
              Configure team budget, minimum and maximum squad size, overseas player limits, role quotas, real-team caps, and tiered bid increments.
            </p>
          </div>
        </article>

        <article className="bg-white border border-[#DFE4DE] rounded-xl overflow-hidden flex flex-col">
          <div className="aspect-[4/3] bg-[#EBF0EC] overflow-hidden">
            <img
              src={PITCH_IMG}
              alt="Overhead view of manicured cricket turf pitch strip"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 flex-1">
            <p className="text-xs text-[#6E7B74] mb-1.5">02 · Run the Live Room</p>
            <h2 className="font-display text-2xl font-bold text-[#111A16] mb-2">
              Bid with automatic validation
            </h2>
            <p className="text-sm text-[#4D5953] leading-relaxed">
              Place bids live with countdown timers, immutable bid history, unsold player re-auctions, and instant checks that block illegal over-bids.
            </p>
          </div>
        </article>

        <article id="scoring-engine" className="bg-white border border-[#DFE4DE] rounded-xl overflow-hidden flex flex-col">
          <div className="aspect-[4/3] bg-[#EBF0EC] overflow-hidden">
            <img
              src={TROPHY_IMG}
              alt="Brushed brass cricket championship trophy in pavilion lounge"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 flex-1">
            <p className="text-xs text-[#6E7B74] mb-1.5">03 · Track Tournament Points</p>
            <h2 className="font-display text-2xl font-bold text-[#111A16] mb-2">
              Live standings & team breakdowns
            </h2>
            <p className="text-sm text-[#4D5953] leading-relaxed">
              Enter match scorecards once and watch every team’s leaderboard, captain multipliers, points-per-cost ROI, and player contributions update automatically.
            </p>
          </div>
        </article>
      </section>
    </main>
  );
};

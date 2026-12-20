import React from 'react';
import { LogOut, LogIn, ArrowLeftRight } from 'lucide-react';
import type { User } from 'firebase/auth';
import { MODE_SHORT_LABELS, type LeagueMode } from '../types/cricket';

export type ActiveTab = 'leaderboard' | 'auction' | 'teams' | 'matches' | 'rules';

interface HeaderProps {
  user: User | null;
  activeTab: ActiveTab;
  hasActiveLeague: boolean;
  isDemoMode: boolean;
  leagueMode?: LeagueMode;
  onSelectTab: (tab: ActiveTab) => void;
  onBackToLeagues: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  activeTab,
  hasActiveLeague,
  isDemoMode,
  leagueMode = 'auction',
  onSelectTab,
  onBackToLeagues,
  onSignIn,
  onSignOut,
}) => {
  const leagueNav: Array<{ id: ActiveTab; label: string }> = [
    { id: 'leaderboard', label: 'Leaderboard' },
    { id: 'auction', label: MODE_SHORT_LABELS[leagueMode] || 'Auction' },
    { id: 'teams', label: 'Teams' },
    { id: 'matches', label: 'Matches' },
    { id: 'rules', label: 'Rules' },
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#DFE4DE]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={onBackToLeagues}
          className="font-display text-2xl font-bold tracking-tight text-[#111A16] hover:text-[#0F6A46] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          CreaseBid
        </button>

        {/* Zone 2: 4–5 concise single-line text nav links */}
        {hasActiveLeague ? (
          <nav className="hidden md:flex items-center gap-6">
            {leagueNav.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#0F6A46]' : 'text-[#4D5953] hover:text-[#111A16]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0F6A46]" />
                  )}
                </button>
              );
            })}
          </nav>
        ) : (
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4D5953]">
            <a href="#workflow" className="hover:text-[#111A16] transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#auction-rules" className="hover:text-[#111A16] transition-colors whitespace-nowrap shrink-0">
              Rules
            </a>
            <a href="#scoring-engine" className="hover:text-[#111A16] transition-colors whitespace-nowrap shrink-0">
              Scoring
            </a>
          </nav>
        )}

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {hasActiveLeague && !isDemoMode && user ? (
            <button
              type="button"
              onClick={onBackToLeagues}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#111A16] bg-[#EBF0EC] hover:bg-[#DFE4DE] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Leagues
            </button>
          ) : isDemoMode ? (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
          ) : user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#111A16] bg-[#EBF0EC] hover:bg-[#DFE4DE] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile nav bar only when inside a league */}
      {hasActiveLeague && (
        <div className="md:hidden border-t border-[#DFE4DE] bg-white overflow-x-auto">
          <div className="flex items-center px-3 gap-1">
            {leagueNav.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`px-3 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'border-[#0F6A46] text-[#0F6A46]'
                      : 'border-transparent text-[#4D5953]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
};

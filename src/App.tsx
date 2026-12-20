import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { buildDemoLeagueBundle, STARTER_PLAYER_POOL, type PlayerTemplate } from './data/playerCatalog';
import { buildSA20DemoBundle, SA20_PLAYER_POOL_58 } from './data/sa20Catalog';
import {
  activateBlindBundle,
  addPlayer,
  addTeam,
  bringSinglePlayerBackToPool,
  commitBlindBundleResolution,
  createLeague,
  createMatch,
  deleteLeagueCascade,
  deleteMatch,
  deletePlayer,
  deleteTeam,
  dropPlayerToBlindPool,
  ensureUserProfile,
  fetchAllLeaguePerformances,
  finalizeLotSale,
  importSA20PlayersAndBundles,
  importStarterPlayers,
  joinLeagueByCode,
  makeDraftPick,
  mapBidDoc,
  mapBlindBundleDoc,
  mapLeagueDoc,
  mapMatchDoc,
  mapPlayerDoc,
  mapTeamDoc,
  mapUserLeagueRef,
  markLotUnsold,
  placeAuctionBid,
  reAuctionUnsoldPlayers,
  recomputeLeagueStandings,
  releasePlayerFromTeam,
  reorganizeBlindBundleSets,
  saveMatchPerformancesAndRecompute,
  startAuctionLot,
  switchLeagueMode,
  undoBlindBundleResolution,
  undoDraftPick,
  undoLotSale,
  undoLotUnsold,
  updateBlindBundleDoc,
  updateDraftConfig,
  updateLeagueRulesAndMeta,
  updateTeamLeadership,
} from './services/leagueService';
import {
  DEFAULT_BLIND_RULES,
  MODE_SHORT_LABELS,
  TEAM_PALETTE,
  type AuctionRules,
  type Bid,
  type BlindAuctionRules,
  type BlindBundle,
  type CricketFormat,
  type CurrencyUnit,
  type League,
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
} from './types/cricket';
import { getDropMinBid, rankBlindBids, recalculateAllStandings } from './utils/scoring';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type ActiveTab } from './components/Header';
import { LandingView } from './components/LandingView';
import { LeagueCreateModal } from './components/LeagueCreateModal';
import { LeaderboardView } from './components/LeaderboardView';
import { AuctionRoomView } from './components/AuctionRoomView';
import { BlindAuctionView } from './components/BlindAuctionView';
import { DraftBoardView } from './components/DraftBoardView';
import { TeamsView } from './components/TeamsView';
import { MatchesView } from './components/MatchesView';
import { RulesView } from './components/RulesView';
import { SA20RosterBrowser } from './components/SA20RosterBrowser';
import { X } from 'lucide-react';

const ALL_MODES: LeagueMode[] = ['blind_auction', 'auction', 'draft'];

function CreaseBidApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userLeagues, setUserLeagues] = useState<UserLeagueRef[]>([]);
  const [loadingLeagues, setLoadingLeagues] = useState(false);

  const [activeLeagueId, setActiveLeagueId] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('leaderboard');
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createSa20PoolSize, setCreateSa20PoolSize] = useState<'full_117' | 'curated_58'>('full_117');
  const [rosterModalOpen, setRosterModalOpen] = useState(false);
  const [toast, setToast] = useState<string>('');

  // Active league live data
  const [league, setLeague] = useState<League | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [bids, setBids] = useState<Bid[]>([]);
  const [blindBundles, setBlindBundles] = useState<BlindBundle[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [performances, setPerformances] = useState<MatchPerformance[]>([]);
  const [loadingLeagueData, setLoadingLeagueData] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? '' : curr)), 3200);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void ensureUserProfile(nextUser);
      } else {
        setUserLeagues([]);
        if (!isDemoMode) {
          setActiveLeagueId(null);
          setLeague(null);
        }
      }
    });
    return unsub;
  }, [isDemoMode]);

  // Subscribe to user's saved leagues list
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) {
      setLoadingLeagues(false);
      return;
    }
    setLoadingLeagues(true);
    const path = `users/${uid}/leagues`;
    const q = query(collection(db, 'users', uid, 'leagues'), limit(25));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapUserLeagueRef(d.id, d.data()))
          .sort((a, b) => b.joinedAt - a.joinedAt);
        setUserLeagues(list);
        setLoadingLeagues(false);
      },
      (error) => {
        setLoadingLeagues(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [authReady, uid]);

  // Subscribe to active Firestore league when NOT in demo mode
  useEffect(() => {
    if (isDemoMode || !activeLeagueId || !authReady || !uid) return;
    setLoadingLeagueData(true);

    const leagueUnsub = onSnapshot(
      doc(db, 'leagues', activeLeagueId),
      (snap) => {
        if (snap.exists()) {
          setLeague(mapLeagueDoc(snap.id, snap.data()));
        } else {
          setLeague(null);
          setActiveLeagueId(null);
        }
        setLoadingLeagueData(false);
      },
      (error) => {
        setLoadingLeagueData(false);
        handleFirestoreError(error, OperationType.GET, `leagues/${activeLeagueId}`);
      }
    );

    const teamsUnsub = onSnapshot(
      query(collection(db, 'leagues', activeLeagueId, 'teams'), limit(30)),
      (snap) => {
        const list = snap.docs
          .map((d) => mapTeamDoc(d.id, d.data()))
          .sort((a, b) => a.createdAt - b.createdAt);
        setTeams(list);
        setSelectedTeamId((curr) =>
          curr && list.some((t) => t.id === curr) ? curr : list[0]?.id || ''
        );
      },
      (error) =>
        handleFirestoreError(error, OperationType.LIST, `leagues/${activeLeagueId}/teams`)
    );

    const playersUnsub = onSnapshot(
      query(collection(db, 'leagues', activeLeagueId, 'players'), limit(200)),
      (snap) => {
        setPlayers(snap.docs.map((d) => mapPlayerDoc(d.id, d.data())));
      },
      (error) =>
        handleFirestoreError(error, OperationType.LIST, `leagues/${activeLeagueId}/players`)
    );

    const bidsUnsub = onSnapshot(
      query(
        collection(db, 'leagues', activeLeagueId, 'bids'),
        orderBy('createdAt', 'desc'),
        limit(40)
      ),
      (snap) => {
        setBids(snap.docs.map((d) => mapBidDoc(d.id, d.data())));
      },
      (error) =>
        handleFirestoreError(error, OperationType.LIST, `leagues/${activeLeagueId}/bids`)
    );

    const bundlesUnsub = onSnapshot(
      query(collection(db, 'leagues', activeLeagueId, 'blindBundles'), limit(50)),
      (snap) => {
        setBlindBundles(
          snap.docs
            .map((d) => mapBlindBundleDoc(d.id, d.data()))
            .sort((a, b) => a.bundleNumber - b.bundleNumber)
        );
      },
      (error) =>
        handleFirestoreError(
          error,
          OperationType.LIST,
          `leagues/${activeLeagueId}/blindBundles`
        )
    );

    const matchesUnsub = onSnapshot(
      query(collection(db, 'leagues', activeLeagueId, 'matches'), limit(80)),
      (snap) => {
        setMatches(snap.docs.map((d) => mapMatchDoc(d.id, d.data())));
      },
      (error) =>
        handleFirestoreError(error, OperationType.LIST, `leagues/${activeLeagueId}/matches`)
    );

    return () => {
      leagueUnsub();
      teamsUnsub();
      playersUnsub();
      bidsUnsub();
      bundlesUnsub();
      matchesUnsub();
    };
  }, [activeLeagueId, isDemoMode, authReady, uid]);

  // Fetch performances via one-time getDocs when matches list updates
  const matchesSignature = matches.map((m) => `${m.id}:${m.updatedAt}`).join('|');
  useEffect(() => {
    if (isDemoMode || !activeLeagueId || !authReady || !uid || matches.length === 0) {
      if (!isDemoMode) setPerformances([]);
      return;
    }
    let cancelled = false;
    void fetchAllLeaguePerformances(activeLeagueId, matches).then((rows) => {
      if (!cancelled) setPerformances(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [activeLeagueId, isDemoMode, authReady, uid, matchesSignature]);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      if (isDemoMode) {
        setIsDemoMode(false);
        setActiveLeagueId(null);
        setLeague(null);
      }
    } catch (error) {
      console.error('Sign in cancelled or failed:', error);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveLeagueId(null);
    setIsDemoMode(false);
    setLeague(null);
  };

  const handleStartDemo = () => {
    const bundle = buildDemoLeagueBundle();
    setIsDemoMode(true);
    setActiveLeagueId(bundle.league.id);
    setLeague(bundle.league);
    setTeams(bundle.teams);
    setPlayers(bundle.players);
    setBids(bundle.bids);
    setBlindBundles([]);
    setMatches(bundle.matches);
    setPerformances(bundle.performances);
    setSelectedTeamId(bundle.teams[0]?.id || '');
    setActiveTab('leaderboard');
  };

  const handleStartSA20Demo = (initialMode: LeagueMode = 'blind_auction') => {
    const bundle = buildSA20DemoBundle(initialMode);
    setIsDemoMode(true);
    setActiveLeagueId(bundle.league.id);
    setLeague(bundle.league);
    setTeams(bundle.teams);
    setPlayers(bundle.players);
    setBids(bundle.bids);
    setBlindBundles(bundle.bundles);
    setMatches(bundle.matches);
    setPerformances(bundle.performances);
    setSelectedTeamId(bundle.teams[0]?.id || '');
    setActiveTab('auction');
  };

  const handleBackToLeagues = () => {
    setIsDemoMode(false);
    setActiveLeagueId(null);
    setLeague(null);
    setTeams([]);
    setPlayers([]);
    setBids([]);
    setBlindBundles([]);
    setMatches([]);
    setPerformances([]);
  };

  const handleCreateLeague = async (payload: {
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
  }) => {
    if (!user) return;
    const newId = await createLeague({ user, ...payload });
    setIsDemoMode(false);
    setActiveLeagueId(newId);
    setActiveTab('auction');
    showToast(`League "${payload.name}" created.`);
  };

  const handleDeleteLeagueFromHub = async (lg: UserLeagueRef) => {
    if (!user) return;
    await deleteLeagueCascade(user, {
      leagueId: lg.leagueId,
      code: lg.code,
      name: lg.name,
    });
    if (activeLeagueId === lg.leagueId) {
      handleBackToLeagues();
    }
    showToast(`Deleted league "${lg.name}".`);
  };

  const handleDeleteCurrentLeague = async () => {
    if (!league) return;
    const deletedName = league.name;
    if (isDemoMode) {
      handleBackToLeagues();
      showToast(`Closed preview league "${deletedName}".`);
      return;
    }
    if (!user) return;
    await deleteLeagueCascade(user, {
      leagueId: league.id,
      code: league.code,
      name: league.name,
    });
    handleBackToLeagues();
    showToast(`Deleted league "${deletedName}".`);
  };

  const handleJoinByCode = async (code: string) => {
    if (!user) return;
    const result = await joinLeagueByCode(user, code);
    setIsDemoMode(false);
    setActiveLeagueId(result.leagueId);
    setActiveTab('leaderboard');
    showToast(`Joined ${result.leagueName}.`);
  };

  const isCommissioner = Boolean(
    league && (isDemoMode || (user && league.ownerId === user.uid))
  );

  // Mode Switching
  const handleSwitchMode = async (nextMode: LeagueMode) => {
    if (!league || league.mode === nextMode) return;
    if (isDemoMode) {
      setLeague({
        ...league,
        mode: nextMode,
        draftState:
          nextMode === 'draft' && league.draftState.orderTeamIds.length === 0
            ? { ...league.draftState, orderTeamIds: teams.map((t) => t.id) }
            : league.draftState,
        updatedAt: Date.now(),
      });
      showToast(`Switched to ${MODE_SHORT_LABELS[nextMode]}.`);
      return;
    }
    await switchLeagueMode(league.id, nextMode);
    if (nextMode === 'draft' && league.draftState.orderTeamIds.length === 0) {
      await updateDraftConfig(league.id, {
        ...league.draftState,
        orderTeamIds: teams.map((t) => t.id),
      });
    }
    showToast(`Switched to ${MODE_SHORT_LABELS[nextMode]}.`);
  };

  // Rules & Player Pool Handlers
  const handleSaveRules = async (payload: {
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
  }) => {
    if (!league) return;
    if (isDemoMode) {
      setLeague({ ...league, ...payload, updatedAt: Date.now() });
      showToast('Rules updated (preview mode).');
      return;
    }
    if (!user) return;
    await updateLeagueRulesAndMeta(league.id, user, payload);
    showToast('League rules saved.');
  };

  const handleRecomputeStandings = async () => {
    if (!league) return;
    if (isDemoMode) {
      const recalc = recalculateAllStandings(
        teams,
        players,
        performances,
        league.scoringRules,
        league.format
      );
      setTeams((prev) => prev.map((t) => ({ ...t, totalPoints: recalc.teamPoints[t.id] ?? 0 })));
      setPlayers((prev) =>
        prev.map((p) => ({
          ...p,
          totalPoints: recalc.playerPoints[p.id]?.total ?? 0,
          matchesPlayed: recalc.playerPoints[p.id]?.matches ?? 0,
        }))
      );
      setPerformances((prev) =>
        prev.map((pf) => ({
          ...pf,
          basePoints: recalc.perfMap[pf.id]?.basePoints ?? pf.basePoints,
          effectivePoints: recalc.perfMap[pf.id]?.effectivePoints ?? pf.effectivePoints,
        }))
      );
      showToast('Standings recalculated.');
      return;
    }
    await recomputeLeagueStandings({
      leagueId: league.id,
      teams,
      players,
      performances,
      scoringRules: league.scoringRules,
      format: league.format,
    });
    const refreshed = await fetchAllLeaguePerformances(league.id, matches);
    setPerformances(refreshed);
    showToast('Standings recalculated.');
  };

  const handleAddPlayer = async (tpl: PlayerTemplate) => {
    if (!league) return;
    if (isDemoMode) {
      const next: Player = {
        id: `demo-p-${Date.now()}`,
        leagueId: league.id,
        ...tpl,
        auctionStatus: 'available',
        soldPrice: 0,
        soldToTeamId: '',
        coOwnerTeamIds: [],
        category: 'C',
        bundleNumber: 0,
        draftPickNumber: 0,
        isDroppedPool: false,
        droppedFromTeamId: '',
        totalPoints: 0,
        matchesPlayed: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setPlayers((prev) => [...prev, next]);
      showToast(`Added ${tpl.name}.`);
      return;
    }
    await addPlayer(league.id, tpl);
    showToast(`Added ${tpl.name}.`);
  };

  const handleImportStarterPool = async () => {
    if (!league) return;
    if (isDemoMode) {
      showToast('Starter pool is already loaded.');
      return;
    }
    await importStarterPlayers(league.id, STARTER_PLAYER_POOL);
    showToast(`Imported ${STARTER_PLAYER_POOL.length} players.`);
  };

  const handleImportSA20Pool = async () => {
    if (!league) return;
    if (isDemoMode) {
      handleStartSA20Demo(league.mode);
      showToast('Loaded SA20 58-player bundle pool.');
      return;
    }
    await importSA20PlayersAndBundles(
      league.id,
      SA20_PLAYER_POOL_58,
      league.blindRules || DEFAULT_BLIND_RULES
    );
    showToast('Imported SA20 58 players into 29 bundles.');
  };

  const handleDeletePlayer = async (playerId: string) => {
    if (!league) return;
    if (isDemoMode) {
      setPlayers((prev) => prev.filter((p) => p.id !== playerId));
      return;
    }
    await deletePlayer(league.id, playerId);
  };

  // Open Auction Handlers
  const handleStartLot = async (player: Player) => {
    if (!league) return;
    if (isDemoMode) {
      const now = Date.now();
      setLeague({
        ...league,
        status: 'auction',
        activeLotPlayerId: player.id,
        activeBidAmount: 0,
        activeBidTeamId: '',
        lotStatus: 'bidding',
        lotEndsAt: now + league.auctionRules.timerSeconds * 1000,
        lotUpdatedAt: now,
      });
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === player.id
            ? { ...p, auctionStatus: 'active', soldPrice: 0, soldToTeamId: '' }
            : p.auctionStatus === 'active'
            ? { ...p, auctionStatus: 'available' }
            : p
        )
      );
      return;
    }
    await startAuctionLot(league.id, player, league.auctionRules.timerSeconds);
  };

  const handlePlaceBid = async (team: Team, amount: number) => {
    if (!league || !league.activeLotPlayerId) return;
    if (isDemoMode) {
      const now = Date.now();
      setLeague({
        ...league,
        activeBidAmount: amount,
        activeBidTeamId: team.id,
        lotEndsAt: now + league.auctionRules.timerSeconds * 1000,
        lotUpdatedAt: now,
      });
      setBids((prev) => [
        {
          id: `demo-b-${now}`,
          leagueId: league.id,
          playerId: league.activeLotPlayerId,
          teamId: team.id,
          teamName: team.name,
          bidderUid: 'demo-user',
          amount,
          createdAt: now,
        },
        ...prev,
      ]);
      return;
    }
    if (!user) return;
    await placeAuctionBid({
      leagueId: league.id,
      playerId: league.activeLotPlayerId,
      team,
      bidderUid: user.uid,
      amount,
      timerSeconds: league.auctionRules.timerSeconds,
    });
  };

  const handleFinalizeSale = async (player: Player, winningTeam: Team, price: number) => {
    if (!league) return;
    if (isDemoMode) {
      setLeague({ ...league, lotStatus: 'sold', lotEndsAt: null, lotUpdatedAt: Date.now() });
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === player.id
            ? { ...p, auctionStatus: 'sold', soldPrice: price, soldToTeamId: winningTeam.id, isDroppedPool: false }
            : p
        )
      );
      setTeams((prev) =>
        prev.map((t) =>
          t.id === winningTeam.id
            ? {
                ...t,
                purseSpent: Math.round((t.purseSpent + price) * 100) / 100,
                squadCount: t.squadCount + 1,
                overseasCount: t.overseasCount + (player.isOverseas ? 1 : 0),
              }
            : t
        )
      );
      showToast(`${player.name} sold to ${winningTeam.name}!`);
      return;
    }
    await finalizeLotSale({ leagueId: league.id, player, winningTeam, soldPrice: price });
    showToast(`${player.name} sold to ${winningTeam.name}!`);
  };

  const handleMarkUnsold = async (playerId: string) => {
    if (!league) return;
    if (isDemoMode) {
      setLeague({ ...league, lotStatus: 'unsold', lotEndsAt: null, lotUpdatedAt: Date.now() });
      setPlayers((prev) =>
        prev.map((p) => (p.id === playerId ? { ...p, auctionStatus: 'unsold' } : p))
      );
      return;
    }
    await markLotUnsold(league.id, playerId);
  };

  const handleUndoSale = async (
    player: Player,
    winningTeam: Team,
    resetActiveLot?: boolean
  ) => {
    if (!league) return;
    if (isDemoMode) {
      if (resetActiveLot) {
        setLeague({
          ...league,
          activeLotPlayerId: player.id,
          activeBidAmount: 0,
          activeBidTeamId: '',
          lotStatus: 'bidding',
          lotEndsAt: null,
          lotUpdatedAt: Date.now(),
        });
      }
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === player.id
            ? {
                ...p,
                auctionStatus: resetActiveLot ? 'active' : 'available',
                soldPrice: 0,
                soldToTeamId: '',
                coOwnerTeamIds: [],
                isDroppedPool: false,
              }
            : p
        )
      );
      setTeams((prev) =>
        prev.map((t) =>
          t.id === winningTeam.id
            ? {
                ...t,
                purseSpent: Math.max(
                  0,
                  Math.round((t.purseSpent - (player.soldPrice || 0)) * 100) / 100
                ),
                squadCount: Math.max(0, t.squadCount - 1),
                overseasCount: Math.max(0, t.overseasCount - (player.isOverseas ? 1 : 0)),
                captainPlayerId: t.captainPlayerId === player.id ? '' : t.captainPlayerId,
                viceCaptainPlayerId:
                  t.viceCaptainPlayerId === player.id ? '' : t.viceCaptainPlayerId,
              }
            : t
        )
      );
      showToast(`Undid sale of ${player.name}. Purse refunded to ${winningTeam.shortCode}.`);
      return;
    }
    await undoLotSale({ leagueId: league.id, player, winningTeam, resetActiveLot });
    showToast(`Undid sale of ${player.name}. Purse refunded to ${winningTeam.shortCode}.`);
  };

  const handleUndoUnsold = async (playerId: string, resetActiveLot?: boolean) => {
    if (!league) return;
    const target = players.find((p) => p.id === playerId);
    if (isDemoMode) {
      if (resetActiveLot) {
        setLeague({
          ...league,
          activeLotPlayerId: playerId,
          activeBidAmount: 0,
          activeBidTeamId: '',
          lotStatus: 'idle',
          lotEndsAt: null,
          lotUpdatedAt: Date.now(),
        });
      }
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === playerId
            ? {
                ...p,
                auctionStatus: 'available',
                soldPrice: 0,
                soldToTeamId: '',
                coOwnerTeamIds: [],
                isDroppedPool: false,
              }
            : p
        )
      );
      showToast(`${target?.name || 'Player'} restored to available pool.`);
      return;
    }
    await undoLotUnsold({ leagueId: league.id, playerId, resetActiveLot });
    showToast(`${target?.name || 'Player'} restored to available pool.`);
  };

  const handleReAuctionUnsold = async () => {
    if (!league) return;
    const unsold = players.filter((p) => p.auctionStatus === 'unsold');
    if (isDemoMode) {
      setPlayers((prev) =>
        prev.map((p) => (p.auctionStatus === 'unsold' ? { ...p, auctionStatus: 'available' } : p))
      );
      showToast(`${unsold.length} unsold players returned to queue.`);
      return;
    }
    await reAuctionUnsoldPlayers(league.id, unsold);
    showToast(`${unsold.length} unsold players returned to queue.`);
  };

  const handleBringBackToPool = (playerId: string) => {
    if (!league) return;
    const target = players.find((p) => p.id === playerId);
    if (!target) return;
    if (isDemoMode) {
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === playerId
            ? { ...p, auctionStatus: 'available', isDroppedPool: false }
            : p
        )
      );
      showToast(`${target.name} returned to remaining pool.`);
      return;
    }
    void bringSinglePlayerBackToPool(league.id, playerId).then(() => {
      showToast(`${target.name} returned to remaining pool.`);
    });
  };

  // Draft Mode Handlers
  const handleMakeDraftPick = async (team: Team, player: Player) => {
    if (!league) return;
    const order =
      league.draftState.orderTeamIds.length > 0
        ? league.draftState.orderTeamIds
        : teams.map((t) => t.id);
    const effectiveDraft = { ...league.draftState, orderTeamIds: order };
    if (isDemoMode) {
      const pickNumber = effectiveDraft.currentPick + 1;
      const maxPicks = order.length * effectiveDraft.totalRounds;
      setLeague({
        ...league,
        draftState: {
          ...effectiveDraft,
          currentPick: pickNumber,
          status: pickNumber >= maxPicks ? 'completed' : 'active',
        },
      });
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === player.id
            ? {
                ...p,
                auctionStatus: 'sold',
                soldToTeamId: team.id,
                soldPrice: 0,
                draftPickNumber: pickNumber,
              }
            : p
        )
      );
      setTeams((prev) =>
        prev.map((t) =>
          t.id === team.id
            ? {
                ...t,
                squadCount: t.squadCount + 1,
                overseasCount: t.overseasCount + (player.isOverseas ? 1 : 0),
              }
            : t
        )
      );
      showToast(`${team.shortCode} drafted ${player.name} (#${pickNumber}).`);
      return;
    }
    await makeDraftPick({ leagueId: league.id, draftState: effectiveDraft, team, player });
    showToast(`${team.shortCode} drafted ${player.name}.`);
  };

  const handleUndoDraftPick = async (player: Player, team: Team) => {
    if (!league) return;
    if (isDemoMode) {
      setLeague({
        ...league,
        draftState: {
          ...league.draftState,
          currentPick: Math.max(0, league.draftState.currentPick - 1),
          status: 'active',
        },
      });
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === player.id
            ? {
                ...p,
                auctionStatus: 'available',
                soldToTeamId: '',
                soldPrice: 0,
                draftPickNumber: 0,
              }
            : p
        )
      );
      setTeams((prev) =>
        prev.map((t) =>
          t.id === team.id
            ? {
                ...t,
                squadCount: Math.max(0, t.squadCount - 1),
                overseasCount: Math.max(0, t.overseasCount - (player.isOverseas ? 1 : 0)),
              }
            : t
        )
      );
      showToast(`Undid pick: ${player.name}.`);
      return;
    }
    await undoDraftPick({
      leagueId: league.id,
      draftState: league.draftState,
      player,
      team,
    });
    showToast(`Undid pick: ${player.name}.`);
  };

  const handleUpdateDraftType = async (
    draftType: 'snake' | 'linear',
    orderTeamIds?: string[]
  ) => {
    if (!league) return;
    const nextDraft = {
      ...league.draftState,
      draftType,
      orderTeamIds:
        orderTeamIds ||
        (league.draftState.orderTeamIds.length > 0
          ? league.draftState.orderTeamIds
          : teams.map((t) => t.id)),
    };
    if (isDemoMode) {
      setLeague({ ...league, draftState: nextDraft });
      return;
    }
    await updateDraftConfig(league.id, nextDraft);
  };

  // Blind Auction (Split or Steal) Handlers
  const handleActivateBundle = async (bundleId: string) => {
    if (!league) return;
    if (isDemoMode) {
      setLeague({
        ...league,
        blindRules: { ...league.blindRules, activeBundleId: bundleId },
      });
      setBlindBundles((prev) =>
        prev.map((b) =>
          b.id === bundleId ? { ...b, status: 'bidding', updatedAt: Date.now() } : b
        )
      );
      return;
    }
    await activateBlindBundle(league, bundleId);
  };

  const handleSubmitBlindBid = async (bundle: BlindBundle, team: Team, amount: number) => {
    if (!league) return;
    if (bundle.bidConfirmations?.[team.id]) {
      showToast(`${team.shortCode} has already confirmed and locked their bid.`);
      return;
    }
    const nextBids = { ...bundle.bids, [team.id]: amount };
    if (isDemoMode) {
      setBlindBundles((prev) =>
        prev.map((b) =>
          b.id === bundle.id ? { ...b, bids: nextBids, updatedAt: Date.now() } : b
        )
      );
      showToast(`Draft sealed bid saved for ${team.shortCode}. Click Confirm to lock.`);
      return;
    }
    await updateBlindBundleDoc(league.id, bundle.id, { bids: nextBids });
    showToast(`Draft sealed bid saved for ${team.shortCode}. Click Confirm to lock.`);
  };

  const handleConfirmBlindBid = async (bundle: BlindBundle, team: Team) => {
    if (!league) return;
    const nextConfirmations: Record<string, boolean> = {
      ...(bundle.bidConfirmations || {}),
      [team.id]: true,
    };
    const updatedBundle: BlindBundle = {
      ...bundle,
      bidConfirmations: nextConfirmations,
      updatedAt: Date.now(),
    };
    const allConfirmed =
      teams.length > 0 && teams.every((t) => Boolean(nextConfirmations[t.id]));

    if (isDemoMode) {
      setBlindBundles((prev) =>
        prev.map((b) => (b.id === bundle.id ? updatedBundle : b))
      );
      if (allConfirmed) {
        await handleRevealBundle(updatedBundle);
        showToast('All managers confirmed — sealed bids revealed!');
      } else {
        showToast(`${team.shortCode} confirmed & locked. Waiting for other managers.`);
      }
      return;
    }

    await updateBlindBundleDoc(league.id, bundle.id, { bidConfirmations: nextConfirmations });
    if (allConfirmed) {
      await handleRevealBundle(updatedBundle);
      showToast('All managers confirmed — sealed bids revealed!');
    } else {
      showToast(`${team.shortCode} confirmed & locked. Waiting for other managers.`);
    }
  };

  const handleRevealBundle = async (bundle: BlindBundle) => {
    if (!league) return;
    const ranked = rankBlindBids(bundle.bids);
    const updates: Partial<BlindBundle> = {
      status: ranked.hasFirstPlaceTie ? 'tiebreak' : 'force_check',
      bidOffActive: ranked.hasFirstPlaceTie,
      bidOffTeamIds: ranked.hasFirstPlaceTie ? ranked.firstTieTeamIds : [],
      bidOffHighBid: ranked.hasFirstPlaceTie ? ranked.winnerBid : 0,
      bidOffHighTeamId: '',
      winnerTeamId: ranked.hasFirstPlaceTie ? '' : ranked.winnerTeamId,
      winnerBid: ranked.winnerBid,
      runnerUpTeamIds: ranked.hasFirstPlaceTie ? [] : ranked.runnerUpTeamIds,
      runnerUpBid: ranked.hasFirstPlaceTie ? 0 : ranked.runnerUpBid,
      isSecondPlaceTie: ranked.hasFirstPlaceTie ? false : ranked.isSecondPlaceTie,
      updatedAt: Date.now(),
    };
    if (isDemoMode) {
      setBlindBundles((prev) =>
        prev.map((b) => (b.id === bundle.id ? { ...b, ...updates } : b))
      );
      return;
    }
    await updateBlindBundleDoc(league.id, bundle.id, updates);
  };

  const handlePlaceTieBreakBid = async (bundle: BlindBundle, team: Team, amount: number) => {
    if (!league) return;
    const updates: Partial<BlindBundle> = {
      bidOffHighBid: amount,
      bidOffHighTeamId: team.id,
      updatedAt: Date.now(),
    };
    if (isDemoMode) {
      setBlindBundles((prev) =>
        prev.map((b) => (b.id === bundle.id ? { ...b, ...updates } : b))
      );
      return;
    }
    await updateBlindBundleDoc(league.id, bundle.id, updates);
  };

  const handleSettleTieBreak = async (bundle: BlindBundle) => {
    if (!league || !bundle.bidOffHighTeamId) return;
    const winnerId = bundle.bidOffHighTeamId;
    const winnerFinalBid = bundle.bidOffHighBid;
    const otherTied = bundle.bidOffTeamIds.filter((id) => id !== winnerId);
    const runnerUpBid = otherTied.length > 0 ? bundle.bids[otherTied[0]] || 0 : 0;

    const updates: Partial<BlindBundle> = {
      status: 'force_check',
      bidOffActive: false,
      winnerTeamId: winnerId,
      winnerBid: winnerFinalBid,
      runnerUpTeamIds: otherTied,
      runnerUpBid,
      isSecondPlaceTie: otherTied.length >= 2,
      updatedAt: Date.now(),
    };
    if (isDemoMode) {
      setBlindBundles((prev) =>
        prev.map((b) => (b.id === bundle.id ? { ...b, ...updates } : b))
      );
      return;
    }
    await updateBlindBundleDoc(league.id, bundle.id, updates);
  };

  const handleApplyForceDecision = async (
    bundle: BlindBundle,
    forcingTeam: Team | null,
    option: '' | 'A' | 'B'
  ) => {
    if (!league) return;
    const updates: Partial<BlindBundle> = {
      status: 'choose',
      forcedByTeamId: forcingTeam ? forcingTeam.id : '',
      forcedOption: forcingTeam ? option : '',
      updatedAt: Date.now(),
    };
    if (isDemoMode) {
      setBlindBundles((prev) =>
        prev.map((b) => (b.id === bundle.id ? { ...b, ...updates } : b))
      );
      return;
    }
    await updateBlindBundleDoc(league.id, bundle.id, updates);
  };

  const handleResolveBundle = async (params: {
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
  }) => {
    if (!league) return;
    if (isDemoMode) {
      const {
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

      setBlindBundles((prev) =>
        prev.map((b) =>
          b.id === bundle.id
            ? {
                ...b,
                status: 'resolved',
                chosenOption: option,
                winnerPickedPlayerId: option === 'B' ? winnerPickedPlayerId : '',
                winnerPaid,
                runnerUpPaid: option === 'B' ? runnerUpPaid : 0,
                resolvedAt: Date.now(),
                updatedAt: Date.now(),
              }
            : b
        )
      );

      if (option === 'A') {
        setPlayers((prev) =>
          prev.map((p) =>
            p.id === playerA.id || p.id === playerB.id
              ? {
                  ...p,
                  auctionStatus: 'sold',
                  soldToTeamId: winnerTeam.id,
                  coOwnerTeamIds: [],
                  soldPrice: winnerPaid,
                }
              : p
          )
        );
        setTeams((prev) =>
          prev.map((t) => {
            const tokenDelta = forcedByTeam && forcedByTeam.id === t.id ? -1 : 0;
            if (t.id === winnerTeam.id) {
              return {
                ...t,
                purseSpent: t.purseSpent + winnerPaid,
                squadCount: t.squadCount + 2,
                overseasCount:
                  t.overseasCount + (playerA.isOverseas ? 1 : 0) + (playerB.isOverseas ? 1 : 0),
                forceDecisionTokens: Math.max(0, t.forceDecisionTokens + tokenDelta),
              };
            }
            if (tokenDelta !== 0) {
              return {
                ...t,
                forceDecisionTokens: Math.max(0, t.forceDecisionTokens + tokenDelta),
              };
            }
            return t;
          })
        );
      } else {
        const picked = winnerPickedPlayerId === playerB.id ? playerB : playerA;
        const passed = picked.id === playerA.id ? playerB : playerA;
        const primaryRunner = runnerUpTeams[0] || null;
        const extraRunnerIds = runnerUpTeams.slice(1).map((t) => t.id);

        setPlayers((prev) =>
          prev.map((p) => {
            if (p.id === picked.id) {
              return {
                ...p,
                auctionStatus: 'sold',
                soldToTeamId: winnerTeam.id,
                coOwnerTeamIds: [],
                soldPrice: winnerPaid,
              };
            }
            if (p.id === passed.id && primaryRunner) {
              return {
                ...p,
                auctionStatus: 'sold',
                soldToTeamId: primaryRunner.id,
                coOwnerTeamIds: extraRunnerIds,
                soldPrice: runnerUpPaid,
              };
            }
            return p;
          })
        );

        const runnerIds = new Set(runnerUpTeams.map((rt) => rt.id));
        setTeams((prev) =>
          prev.map((t) => {
            const tokenDelta = forcedByTeam && forcedByTeam.id === t.id ? -1 : 0;
            if (t.id === winnerTeam.id) {
              return {
                ...t,
                purseSpent: t.purseSpent + winnerPaid,
                squadCount: t.squadCount + 1,
                overseasCount: t.overseasCount + (picked.isOverseas ? 1 : 0),
                forceDecisionTokens: Math.max(0, t.forceDecisionTokens + tokenDelta),
              };
            }
            if (runnerIds.has(t.id)) {
              return {
                ...t,
                purseSpent: t.purseSpent + runnerUpPaid,
                squadCount: t.squadCount + 1,
                overseasCount: t.overseasCount + (passed.isOverseas ? 1 : 0),
                forceDecisionTokens: Math.max(0, t.forceDecisionTokens + tokenDelta),
              };
            }
            if (tokenDelta !== 0) {
              return {
                ...t,
                forceDecisionTokens: Math.max(0, t.forceDecisionTokens + tokenDelta),
              };
            }
            return t;
          })
        );
      }

      showToast(
        option === 'A'
          ? `Bundle #${bundle.bundleNumber}: ${winnerTeam.shortCode} kept both!`
          : `Bundle #${bundle.bundleNumber} split complete!`
      );
      return;
    }

    await commitBlindBundleResolution({ league, ...params });
    showToast(
      params.option === 'A'
        ? `Bundle #${params.bundle.bundleNumber}: ${params.winnerTeam.shortCode} kept both!`
        : `Bundle #${params.bundle.bundleNumber} split complete!`
    );
  };

  const handleUndoBlindBundleResolution = async (params: {
    bundle: BlindBundle;
    playerA: Player;
    playerB: Player;
  }) => {
    if (!league) return;
    const { bundle, playerA, playerB } = params;
    if (isDemoMode) {
      const teamById: Record<string, Team> = {};
      teams.forEach((t) => {
        teamById[t.id] = t;
      });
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
      if (bundle.chosenOption === 'A' && bundle.winnerTeamId && teamById[bundle.winnerTeamId]) {
        const d = ensure(bundle.winnerTeamId);
        d.purseRefund += bundle.winnerPaid || 0;
        d.squadDelta -= 2;
        d.osDelta -= (playerA.isOverseas ? 1 : 0) + (playerB.isOverseas ? 1 : 0);
        d.clearIds.push(playerA.id, playerB.id);
      } else if (bundle.chosenOption === 'B') {
        const picked = bundle.winnerPickedPlayerId === playerB.id ? playerB : playerA;
        const passed = picked.id === playerA.id ? playerB : playerA;
        if (bundle.winnerTeamId && teamById[bundle.winnerTeamId]) {
          const d = ensure(bundle.winnerTeamId);
          d.purseRefund += bundle.winnerPaid || 0;
          d.squadDelta -= 1;
          d.osDelta -= picked.isOverseas ? 1 : 0;
          d.clearIds.push(picked.id);
        }
        (bundle.runnerUpTeamIds || []).forEach((rid) => {
          if (!teamById[rid]) return;
          const d = ensure(rid);
          d.purseRefund += bundle.runnerUpPaid || 0;
          d.squadDelta -= 1;
          d.osDelta -= passed.isOverseas ? 1 : 0;
          d.clearIds.push(passed.id);
        });
      }

      setBlindBundles((prev) =>
        prev.map((b) =>
          b.id === bundle.id
            ? {
                ...b,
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
                updatedAt: Date.now(),
              }
            : b
        )
      );
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === playerA.id || p.id === playerB.id
            ? {
                ...p,
                auctionStatus: 'available',
                soldPrice: 0,
                soldToTeamId: '',
                coOwnerTeamIds: [],
                isDroppedPool: false,
              }
            : p
        )
      );
      setTeams((prev) =>
        prev.map((t) => {
          const delta = teamDeltas[t.id];
          if (!delta) return t;
          return {
            ...t,
            purseSpent: Math.max(0, Math.round((t.purseSpent - delta.purseRefund) * 100) / 100),
            squadCount: Math.max(0, t.squadCount + delta.squadDelta),
            overseasCount: Math.max(0, t.overseasCount + delta.osDelta),
            forceDecisionTokens: Math.min(10, t.forceDecisionTokens + delta.tokenDelta),
            captainPlayerId: delta.clearIds.includes(t.captainPlayerId) ? '' : t.captainPlayerId,
            viceCaptainPlayerId: delta.clearIds.includes(t.viceCaptainPlayerId)
              ? ''
              : t.viceCaptainPlayerId,
          };
        })
      );
      showToast(`Undid Bundle #${bundle.bundleNumber}. Bids preserved for re-confirmation.`);
      return;
    }

    await undoBlindBundleResolution({ league, bundle, playerA, playerB, teams });
    showToast(`Undid Bundle #${bundle.bundleNumber}. Bids preserved for re-confirmation.`);
  };

  const handleReorganizeBundleSets = async (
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
  ) => {
    if (!league) return;
    if (isDemoMode) {
      const byBundle = new Map(updates.map((u) => [u.bundleId, u]));
      const byPlayer = new Map<string, { setName: string; setOrder: number; category: PlayerCategory }>();
      updates.forEach((u) => {
        if (u.playerAId) byPlayer.set(u.playerAId, { setName: u.setName, setOrder: u.setOrder, category: u.category });
        if (u.playerBId) byPlayer.set(u.playerBId, { setName: u.setName, setOrder: u.setOrder, category: u.category });
      });
      setBlindBundles((prev) =>
        prev.map((b) => {
          const u = byBundle.get(b.id);
          return u
            ? {
                ...b,
                setName: u.setName,
                phase: u.phase,
                category: u.category,
                minBid: u.minBid,
                updatedAt: Date.now(),
              }
            : b;
        })
      );
      setPlayers((prev) =>
        prev.map((p) => {
          const u = byPlayer.get(p.id);
          return u ? { ...p, setName: u.setName, setOrder: u.setOrder, category: u.category } : p;
        })
      );
      showToast('Bundle sets regrouped.');
      return;
    }
    await reorganizeBlindBundleSets(league.id, updates);
    showToast('Bundle sets regrouped.');
  };

  const handleDropPlayerToPool = async (player: Player, team: Team) => {
    if (!league) return;
    if (isDemoMode) {
      const remainingCo = (player.coOwnerTeamIds || []).filter((id) => id !== team.id);
      const nextPrimary = player.soldToTeamId === team.id ? remainingCo.shift() || '' : player.soldToTeamId;
      const startMin = getDropMinBid(
        player.soldPrice || player.basePrice,
        league.blindRules.dropMinMultiplier
      );
      setTeams((prev) =>
        prev.map((t) =>
          t.id === team.id
            ? {
                ...t,
                dropsUsed: t.dropsUsed + 1,
                squadCount: Math.max(0, t.squadCount - 1),
                overseasCount: Math.max(0, t.overseasCount - (player.isOverseas ? 1 : 0)),
                captainPlayerId: t.captainPlayerId === player.id ? '' : t.captainPlayerId,
                viceCaptainPlayerId: t.viceCaptainPlayerId === player.id ? '' : t.viceCaptainPlayerId,
              }
            : t
        )
      );
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === player.id
            ? {
                ...p,
                auctionStatus: nextPrimary ? 'sold' : 'available',
                soldToTeamId: nextPrimary,
                coOwnerTeamIds: remainingCo,
                isDroppedPool: true,
                droppedFromTeamId: team.id,
                basePrice: startMin,
              }
            : p
        )
      );
      showToast(`${player.name} dropped to re-auction pool (min ${startMin}).`);
      return;
    }
    await dropPlayerToBlindPool({ league, player, team });
    showToast(`${player.name} dropped to re-auction pool.`);
  };

  const handleFinalizeDropSale = async (player: Player, team: Team, price: number) => {
    if (!league) return;
    if (isDemoMode) {
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === player.id
            ? {
                ...p,
                auctionStatus: 'sold',
                soldToTeamId: team.id,
                coOwnerTeamIds: [],
                soldPrice: price,
                isDroppedPool: false,
              }
            : p
        )
      );
      setTeams((prev) =>
        prev.map((t) =>
          t.id === team.id
            ? {
                ...t,
                purseSpent: t.purseSpent + price,
                squadCount: t.squadCount + 1,
                overseasCount: t.overseasCount + (player.isOverseas ? 1 : 0),
              }
            : t
        )
      );
      showToast(`${player.name} re-auctioned to ${team.shortCode} for ${price}.`);
      return;
    }
    await finalizeLotSale({ leagueId: league.id, player, winningTeam: team, soldPrice: price });
    showToast(`${player.name} re-auctioned to ${team.shortCode} for ${price}.`);
  };

  // Teams & Leadership Handlers
  const handleAddTeam = async (t: {
    name: string;
    shortCode: string;
    managerName: string;
    color: string;
  }) => {
    if (!league) return;
    if (isDemoMode) {
      const next: Team = {
        id: `demo-t-${Date.now()}`,
        leagueId: league.id,
        ownerId: 'demo-user',
        ...t,
        purseTotal: league.auctionRules.pursePerTeam,
        purseSpent: 0,
        captainPlayerId: '',
        viceCaptainPlayerId: '',
        squadCount: 0,
        overseasCount: 0,
        totalPoints: 0,
        forceDecisionTokens: league.blindRules?.forceTokensPerManager ?? 2,
        dropsUsed: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setTeams((prev) => [...prev, next]);
      setSelectedTeamId(next.id);
      return;
    }
    if (!user) return;
    const id = await addTeam(league.id, user.uid, {
      ...t,
      color: t.color || TEAM_PALETTE[teams.length % TEAM_PALETTE.length],
      purseTotal: league.auctionRules.pursePerTeam,
    });
    setSelectedTeamId(id);
  };

  const handleDeleteTeam = async (teamId: string) => {
    if (!league) return;
    if (isDemoMode) {
      setTeams((prev) => prev.filter((t) => t.id !== teamId));
      return;
    }
    await deleteTeam(league.id, teamId);
  };

  const handleUpdateLeadership = async (teamId: string, captainId: string, vcId: string) => {
    if (!league) return;
    if (isDemoMode) {
      const nextTeams = teams.map((t) =>
        t.id === teamId ? { ...t, captainPlayerId: captainId, viceCaptainPlayerId: vcId } : t
      );
      const recalc = recalculateAllStandings(
        nextTeams,
        players,
        performances,
        league.scoringRules,
        league.format
      );
      setTeams(nextTeams.map((t) => ({ ...t, totalPoints: recalc.teamPoints[t.id] ?? 0 })));
      setPerformances((prev) =>
        prev.map((pf) => ({
          ...pf,
          basePoints: recalc.perfMap[pf.id]?.basePoints ?? pf.basePoints,
          effectivePoints: recalc.perfMap[pf.id]?.effectivePoints ?? pf.effectivePoints,
        }))
      );
      showToast('Captain & Vice-Captain updated.');
      return;
    }
    await updateTeamLeadership(league.id, teamId, captainId, vcId);
    const updatedTeams = teams.map((t) =>
      t.id === teamId ? { ...t, captainPlayerId: captainId, viceCaptainPlayerId: vcId } : t
    );
    await recomputeLeagueStandings({
      leagueId: league.id,
      teams: updatedTeams,
      players,
      performances,
      scoringRules: league.scoringRules,
      format: league.format,
    });
    const refreshed = await fetchAllLeaguePerformances(league.id, matches);
    setPerformances(refreshed);
    showToast('Captain & Vice-Captain updated.');
  };

  const handleReleasePlayer = async (player: Player, team: Team) => {
    if (!league) return;
    if (isDemoMode) {
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === player.id
            ? {
                ...p,
                auctionStatus: 'available',
                soldPrice: 0,
                soldToTeamId: '',
                coOwnerTeamIds: [],
              }
            : p
        )
      );
      setTeams((prev) =>
        prev.map((t) =>
          t.id === team.id
            ? {
                ...t,
                purseSpent: Math.max(0, Math.round((t.purseSpent - player.soldPrice) * 100) / 100),
                squadCount: Math.max(0, t.squadCount - 1),
                overseasCount: Math.max(0, t.overseasCount - (player.isOverseas ? 1 : 0)),
              }
            : t
        )
      );
      return;
    }
    await releasePlayerFromTeam(league.id, player, team);
  };

  // Match & Scoring Handlers
  const handleCreateMatch = async (payload: {
    matchNumber: number;
    title: string;
    teamA: string;
    teamB: string;
    venue: string;
    matchDate: string;
    notes: string;
  }): Promise<string> => {
    if (!league) return '';
    if (isDemoMode) {
      const id = `demo-m-${Date.now()}`;
      setMatches((prev) => [
        ...prev,
        {
          id,
          leagueId: league.id,
          ...payload,
          status: 'scheduled',
          potmPlayerId: '',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
      ]);
      return id;
    }
    return createMatch(league.id, payload);
  };

  const handleDeleteMatch = async (matchId: string) => {
    if (!league) return;
    if (isDemoMode) {
      setMatches((prev) => prev.filter((m) => m.id !== matchId));
      setPerformances((prev) => prev.filter((pf) => pf.matchId !== matchId));
      return;
    }
    await deleteMatch(league.id, matchId);
  };

  const handleSavePerformances = async (
    match: Match,
    entries: Array<Omit<MatchPerformance, 'id' | 'updatedAt'>>
  ) => {
    if (!league) return;
    if (isDemoMode) {
      const kept = performances.filter((p) => p.matchId !== match.id);
      const nextPerfs: MatchPerformance[] = entries.map((e) => ({
        ...e,
        id: `${match.id}_${e.playerId}`,
        updatedAt: Date.now(),
      }));
      const merged = [...kept, ...nextPerfs];
      const recalc = recalculateAllStandings(
        teams,
        players,
        merged,
        league.scoringRules,
        league.format
      );
      setMatches((prev) =>
        prev.map((m) =>
          m.id === match.id
            ? {
                ...m,
                status: 'completed',
                potmPlayerId: entries.find((e) => e.isPotm)?.playerId || '',
                updatedAt: Date.now(),
              }
            : m
        )
      );
      setPerformances(
        merged.map((pf) => ({
          ...pf,
          basePoints: recalc.perfMap[pf.id]?.basePoints ?? pf.basePoints,
          effectivePoints: recalc.perfMap[pf.id]?.effectivePoints ?? pf.effectivePoints,
        }))
      );
      setTeams((prev) => prev.map((t) => ({ ...t, totalPoints: recalc.teamPoints[t.id] ?? 0 })));
      setPlayers((prev) =>
        prev.map((p) => ({
          ...p,
          totalPoints: recalc.playerPoints[p.id]?.total ?? 0,
          matchesPlayed: recalc.playerPoints[p.id]?.matches ?? 0,
        }))
      );
      return;
    }
    await saveMatchPerformancesAndRecompute({
      leagueId: league.id,
      match,
      entries,
      allTeams: teams,
      allPlayers: players,
      allExistingPerformances: performances,
      scoringRules: league.scoringRules,
      format: league.format,
    });
    const refreshed = await fetchAllLeaguePerformances(league.id, matches);
    setPerformances(refreshed);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F5] text-[#111A16]">
      <Header
        user={user}
        activeTab={activeTab}
        hasActiveLeague={Boolean(league)}
        isDemoMode={isDemoMode}
        leagueMode={league?.mode}
        onSelectTab={setActiveTab}
        onBackToLeagues={handleBackToLeagues}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {isDemoMode && league && (
        <div className="bg-[#111A16] text-white text-xs px-4 py-2 text-center">
          Preview Mode · Changes stay in your browser.{' '}
          <button
            type="button"
            onClick={handleSignIn}
            className="underline font-medium text-[#7BE0B2] hover:text-white cursor-pointer"
          >
            Sign in with Google
          </button>{' '}
          to create and sync real leagues with friends.
        </div>
      )}

      <div className="flex-1">
        {!league ? (
          loadingLeagueData ? (
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
              <div className="h-48 bg-white border border-[#DFE4DE] rounded-xl animate-pulse" />
            </div>
          ) : (
            <LandingView
              user={user}
              authReady={authReady}
              leagues={userLeagues}
              loadingLeagues={loadingLeagues}
              onSignIn={handleSignIn}
              onOpenCreate={() => {
                setCreateSa20PoolSize('curated_58');
                setCreateModalOpen(true);
              }}
              onOpenCreateSA20Full={() => {
                setCreateSa20PoolSize('full_117');
                setCreateModalOpen(true);
              }}
              onBrowseSA20Roster={() => setRosterModalOpen(true)}
              onOpenLeague={(id) => {
                setIsDemoMode(false);
                setActiveLeagueId(id);
                setActiveTab('leaderboard');
              }}
              onDeleteLeague={handleDeleteLeagueFromHub}
              onJoinByCode={handleJoinByCode}
              onStartDemo={handleStartDemo}
              onStartSA20Demo={() => handleStartSA20Demo('blind_auction')}
            />
          )
        ) : (
          <main className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
            {activeTab === 'leaderboard' && (
              <LeaderboardView
                league={league}
                teams={teams}
                players={players}
                matches={matches}
                performances={performances}
                onInspectTeam={(teamId) => {
                  setSelectedTeamId(teamId);
                  setActiveTab('teams');
                }}
                onGoToAuction={() => setActiveTab('auction')}
                onGoToMatches={() => setActiveTab('matches')}
              />
            )}

            {activeTab === 'auction' && (
              <div className="space-y-6">
                {/* Compact Mode Switcher Bar */}
                {isCommissioner && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#DFE4DE]">
                    <div className="text-xs text-[#4D5953]">
                      Room Mode ·{' '}
                      <span className="font-semibold text-[#111A16]">
                        {league.tournamentPreset === 'SA20' ? 'SA20 Season 4' : league.seasonLabel}
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1 p-1 bg-[#EBF0EC] rounded-lg">
                      {ALL_MODES.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => void handleSwitchMode(m)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            league.mode === m
                              ? 'bg-[#111A16] text-white'
                              : 'text-[#4D5953] hover:text-[#111A16]'
                          }`}
                        >
                          {MODE_SHORT_LABELS[m]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {league.mode === 'blind_auction' ? (
                  <BlindAuctionView
                    league={league}
                    teams={teams}
                    players={players}
                    bundles={blindBundles}
                    isCommissioner={isCommissioner}
                    onActivateBundle={handleActivateBundle}
                    onSubmitBlindBid={handleSubmitBlindBid}
                    onConfirmBlindBid={handleConfirmBlindBid}
                    onRevealBundle={handleRevealBundle}
                    onPlaceTieBreakBid={handlePlaceTieBreakBid}
                    onSettleTieBreak={handleSettleTieBreak}
                    onApplyForceDecision={handleApplyForceDecision}
                    onResolveBundle={handleResolveBundle}
                    onDropPlayer={handleDropPlayerToPool}
                    onFinalizeDropSale={handleFinalizeDropSale}
                    onBringBackToPool={handleBringBackToPool}
                    onBringAllUnsoldBack={() => void handleReAuctionUnsold()}
                    onUndoBundleResolution={handleUndoBlindBundleResolution}
                    onReorganizeBundleSets={handleReorganizeBundleSets}
                  />
                ) : league.mode === 'draft' ? (
                  <DraftBoardView
                    league={league}
                    teams={teams}
                    players={players}
                    isCommissioner={isCommissioner}
                    onMakePick={handleMakeDraftPick}
                    onUndoLastPick={handleUndoDraftPick}
                    onUpdateDraftType={handleUpdateDraftType}
                  />
                ) : (
                  <AuctionRoomView
                    league={league}
                    teams={teams}
                    players={players}
                    bids={bids}
                    isCommissioner={isCommissioner}
                    onStartLot={handleStartLot}
                    onPlaceBid={handlePlaceBid}
                    onFinalizeSale={handleFinalizeSale}
                    onMarkUnsold={handleMarkUnsold}
                    onReAuctionUnsold={handleReAuctionUnsold}
                    onBringBackToPool={handleBringBackToPool}
                    onUndoSale={handleUndoSale}
                    onUndoUnsold={handleUndoUnsold}
                  />
                )}
              </div>
            )}

            {activeTab === 'teams' && (
              <TeamsView
                league={league}
                teams={teams}
                players={players}
                matches={matches}
                performances={performances}
                selectedTeamId={selectedTeamId}
                isCommissioner={isCommissioner}
                onSelectTeam={setSelectedTeamId}
                onAddTeam={handleAddTeam}
                onDeleteTeam={handleDeleteTeam}
                onUpdateLeadership={handleUpdateLeadership}
                onReleasePlayer={handleReleasePlayer}
              />
            )}

            {activeTab === 'matches' && (
              <MatchesView
                league={league}
                teams={teams}
                players={players}
                matches={matches}
                performances={performances}
                isCommissioner={isCommissioner}
                onCreateMatch={handleCreateMatch}
                onDeleteMatch={handleDeleteMatch}
                onSavePerformances={handleSavePerformances}
              />
            )}

            {activeTab === 'rules' && (
              <RulesView
                league={league}
                players={players}
                isCommissioner={isCommissioner}
                onSaveRules={handleSaveRules}
                onRecomputeStandings={handleRecomputeStandings}
                onAddPlayer={handleAddPlayer}
                onImportStarterPool={handleImportStarterPool}
                onImportSA20Pool={handleImportSA20Pool}
                onDeletePlayer={handleDeletePlayer}
                onDeleteLeague={handleDeleteCurrentLeague}
              />
            )}
          </main>
        )}
      </div>

      <footer className="border-t border-[#DFE4DE] bg-white py-5 mt-12">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6E7B74]">
          <span>CreaseBid · Private fantasy cricket auctions, drafts & blind bundle rooms</span>
          {league && (
            <span className="font-mono">
              League Code: {league.code}
            </span>
          )}
        </div>
      </footer>

      <LeagueCreateModal
        open={createModalOpen}
        initialSa20PoolSize={createSa20PoolSize}
        existingLeagueNames={userLeagues.map((l) => l.name)}
        onClose={() => setCreateModalOpen(false)}
        onCreate={handleCreateLeague}
      />

      {rosterModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#111A16]/55 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#DFE4DE] rounded-xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#DFE4DE]">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#111A16]">
                  SA20 Confirmed Squads (117 Players)
                </h2>
                <p className="text-xs text-[#4D5953] mt-0.5">
                  All 6 franchises (MICT, SEC, PR, DSG, JSK, PC) with roles and Local / Overseas status.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {user && (
                  <button
                    type="button"
                    onClick={() => {
                      setRosterModalOpen(false);
                      setCreateSa20PoolSize('full_117');
                      setCreateModalOpen(true);
                    }}
                    className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F6A46] hover:bg-[#0B5236] rounded-lg cursor-pointer"
                  >
                    Create League with Full Roster
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRosterModalOpen(false)}
                  className="p-2 text-[#4D5953] hover:text-[#111A16] rounded-lg hover:bg-[#EBF0EC] cursor-pointer"
                  aria-label="Close roster modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="overflow-y-auto p-6">
              <SA20RosterBrowser />
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#111A16] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-md">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CreaseBidApp />
    </ErrorBoundary>
  );
}

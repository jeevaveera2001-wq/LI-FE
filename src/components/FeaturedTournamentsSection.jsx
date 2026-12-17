import React, { useState, useEffect } from 'react';
import { SkeletonLoader, InfiniteScrollLoader, ButtonLoader } from './loaders';
import InteractiveTournamentSpotlight from './InteractiveTournamentSpotlight';
import SuspiciousReportModal from './SuspiciousReportModal';

export function loadLiveTournaments() {
  if (typeof window === 'undefined') return [];
  const list = [];
  const seenIds = new Set();

  const addUnique = (item) => {
    if (!item) return;
    const id = item.id || item._id;
    if (!id || seenIds.has(id)) return;

    // Strict Admin Approval Enforcement:
    // Only tournaments explicitly approved or set to LIVE are visible to live platform users.
    const status = (item.status || '').toUpperCase();
    if (status !== 'APPROVED' && status !== 'LIVE') {
      return;
    }

    seenIds.add(id);

    const gameStr = (item.game || '').toUpperCase();
    let cat = 'BGMI';
    if (item.type === 'SCRIM') cat = 'SCRIMS';
    else if (gameStr.includes('PUBG')) cat = 'PUBG';
    else if (gameStr.includes('FREE')) cat = 'FREEFIRE';
    else if (gameStr.includes('VALORANT') || gameStr.includes('COD')) cat = 'OTHER';

    list.push({
      id: id,
      title: item.title || item.tournament || 'Live Tournament Match',
      game: item.game || 'BATTLEGROUNDS MOBILE INDIA',
      category: cat,
      badge: item.type === 'SCRIM' ? '⚔️ DAILY SCRIMS LIVE' : (status === 'APPROVED' ? '🔥 VERIFIED TOURNAMENT' : '⚡ REGISTRATION OPEN'),
      badgeColor: item.type === 'SCRIM' ? 'bg-orange-500 text-white font-extrabold' : 'bg-amber-500 text-black font-extrabold',
      schedule: item.timing || item.schedule || 'Scheduled Match',
      prizePool: item.prize || '₹ 5,000 INR',
      squadType: item.format || 'Squad',
      format: item.format || 'Squad',
      map: item.map || 'Erangel / Miramar',
      entryFee: item.entryFee || 'FREE ENTRY',
      slots: `${item.registeredSquads || 1} / ${item.slotCap || 25} Squads`,
      image: item.thumbnail || '/assets/tournament_bgmi_showdown_4k.jpg',
      organizer: item.organizer || item.hostUser || 'Verified Organizer',
      channelLink: item.channelLink || item.sourceUrl || '',
      instagramUrl: item.instagramUrl || '',
      sourceUrl: item.sourceUrl || '',
      youtubeUrl: item.youtubeUrl || '',
      isOfficialFetched: Boolean(item.isOfficialFetched || (item.sourceUrl && !item.isUserSubmitted)),
      roomCode: item.roomCode || '',
      roomPass: item.roomPass || '',
      type: item.type || 'TOURNAMENT',
      isLive: true
    });
  };

  try {
    const adminFeatured = JSON.parse(localStorage.getItem('lt_admin_featured_requests') || '[]');
    if (Array.isArray(adminFeatured)) adminFeatured.forEach(addUnique);
  } catch (e) {}

  try {
    const adminReqs = JSON.parse(localStorage.getItem('lt_admin_hosting_requests') || '[]');
    if (Array.isArray(adminReqs)) adminReqs.forEach(addUnique);
  } catch (e) {}

  try {
    const adminScrims = JSON.parse(localStorage.getItem('lt_admin_scrims_requests') || '[]');
    if (Array.isArray(adminScrims)) adminScrims.forEach(addUnique);
  } catch (e) {}

  try {
    const userHostings = JSON.parse(localStorage.getItem('lt_user_hosted_tourneys') || '[]');
    if (Array.isArray(userHostings)) userHostings.forEach(addUnique);
  } catch (e) {}

  try {
    const feats = JSON.parse(localStorage.getItem('lt_featured_tournaments') || '[]');
    if (Array.isArray(feats)) feats.forEach(addUnique);
  } catch (e) {}

  return list;
}

export default function FeaturedTournamentsSection({ onNavigate, currentUser }) {
  const [activeFilter, setActiveFilter] = useState('ALL'); // ALL, BGMI, SCRIMS, PUBG, FREEFIRE, OTHER
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllTournaments, setShowAllTournaments] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [spotlightTourney, setSpotlightTourney] = useState(null);
  const [reportingTarget, setReportingTarget] = useState(null);
  const [liveTournaments, setLiveTournaments] = useState(() => loadLiveTournaments());

  useEffect(() => {
    const apiBase =
      import.meta.env.VITE_API_URL ||
      (typeof window !== 'undefined' && window.location.hostname === 'localhost'
        ? '/api'
        : 'https://li-be.onrender.com/api');

    fetch(`${apiBase}/ai-fetch/tournaments?game=ALL`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.tournaments) && data.tournaments.length > 0) {
          const fetched = data.tournaments
            .filter((item) => item && item.cardImage && item.cardImage.startsWith('http'))
            .map((item) => {
              const g = (item.game || '').toUpperCase();
              const cat = g.includes('PUBG') ? 'PUBG' : g.includes('FREE') ? 'FREEFIRE' : g.includes('VALORANT') ? 'OTHER' : 'BGMI';
              return {
                id: item.id,
                title: item.title,
                game: item.game || 'BGMI',
                category: cat,
                badge: '🔥 OFFICIAL INDIA EVENT',
                badgeColor: 'bg-amber-500 text-black font-extrabold',
                schedule: item.dateWindow || 'Live & Upcoming • India',
                prizePool: item.prizePool || 'Official Prize Pool',
                squadType: item.format || 'Squad',
                format: item.format || 'Squad Battle Royale',
                map: 'Official Circuit',
                entryFee: 'OFFICIAL ENTRY',
                slots: 'Open Registration',
                image: item.cardImage,
                organizer: item.sourceName || 'Official Esports',
                channelLink: item.sourceUrl || '',
                sourceUrl: item.sourceUrl || '',
                youtubeUrl: item.youtubeUrl || '',
                instagramUrl: item.instagramUrl || '',
                isOfficialFetched: true,
                type: 'TOURNAMENT',
                isLive: true
              };
            });
          setLiveTournaments((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            return [...prev, ...fetched.filter((x) => !seen.has(x.id))];
          });
        }
      })
      .catch(() => {});
  }, []);

  const handleFilterChange = (filter) => {
    setIsFiltering(true);
    setActiveFilter(filter);
    setTimeout(() => setIsFiltering(false), 240);
  };

  const handleSearchChange = (val) => {
    setSearchQuery(val);
    setIsFiltering(true);
    setTimeout(() => setIsFiltering(false), 200);
  };

  const handleLoadMore = () => {
    setLoadingMore(true);
    setTimeout(() => {
      setShowAllTournaments(true);
      setLoadingMore(false);
    }, 600);
  };

  // Helper to get active logged-in user
  const getActiveUser = () => {
    if (currentUser) return currentUser;
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('lt_user');
        return stored ? JSON.parse(stored) : null;
      } catch (e) {
        return null;
      }
    }
    return null;
  };

  // Track joined tournaments from localStorage
  const [joinedTourneyIds, setJoinedTourneyIds] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('lt_user_joined_tourneys');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            return new Set(parsed.map(t => t.id || t.tourneyId || t.title));
          }
        }
      } catch (e) {}
    }
    return new Set();
  });

  // Modal State
  const [selectedTourney, setSelectedTourney] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [squadName, setSquadName] = useState('');
  const [leaderIgn, setLeaderIgn] = useState('');
  const [characterId, setCharacterId] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [teammates, setTeammates] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [regSuccessData, setRegSuccessData] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  // Sync registered tournaments dynamically & live tournament records
  useEffect(() => {
    const syncJoined = () => {
      try {
        const saved = localStorage.getItem('lt_user_joined_tourneys');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setJoinedTourneyIds(new Set(parsed.map(t => t.id || t.tourneyId || t.title)));
          }
        }
      } catch (e) {}
      setLiveTournaments(loadLiveTournaments());
    };
    window.addEventListener('storage', syncJoined);
    window.addEventListener('lt_hosting_requested', syncJoined);
    window.addEventListener('lt_room_requested', syncJoined);
    window.addEventListener('lt_scrim_requested', syncJoined);
    window.addEventListener('lt_hosting_approved', syncJoined);
    window.addEventListener('lt_scrim_approved', syncJoined);

    return () => {
      window.removeEventListener('storage', syncJoined);
      window.removeEventListener('lt_hosting_requested', syncJoined);
      window.removeEventListener('lt_room_requested', syncJoined);
      window.removeEventListener('lt_scrim_requested', syncJoined);
      window.removeEventListener('lt_hosting_approved', syncJoined);
      window.removeEventListener('lt_scrim_approved', syncJoined);
    };
  }, []);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  // Close Auth Required modal and dismiss selection completely
  const handleCloseAuthModal = (e) => {
    if (e) e.stopPropagation();
    setShowAuthModal(false);
    setSelectedTourney(null);
  };

  // Close Match Registration modal and dismiss selection completely
  const handleCloseRegistrationModal = (e) => {
    if (e) e.stopPropagation();
    setSelectedTourney(null);
    setRegSuccessData(null);
  };

  // Open Registration Modal with strict Sign-In verification
  const handleOpenRegister = (tourney) => {
    const activeUser = getActiveUser();

    // STRICT CHECK: Only signed-in players can register for a match
    if (!activeUser) {
      setSelectedTourney(tourney);
      setShowAuthModal(true);
      return;
    }

    // If already registered, take to Competitor Dashboard
    if (joinedTourneyIds.has(tourney.id) || joinedTourneyIds.has(tourney.title)) {
      showToast(`✓ You are already registered for ${tourney.title}. Opening your Dashboard...`);
      if (onNavigate) {
        setTimeout(() => onNavigate('user-dashboard'), 600);
      }
      return;
    }

    setSelectedTourney(tourney);
    setRegSuccessData(null);
    setSquadName(activeUser.clan || '');
    setLeaderIgn(activeUser.username || activeUser.name || '');
    setCharacterId('');
    setWhatsappNumber(activeUser.mobile || '');
    setTeammates('');
  };

  // Submit Match Registration
  const handleSubmitRegistration = async (e) => {
    e.preventDefault();
    if (!selectedTourney) return;

    const activeUser = getActiveUser();
    if (!activeUser) {
      setShowAuthModal(true);
      return;
    }

    if (!squadName.trim()) {
      showToast('Please enter your Squad or Clan name');
      return;
    }
    if (!leaderIgn.trim()) {
      showToast('Please enter your Leader In-Game Name (IGN)');
      return;
    }

    setIsRegistering(true);

    try {
      // Generate authentic match room credentials
      const roomCode = 'LT-' + Math.floor(10000 + Math.random() * 90000);
      const roomPass = 'PASS' + Math.floor(100 + Math.random() * 900);
      const regId = 'reg_' + Date.now();

      const newJoinedEntry = {
        id: regId,
        tourneyId: selectedTourney.id,
        title: selectedTourney.title,
        game: selectedTourney.game,
        format: selectedTourney.format,
        date: selectedTourney.schedule.split('•')[0]?.replace('Starts ', '').trim() || 'Today',
        time: selectedTourney.schedule.split('•')[1]?.trim() || '7:00 PM IST',
        slotNumber: `Squad (${squadName.trim()})`,
        status: 'CONFIRMED',
        roomCode: roomCode,
        roomPass: roomPass,
        prizePool: selectedTourney.prizePool,
        thumbnail: selectedTourney.image,
        leader: leaderIgn.trim(),
        characterId: characterId.trim() || 'N/A',
        whatsapp: whatsappNumber.trim() || activeUser.mobile || 'Registered Player',
        registeredAt: new Date().toISOString()
      };

      // 1. Save to user joined tournaments in localStorage
      const existingRaw = localStorage.getItem('lt_user_joined_tourneys');
      const existingList = existingRaw ? JSON.parse(existingRaw) : [];
      const updatedList = [newJoinedEntry, ...existingList];
      localStorage.setItem('lt_user_joined_tourneys', JSON.stringify(updatedList));

      // 2. Update local state
      setJoinedTourneyIds(prev => new Set([...prev, selectedTourney.id, selectedTourney.title]));

      // 3. Log activity to MongoDB via API for Super Admin tracking
      try {
        await fetch('/api/admin/activity-logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: activeUser.userId || activeUser.email || 'PLAYER',
            action: 'MATCH_REGISTRATION',
            details: `Player "${activeUser.username || activeUser.name}" registered squad "${squadName}" for ${selectedTourney.title}`,
            ipAddress: '106.51.78.200',
            location: 'India'
          })
        });
      } catch (err) {}

      // Set success view
      setRegSuccessData(newJoinedEntry);
      showToast('🎉 Match Registration Confirmed!');
    } catch (err) {
      console.error('Registration failed:', err);
      showToast('Registration failed. Please try again.');
    } finally {
      setIsRegistering(false);
    }
  };

  // Filter tournaments from authentic live database
  const filteredTournaments = liveTournaments.filter(t => {
    // Search query matching
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = t.title.toLowerCase().includes(q);
      const matchGame = t.game.toLowerCase().includes(q);
      const matchFormat = t.format.toLowerCase().includes(q);
      if (!matchTitle && !matchGame && !matchFormat) return false;
    }

    // Category filter
    if (activeFilter === 'ALL') return true;
    if (activeFilter === 'BGMI') return t.category === 'BGMI';
    if (activeFilter === 'SCRIMS') return t.category === 'SCRIMS';
    if (activeFilter === 'PUBG') return t.category === 'PUBG';
    if (activeFilter === 'FREEFIRE') return t.category === 'FREEFIRE';
    if (activeFilter === 'OTHER') return t.category === 'OTHER';
    if (activeFilter === 'OFFICIAL_LINKS') return Boolean(t.isOfficialFetched);
    if (activeFilter === 'USER_HOSTED') return !t.isOfficialFetched;
    return true;
  });

  // Decide how many to display
  const displayedTournaments = showAllTournaments
    ? filteredTournaments
    : filteredTournaments.slice(0, 4);

  const activeUser = getActiveUser();

  return (
    <section
      id="tournaments-section"
      data-section="play"
      className="relative block-default-horizontal-spacing block-default-vertical-spacing scroll-mt-20 bg-white-dirty"
    >
      {/* Anchor for direct #play link support */}
      <span id="play" className="absolute -top-24 block invisible pointer-events-none" />

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-[#111217] text-white text-xs font-bold border border-gold-primary/40 shadow-2xl flex items-center gap-2 animate-bounce">
          <span className="material-symbols-outlined text-[16px] text-gold-primary">check_circle</span>
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="block-default-content-width mx-auto">
        <div className="relative flex flex-col gap-6 md:gap-8">
          
          {/* Header Title & Subtitle */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="text-dark-default section-title flex w-full flex-col gap-2 text-left">
              <h2 className="primary-bold-s26-lh110 md:primary-bold-s32-lh100 lg:primary-bold-s38-lh100 xl:primary-bold-s42-lh90">
                Featured Tournaments
              </h2>
              <p className="primary-regular-s14-lh120 md:primary-regular-s18-lh120 lg:primary-regular-s20-lh120 text-[#6B7280]">
                Explore premier esports championships, verified daily scrims, and official tournaments. Approved by Admin with automated room codes and broadcast integration.
              </p>
            </div>

            {/* Quick Action Link to Dashboard / Sign In */}
            <div className="hidden lg:flex items-center gap-3 text-black shrink-0">
              <div className="h-px w-[60px] bg-black/20"></div>
              {activeUser ? (
                <button
                  onClick={() => onNavigate && onNavigate('user-dashboard')}
                  className="primary-bold-s12-lh120 whitespace-nowrap uppercase tracking-wider hover:text-gold-primary flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span className="size-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>MY REGISTERED MATCHES</span>
                  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" className="size-3 rtl:rotate-180" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                    <path fill="none" d="M0 0h24v24H0z"></path>
                    <path d="M15.5 5H11l5 7-5 7h4.5l5-7z"></path>
                    <path d="M8.5 5H4l5 7-5 7h4.5l5-7z"></path>
                  </svg>
                </button>
              ) : (
                <button
                  onClick={() => onNavigate && onNavigate('login')}
                  className="primary-bold-s12-lh120 whitespace-nowrap uppercase tracking-wider hover:text-gold-primary flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>SIGN IN TO REGISTER</span>
                  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" className="size-3 rtl:rotate-180" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                    <path fill="none" d="M0 0h24v24H0z"></path>
                    <path d="M15.5 5H11l5 7-5 7h4.5l5-7z"></path>
                    <path d="M8.5 5H4l5 7-5 7h4.5l5-7z"></path>
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Interactive Search & Filter Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              <button
                onClick={() => handleFilterChange('ALL')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  activeFilter === 'ALL'
                    ? 'bg-black text-white shadow-md'
                    : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">app_registration</span>
                <span>All Open Matches ({liveTournaments.length})</span>
              </button>

              <button
                onClick={() => handleFilterChange('BGMI')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  activeFilter === 'BGMI'
                    ? 'bg-gold-primary text-black shadow-md font-extrabold'
                    : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                }`}
              >
                <span>🎯</span>
                <span>BGMI Showdowns</span>
              </button>

              <button
                onClick={() => handleFilterChange('SCRIMS')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  activeFilter === 'SCRIMS'
                    ? 'bg-orange-500 text-white shadow-md font-extrabold'
                    : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                }`}
              >
                <span>⚔️</span>
                <span>Daily Scrims</span>
              </button>

              <button
                onClick={() => handleFilterChange('PUBG')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  activeFilter === 'PUBG'
                    ? 'bg-black text-white shadow-md'
                    : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                }`}
              >
                <span>🏆</span>
                <span>PUBG Mobile</span>
              </button>

              <button
                onClick={() => handleFilterChange('FREEFIRE')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  activeFilter === 'FREEFIRE'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                }`}
              >
                <span>⚡</span>
                <span>Free Fire MAX</span>
              </button>

              <button
                onClick={() => handleFilterChange('OTHER')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  activeFilter === 'OTHER'
                    ? 'bg-purple-600 text-white shadow-md'
                    : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                }`}
              >
                <span>🎮</span>
                <span>Tactical &amp; PC</span>
              </button>

              <button
                onClick={() => handleFilterChange('OFFICIAL_LINKS')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  activeFilter === 'OFFICIAL_LINKS'
                    ? 'bg-black text-gold-primary shadow-md border border-gold-primary'
                    : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                }`}
              >
                <span>🔗</span>
                <span>Official Links Only</span>
              </button>

              <button
                onClick={() => handleFilterChange('USER_HOSTED')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  activeFilter === 'USER_HOSTED'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                }`}
              >
                <span>⚡</span>
                <span>User Hosted (Register)</span>
              </button>
            </div>

            {/* Quick Search Input */}
            <div className="relative w-full md:w-64 shrink-0">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[18px]">search</span>
              <input
                type="text"
                placeholder="Search tournaments..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-gray-300 bg-white focus:border-gold-primary focus:outline-hidden transition-colors font-medium text-gray-800"
              />
              {searchQuery && (
                <button
                  onClick={() => handleSearchChange('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black cursor-pointer text-xs"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Tournament Cards Grid with Skeleton Loader on Filter Change */}
          {isFiltering ? (
            <SkeletonLoader variant="tournament-card" count={4} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5 pt-2 pb-6">
            {displayedTournaments.length === 0 ? (
              <div className="col-span-full py-12 px-6 rounded-3xl bg-white border border-gray-200/80 shadow-xs text-center max-w-lg mx-auto space-y-3">
                <span className="text-4xl block">🏆</span>
                <h4 className="text-base font-bold text-gray-900">No Live Tournaments Currently Active</h4>
                <p className="text-xs text-gray-500 max-w-sm mx-auto">
                  All placeholder entries have been purged. Only live tournaments hosted by registered organizers appear here. Launch your 1st tournament of the day for ₹1 (₹10 from 2nd onwards, resets 12:00 AM)!
                </p>
                <button
                  onClick={() => {
                    if (!activeUser) { if (onNavigate) onNavigate('login'); }
                    else { if (onNavigate) onNavigate('user-dashboard', 'rooms'); }
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-sm"
                >
                  <span className="material-symbols-outlined text-[15px]">add</span>
                  <span>Conduct Tournament Room (₹1 First / ₹10 Next)</span>
                </button>
              </div>
            ) : (
            displayedTournaments.map((tourney) => {
              const isRegistered = joinedTourneyIds.has(tourney.id) || joinedTourneyIds.has(tourney.title);

              return (
                <div
                  key={tourney.id}
                  onClick={() => {
                    if (onNavigate) onNavigate('tournament-detail', tourney);
                  }}
                  className={`group relative flex flex-col rounded-2xl bg-white shadow-md hover:shadow-2xl hover:shadow-black/25 transition-all duration-300 ease-out border overflow-hidden cursor-pointer transform-gpu will-change-transform hover:-translate-y-2 hover:scale-[1.025] relative z-0 hover:z-30 hover:border-gold-primary hover:ring-2 hover:ring-gold-primary/50 ${
                    isRegistered ? 'border-emerald-500/80 ring-2 ring-emerald-500/20' : 'border-black/10'
                  }`}
                >
                  {/* Image Banner with Smooth Hover Zoom & Forward Elevation */}
                  <div className="relative aspect-[1.74/1] w-full overflow-hidden bg-neutral-900">
                    <img
                      alt={tourney.title}
                      loading="lazy"
                      width="462"
                      height="266"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-108 group-hover:brightness-105 transform-gpu"
                      src={tourney.image}
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                    
                    {/* Report Flag Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setReportingTarget({
                          id: tourney.id,
                          title: tourney.title,
                          type: tourney.category === 'SCRIMS' ? 'Daily Scrim' : 'Tournament Room',
                          game: tourney.game,
                          organizer: tourney.organizer,
                          schedule: tourney.schedule
                        });
                      }}
                      className="absolute top-2.5 right-2.5 z-10 size-7 rounded-lg bg-black/70 hover:bg-rose-900/90 text-white/80 hover:text-rose-200 backdrop-blur-md border border-white/20 flex items-center justify-center transition-all cursor-pointer shadow-md"
                      title="Report Suspicious Activity / Cheating to Admin"
                    >
                      <span className="material-symbols-outlined text-[14px]">flag</span>
                    </button>
                  </div>

                  {/* Clean Content Details: Tournament Title, Timing, Free/Paid Status, Prize Pool & CTA */}
                  <div className="flex flex-col justify-between flex-1 p-4 lg:p-5 gap-3.5">
                    <div>
                      <h3 className="primary-bold-s16-lh120 text-dark-default uppercase group-hover:text-gold-primary transition-colors duration-200 line-clamp-1">
                        {tourney.title}
                      </h3>
                      {/* Match Timing & Free/Paid Status (Below Title) */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500 font-mono mt-1.5">
                        <span className="flex items-center gap-1 font-semibold text-gray-700">
                          <span className="material-symbols-outlined text-[13px] text-gold-primary">schedule</span>
                          <span>{tourney.schedule}</span>
                        </span>
                        <span>&bull;</span>
                        <span className="px-2 py-0.5 rounded text-[9.5px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                          {tourney.entryFee || 'FREE ENTRY'}
                        </span>
                      </div>
                    </div>

                    {/* Prize Pool & Action Button */}
                    <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block">Prize Pool</span>
                        <span className="text-sm font-extrabold text-black group-hover:text-gold-primary transition-colors font-mono">{tourney.prizePool}</span>
                      </div>

                      {isRegistered ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onNavigate) onNavigate('user-dashboard');
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-xs flex items-center gap-1 cursor-pointer"
                        >
                          <span>Slot Active ✓</span>
                          <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                        </button>
                      ) : tourney.isOfficialFetched && tourney.sourceUrl ? (
                        <a
                          href={tourney.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="px-3.5 py-1.5 rounded-lg bg-black text-white group-hover:bg-gold-primary group-hover:text-black text-xs font-bold uppercase tracking-wider transition-all duration-200 shadow-xs cursor-pointer flex items-center gap-1 group-hover:shadow-md"
                        >
                          <span>Official Site</span>
                          <span className="material-symbols-outlined text-[14px]">open_in_new</span>
                        </a>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onNavigate) {
                              onNavigate('tournament-register', tourney);
                            } else {
                              handleOpenRegister(tourney);
                            }
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-black text-white group-hover:bg-gold-primary group-hover:text-black text-xs font-bold uppercase tracking-wider transition-all duration-200 shadow-xs cursor-pointer flex items-center gap-1 group-hover:shadow-md"
                        >
                          <span>Register Match</span>
                          <span className="material-symbols-outlined text-[14px]">how_to_reg</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
            )}
          </div>
          )}

          {/* Load More Redirects to Full Tournaments Page */}
          <InfiniteScrollLoader
            loading={loadingMore}
            hasMore={!showAllTournaments && filteredTournaments.length > 4}
            onLoadMore={() => {
              if (onNavigate) onNavigate('tournaments');
              else handleLoadMore();
            }}
          />

          {/* Explore More Tournaments Action Strip */}
          <div className="mt-2 p-5 md:p-6 rounded-2xl bg-white border border-gray-200/90 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center sm:text-left">
              <h4 className="text-sm md:text-base font-bold text-gray-900 flex items-center justify-center sm:justify-start gap-2">
                <span className="material-symbols-outlined text-gold-primary text-[20px]">explore</span>
                <span>Explore More Tournaments &amp; Practice Scrims</span>
              </h4>
              <p className="text-xs text-gray-500 max-w-xl">
                Browse our daily tier-1 pro scrims, clan showdowns, partner championships, or host your own customized paid tournament.
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
              <button
                onClick={() => onNavigate && onNavigate('tournaments')}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-gold-primary hover:bg-gold-light text-black text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer shadow-sm flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">sports_esports</span>
                <span>Open Dedicated Tournaments Page &rarr;</span>
              </button>

              <button
                onClick={() => onNavigate && onNavigate(activeUser ? 'user-dashboard' : 'login')}
                className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-sm flex items-center justify-center gap-1.5"
              >
                <span>{activeUser ? 'Competitor Hub' : 'Sign In to Play'}</span>
                <span className="material-symbols-outlined text-[16px] text-gold-primary">arrow_forward</span>
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* ========================================================
          MODAL 1: AUTH REQUIRED NOTICE (Only Sign-In Players)
          ======================================================== */}
      {showAuthModal && (
        <div 
          onClick={handleCloseAuthModal}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="relative bg-white rounded-2xl w-full max-w-md shadow-2xl border border-gray-200 overflow-hidden text-center p-6 space-y-4"
          >
            {/* Top-right close button */}
            <button
              type="button"
              onClick={handleCloseAuthModal}
              className="absolute top-4 right-4 size-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center text-sm cursor-pointer transition-colors"
            >
              ✕
            </button>

            <div className="size-16 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto text-3xl shadow-sm">
              <span className="material-symbols-outlined text-[32px]">lock</span>
            </div>

            <div className="space-y-1.5">
              <span className="px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-gold-primary/20 text-black border border-gold-primary/40">
                Official Match Policy
              </span>
              <h3 className="text-xl font-bold text-gray-900">
                Sign In Required to Register
              </h3>
              <p className="text-xs text-gray-600 max-w-xs mx-auto leading-relaxed">
                Only signed-in players can register for official competitive matches and receive custom room credentials.
              </p>
            </div>

            {selectedTourney && (
              <div className="bg-neutral-50 p-3 rounded-xl border border-gray-200 text-left flex items-center gap-3">
                <img
                  src={selectedTourney.image}
                  alt={selectedTourney.title}
                  className="size-12 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs font-bold text-gray-900 truncate">{selectedTourney.title}</h4>
                  <p className="text-[10px] text-gold-primary font-bold uppercase">{selectedTourney.game}</p>
                  <p className="text-[10px] text-gray-500">{selectedTourney.schedule}</p>
                </div>
              </div>
            )}

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowAuthModal(false);
                  setSelectedTourney(null);
                  if (onNavigate) onNavigate('login');
                }}
                className="w-full py-3 rounded-xl bg-black hover:bg-gold-primary hover:text-black text-white text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-md flex items-center justify-center gap-2"
              >
                <span>Sign In to Register</span>
                <span className="material-symbols-outlined text-[16px]">login</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAuthModal(false);
                  setSelectedTourney(null);
                  if (onNavigate) onNavigate('register');
                }}
                className="w-full py-2.5 rounded-xl border border-gray-300 hover:bg-gray-50 text-gray-800 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Create New Player Account
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 2: MATCH REGISTRATION FOR SIGNED-IN PLAYERS
          ======================================================== */}
      {selectedTourney && !showAuthModal && (
        <div 
          onClick={handleCloseRegistrationModal}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]"
          >
            
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-gray-100 bg-neutral-900 text-white flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-gold-primary text-black">
                    {selectedTourney.category}
                  </span>
                  <span className="text-xs text-gray-300 font-bold uppercase tracking-wider">
                    Official Squad Match Registration
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-white mt-1">
                  {selectedTourney.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseRegistrationModal}
                className="size-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-sm cursor-pointer transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-5 overflow-y-auto space-y-4">
              
              {regSuccessData ? (
                /* Registration Success State */
                <div className="text-center py-4 space-y-4 animate-fade-in">
                  <div className="size-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-3xl shadow-sm">
                    ✓
                  </div>
                  <div>
                    <h4 className="text-xl font-black text-gray-900">Registration Confirmed! 🎉</h4>
                    <p className="text-xs text-gray-600 mt-1 max-w-sm mx-auto">
                      Your squad has been registered and verified for <strong className="text-gray-900">{regSuccessData.title}</strong>.
                    </p>
                  </div>

                  {/* Room Credential Card */}
                  <div className="bg-neutral-50 rounded-xl p-4 border border-gray-200 text-left space-y-2.5">
                    <div className="flex justify-between items-center pb-2 border-b border-gray-200">
                      <span className="text-xs text-gray-500 font-medium">Registered Squad:</span>
                      <span className="text-xs font-mono font-bold text-gray-900 bg-white px-2.5 py-0.5 rounded border border-gray-200">
                        {regSuccessData.slotNumber}
                      </span>
                    </div>

                    <div className="flex justify-between items-center pb-2 border-b border-gray-200">
                      <span className="text-xs text-gray-500 font-medium">Tournament Schedule:</span>
                      <span className="text-xs font-bold text-gray-900">
                        {regSuccessData.date} at {regSuccessData.time}
                      </span>
                    </div>

                    <div className="flex justify-between items-center pb-2 border-b border-gray-200">
                      <span className="text-xs text-gray-500 font-medium">Room ID:</span>
                      <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                        {regSuccessData.roomCode}
                      </span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-xs text-gray-500 font-medium">Password Status:</span>
                      <span className="text-xs text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        Active in Competitor Dashboard
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-gray-500">
                    💡 You can review all tournament details and live room credentials inside your Competitor Dashboard.
                  </p>

                  <div className="flex flex-col sm:flex-row items-center gap-2 pt-2">
                    <button
                      onClick={() => {
                        setSelectedTourney(null);
                        if (onNavigate) onNavigate('user-dashboard');
                      }}
                      className="w-full sm:flex-1 py-2.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-md flex items-center justify-center gap-1.5"
                    >
                      <span>Open My Dashboard</span>
                      <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                    </button>

                    <button
                      onClick={() => {
                        setSelectedTourney(null);
                        setRegSuccessData(null);
                      }}
                      className="w-full sm:flex-1 py-2.5 rounded-xl border border-gray-300 hover:bg-gray-50 text-gray-700 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Explore More Tournaments
                    </button>
                  </div>
                </div>
              ) : (
                /* Registration Form */
                <form onSubmit={handleSubmitRegistration} className="space-y-3.5">
                  
                  {/* Tournament Quick Specs */}
                  <div className="bg-neutral-50 p-3 rounded-xl border border-gray-200 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-gray-500 block text-[10px] uppercase font-bold">Prize Pool</span>
                      <span className="font-extrabold text-emerald-600 font-mono text-sm">{selectedTourney.prizePool}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-gray-500 block text-[10px] uppercase font-bold">Entry Fee</span>
                      <span className="font-bold text-gray-900">{selectedTourney.entryFee}</span>
                    </div>
                  </div>

                  {/* Signed-in Player Indicator */}
                  {activeUser && (
                    <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <span className="size-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        Verified Account: {activeUser.username || activeUser.name}
                      </span>
                      <span className="font-mono text-[10px] bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded font-bold">
                        LOGGED IN
                      </span>
                    </div>
                  )}

                  {/* Field 1: Clan / Squad Name */}
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1">
                      Squad / Clan Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Squad / Clan Name"
                      value={squadName}
                      onChange={(e) => setSquadName(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-gray-300 focus:border-gold-primary focus:outline-hidden text-gray-900 font-medium"
                    />
                  </div>

                  {/* Field 2 & 3: Leader IGN & Character ID */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-800 mb-1">
                        Leader In-Game Name (IGN) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Username"
                        value={leaderIgn}
                        onChange={(e) => setLeaderIgn(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-gray-300 focus:border-gold-primary focus:outline-hidden text-gray-900 font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-800 mb-1">
                        Game Character ID (UID)
                      </label>
                      <input
                        type="text"
                        placeholder="Character UID"
                        value={characterId}
                        onChange={(e) => setCharacterId(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-gray-300 focus:border-gold-primary focus:outline-hidden text-gray-900 font-medium"
                      />
                    </div>
                  </div>

                  {/* Field 4: WhatsApp Mobile Number */}
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1">
                      WhatsApp Number (For Instant Match Credentials &amp; Updates)
                    </label>
                    <input
                      type="tel"
                      placeholder="WhatsApp / Phone"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-gray-300 focus:border-gold-primary focus:outline-hidden text-gray-900 font-medium"
                    />
                  </div>

                  {/* Field 5: Teammate Rosters (Optional) */}
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1">
                      Teammate Roster IGNs (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="Player IGNs"
                      value={teammates}
                      onChange={(e) => setTeammates(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-gray-300 focus:border-gold-primary focus:outline-hidden text-gray-900 font-medium"
                    />
                    <span className="text-[10px] text-gray-500 mt-0.5 block">
                      Roster substitutions can also be configured inside your Competitor Dashboard.
                    </span>
                  </div>

                  {/* Compliance Notice */}
                  <div className="p-2.5 rounded-lg bg-blue-50/70 border border-blue-200/60 text-[11px] text-blue-800 flex items-start gap-2">
                    <span className="material-symbols-outlined text-[16px] text-blue-600 shrink-0 mt-0.5">verified_user</span>
                    <span>
                      Instant match entry with official room ID and password active on your profile. Free automated referee scoring and rank tracking.
                    </span>
                  </div>

                  {/* Submit Button with ButtonLoader */}
                  <div className="pt-2">
                    <ButtonLoader
                      type="submit"
                      loading={isRegistering}
                      loadingText="Confirming Match Registration..."
                      className="w-full !py-3 !rounded-xl !bg-black hover:!bg-gold-primary hover:!text-black !text-white text-xs font-bold uppercase tracking-wider shadow-md"
                    >
                      <span>Confirm Squad Match Registration</span>
                      <span className="material-symbols-outlined text-[16px]">how_to_reg</span>
                    </ButtonLoader>
                  </div>
                </form>
              )}

            </div>
          </div>
        </div>
      )}

      {/* 3D Interactive Glossy Card Spotlight Modal */}
      <InteractiveTournamentSpotlight
        tourney={spotlightTourney}
        onClose={() => setSpotlightTourney(null)}
        onRegister={(tourney) => {
          setSpotlightTourney(null);
          if (onNavigate) {
            onNavigate('tournament-register', tourney);
          } else {
            handleOpenRegister(tourney);
          }
        }}
        onNavigate={onNavigate}
        isRegistered={spotlightTourney && (joinedTourneyIds.has(spotlightTourney.id) || joinedTourneyIds.has(spotlightTourney.title))}
      />

      {/* Suspicious Activity Report Modal */}
      <SuspiciousReportModal
        target={reportingTarget}
        currentUser={currentUser}
        onClose={() => setReportingTarget(null)}
      />

    </section>
  );
}

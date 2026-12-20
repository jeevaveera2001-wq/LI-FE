import React, { useState, useEffect, Component } from 'react';
import Sidebar from './components/Sidebar';
import HeroSection from './components/HeroSection';
import NewsletterSection from './components/NewsletterSection';
import GamesSection from './components/GamesSection';
import FeaturedTournamentsSection from './components/FeaturedTournamentsSection';
import ChampionshipTrophySection from './components/ChampionshipTrophySection';
import HostTournamentsSection from './components/HostTournamentsSection';
import RecapsSection from './components/RecapsSection';
import PartnersSection from './components/PartnersSection';
import Footer from './components/Footer';
import AuthPage from './components/AuthPage';
import SuperAdminDashboard from './components/SuperAdminDashboard';
import UserDashboard from './components/UserDashboard';
import UserMenu from './components/UserMenu';
import AboutPage from './components/AboutPage';
import TournamentsPage from './components/TournamentsPage';
import TournamentRegistrationPage from './components/TournamentRegistrationPage';
import PreviousFinishedMatchesSection from './components/PreviousFinishedMatchesSection';
import PartnershipPage from './components/PartnershipPage';
import BlogsPage from './components/BlogsPage';
import TournamentDetailPage from './components/TournamentDetailPage';
import AllLiveStreamsPage from './components/AllLiveStreamsPage';
import ChampionshipRegistrationPage from './components/ChampionshipRegistrationPage';
import HostTournamentPage from './components/HostTournamentPage';
import EsportsNewsSection from './components/EsportsNewsSection';
import ContactUsSection from './components/ContactUsSection';
import FloatingCommunityChat from './components/FloatingCommunityChat';
import FloatingNotificationCenter from './components/FloatingNotificationCenter';
import { fetchUserProfile } from './services/cloudSync';
import { TopProgressBar, FullScreenLoader, PullToRefreshLoader, LoadersShowcaseModal } from './components/loaders';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('App ErrorBoundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md bg-neutral-900 border border-white/20 rounded-2xl p-8 shadow-2xl">
            <h2 className="text-xl font-bold text-gold-primary mb-2">LiveTournaments.in Hub</h2>
            <p className="text-sm text-gray-300 mb-6">
              A temporary interface issue occurred. Click below to refresh and return to the main arena.
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false });
                window.location.href = '/';
              }}
              className="px-6 py-2.5 rounded-xl bg-gold-primary text-black font-bold text-xs uppercase tracking-wider hover:bg-gold-light transition-all"
            >
              Return to Home Arena
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('lt_user');
        return stored ? JSON.parse(stored) : null;
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  const [selectedRegistrationTourney, setSelectedRegistrationTourney] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('lt_active_reg_tourney');
        return stored ? JSON.parse(stored) : null;
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  useEffect(() => {
    if (!currentUser?.email) return;

    const syncLiveProfile = () => {
      fetchUserProfile(currentUser.email).then(profile => {
        if (profile) {
          setCurrentUser(prev => {
            if (!prev) return prev;
            const isChanged = prev.role !== profile.role ||
                              prev.isVip !== profile.isVip ||
                              prev.hasBroadcastVip !== profile.hasBroadcastVip ||
                              prev.hasFeaturedApproval !== profile.hasFeaturedApproval ||
                              prev.hasScrimsApproval !== profile.hasScrimsApproval ||
                              prev.hasTourneyApproval !== profile.hasTourneyApproval ||
                              prev.tier !== profile.tier;
            if (!isChanged) return prev;
            const updated = {
              ...prev,
              ...profile
            };
            localStorage.setItem('lt_user', JSON.stringify(updated));
            window.dispatchEvent(new Event('lt_user_updated'));
            return updated;
          });
        }
      }).catch(() => {});
    };

    syncLiveProfile();
    const pollInterval = setInterval(syncLiveProfile, 3000);
    return () => clearInterval(pollInterval);
  }, [currentUser?.email]);

  // Synchronize deleted user revocation (force logout if deleted by Super Admin)
  useEffect(() => {
    if (!currentUser) return;

    const checkUserDeletion = () => {
      try {
        const deletedRaw = localStorage.getItem('lt_deleted_user_identifiers');
        if (deletedRaw) {
          const list = JSON.parse(deletedRaw);
          if (Array.isArray(list)) {
            const uId = currentUser.id || currentUser.userId;
            const uEmail = currentUser.email ? currentUser.email.toLowerCase() : '';
            const uName = currentUser.username ? currentUser.username.toLowerCase() : '';
            if (
              (uId && list.includes(uId)) ||
              (uEmail && list.includes(uEmail)) ||
              (uName && list.includes(uName))
            ) {
              localStorage.removeItem('lt_user');
              setCurrentUser(null);
              navigateTo('home');
            }
          }
        }
      } catch (e) {}
    };

    checkUserDeletion();
    window.addEventListener('storage', checkUserDeletion);
    window.addEventListener('lt_refresh_dashboard', checkUserDeletion);
    return () => {
      window.removeEventListener('storage', checkUserDeletion);
      window.removeEventListener('lt_refresh_dashboard', checkUserDeletion);
    };
  }, [currentUser]);

  const isStaffOrAdminUser = (u) => Boolean(
    u && (
      ['superadmin', 'super_admin', 'admin', 'digital_marketing_manager', 'operations_manager'].includes((u.role || '').toLowerCase()) ||
      (u.email || '').toLowerCase().trim() === 'superadmin@lt.in' ||
      u.isSuperAdmin === true
    )
  );

  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      let storedStaff = false;
      try {
        const raw = localStorage.getItem('lt_user');
        if (raw) storedStaff = isStaffOrAdminUser(JSON.parse(raw));
      } catch (e) {}

      if (path.includes('host-tournament') || hash.includes('host-tournament')) return 'host-tournament';
      if (storedStaff) return 'admin-dashboard';

      if (path.includes('admin') || hash.includes('admin')) {
        return 'login';
      }
      if (path.includes('dashboard') || hash.includes('dashboard')) return 'user-dashboard';
      if (path.includes('login') || hash.includes('login')) return 'login';
      if (path.includes('register') || hash.includes('register')) return 'register';
      if (path.includes('about') || hash.includes('about')) return 'about';
      if (path.includes('tournament-register') || hash.includes('tournament-register')) return 'tournament-register';
      if (path.includes('tournaments') || hash.includes('tournaments')) return 'tournaments';
      if (path.includes('partners') || hash.includes('partners')) return 'partners';
      if (path.includes('blogs') || hash.includes('blogs')) return 'blogs';
      if (path.includes('tournament-detail') || hash.includes('tournament-detail')) return 'tournament-detail';
      if (path.includes('live-streams') || hash.includes('live-streams')) return 'live-streams';
      if (path.includes('championship-register') || hash.includes('championship-register')) return 'championship-register';
    }
    return 'home';
  });

  useEffect(() => {
    if (isStaffOrAdminUser(currentUser) && currentPage !== 'admin-dashboard' && currentPage !== 'host-tournament') {
      setCurrentPage('admin-dashboard');
      if (typeof window !== 'undefined' && !window.location.pathname.toLowerCase().includes('admin')) {
        window.history.replaceState({ page: 'admin-dashboard' }, '', '/admin');
      }
    }
  }, [currentUser, currentPage]);

  // Global Loaders & Live Update Detection State
  const APP_VERSION = '2026.12.17.5';
  const [updateAvailableInfo, setUpdateAvailableInfo] = useState(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showLoadersModal, setShowLoadersModal] = useState(false);
  const [fullScreenLoading, setFullScreenLoading] = useState(false);

  const navigateTo = (page, param) => {
    setIsNavigating(true);
    setTimeout(() => setIsNavigating(false), 450);

    // Logged-in Admins & Staff always redirect to Admin/Staff Dashboard instead of public home/showcase pages
    if (isStaffOrAdminUser(currentUser) && page !== 'admin-dashboard' && page !== 'host-tournament') {
      setCurrentPage('admin-dashboard');
      if (typeof window !== 'undefined') {
        window.history.pushState({ page: 'admin-dashboard' }, '', '/admin');
      }
      return;
    }

    // Security Gate: Protect admin dashboard from unauthorized navigation
    if (page === 'admin-dashboard') {
      const isStaffOrAdmin = currentUser && (
        ['superadmin', 'super_admin', 'admin', 'digital_marketing_manager', 'operations_manager'].includes((currentUser.role || '').toLowerCase()) ||
        currentUser.email === 'superadmin@lt.in' ||
        currentUser.isSuperAdmin === true
      );
      if (!isStaffOrAdmin) {
        setCurrentPage('login');
        if (typeof window !== 'undefined') {
          window.history.pushState({ page: 'login' }, '', '/login');
        }
        return;
      }
    }

    if (page === 'user-dashboard' && param) {
      setSelectedRegistrationTourney(param);
    }
    if ((page === 'tournament-register' || page === 'tournament-detail') && param && typeof param === 'object') {
      setSelectedRegistrationTourney(param);
      try {
        localStorage.setItem('lt_active_reg_tourney', JSON.stringify(param));
      } catch (e) {}
    }

    setCurrentPage(page);
    if (typeof window !== 'undefined') {
      let targetUrl = '/';
      if (page === 'admin-dashboard') targetUrl = '/admin';
      else if (page === 'user-dashboard') targetUrl = '/dashboard';
      else if (page === 'about') targetUrl = '/about';
      else if (page === 'tournaments') targetUrl = '/tournaments';
      else if (page === 'tournament-register') targetUrl = '/tournament-register';
      else if (page === 'partners') targetUrl = '/partners';
      else if (page === 'blogs') targetUrl = '/blogs';
      else if (page === 'tournament-detail') targetUrl = '/tournament-detail';
      else if (page === 'host-tournament') targetUrl = '/host-tournament';
      else if (page === 'live-streams') targetUrl = '/live-streams';
      else if (page === 'championship-register') targetUrl = '/championship-register';
      else if (page !== 'home') targetUrl = `/${page}`;

      if (param && typeof param === 'string') {
        targetUrl += `#${param}`;
      }

      window.history.pushState({ page, param }, '', targetUrl);
      if (param && typeof param === 'string') {
        setTimeout(() => {
          const el = document.getElementById(param);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 150);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const handlePullRefresh = () => {
    setIsRefreshing(true);
    setIsNavigating(true);
    setTimeout(() => {
      setIsRefreshing(false);
      setIsNavigating(false);
    }, 1200);
  };

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    if (user && (user.role === 'superadmin' || user.email === 'superadmin@lt.in')) {
      navigateTo('admin-dashboard');
    } else {
      navigateTo('user-dashboard');
    }
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem('lt_user');
    } catch (e) {}
    setCurrentUser(null);
    setSelectedRegistrationTourney(null);
    setCurrentPage('home');
    if (typeof window !== 'undefined') {
      window.history.pushState({ page: 'home' }, '', '/');
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      if (path.includes('admin') || hash.includes('admin')) {
        let isSuper = currentUser && (
          currentUser.role === 'superadmin' || 
          currentUser.role === 'SUPERADMIN' || 
          currentUser.email === 'superadmin@lt.in' || 
          currentUser.isSuperAdmin === true
        );
        if (!isSuper) {
          try {
            const raw = localStorage.getItem('lt_user');
            if (raw) {
              const u = JSON.parse(raw);
              isSuper = u && (u.role === 'superadmin' || u.role === 'SUPERADMIN' || u.email === 'superadmin@lt.in' || u.isSuperAdmin === true);
            }
          } catch (e) {}
        }
        if (isSuper) {
          setCurrentPage('admin-dashboard');
        } else {
          setCurrentPage('login');
        }
      } else if (path.includes('dashboard') || hash.includes('dashboard')) {
        setCurrentPage('user-dashboard');
      } else if (path.includes('login') || hash.includes('login')) {
        setCurrentPage('login');
      } else if (path.includes('register') || hash.includes('register')) {
        setCurrentPage('register');
      } else if (path.includes('about') || hash.includes('about')) {
        setCurrentPage('about');
      } else if (path.includes('tournament-register') || hash.includes('tournament-register')) {
        setCurrentPage('tournament-register');
      } else if (path.includes('tournaments') || hash.includes('tournaments')) {
        setCurrentPage('tournaments');
      } else if (path.includes('partners') || hash.includes('partners')) {
        setCurrentPage('partners');
      } else if (path.includes('contact') || hash.includes('contact')) {
        setCurrentPage('contact');
      } else if (path.includes('championship-register') || hash.includes('championship-register')) {
        setCurrentPage('championship-register');
      } else {
        setCurrentPage('home');
        if (window.location.hash) {
          const hashId = window.location.hash.replace('#', '');
          setTimeout(() => {
            const el = document.getElementById(hashId);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 150);
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    
    // Check initial hash on mount
    if (typeof window !== 'undefined' && window.location.hash) {
      const hashId = window.location.hash.replace('#', '');
      setTimeout(() => {
        const el = document.getElementById(hashId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 300);
    }

    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Poll /version.json so every connected user gets an instant "Update Available" banner
  useEffect(() => {
    const checkVersion = () => {
      fetch('/version.json', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.version && data.version !== APP_VERSION) {
            setUpdateAvailableInfo(data);
          }
        })
        .catch(() => {});
    };
    checkVersion();
    const timer = setInterval(checkVersion, 60 * 1000);
    window.addEventListener('focus', checkVersion);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', checkVersion);
    };
  }, []);

  return (
    <ErrorBoundary>
      {/* 3. Top Progress Bar for Page Navigation & Transitions */}
      <TopProgressBar active={isNavigating || isRefreshing} />

      {/* Live App Update Banner for All Users */}
      {updateAvailableInfo && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[120] max-w-md w-[92%] bg-black text-white border border-gold-primary rounded-2xl px-4 py-3 shadow-2xl flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-black text-gold-primary uppercase tracking-wider">🚀 Update Available</p>
            <p className="text-[11px] text-gray-300 truncate">
              {updateAvailableInfo.notes || 'New features & live tournament updates are ready.'}
            </p>
          </div>
          <button
            onClick={() => {
              try { localStorage.removeItem('lt_platform_settings'); } catch (e) {}
              window.location.reload();
            }}
            className="px-3.5 py-1.5 rounded-xl bg-gold-primary hover:bg-gold-light text-black text-xs font-black uppercase shrink-0 cursor-pointer"
          >
            Update
          </button>
        </div>
      )}

      <div className="flex min-h-screen flex-col antialiased MQe55a_variable ExPGsG_variable JZWkmW_variable Ia0HiG_variable eSu7da_variable wat7GG_variable n_j4Eq_variable gsYqIG_variable">
        <a className="skip-link primary-bold-s14-lh120 webview-hide" href="#main-content">
          Skip to main content
        </a>

        {/* SUPER ADMIN LIVE DASHBOARD - Dedicated SaaS Command Portal (Exact Nagulan Layout) */}
        {currentPage === 'admin-dashboard' ? (
          <SuperAdminDashboard
            currentUser={currentUser}
            onNavigate={navigateTo}
            onLogout={handleLogout}
          />
        ) : currentPage === 'user-dashboard' ? (
          <UserDashboard
            currentUser={currentUser}
            initialTab={selectedRegistrationTourney === 'broadcast' ? 'broadcast' : (typeof window !== 'undefined' && window.location.hash ? window.location.hash.replace('#', '') : 'dashboard')}
            onNavigate={navigateTo}
            onLogout={handleLogout}
          />
        ) : currentPage === 'login' || currentPage === 'register' ? (
          <AuthPage
            initialMode={currentPage === 'register' ? 'register' : 'login'}
            onNavigate={navigateTo}
            onNavigateHome={() => navigateTo('home')}
            onLoginSuccess={handleLoginSuccess}
          />
        ) : (
          /* HOME & ABOUT ARENA SHELL */
          <PullToRefreshLoader onRefresh={handlePullRefresh} isRefreshing={isRefreshing}>
            {/* User Menu Header Dropdown Option */}
            <UserMenu
              currentUser={currentUser}
              onNavigate={navigateTo}
              onLogout={handleLogout}
            />

            {/* Left Sidebar Navigation */}
            <Sidebar
              onNavigate={navigateTo}
              currentPage={currentPage}
              currentUser={currentUser}
            />

            {/* Main Content Area */}
            <main
              className="bg-white-dirty flex h-full flex-1 flex-col lg:ps-sidebar-width min-h-screen"
              id="main-content"
              tabIndex={-1}
            >
              {currentPage === 'about' ? (
                <AboutPage
                  currentUser={currentUser}
                  onNavigate={navigateTo}
                />
              ) : currentPage === 'tournaments' ? (
                <TournamentsPage
                  currentUser={currentUser}
                  onNavigate={navigateTo}
                />
              ) : currentPage === 'tournament-register' ? (
                <TournamentRegistrationPage
                  tourney={selectedRegistrationTourney}
                  currentUser={currentUser}
                  onNavigate={navigateTo}
                />
              ) : currentPage === 'partners' ? (
                <PartnershipPage
                  currentUser={currentUser}
                  onNavigate={navigateTo}
                />
              ) : currentPage === 'blogs' ? (
                <BlogsPage
                  currentUser={currentUser}
                  onNavigate={navigateTo}
                />
              ) : currentPage === 'tournament-detail' ? (
                <TournamentDetailPage
                  tourney={selectedRegistrationTourney}
                  currentUser={currentUser}
                  onNavigate={navigateTo}
                />
              ) : currentPage === 'live-streams' ? (
                <AllLiveStreamsPage
                  onNavigate={navigateTo}
                />
              ) : currentPage === 'contact' ? (
                <div className="relative block-default-horizontal-spacing block-default-vertical-spacing w-full min-h-screen">
                  <div className="block-default-content-width mx-auto flex flex-col gap-6 md:gap-8">
                    <div className="flex items-center gap-2 pt-2">
                      <button
                        onClick={() => navigateTo('home')}
                        className="flex items-center gap-1.5 text-dark-default hover:text-gold-primary primary-bold-s12-lh120 uppercase transition-colors cursor-pointer"
                      >
                        <span>&larr; Home Arena</span>
                      </button>
                      <span className="text-[#858585]">&bull;</span>
                      <span className="primary-bold-s12-lh120 uppercase tracking-wider text-gold-primary">
                        Contact Us
                      </span>
                    </div>
                    <ContactUsSection onNavigate={navigateTo} currentUser={currentUser} />
                  </div>
                </div>
              ) : currentPage === 'championship-register' ? (
                <ChampionshipRegistrationPage
                  currentUser={currentUser}
                  onNavigate={navigateTo}
                />
              ) : currentPage === 'host-tournament' ? (
                <HostTournamentPage
                  currentUser={currentUser}
                  onNavigate={navigateTo}
                />
              ) : (
                <>
                  <HeroSection onNavigate={navigateTo} />
                  <NewsletterSection />
                  <GamesSection onNavigate={navigateTo} />
                  <FeaturedTournamentsSection onNavigate={navigateTo} currentUser={currentUser} />
                  <HostTournamentsSection onNavigate={navigateTo} currentUser={currentUser} />
                  <ChampionshipTrophySection onNavigate={navigateTo} />
                  {/* Hidden for now per user request — keep code intact for future */}
                  {false && <PreviousFinishedMatchesSection onNavigate={navigateTo} currentUser={currentUser} />}
                  <EsportsNewsSection onNavigate={navigateTo} />
                  <RecapsSection />
                  <PartnersSection onNavigate={navigateTo} />
                  <ContactUsSection onNavigate={navigateTo} currentUser={currentUser} />
                </>
              )}
            </main>

            {/* Footer */}
            <Footer />
          </PullToRefreshLoader>
        )}

        {/* Full Screen Esports Loader */}
        <FullScreenLoader
          isOpen={fullScreenLoading}
          onClose={() => setFullScreenLoading(false)}
        />

        {/* Floating Notifications & Community Chat (Hidden on Admin/Staff/User Dashboards) */}
        {currentPage !== 'admin-dashboard' && currentPage !== 'user-dashboard' && (
          <>
            <FloatingNotificationCenter currentUser={currentUser} onNavigate={navigateTo} />
            <FloatingCommunityChat currentUser={currentUser} onNavigate={navigateTo} />
          </>
        )}
      </div>
    </ErrorBoundary>
  );
}

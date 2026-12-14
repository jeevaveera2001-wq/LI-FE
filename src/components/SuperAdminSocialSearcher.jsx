import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { saveCardSlot } from '../utils/broadcastSlots';

export default function SuperAdminSocialSearcher({ showToast }) {
  const [platform, setPlatform] = useState('all'); // 'all' | 'youtube' | 'instagram' | 'facebook'
  const [query, setQuery] = useState('BGMI India live tournament');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [results, setResults] = useState([]);
  const [counts, setCounts] = useState({ youtube: 0, instagram: 0, facebook: 0 });
  const [targetSlot, setTargetSlot] = useState(1);
  const [lastUpdated, setLastUpdated] = useState('');

  const apiBase =
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? '/api'
      : 'https://li-be.onrender.com/api');

  const loadHourlyIndiaFeed = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${apiBase}/ai-fetch/social-research/latest`);
      if (res.data?.success) {
        setResults(Array.isArray(res.data.results) ? res.data.results : []);
        setCounts({
          youtube: res.data.youtubeCount || 0,
          instagram: res.data.instagramCount || 0,
          facebook: res.data.facebookCount || 0
        });
        setLastUpdated(res.data.lastRunAt || new Date().toISOString());
      }
    } catch (e) {}
    finally {
      setLoading(false);
    }
  };

  // Auto-load hourly India-only research on mount & refresh every 1 hour
  useEffect(() => {
    loadHourlyIndiaFeed();
    const timer = setInterval(loadHourlyIndiaFeed, 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const presets = [
    'BGMI India live tournament',
    'PUBG Mobile esports India',
    'Free Fire India live room',
    'Valorant India tournament'
  ];

  const handleSearch = async (overrideQuery) => {
    const activeQuery = (typeof overrideQuery === 'string' ? overrideQuery : query).trim();
    if (!activeQuery) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await axios.get(`${apiBase}/ai-fetch/social-research`, {
        params: { platform, query: activeQuery }
      });
      if (res.data?.success) {
        setResults(Array.isArray(res.data.results) ? res.data.results : []);
        setCounts({
          youtube: res.data.youtubeCount || 0,
          instagram: res.data.instagramCount || 0,
          facebook: res.data.facebookCount || 0
        });
        if (showToast) {
          const total = (res.data.youtubeCount || 0) + (res.data.instagramCount || 0) + (res.data.facebookCount || 0);
          showToast(`🔍 Found ${total} social channels & live tournaments!`);
        }
      } else {
        setErrorMsg(res.data?.error || 'Search failed.');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Could not reach /api/ai-fetch/social-research.');
    } finally {
      setLoading(false);
    }
  };

  const handleAttachToChannel = (item) => {
    saveCardSlot(targetSlot, {
      id: item.id,
      url: item.url,
      title: item.title,
      organizer: item.channelName || 'Official Creator',
      clan: item.platform.toUpperCase(),
      game: query.toLowerCase().includes('free fire')
        ? 'FREE FIRE MAX'
        : query.toLowerCase().includes('pubg')
        ? 'PUBG MOBILE'
        : 'BATTLEGROUNDS MOBILE INDIA',
      tournamentType: `${item.platform.toUpperCase()} Live Showcase`,
      logo: item.channelLogo || '',
      banner: item.thumbnail || '',
      status: 'LIVE',
      isUnavailable: false,
      isDefault: false
    });
    window.dispatchEvent(new Event('lt_stream_updated'));
    window.dispatchEvent(new Event('lt_broadcast_approved'));
    window.dispatchEvent(new Event('storage'));
    if (showToast) {
      showToast(`📺 Attached "${item.channelName}" to Broadcast Channel Slot #${targetSlot}!`);
    }
  };

  return (
    <section className="bg-white rounded-[16px] p-5 border border-[#D1D1D1]/60 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F3F4F6]">
        <div>
          <h3 className="text-[15px] font-bold text-[#1F2937] tracking-tight flex items-center gap-2">
            <span className="material-symbols-outlined text-red-600 text-[20px]">manage_search</span>
            Social Media Searcher — YouTube, Instagram &amp; Facebook
          </h3>
          <p className="text-[11px] text-[#6B7280] mt-0.5">
            Search creators &amp; communities hosting live tournaments across YouTube, Instagram, and Facebook with their channel logos/banners and attach them directly to LiveTournaments.in Broadcast Slots.
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] font-bold flex-wrap">
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            🇮🇳 India Only • Hourly Auto-Research
          </span>
          {lastUpdated && (
            <span className="px-2 py-1 rounded-full bg-gray-100 text-gray-600 font-mono">
              {new Date(lastUpdated).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })} IST
            </span>
          )}
          <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200">
            YT: {counts.youtube}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-pink-50 text-pink-700 border border-pink-200">
            IG: {counts.instagram}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
            FB: {counts.facebook}
          </span>
        </div>
      </div>

      {/* Search Bar & Platform Selector */}
      <form
        onSubmit={(e) => { e.preventDefault(); handleSearch(); }}
        className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 bg-[#F9FAFB] p-3.5 rounded-xl border border-[#E5E7EB]"
      >
        <select
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
          className="px-3 py-2.5 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-gray-800 outline-none"
        >
          <option value="all">All (YouTube + Instagram + Facebook)</option>
          <option value="youtube">YouTube Research Only</option>
          <option value="instagram">Instagram Research Only</option>
          <option value="facebook">Facebook Research Only</option>
        </select>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search YouTube, Instagram, or Facebook live tournaments..."
          className="flex-1 px-3.5 py-2.5 rounded-lg border border-gray-300 bg-white text-xs text-gray-900 outline-none focus:border-[#C5A059]"
        />

        <div className="flex items-center gap-2">
          <select
            value={targetSlot}
            onChange={(e) => setTargetSlot(Number(e.target.value))}
            className="px-2.5 py-2.5 rounded-lg border border-gray-300 bg-white text-xs font-bold text-gray-800 outline-none"
            title="Target Broadcast Slot for Attach"
          >
            <option value={1}>Attach to Slot #1</option>
            <option value={2}>Attach to Slot #2</option>
            <option value={3}>Attach to Slot #3</option>
            <option value={4}>Attach to Slot #4</option>
          </select>

          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-lg bg-[#1F2937] hover:bg-black text-white text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <span className={`material-symbols-outlined text-[16px] ${loading ? 'animate-spin' : ''}`}>
              {loading ? 'progress_activity' : 'search'}
            </span>
            <span>{loading ? 'Searching...' : 'Search Social Media'}</span>
          </button>
        </div>
      </form>

      {/* Quick Research Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-bold uppercase text-gray-400">Quick Research:</span>
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => { setQuery(p); handleSearch(p); }}
            className="px-2.5 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 text-[10px] font-semibold cursor-pointer transition-colors"
          >
            {p}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {/* Results Grid */}
      {results.length === 0 ? (
        <div className="py-12 text-center bg-[#F9FAFB] rounded-[14px] border border-dashed border-[#D1D1D1]">
          <span className="material-symbols-outlined text-[36px] text-gray-400">video_library</span>
          <h4 className="text-[14px] font-bold text-[#1F2937] mt-1.5">Social Media Searcher Ready</h4>
          <p className="text-[11px] text-[#6B7280] max-w-md mx-auto mt-1">
            Search across YouTube, Instagram, and Facebook to find creators hosting live tournaments with channel logos/banners and attach them to your Broadcast Slots.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {results.map((item) => {
            const badgeClass =
              item.platform === 'youtube'
                ? 'bg-red-600 text-white'
                : item.platform === 'instagram'
                ? 'bg-pink-600 text-white'
                : 'bg-blue-600 text-white';

            return (
              <div
                key={item.id}
                className="rounded-[12px] border border-[#D1D1D1]/70 bg-white hover:shadow-md transition-shadow flex flex-col justify-between overflow-hidden"
              >
                <div>
                  {/* Banner / Thumbnail */}
                  <div className="aspect-[16/9] bg-neutral-900 relative overflow-hidden">
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      className="size-full object-cover"
                    />
                    <span className={`absolute top-2 left-2 px-2 py-0.5 rounded text-[9px] font-black uppercase ${badgeClass}`}>
                      {item.platform}
                    </span>
                  </div>

                  {/* Channel Logo + Details */}
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center gap-2.5">
                      {item.channelLogo ? (
                        <img
                          src={item.channelLogo}
                          alt={item.channelName}
                          className="size-8 rounded-full object-cover border border-gray-200 shrink-0"
                        />
                      ) : (
                        <div className="size-8 rounded-full bg-gray-900 text-white flex items-center justify-center text-xs font-black shrink-0">
                          {(item.channelName || 'C')[0].toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-gray-900 truncate">{item.channelName}</p>
                        <p className="text-[10px] text-gray-500">
                          {[item.views, item.publishedTime].filter(Boolean).join(' • ') || 'Live / Community Post'}
                        </p>
                      </div>
                    </div>
                    <h4 className="text-xs font-bold text-gray-800 line-clamp-2 leading-snug">
                      {item.title}
                    </h4>
                  </div>
                </div>

                <div className="px-3.5 py-2.5 border-t border-gray-100 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAttachToChannel(item)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#1F2937] hover:bg-black text-white text-[10.5px] font-bold transition-colors cursor-pointer"
                  >
                    Attach to Slot #{targetSlot}
                  </button>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`py-1.5 px-2.5 rounded-lg text-[10.5px] font-bold transition-colors ${badgeClass}`}
                  >
                    Open ↗
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

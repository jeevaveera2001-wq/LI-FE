import React, { useState } from 'react';
import axios from 'axios';

export default function SuperAdminAiFetchSection({ showToast }) {
  const [gameFilter, setGameFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'live' | 'upcoming'
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fetchedList, setFetchedList] = useState([]);
  const [fetchedAt, setFetchedAt] = useState('');
  const [publishedIds, setPublishedIds] = useState(() => new Set());

  const apiBase =
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? '/api'
      : 'https://li-be.onrender.com/api');

  const handleFetchOfficial = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await axios.get(`${apiBase}/ai-fetch/tournaments`, {
        params: { game: gameFilter, type: typeFilter }
      });
      if (res.data?.success) {
        setFetchedList(Array.isArray(res.data.tournaments) ? res.data.tournaments : []);
        setFetchedAt(res.data.fetchedAt || new Date().toISOString());
        if (showToast) {
          showToast(`🔎 Fetched ${res.data.count || 0} official India esports tournaments!`);
        }
      } else {
        setErrorMsg(res.data?.error || 'Failed to fetch official tournaments.');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Could not reach /api/ai-fetch/tournaments.');
    } finally {
      setLoading(false);
    }
  };

  const publishSingleTournament = async (item) => {
    try {
      await axios.post('/api/ai-fetch/publish', item);
    } catch (e) {}

    // Also push into localStorage live/featured approved queues so Home Arena updates immediately
    try {
      const isPubg = (item.game || '').toLowerCase().includes('pubg');
      const isFf = (item.game || '').toLowerCase().includes('free fire');
      const isVal = (item.game || '').toLowerCase().includes('valorant');
      const thumbnail = isPubg
        ? '/assets/tournament_pubg_mobile_4k.jpg'
        : isFf
        ? '/assets/tournament_bgmi_lan_warriors_4k.jpg'
        : '/assets/tournament_bgmi_showdown_4k.jpg';

      const liveRoom = {
        id: 'official_' + item.id,
        title: item.title,
        tournament: item.title,
        game: isVal ? 'VALORANT' : isFf ? 'FREE FIRE MAX' : isPubg ? 'PUBG MOBILE' : 'BATTLEGROUNDS MOBILE INDIA',
        type: 'TOURNAMENT',
        format: item.format || 'Squad Battle Royale',
        slots: 'Official India Event',
        registeredSquads: 0,
        slotCap: 25,
        prize: item.prizePool || 'Official Prize Pool',
        entryFee: 'OFFICIAL ENTRY',
        timing: item.status === 'LIVE' ? 'LIVE NOW • INDIA' : 'UPCOMING • INDIA',
        thumbnail,
        tier: 'OFFICIAL',
        channelLink: item.sourceUrl || 'https://www.youtube.com/@livetournament_in',
        sourceUrl: item.sourceUrl,
        sourceName: item.sourceName,
        status: 'APPROVED',
        createdAt: new Date().toISOString(),
        hostUser: item.sourceName || 'Official India Esports',
        organizer: item.sourceName || 'Official India Esports',
        email: 'official@livetournaments.in',
        isOfficialFetched: true
      };

      const existingHostings = JSON.parse(localStorage.getItem('lt_admin_hosting_requests') || '[]');
      const filteredHostings = (Array.isArray(existingHostings) ? existingHostings : []).filter(
        (h) => h.id !== liveRoom.id
      );
      localStorage.setItem('lt_admin_hosting_requests', JSON.stringify([liveRoom, ...filteredHostings]));
      window.dispatchEvent(new Event('storage'));
      window.dispatchEvent(new Event('lt_hosting_requested'));

      setPublishedIds((prev) => new Set([...prev, item.id]));
      if (showToast) {
        showToast(`🚀 Uploaded "${item.title}" to Live Tournaments!`);
      }
    } catch (e) {}
  };

  const handlePublishAll = async () => {
    for (const item of fetchedList) {
      if (!publishedIds.has(item.id)) {
        await publishSingleTournament(item);
      }
    }
    if (showToast) {
      showToast(`✅ Uploaded all ${fetchedList.length} official tournaments to Live Tournaments!`);
    }
  };

  return (
    <section className="bg-white rounded-[16px] p-5 border border-[#D1D1D1]/60 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F3F4F6]">
        <div>
          <h3 className="text-[15px] font-bold text-[#1F2937] tracking-tight flex items-center gap-2">
            <span className="material-symbols-outlined text-[#C5A059] text-[20px]">travel_explore</span>
            AI Fetch — Official India Upcoming Esports (Dec 14, 2026 – Dec 30, 2027)
          </h3>
          <p className="text-[11px] text-[#6B7280] mt-0.5">
            Fetches verified, official <strong>upcoming</strong> tournament details across India from Dec 14, 2026 to Dec 30, 2027 (BGMI, Free Fire MAX, Valorant, PUBG Mobile) directly from third-party web sources — zero past events or AI-generated data.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase">
            Official Web Sources Only
          </span>
          {fetchedList.length > 0 && (
            <button
              onClick={handlePublishAll}
              className="px-3 py-1.5 rounded-[8px] bg-[#059669] hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[14px]">cloud_upload</span>
              <span>Upload All to Live ({fetchedList.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter & Fetch Controls */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 bg-[#F9FAFB] p-3.5 rounded-xl border border-[#E5E7EB]">
        <div className="flex items-center gap-2 flex-wrap flex-1">
          <select
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-gray-800 outline-none"
          >
            <option value="ALL">All India Esports (BGMI, Free Fire, Valorant)</option>
            <option value="BGMI">BGMI (Battlegrounds Mobile India)</option>
            <option value="FREEFIRE">Free Fire MAX</option>
            <option value="VALORANT">Valorant</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-gray-800 outline-none"
          >
            <option value="upcoming">Upcoming Only (Dec 14, 2026 – Dec 30, 2027)</option>
          </select>
        </div>

        <button
          onClick={handleFetchOfficial}
          disabled={loading}
          className="px-5 py-2.5 rounded-lg bg-[#1F2937] hover:bg-black text-white text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <span className={`material-symbols-outlined text-[16px] ${loading ? 'animate-spin' : ''}`}>
            {loading ? 'progress_activity' : 'search'}
          </span>
          <span>{loading ? 'Fetching Official Sources...' : 'Fetch Official India Tournaments'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {fetchedAt && (
        <div className="text-[11px] text-gray-500 flex items-center justify-between">
          <span>Showing <strong>{fetchedList.length}</strong> official India esports events</span>
          <span className="font-mono">Last fetched: {new Date(fetchedAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</span>
        </div>
      )}

      {/* Results Grid */}
      {fetchedList.length === 0 ? (
        <div className="py-12 text-center bg-[#F9FAFB] rounded-[14px] border border-dashed border-[#D1D1D1]">
          <span className="material-symbols-outlined text-[36px] text-gray-400">public</span>
          <h4 className="text-[14px] font-bold text-[#1F2937] mt-1.5">Ready to Fetch Official India Tournaments</h4>
          <p className="text-[11px] text-[#6B7280] max-w-md mx-auto mt-1">
            Select a game and click <strong>Fetch Official India Tournaments</strong> to pull live ongoing and upcoming room/championship events from third-party esports sources.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {fetchedList.map((item) => {
            const isPublished = publishedIds.has(item.id);
            return (
              <div
                key={item.id}
                className="rounded-[12px] border border-[#D1D1D1]/70 bg-white hover:shadow-md transition-shadow flex flex-col justify-between overflow-hidden"
              >
                <div>
                  {/* Card Image */}
                  <div className="aspect-[16/9] w-full bg-neutral-900 relative overflow-hidden">
                    <img
                      src={item.cardImage || '/assets/tournament_bgmi_showdown_4k.jpg'}
                      alt={item.title}
                      className="size-full object-cover"
                    />
                    <div className="absolute top-2 left-2 flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-black/80 text-white text-[9px] font-bold uppercase border border-white/20">
                        {item.game}
                      </span>
                    </div>
                    <div className="absolute top-2 right-2">
                      <span className="px-2 py-0.5 rounded bg-amber-500 text-black text-[9px] font-black uppercase shadow">
                        UPCOMING
                      </span>
                    </div>
                  </div>

                  <div className="p-4 space-y-2">
                    <h4 className="text-[13px] font-bold text-[#1F2937] leading-snug line-clamp-2">
                      {item.title}
                    </h4>

                    <div className="text-[10px] text-[#6B7280] space-y-0.5 bg-[#F3F4F6] p-2.5 rounded-[6px]">
                      <p><strong>Format:</strong> {item.format || 'Squad Battle Royale'}</p>
                      <p><strong>Region:</strong> {item.region}</p>
                      <p><strong>Source:</strong> {item.sourceName}</p>
                      <p><strong>Window:</strong> {item.dateWindow || 'Dec 14, 2026 – Dec 30, 2027'}</p>
                      <p><strong>Published:</strong> {new Date(item.publishedAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })}</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 px-4 py-3 border-t border-[#F3F4F6]">
                  <button
                    onClick={() => publishSingleTournament(item)}
                    disabled={isPublished}
                    className={`flex-1 py-1.5 px-2.5 rounded-[6px] text-[11px] font-bold transition-colors cursor-pointer ${
                      isPublished
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                        : 'bg-[#1F2937] hover:bg-black text-white'
                    }`}
                  >
                    {isPublished ? '✓ Uploaded to Live' : 'Upload to Live'}
                  </button>
                  <a
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-1.5 px-2.5 rounded-[6px] bg-[#F3F4F6] hover:bg-gray-200 text-[#1F2937] text-[11px] font-bold transition-colors"
                  >
                    Source ↗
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

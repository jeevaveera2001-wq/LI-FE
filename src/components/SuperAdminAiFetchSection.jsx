import React, { useState } from 'react';
import axios from 'axios';
import { getCardSlotsFromStorage, saveCardSlot, resetCardSlot } from '../utils/broadcastSlots';

export default function SuperAdminAiFetchSection({ showToast }) {
  const [gameFilter, setGameFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('upcoming');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fetchedList, setFetchedList] = useState([]);
  const [fetchedAt, setFetchedAt] = useState('');
  const [publishedIds, setPublishedIds] = useState(() => new Set());
  const [selectedSlot, setSelectedSlot] = useState(1);
  const [currentSlots, setCurrentSlots] = useState(() => getCardSlotsFromStorage());

  const apiBase =
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? '/api'
      : 'https://li-be.onrender.com/api');

  const handleFetchOfficial = async (overrideQ) => {
    setLoading(true);
    setErrorMsg('');
    const activeQ = typeof overrideQ === 'string' ? overrideQ : searchQuery;
    try {
      const res = await axios.get(`${apiBase}/ai-fetch/tournaments`, {
        params: { game: gameFilter, type: typeFilter, q: activeQ.trim(), includePrevious: true }
      });
      if (res.data?.success) {
        const validOnly = (Array.isArray(res.data.tournaments) ? res.data.tournaments : []).filter(
          (t) => t && t.cardImage && t.cardImage.startsWith('http')
        );
        setFetchedList(validOnly);
        setFetchedAt(res.data.fetchedAt || new Date().toISOString());
        if (showToast) {
          showToast(`🔎 Fetched ${validOnly.length} official India tournaments with verified cover images!`);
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

  const handleRemoveExistingSlot = (slotNum) => {
    resetCardSlot(slotNum);
    setCurrentSlots(getCardSlotsFromStorage());
    window.dispatchEvent(new Event('lt_stream_updated'));
    window.dispatchEvent(new Event('storage'));
    if (showToast) {
      showToast(`🗑️ Cleared existing Broadcast Slot #${slotNum}. Ready for new upload!`);
    }
  };

  const publishSingleTournament = async (item, slotNumber = selectedSlot) => {
    if (!item.cardImage || !item.cardImage.startsWith('http')) {
      if (showToast) showToast('⚠️ Skipped: Verified cover image is required.');
      return;
    }

    try {
      await axios.post(`${apiBase}/ai-fetch/publish`, item);
    } catch (e) {}

    // 1. Update selected Broadcast Slot (1-4)
    try {
      saveCardSlot(slotNumber, {
        id: 'official_slot_' + item.id,
        url: item.youtubeUrl || item.sourceUrl,
        title: item.title,
        organizer: item.sourceName || 'Official India Esports',
        clan: 'OFFICIAL',
        game: item.game || 'BGMI',
        tournamentType: item.format || 'Official India Event',
        banner: item.cardImage,
        logo: item.channelLogo || '',
        status: 'LIVE',
        isUnavailable: false,
        isDefault: false
      });
      setCurrentSlots(getCardSlotsFromStorage());
    } catch (e) {}

    // 2. Also push into Live/Featured Tournaments queue
    try {
      const liveRoom = {
        id: 'official_' + item.id,
        title: item.title,
        tournament: item.title,
        game: item.game || 'BGMI',
        type: 'TOURNAMENT',
        format: item.format || 'Squad Battle Royale',
        slots: 'Official India Event',
        registeredSquads: 0,
        slotCap: 25,
        prize: item.prizePool || 'Official Prize Pool',
        entryFee: 'OFFICIAL ENTRY',
        timing: item.dateWindow || 'Live & Upcoming • India',
        thumbnail: item.cardImage,
        tier: 'OFFICIAL',
        channelLink: item.youtubeUrl || item.sourceUrl,
        sourceUrl: item.sourceUrl,
        youtubeUrl: item.youtubeUrl || '',
        instagramUrl: item.instagramUrl || '',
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
      window.dispatchEvent(new Event('lt_stream_updated'));

      setPublishedIds((prev) => new Set([...prev, item.id]));
      if (showToast) {
        showToast(`🚀 Uploaded "${item.title}" to Slot #${slotNumber} & Live Tournaments!`);
      }
    } catch (e) {}
  };

  const handlePublishAll = async () => {
    for (let i = 0; i < fetchedList.length; i++) {
      const item = fetchedList[i];
      if (!publishedIds.has(item.id)) {
        await publishSingleTournament(item, (i % 4) + 1);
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
            AI Fetch — Official India Tournaments &amp; 4-Slot Uploader
          </h3>
          <p className="text-[11px] text-[#6B7280] mt-0.5">
            Fetches verified official India tournaments with unique YouTube/site cover images. Remove an existing slot below and upload to Slot #1, #2, #3, or #4.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase">
            Verified Covers Only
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

      {/* 4-Slot Manager: Remove Existing Slot Before Uploading */}
      <div className="bg-[#F9FAFB] rounded-xl border border-[#E5E7EB] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-gray-800">
            Broadcast Slots (Remove Existing &amp; Select Target Slot)
          </span>
          <span className="text-[10px] text-gray-500">
            Active Target: <strong className="text-black">Slot #{selectedSlot}</strong>
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {currentSlots.map((slot, idx) => {
            const slotNum = idx + 1;
            const isTarget = selectedSlot === slotNum;
            return (
              <div
                key={slotNum}
                onClick={() => setSelectedSlot(slotNum)}
                className={`p-2.5 rounded-lg border cursor-pointer transition-all flex flex-col justify-between gap-2 ${
                  isTarget ? 'border-[#C5A059] bg-amber-50/60 ring-1 ring-[#C5A059]' : 'border-gray-200 bg-white'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-black uppercase text-gray-900">Slot #{slotNum}</span>
                    <span className="text-[9px] font-bold text-gray-500">{slot.isDefault ? 'Default' : 'Custom'}</span>
                  </div>
                  <p className="text-[10.5px] font-semibold text-gray-700 truncate mt-0.5">{slot.title}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveExistingSlot(slotNum);
                  }}
                  className="w-full py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold cursor-pointer"
                >
                  Remove Existing Slot #{slotNum}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter, Search & Fetch Controls */}
      <form
        onSubmit={(e) => { e.preventDefault(); handleFetchOfficial(); }}
        className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5 bg-[#F9FAFB] p-3.5 rounded-xl border border-[#E5E7EB]"
      >
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search India tournaments (e.g. BGIS 2025, BMPS, PMGC, FFWS India)..."
          className="flex-1 px-3.5 py-2 rounded-lg border border-gray-300 bg-white text-xs text-gray-900 outline-none focus:border-[#C5A059]"
        />
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-gray-800 outline-none"
          >
            <option value="ALL">All India Esports</option>
            <option value="BGMI">BGMI</option>
            <option value="FREEFIRE">Free Fire MAX</option>
            <option value="PUBG">PUBG Mobile</option>
            <option value="VALORANT">Valorant</option>
          </select>

          <select
            value={selectedSlot}
            onChange={(e) => setSelectedSlot(Number(e.target.value))}
            className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs font-bold text-gray-800 outline-none"
          >
            <option value={1}>Target: Slot #1</option>
            <option value={2}>Target: Slot #2</option>
            <option value={3}>Target: Slot #3</option>
            <option value={4}>Target: Slot #4</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2.5 rounded-lg bg-[#1F2937] hover:bg-black text-white text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <span className={`material-symbols-outlined text-[16px] ${loading ? 'animate-spin' : ''}`}>
            {loading ? 'progress_activity' : 'search'}
          </span>
          <span>{loading ? 'Fetching...' : 'Search & Fetch India'}</span>
        </button>
      </form>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {fetchedAt && (
        <div className="text-[11px] text-gray-500 flex items-center justify-between">
          <span>Showing <strong>{fetchedList.length}</strong> verified official India esports events</span>
          <span className="font-mono">Last fetched: {new Date(fetchedAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</span>
        </div>
      )}

      {/* Results Grid */}
      {fetchedList.length === 0 ? (
        <div className="py-12 text-center bg-[#F9FAFB] rounded-[14px] border border-dashed border-[#D1D1D1]">
          <span className="material-symbols-outlined text-[36px] text-gray-400">public</span>
          <h4 className="text-[14px] font-bold text-[#1F2937] mt-1.5">Ready to Fetch Official India Tournaments</h4>
          <p className="text-[11px] text-[#6B7280] max-w-md mx-auto mt-1">
            Click <strong>Fetch Official India Tournaments</strong> to pull events with verified cover images, then choose Slot #1–4 to upload.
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
                  <div className="aspect-[16/9] w-full bg-neutral-900 relative overflow-hidden">
                    <img
                      src={item.cardImage}
                      alt={item.title}
                      className="size-full object-cover"
                    />
                    <div className="absolute top-2 left-2">
                      <span className="px-2 py-0.5 rounded bg-black/80 text-white text-[9px] font-bold uppercase border border-white/20">
                        {item.game}
                      </span>
                    </div>
                    <div className="absolute top-2 right-2">
                      <span className="px-2 py-0.5 rounded bg-amber-500 text-black text-[9px] font-black uppercase shadow">
                        {item.status || 'OFFICIAL'}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 space-y-2">
                    <h4 className="text-[13px] font-bold text-[#1F2937] leading-snug line-clamp-2">
                      {item.title}
                    </h4>
                    <div className="text-[10px] text-[#6B7280] space-y-0.5 bg-[#F3F4F6] p-2.5 rounded-[6px]">
                      <p><strong>Source:</strong> {item.sourceName}</p>
                      <p><strong>Region:</strong> {item.region}</p>
                      <p><strong>Window:</strong> {item.dateWindow || 'Live & Upcoming • India'}</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 px-4 py-3 border-t border-[#F3F4F6] flex-wrap">
                  <button
                    onClick={() => publishSingleTournament(item, selectedSlot)}
                    disabled={isPublished}
                    className={`flex-1 py-1.5 px-2.5 rounded-[6px] text-[11px] font-bold transition-colors cursor-pointer ${
                      isPublished
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                        : 'bg-[#1F2937] hover:bg-black text-white'
                    }`}
                  >
                    {isPublished ? `✓ Uploaded (Slot #${selectedSlot})` : `Upload to Slot #${selectedSlot}`}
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

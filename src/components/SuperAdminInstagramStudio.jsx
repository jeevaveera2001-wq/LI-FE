import React, { useState } from 'react';
import axios from 'axios';

export default function SuperAdminInstagramStudio({
  hostingRequests = [],
  scrimRequests = [],
  isSuperAdmin = false,
  showToast
}) {
  const [igConfig, setIgConfig] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('lt_instagram_config') || 'null');
      if (saved) return saved;
    } catch (e) {}
    return {
      handle: '@livetournaments.in',
      pageUrl: 'https://www.instagram.com/livetournaments.in/',
      igBusinessId: '',
      accessToken: '',
      connected: true
    };
  });

  const [igPosts, setIgPosts] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('lt_admin_instagram_posts') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch (e) {
      return [];
    }
  });

  const [postType, setPostType] = useState('REEL'); // 'POST' | 'REEL'
  const [selectedEventId, setSelectedEventId] = useState('');
  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('/assets/tournament_bgmi_showdown_4k.jpg');

  // AI Community / Channel Gather State
  const [gathering, setGathering] = useState(false);
  const [gatheredPosts, setGatheredPosts] = useState([]);
  const [publishingId, setPublishingId] = useState(null);

  const allEvents = [
    ...hostingRequests.map((t) => ({ ...t, eventKind: 'Tournament' })),
    ...scrimRequests.map((s) => ({ ...s, eventKind: 'Daily Scrim' }))
  ];

  const handleSaveConfig = (e) => {
    e.preventDefault();
    const updated = { ...igConfig, connected: Boolean(igConfig.handle.trim()) };
    setIgConfig(updated);
    try {
      localStorage.setItem('lt_instagram_config', JSON.stringify(updated));
    } catch (err) {}
    if (showToast) {
      showToast(`📸 Instagram Page (${updated.handle}) connected to Super Admin!`);
    }
  };

  const handleSelectEvent = (eventId) => {
    setSelectedEventId(eventId);
    const ev = allEvents.find((x) => x.id === eventId);
    if (!ev) return;

    const gameTag = (ev.game || 'BGMI').replace(/\s+/g, '');
    setMediaUrl(ev.thumbnail || '/assets/tournament_bgmi_showdown_4k.jpg');
    setCaption(
      `🔥 ${ev.eventKind.toUpperCase()} ALERT: ${ev.title}\n` +
      `🎮 Game: ${ev.game || 'BGMI'}\n` +
      `🏆 Prize Pool: ${ev.prize || 'Official Rewards'}\n` +
      `🎟️ Entry: ${ev.entryFee || 'Open'}\n` +
      `⏰ Schedule: ${ev.timing || 'Live Soon'}\n\n` +
      `Register now on LiveTournaments.in!\n` +
      `#${gameTag} #LiveTournaments #IndianEsports #EsportsIndia`
    );
  };

  const apiBase =
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? '/api'
      : 'https://li-be.onrender.com/api');

  const handleGatherFromChannels = async () => {
    setGathering(true);
    try {
      const res = await axios.get(`${apiBase}/ai-fetch/social-research`, {
        params: { platform: 'both', query: 'BGMI Free Fire PUBG Mobile India tournament live' }
      });
      if (res.data?.success) {
        setGatheredPosts(Array.isArray(res.data.results) ? res.data.results : []);
        if (showToast) {
          showToast(`🤖 AI gathered ${res.data.results?.length || 0} India YouTube & Instagram tournament posts!`);
        }
      }
    } catch (e) {
      if (showToast) showToast('⚠️ Could not gather channel posts.');
    } finally {
      setGathering(false);
    }
  };

  const handleAttachGathered = (item, autoQueue = false) => {
    const builtCaption =
      `📢 TOURNAMENT UPDATE via ${item.channelName || item.platform.toUpperCase()}\n\n` +
      `${item.title}\n\n` +
      `🔗 Source: ${item.url}\n` +
      `🎮 LiveTournaments.in — Join or Host India Esports Rooms!\n` +
      `#LiveTournaments #IndianEsports #BGMI #FreeFire #PUBGMobile`;

    if (autoQueue) {
      const entry = {
        id: 'ig_repost_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        type: item.platform === 'youtube' ? 'REEL' : 'POST',
        eventTitle: item.title,
        eventKind: `Repost (${item.platform.toUpperCase()})`,
        handle: igConfig.handle,
        caption: builtCaption,
        mediaUrl: item.thumbnail || '/assets/tournament_bgmi_showdown_4k.jpg',
        sourceUrl: item.url,
        status: 'PENDING_VERIFICATION',
        createdAt: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
      };
      const updated = [entry, ...igPosts];
      setIgPosts(updated);
      localStorage.setItem('lt_admin_instagram_posts', JSON.stringify(updated));
      if (showToast) showToast(`✅ Queued "${item.channelName}" post for Instagram verification!`);
    } else {
      setMediaUrl(item.thumbnail || '/assets/tournament_bgmi_showdown_4k.jpg');
      setCaption(builtCaption);
      if (showToast) showToast('📋 Copied & attached to Instagram Composer above!');
    }
  };

  const handleAddPostOrReel = (e) => {
    e.preventDefault();
    if (!caption.trim()) {
      alert('Please select a tournament/scrim or enter a caption.');
      return;
    }

    const ev = allEvents.find((x) => x.id === selectedEventId);
    const newEntry = {
      id: 'ig_post_' + Date.now(),
      type: postType,
      eventTitle: ev?.title || 'Custom Esports Announcement',
      eventKind: ev?.eventKind || 'Announcement',
      handle: igConfig.handle,
      caption: caption.trim(),
      mediaUrl: mediaUrl || '/assets/tournament_bgmi_showdown_4k.jpg',
      status: 'PENDING_VERIFICATION',
      createdAt: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
    };

    const updated = [newEntry, ...igPosts];
    setIgPosts(updated);
    try {
      localStorage.setItem('lt_admin_instagram_posts', JSON.stringify(updated));
    } catch (err) {}

    if (showToast) {
      showToast(`🎬 Added ${postType} for "${newEntry.eventTitle}" to verification queue!`);
    }
  };

  const handleVerifyAndPublish = async (post) => {
    setPublishingId(post.id);
    try {
      const res = await axios.post(`${apiBase}/instagram/publish`, {
        igBusinessId: igConfig.igBusinessId,
        accessToken: igConfig.accessToken,
        mediaType: post.type,
        mediaUrl: post.mediaUrl,
        caption: post.caption
      });
      const newStatus = res.data?.mode === 'GRAPH_API_PUBLISHED' ? 'PUBLISHED_TO_IG' : 'VERIFIED_APPROVED';
      const updated = igPosts.map((p) =>
        p.id === post.id ? { ...p, status: newStatus, igMediaId: res.data?.igMediaId || '' } : p
      );
      setIgPosts(updated);
      localStorage.setItem('lt_admin_instagram_posts', JSON.stringify(updated));
      if (showToast) {
        showToast(res.data?.mode === 'GRAPH_API_PUBLISHED' ? '🚀 Published live to Instagram!' : '✅ Post/Reel verified & approved!');
      }
    } catch (err) {
      if (showToast) showToast(`⚠️ ${err.response?.data?.error || 'Instagram API error'}`);
    } finally {
      setPublishingId(null);
    }
  };

  return (
    <section className="bg-white rounded-[16px] p-5 border border-[#D1D1D1]/60 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F3F4F6]">
        <div>
          <h3 className="text-[15px] font-bold text-[#1F2937] tracking-tight flex items-center gap-2">
            <span className="material-symbols-outlined text-pink-600 text-[20px]">photo_camera</span>
            Instagram API Studio — Verify, AI Gather &amp; Auto-Post Reels
          </h3>
          <p className="text-[11px] text-[#6B7280] mt-0.5">
            Connect your official Instagram Business API, AI-gather tournament posts from Indian YouTube &amp; Instagram channels, and verify/publish Posts &amp; Reels.
          </p>
        </div>

        <a
          href={igConfig.pageUrl || 'https://www.instagram.com/'}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3.5 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-[11px] font-bold transition-colors w-fit"
        >
          Open {igConfig.handle || 'Instagram'} ↗
        </a>
      </div>

      {/* 1. Instagram Page & Graph API Connection Form */}
      <form onSubmit={handleSaveConfig} className="bg-[#F9FAFB] rounded-xl border border-[#E5E7EB] p-4 space-y-3">
        <h4 className="text-xs font-black uppercase tracking-wider text-gray-800">
          1. Connected Instagram Page &amp; Graph API Credentials
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <input
            type="text"
            value={igConfig.handle}
            onChange={(e) => setIgConfig({ ...igConfig, handle: e.target.value })}
            placeholder="@livetournaments.in"
            className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs font-semibold"
            required
          />
          <input
            type="url"
            value={igConfig.pageUrl}
            onChange={(e) => setIgConfig({ ...igConfig, pageUrl: e.target.value })}
            placeholder="https://www.instagram.com/..."
            className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs"
            required
          />
          <input
            type="text"
            value={igConfig.igBusinessId}
            onChange={(e) => setIgConfig({ ...igConfig, igBusinessId: e.target.value })}
            placeholder="IG Business Account ID"
            className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs font-mono"
          />
          <input
            type="password"
            value={igConfig.accessToken || ''}
            onChange={(e) => setIgConfig({ ...igConfig, accessToken: e.target.value })}
            placeholder="Meta Graph Access Token"
            className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs font-mono"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#1F2937] hover:bg-black text-white text-xs font-bold cursor-pointer"
          >
            Save API Config
          </button>
        </div>
      </form>

      {/* 2. AI Auto-Gather from YouTube & Instagram Channels */}
      <div className="bg-amber-50/50 rounded-xl border border-amber-200/80 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-amber-950">
              2. AI Channel Gather — Community Posts &amp; Live Tournaments (India)
            </h4>
            <p className="text-[11px] text-amber-900/80">
              Gather tournament announcements from Indian YouTube &amp; Instagram channels to copy, attach, or repost directly.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGatherFromChannels}
            disabled={gathering}
            className="px-4 py-2 rounded-lg bg-[#1F2937] hover:bg-black text-white text-xs font-bold cursor-pointer flex items-center gap-1.5 disabled:opacity-50 w-fit"
          >
            <span className={`material-symbols-outlined text-[15px] ${gathering ? 'animate-spin' : ''}`}>
              {gathering ? 'progress_activity' : 'auto_awesome'}
            </span>
            <span>{gathering ? 'Gathering Channels...' : 'AI Gather Channel Posts'}</span>
          </button>
        </div>

        {gatheredPosts.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {gatheredPosts.slice(0, 6).map((item) => (
              <div key={item.id} className="bg-white rounded-xl border border-gray-200 p-3 flex flex-col justify-between gap-2 shadow-xs">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${item.platform === 'youtube' ? 'bg-red-600 text-white' : 'bg-pink-600 text-white'}`}>
                      {item.platform}
                    </span>
                    <span className="text-[10px] font-bold text-gray-500 truncate">{item.channelName}</span>
                  </div>
                  <p className="text-xs font-bold text-gray-900 line-clamp-2">{item.title}</p>
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleAttachGathered(item, false)}
                    className="flex-1 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 text-[10px] font-bold cursor-pointer"
                  >
                    Copy &amp; Attach
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAttachGathered(item, true)}
                    className="flex-1 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-[10px] font-bold cursor-pointer"
                  >
                    Auto-Repost
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Create Post / Reel for any Tournament or Scrim */}
      <form onSubmit={handleAddPostOrReel} className="bg-pink-50/40 rounded-xl border border-pink-200/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-black uppercase tracking-wider text-pink-900">
            3. Create Post or Reel for Tournament / Scrim
          </h4>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPostType('REEL')}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${postType === 'REEL' ? 'bg-pink-600 text-white' : 'bg-white text-gray-700 border border-gray-300'}`}
            >
              🎬 Reel
            </button>
            <button
              type="button"
              onClick={() => setPostType('POST')}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${postType === 'POST' ? 'bg-pink-600 text-white' : 'bg-white text-gray-700 border border-gray-300'}`}
            >
              🖼️ Post
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <select
            value={selectedEventId}
            onChange={(e) => handleSelectEvent(e.target.value)}
            className="px-3 py-2.5 rounded-lg border border-gray-300 bg-white text-xs font-semibold"
          >
            <option value="">-- Select Tournament or Daily Scrim (Auto-fills Caption) --</option>
            {allEvents.map((ev) => (
              <option key={ev.id} value={ev.id}>
                [{ev.eventKind}] {ev.title} ({ev.game})
              </option>
            ))}
          </select>

          <input
            type="text"
            value={mediaUrl}
            onChange={(e) => setMediaUrl(e.target.value)}
            placeholder="Poster / Reel Cover Image URL"
            className="px-3 py-2.5 rounded-lg border border-gray-300 bg-white text-xs"
          />
        </div>

        <textarea
          rows={4}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Instagram Post / Reel caption with hashtags..."
          className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 bg-white text-xs"
          required
        />

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              if (caption && navigator.clipboard) {
                navigator.clipboard.writeText(caption);
                if (showToast) showToast('📋 Caption copied to clipboard!');
              }
            }}
            className="px-4 py-2 rounded-lg bg-white border border-gray-300 hover:bg-gray-100 text-xs font-bold text-gray-800 cursor-pointer"
          >
            Copy Caption
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold cursor-pointer"
          >
            + Add {postType} to Verification Queue
          </button>
        </div>
      </form>

      {/* 4. Super Admin Verification & Publish Queue */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-black uppercase tracking-wider text-gray-800">
          4. Verify &amp; Publish Instagram Posts &amp; Reels ({igPosts.length})
        </h4>
        {igPosts.length === 0 ? (
          <p className="text-xs text-gray-500 bg-[#F9FAFB] p-6 rounded-xl border border-dashed border-gray-300 text-center">
            No Instagram Posts or Reels in queue yet. Gather from channels or select a tournament/scrim above!
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {igPosts.map((post) => (
              <div key={post.id} className="rounded-xl border border-gray-200 overflow-hidden bg-white shadow-xs flex flex-col justify-between">
                <div>
                  <div className="aspect-[16/9] bg-neutral-900 relative">
                    <img src={post.mediaUrl} alt={post.eventTitle} className="size-full object-cover" />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-pink-600 text-white text-[9px] font-black uppercase">
                      {post.type}
                    </span>
                    <span className={`absolute top-2 right-2 px-2 py-0.5 rounded text-[9px] font-bold uppercase ${post.status === 'PUBLISHED_TO_IG' || post.status === 'VERIFIED_APPROVED' ? 'bg-emerald-600 text-white' : 'bg-amber-400 text-black'}`}>
                      {post.status}
                    </span>
                  </div>
                  <div className="p-3 space-y-1.5">
                    <h5 className="text-xs font-bold text-gray-900 line-clamp-1">{post.eventTitle}</h5>
                    <p className="text-[11px] text-gray-600 whitespace-pre-line line-clamp-4">{post.caption}</p>
                  </div>
                </div>
                <div className="px-3 py-2 border-t border-gray-100 flex items-center justify-between gap-2 text-[10px]">
                  <button
                    type="button"
                    onClick={() => handleVerifyAndPublish(post)}
                    disabled={publishingId === post.id}
                    className="flex-1 py-1.5 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {publishingId === post.id ? 'Publishing...' : 'Verify & Publish'}
                  </button>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        const updated = igPosts.filter((p) => p.id !== post.id);
                        setIgPosts(updated);
                        localStorage.setItem('lt_admin_instagram_posts', JSON.stringify(updated));
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 font-bold hover:bg-rose-100 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

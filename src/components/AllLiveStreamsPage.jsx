import React, { useState, useEffect } from 'react';
import { getCardSlotsFromStorage } from '../utils/broadcastSlots';
import { getYouTubeEmbedUrl } from '../utils/urlValidator';

export default function AllLiveStreamsPage({ onNavigate }) {
  const [featuredSlots, setFeaturedSlots] = useState(() => getCardSlotsFromStorage());
  const [socialLives, setSocialLives] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setFeaturedSlots(getCardSlotsFromStorage());
    const apiBase =
      import.meta.env.VITE_API_URL ||
      (typeof window !== 'undefined' && window.location.hostname === 'localhost'
        ? '/api'
        : 'https://li-be.onrender.com/api');

    fetch(`${apiBase}/ai-fetch/social-research/latest`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.results)) {
          setSocialLives(data.results);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-white-dirty text-dark-default pb-20">
      {/* Top Bar */}
      <div className="bg-[#111217] text-white border-b border-white/10 py-3 px-4 sm:px-8 sticky top-0 z-30 shadow-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <button
            onClick={() => onNavigate && onNavigate('home')}
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-300 hover:text-gold-primary cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            <span>Back to Home</span>
          </button>
          <span className="text-xs font-mono text-red-400 font-bold uppercase">
            ● All Ongoing Live Streams &amp; Match Replays
          </span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-10">
        {/* Section 1: 4 Featured / Subscribed Channels */}
        <section className="space-y-4">
          <div className="border-b border-black/10 pb-3">
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-dark-default">
              Featured &amp; Subscribed Live Channels
            </h1>
            <p className="text-xs sm:text-sm text-gray-600 mt-1">
              Official Global &amp; Indian match broadcasts and subscribed host channels.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {featuredSlots.map((slot, idx) => {
              const embedUrl = slot.url ? getYouTubeEmbedUrl(slot.url) : null;
              return (
                <div key={slot.id || idx} className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm flex flex-col justify-between">
                  {embedUrl ? (
                    <div className="aspect-[16/9] bg-black">
                      <iframe
                        src={embedUrl}
                        title={slot.title}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                      />
                    </div>
                  ) : (
                    <div className="aspect-[16/9] bg-neutral-900 flex items-center justify-center text-gray-400 text-xs">
                      Channel Standby
                    </div>
                  )}
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase text-red-600 block">{slot.game} • SLOT #{idx + 1}</span>
                      <h2 className="text-sm font-black text-gray-900 truncate">{slot.title}</h2>
                      <p className="text-xs text-gray-500 truncate">{slot.organizer}</p>
                    </div>
                    {slot.url && (
                      <a
                        href={slot.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0"
                      >
                        Watch ↗
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 2: All AI-Fetched YouTube & Social Live Streams */}
        <section className="space-y-4">
          <div className="border-b border-black/10 pb-3 flex items-center justify-between">
            <div>
              <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-dark-default">
                All India Live Esports Streams &amp; Social Channels
              </h2>
              <p className="text-xs text-gray-600 mt-0.5">
                Automatically refreshed every hour across YouTube, Instagram, and Facebook in India.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 text-xs font-bold">
              {socialLives.length} Live / Channels
            </span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-gray-500">Loading live streams...</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {socialLives.map((item) => (
                <div key={item.id} className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs hover:shadow-lg transition-all flex flex-col justify-between">
                  <div>
                    <div className="aspect-[16/9] bg-neutral-900 relative overflow-hidden">
                      <img src={item.thumbnail} alt={item.title} className="size-full object-cover" />
                      <span className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded text-[10px] font-black uppercase ${
                        item.platform === 'youtube' ? 'bg-red-600 text-white' : item.platform === 'instagram' ? 'bg-pink-600 text-white' : 'bg-blue-600 text-white'
                      }`}>
                        {item.platform}
                      </span>
                    </div>
                    <div className="p-4 space-y-2">
                      <div className="flex items-center gap-2">
                        {item.channelLogo && (
                          <img src={item.channelLogo} alt={item.channelName} className="size-7 rounded-full object-cover border border-gray-200" />
                        )}
                        <span className="text-xs font-bold text-gray-800 truncate">{item.channelName}</span>
                      </div>
                      <h3 className="text-sm font-black text-gray-900 line-clamp-2">{item.title}</h3>
                    </div>
                  </div>
                  <div className="px-4 py-3 border-t border-gray-100">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full text-center py-2 rounded-xl bg-black hover:bg-gold-primary hover:text-black text-white text-xs font-bold uppercase tracking-wider transition-all"
                    >
                      Open {item.platform} Stream ↗
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

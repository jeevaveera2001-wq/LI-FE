import React from 'react';
import { getYouTubeEmbedUrl } from '../utils/urlValidator';

export default function TournamentDetailPage({ tourney, currentUser, onNavigate }) {
  if (!tourney) {
    return (
      <div className="min-h-screen bg-white-dirty flex flex-col items-center justify-center p-6 text-center space-y-4">
        <span className="text-4xl">🏆</span>
        <h2 className="text-xl font-black text-dark-default">Tournament Not Selected</h2>
        <button
          onClick={() => onNavigate && onNavigate('tournaments')}
          className="px-5 py-2.5 rounded-xl bg-black text-white text-xs font-bold uppercase cursor-pointer"
        >
          Browse All Tournaments
        </button>
      </div>
    );
  }

  const isOfficialExternal = Boolean(tourney.isOfficialFetched || (tourney.sourceUrl && !tourney.isUserSubmitted));
  const embedUrl = tourney.youtubeUrl ? getYouTubeEmbedUrl(tourney.youtubeUrl) : getYouTubeEmbedUrl(tourney.channelLink);

  return (
    <div className="min-h-screen bg-white-dirty text-dark-default pb-20">
      {/* Top Bar */}
      <div className="bg-[#111217] text-white border-b border-white/10 py-3 px-4 sm:px-8 sticky top-0 z-30 shadow-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <button
            onClick={() => onNavigate && onNavigate('tournaments')}
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-300 hover:text-gold-primary cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            <span>All Tournaments</span>
          </button>
          <span className="text-[11px] font-mono text-gold-primary font-bold truncate">
            {tourney.game || 'ESPORTS'}
          </span>
        </div>
      </div>

      {/* Full-Width Cover Image + Details */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        <div className="rounded-3xl overflow-hidden bg-neutral-900 border border-black/10 shadow-xl relative aspect-[16/9] max-h-[460px] w-full">
          <img
            src={tourney.image || tourney.cardImage || '/assets/tournament_bgmi_showdown_4k.jpg'}
            alt={tourney.title}
            className="size-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
          <div className="absolute bottom-0 inset-x-0 p-5 sm:p-8 text-white space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-gold-primary text-black text-[10px] font-black uppercase tracking-wider">
                {tourney.badge || (isOfficialExternal ? 'OFFICIAL INDIA EVENT' : 'LIVE TOURNAMENT')}
              </span>
              <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-white text-[10px] font-bold uppercase">
                {tourney.game || 'BGMI'}
              </span>
            </div>
            <h1 className="text-xl sm:text-3xl font-black uppercase tracking-tight leading-tight">
              {tourney.title}
            </h1>
            <p className="text-xs sm:text-sm text-gray-300">
              Hosted / Sourced by <strong className="text-gold-light">{tourney.organizer || 'LiveTournaments.in'}</strong>
            </p>
          </div>
        </div>

        {/* Key Metadata Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-xs">
            <span className="text-[10px] font-bold uppercase text-gray-400 block">Schedule</span>
            <span className="text-xs sm:text-sm font-black text-gray-900 mt-1 block">{tourney.schedule || 'Upcoming'}</span>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-xs">
            <span className="text-[10px] font-bold uppercase text-gray-400 block">Prize Pool</span>
            <span className="text-xs sm:text-sm font-black text-emerald-700 mt-1 block">{tourney.prizePool || 'Official Rewards'}</span>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-xs">
            <span className="text-[10px] font-bold uppercase text-gray-400 block">Format</span>
            <span className="text-xs sm:text-sm font-black text-gray-900 mt-1 block">{tourney.format || 'Squad Battle Royale'}</span>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-xs">
            <span className="text-[10px] font-bold uppercase text-gray-400 block">Entry / Slots</span>
            <span className="text-xs sm:text-sm font-black text-gray-900 mt-1 block">{tourney.entryFee || 'Open'} • {tourney.slots || 'Open'}</span>
          </div>
        </div>

        {/* Inline YouTube Video Player (if YouTube link exists) */}
        {embedUrl && (
          <div className="bg-white rounded-3xl p-4 sm:p-6 border border-gray-200 shadow-sm space-y-3">
            <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 flex items-center gap-2">
              <span className="material-symbols-outlined text-red-600 text-[20px]">smart_display</span>
              <span>Official YouTube Stream / Video</span>
            </h2>
            <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden bg-black">
              <iframe
                src={embedUrl}
                title={tourney.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          </div>
        )}

        {/* Action & Links Panel */}
        <div className="bg-white rounded-3xl p-5 sm:p-7 border border-gray-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-black text-gray-900 uppercase">
              {isOfficialExternal ? 'Official Tournament Registration & Links' : 'Squad Registration'}
            </h2>
            <p className="text-xs text-gray-600">
              {isOfficialExternal
                ? 'This official event is hosted externally. Click the official link below to view rules and register directly.'
                : 'Hosted on LiveTournaments.in. Register your squad below to receive Room ID & Password.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isOfficialExternal ? (
              <>
                {(tourney.sourceUrl || tourney.channelLink) && (
                  <a
                    href={tourney.sourceUrl || tourney.channelLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-6 py-3 rounded-xl bg-black hover:bg-gold-primary hover:text-black text-white text-xs font-black uppercase tracking-wider transition-all shadow-md"
                  >
                    Open Official Link &amp; Register ↗
                  </a>
                )}
                {tourney.youtubeUrl && (
                  <a
                    href={tourney.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold uppercase tracking-wider transition-all"
                  >
                    Watch on YouTube ↗
                  </a>
                )}
                {tourney.instagramUrl && (
                  <a
                    href={tourney.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-3 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold uppercase tracking-wider transition-all"
                  >
                    Instagram ↗
                  </a>
                )}
              </>
            ) : (
              <button
                onClick={() => onNavigate && onNavigate('tournament-register', tourney)}
                className="px-6 py-3 rounded-xl bg-gold-primary hover:bg-gold-light text-black text-xs font-black uppercase tracking-wider transition-all shadow-md cursor-pointer"
              >
                Register Squad for This Match &rarr;
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

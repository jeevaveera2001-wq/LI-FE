import React, { useState, useMemo, useEffect } from 'react';
import { OFFICIAL_BLOGS_DATA } from '../data/blogsData';

export default function BlogsPage({ onNavigate, currentUser }) {
  const isStaffOrAdmin = Boolean(
    currentUser && (
      ['superadmin', 'super_admin', 'admin', 'digital_marketing_manager', 'operations_manager'].includes((currentUser.role || '').toLowerCase()) ||
      (currentUser.email || '').toLowerCase().trim() === 'superadmin@lt.in' ||
      currentUser.isSuperAdmin === true
    )
  );
  const [customBlogs, setCustomBlogs] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('lt_custom_blogs') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch (e) {
      return [];
    }
  });
  const [dailyNewsBlogs, setDailyNewsBlogs] = useState(() => {
    try {
      const archived = JSON.parse(localStorage.getItem('lt_archived_news_blogs') || '[]');
      return Array.isArray(archived) ? archived : [];
    } catch (e) {
      return [];
    }
  });

  useEffect(() => {
    const apiBase = '/api';

    const mergeAndStore = (mapped) => {
      if (!Array.isArray(mapped) || mapped.length === 0) return;
      setDailyNewsBlogs((prev) => {
        const seen = new Set();
        const combined = [...mapped, ...prev].filter((item) => {
          const key = (item.image || '').split('?')[0].toLowerCase().trim();
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        try { localStorage.setItem('lt_archived_news_blogs', JSON.stringify(combined.slice(0, 100))); } catch (e) {}
        return combined;
      });
    };

    const loadOfficialNewsFallback = async () => {
      try {
        const feeds = [
          { url: 'https://www.dexerto.com/esports/feed/', sourceName: 'Dexerto Esports', game: 'BGMI' },
          { url: 'https://www.pcgamer.com/rss/', sourceName: 'PC Gamer', game: 'PC Games' },
          { url: 'https://www.talkesport.com/feed/', sourceName: 'TalkEsport', game: 'BGMI' },
          { url: 'https://www.chess.com/rss/news', sourceName: 'Chess.com Official', game: 'Chess.com' }
        ];
        const resps = await Promise.all(
          feeds.map((f) =>
            fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(f.url)}`)
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => ({ d, ...f }))
              .catch(() => ({ d: null, ...f }))
          )
        );
        const mapped = [];
        resps.forEach(({ d, sourceName, game }) => {
          if (d?.status === 'ok' && Array.isArray(d.items)) {
            d.items.forEach((it, idx) => {
              const imgMatch = (it.content || it.description || '').match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
              const cover = (it.thumbnail && it.thumbnail.startsWith('http') ? it.thumbnail : '') || (it.enclosure?.link && it.enclosure.link.startsWith('http') ? it.enclosure.link : '') || (imgMatch ? imgMatch[1] : '');
              const body = String(it.description || it.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
              if (cover && it.title && body.length >= 40) {
                mapped.push({
                  id: `news_${sourceName}_${idx}_${it.guid || it.link}`,
                  title: it.title,
                  game,
                  year: String(new Date().getFullYear()),
                  category: 'Official Esports News',
                  image: cover,
                  summary: body.slice(0, 180) + (body.length > 180 ? '...' : ''),
                  content: body,
                  backlinks: it.link ? [{ label: sourceName, url: it.link }] : [],
                  publishedAt: it.pubDate ? new Date(it.pubDate).toISOString() : new Date().toISOString(),
                  date: it.pubDate ? new Date(it.pubDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Today',
                  author: `${sourceName} Official Feed`
                });
              }
            });
          }
        });
        mergeAndStore(mapped);
      } catch (e) {}
    };

    fetch(`${apiBase}/ai-fetch/esports-news`)
      .then((r) => (r.ok ? r.json() : null))
      .then(async (data) => {
        if (data?.success && Array.isArray(data.blogs) && data.blogs.length > 0) {
          const mapped = data.blogs.map((b) => {
            const src = (b.sourceName || '').toLowerCase();
            const inferredGame = src.includes('chess')
              ? 'Chess.com'
              : src.includes('pc gamer')
                ? 'PC Games'
                : 'BGMI';
            return {
              id: b.id,
              title: b.title,
              game: inferredGame,
              year: String(new Date().getFullYear()),
              category: 'Official Esports News',
              image: b.coverImage,
              extraImages: b.extraImages || [],
              summary: b.excerpt,
              content: b.content,
              backlinks: b.sourceUrl ? [{ label: b.sourceName || 'Official Source', url: b.sourceUrl }] : [],
              publishedAt: b.publishedAt || b.fetchedAt || new Date().toISOString(),
              fetchedAt: b.fetchedAt || b.publishedAt || new Date().toISOString(),
              date: b.date,
              author: b.author || 'Esports News AI'
            };
          });
          mergeAndStore(mapped);
        } else {
          await loadOfficialNewsFallback();
        }
      })
      .catch(async () => {
        await loadOfficialNewsFallback();
      });
  }, []);

  const [blogSyncTick, setBlogSyncTick] = useState(0);

  useEffect(() => {
    const sync = () => {
      try {
        const saved = JSON.parse(localStorage.getItem('lt_custom_blogs') || '[]');
        if (Array.isArray(saved)) setCustomBlogs(saved);
        const archived = JSON.parse(localStorage.getItem('lt_archived_news_blogs') || '[]');
        if (Array.isArray(archived)) setDailyNewsBlogs(archived);
      } catch (e) {}
      setBlogSyncTick((n) => n + 1);
    };
    window.addEventListener('lt_blogs_updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('lt_blogs_updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const allBlogs = useMemo(() => {
    let deletedSet = new Set();
    let blogEdits = {};
    try {
      const del = JSON.parse(localStorage.getItem('lt_deleted_blog_ids') || '[]');
      if (Array.isArray(del)) deletedSet = new Set(del);
      const ed = JSON.parse(localStorage.getItem('lt_blog_edits') || '{}');
      if (ed && typeof ed === 'object') blogEdits = ed;
    } catch (e) {}

    const merged = [...dailyNewsBlogs, ...customBlogs]
      .filter((b) => b && b.id && !deletedSet.has(b.id))
      .map((b) => (blogEdits[b.id] ? { ...b, ...blogEdits[b.id] } : b));
    const seenImages = new Set();
    return merged
      .filter((b) => {
        if (!b || !b.image) return false;
        const imgKey = String(b.image).split('?')[0].toLowerCase().trim();
        if (!imgKey || seenImages.has(imgKey)) return false;
        seenImages.add(imgKey);
        return true;
      })
      .sort((a, b) => {
        const ta = new Date(a.fetchedAt || a.publishedAt || a.date || 0).getTime() || 0;
        const tb = new Date(b.fetchedAt || b.publishedAt || b.date || 0).getTime() || 0;
        return tb - ta;
      });
  }, [dailyNewsBlogs, customBlogs, blogSyncTick]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGame, setSelectedGame] = useState('ALL');
  const [selectedYear, setSelectedYear] = useState('ALL');
  const [visibleCount, setVisibleCount] = useState(12);
  const [activeBlog, setActiveBlog] = useState(() => {
    try {
      const raw = localStorage.getItem('lt_active_blog_obj');
      if (raw) {
        localStorage.removeItem('lt_active_blog_obj');
        return JSON.parse(raw);
      }
    } catch (e) {}
    return null;
  });

  // Write Blog Modal State
  const [showWriteModal, setShowWriteModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newGame, setNewGame] = useState('BGMI');
  const [newYear, setNewYear] = useState('2027');
  const [newSummary, setNewSummary] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newBacklinkLabel, setNewBacklinkLabel] = useState('Official Tournament Link');
  const [newBacklinkUrl, setNewBacklinkUrl] = useState('https://www.battlegroundsmobileindia.com/');

  const gamesList = ['ALL', 'BGMI', 'PUBG Mobile', 'Free Fire MAX', 'Chess.com', 'Valorant', 'PC Games', 'Esports News'];

  const filteredBlogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allBlogs.filter((b) => {
      if (selectedGame !== 'ALL' && b.game !== selectedGame) return false;
      if (selectedYear !== 'ALL' && b.year !== selectedYear) return false;
      if (q) {
        const hay = `${b.title} ${b.game} ${b.category} ${b.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allBlogs, searchQuery, selectedGame, selectedYear]);

  const handlePublishBlog = (e) => {
    e.preventDefault();
    if (!isStaffOrAdmin) return;
    if (!newTitle.trim() || !newSummary.trim() || !newContent.trim()) {
      alert('Please fill in Title, Summary, and Article Content.');
      return;
    }

    const created = {
      id: 'custom_blog_' + Date.now(),
      title: newTitle.trim(),
      game: newGame,
      year: newYear,
      category: 'Community & Official Post',
      publishedAt: new Date().toISOString(),
      fetchedAt: new Date().toISOString(),
      date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      author: currentUser?.name || currentUser?.username || 'LT.IN Contributor',
      readTime: '3 min read',
      image: '/assets/tournament_bgmi_showdown_4k.jpg',
      summary: newSummary.trim(),
      content: newContent.split('\n').filter((p) => p.trim()),
      backlinks: [
        ...(newBacklinkUrl.trim() ? [{ label: newBacklinkLabel.trim() || 'Official Backlink', url: newBacklinkUrl.trim() }] : []),
        { label: 'LiveTournaments.in Arena', url: 'https://livetournaments.in/tournaments' }
      ]
    };

    const updated = [created, ...customBlogs];
    setCustomBlogs(updated);
    try {
      localStorage.setItem('lt_custom_blogs', JSON.stringify(updated));
    } catch (err) {}

    setShowWriteModal(false);
    setNewTitle('');
    setNewSummary('');
    setNewContent('');
    setActiveBlog(created);
  };

  if (activeBlog) {
    const paragraphs = Array.isArray(activeBlog.content)
      ? activeBlog.content
      : String(activeBlog.content || activeBlog.summary || '')
          .split(/\n\n+/)
          .filter(Boolean);

    return (
      <div className="min-h-screen bg-white-dirty text-dark-default flex flex-col font-['Inter',sans-serif]">
        {/* Full-Page Article Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-gray-200 px-4 sm:px-8 py-3.5">
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
            <button
              onClick={() => setActiveBlog(null)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              ← Back to All Blogs &amp; News
            </button>
            <button
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              Home
            </button>
          </div>
        </header>

        {/* Full-Page Blog Content */}
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-10">
          <article className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
            {activeBlog.image && (
              <div className="w-full h-56 sm:h-80 md:h-96 bg-gray-100 overflow-hidden">
                <img
                  src={activeBlog.image}
                  alt={activeBlog.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-6 sm:p-10 space-y-6">
              {/* Category / Game / Date / Author Badges */}
              <div className="flex flex-wrap items-center gap-2">
                {activeBlog.game && (
                  <span className="px-3 py-1 rounded-full bg-gold-primary/15 text-gold-dark text-[11px] font-black uppercase tracking-wider">
                    {activeBlog.game}
                  </span>
                )}
                {activeBlog.category && (
                  <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-700 text-[11px] font-bold uppercase tracking-wider">
                    {activeBlog.category}
                  </span>
                )}
                {activeBlog.date && (
                  <span className="text-xs font-semibold text-gray-500">
                    {activeBlog.date}
                  </span>
                )}
                {activeBlog.readTime && (
                  <span className="text-xs font-semibold text-gray-400">
                    • {activeBlog.readTime}
                  </span>
                )}
              </div>

              {/* Heading */}
              <h1 className="text-2xl sm:text-4xl font-black text-gray-900 leading-tight tracking-tight">
                {activeBlog.title}
              </h1>

              {activeBlog.author && (
                <div className="text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-100 pb-4">
                  Published by <span className="text-gray-900">{activeBlog.author}</span>
                </div>
              )}

              {/* Summary / Description Callout */}
              {activeBlog.summary && (
                <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/70 border-l-4 border-gold-primary text-sm sm:text-base font-medium text-gray-800 leading-relaxed">
                  {activeBlog.summary}
                </div>
              )}

              {/* Body Paragraphs */}
              <div className="space-y-4 text-gray-700 text-sm sm:text-base leading-relaxed">
                {paragraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>

              {/* Optional Extra Images */}
              {Array.isArray(activeBlog.extraImages) && activeBlog.extraImages.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  {activeBlog.extraImages.map((imgUrl, idx) => (
                    <div key={idx} className="rounded-2xl overflow-hidden border border-gray-200 bg-gray-50">
                      <img src={imgUrl} alt={`${activeBlog.title} ${idx + 2}`} className="w-full h-52 object-cover" />
                    </div>
                  ))}
                </div>
              )}

              {/* Official Source Backlinks */}
              {Array.isArray(activeBlog.backlinks) && activeBlog.backlinks.length > 0 && (
                <div className="pt-6 border-t border-gray-100 space-y-3">
                  <h2 className="text-xs font-black uppercase tracking-wider text-gray-500">
                    Official Sources &amp; References
                  </h2>
                  <div className="flex flex-wrap gap-2.5">
                    {activeBlog.backlinks.map((link, idx) => (
                      <a
                        key={idx}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-900 hover:bg-gold-primary hover:text-black text-white text-xs font-bold transition-colors"
                      >
                        {link.label || 'Read Official Article'} ↗
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </article>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white-dirty text-dark-default flex flex-col font-['Inter',sans-serif]">
      {/* Top Bar */}
      <div className="bg-white border-b border-[#EBEBEB] px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-40 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate && onNavigate('home')}
            className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-bold text-gray-800 cursor-pointer flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span>Home</span>
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-black uppercase tracking-tight text-dark-default">
              LT.IN Official Esports Blog Channel
            </h1>
            <p className="text-[11px] text-gray-500">
              {allBlogs.length} Official Esports News &amp; Staff-Published Articles with Verified Backlinks
            </p>
          </div>
        </div>

        {isStaffOrAdmin && (
          <button
            onClick={() => setShowWriteModal(true)}
            className="px-4 py-2 rounded-xl bg-black hover:bg-gold-primary hover:text-black text-white text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
          >
            <span className="material-symbols-outlined text-[16px]">edit_square</span>
            <span>Write a Blog</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 space-y-6">
        <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setVisibleCount(12); }}
            placeholder="Search 120+ esports blogs (BGMI, PUBG, Free Fire, Chess.com, 2025–2027)..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-gray-300 text-xs focus:border-gold-primary outline-none"
          />
          <select
            value={selectedGame}
            onChange={(e) => { setSelectedGame(e.target.value); setVisibleCount(12); }}
            className="px-3 py-2.5 rounded-xl border border-gray-300 text-xs font-semibold bg-white"
          >
            {gamesList.map((g) => (
              <option key={g} value={g}>{g === 'ALL' ? 'All Official Games' : g}</option>
            ))}
          </select>
          <select
            value={selectedYear}
            onChange={(e) => { setSelectedYear(e.target.value); setVisibleCount(12); }}
            className="px-3 py-2.5 rounded-xl border border-gray-300 text-xs font-semibold bg-white"
          >
            <option value="ALL">All Years (2025 – 2027)</option>
            <option value="2025">2025 Events</option>
            <option value="2026">2026 Events</option>
            <option value="2027">2027 Upcoming (Up to Dec 2027)</option>
          </select>
        </div>

        <div className="text-xs text-gray-500 flex items-center justify-between">
          <span>Showing <strong>{Math.min(visibleCount, filteredBlogs.length)}</strong> of <strong>{filteredBlogs.length}</strong> blogs</span>
          <span className="font-mono text-[11px]">SEO Backlinks Enabled ✓</span>
        </div>

        {/* Blog Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredBlogs.slice(0, visibleCount).map((blog) => (
            <article
              key={blog.id}
              onClick={() => setActiveBlog(blog)}
              className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div>
                <div className="aspect-[16/9] bg-neutral-900 relative overflow-hidden">
                  <img src={blog.image} alt={blog.title} className="size-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-bold uppercase">
                    {blog.game}
                  </span>
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-gold-primary text-black text-[10px] font-black">
                    {blog.publishedAt}
                  </span>
                </div>
                <div className="p-4 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#C5A059]">{blog.category}</span>
                  <h2 className="text-sm font-black text-gray-900 line-clamp-2 group-hover:text-[#C5A059] transition-colors">
                    {blog.title}
                  </h2>
                  <p className="text-xs text-gray-600 line-clamp-2">{blog.summary}</p>
                </div>
              </div>
              <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
                <span>{blog.readTime} • {blog.backlinks?.length || 0} Backlinks</span>
                <span className="font-bold text-gray-900 group-hover:text-[#C5A059]">Read Article &rarr;</span>
              </div>
            </article>
          ))}
        </div>

        {visibleCount < filteredBlogs.length && (
          <div className="text-center pt-4">
            <button
              onClick={() => setVisibleCount((c) => c + 12)}
              className="px-6 py-3 rounded-xl bg-dark-default hover:bg-black text-white text-xs font-bold uppercase tracking-wider cursor-pointer shadow-sm"
            >
              Load More Blogs ({filteredBlogs.length - visibleCount} remaining)
            </button>
          </div>
        )}
      </main>

      {/* Write Blog Modal (Staff Only) */}
      {isStaffOrAdmin && showWriteModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setShowWriteModal(false)}>
          <form onSubmit={handlePublishBlog} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-black text-gray-900 uppercase">Write &amp; Publish Esports Blog</h3>
              <button type="button" onClick={() => setShowWriteModal(false)} className="text-gray-500 font-bold cursor-pointer">✕</button>
            </div>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Blog Title (e.g. BGIS 2027 Qualifiers Strategy)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-xs"
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <select value={newGame} onChange={(e) => setNewGame(e.target.value)} className="px-3 py-2 rounded-xl border border-gray-300 text-xs font-semibold">
                <option>BGMI</option>
                <option>PUBG Mobile</option>
                <option>Free Fire MAX</option>
                <option>Chess.com</option>
                <option>Valorant</option>
                <option>Counter-Strike 2</option>
                <option>Dota 2</option>
              </select>
              <select value={newYear} onChange={(e) => setNewYear(e.target.value)} className="px-3 py-2 rounded-xl border border-gray-300 text-xs font-semibold">
                <option value="2025">2025</option>
                <option value="2026">2026</option>
                <option value="2027">2027</option>
              </select>
            </div>
            <input
              type="text"
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="Short summary..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-xs"
              required
            />
            <textarea
              rows={4}
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="Write your full article content..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-xs"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newBacklinkLabel}
                onChange={(e) => setNewBacklinkLabel(e.target.value)}
                placeholder="Backlink Label"
                className="px-3 py-2 rounded-xl border border-gray-300 text-xs"
              />
              <input
                type="url"
                value={newBacklinkUrl}
                onChange={(e) => setNewBacklinkUrl(e.target.value)}
                placeholder="https://official-site.com"
                className="px-3 py-2 rounded-xl border border-gray-300 text-xs"
              />
            </div>
            <button type="submit" className="w-full py-3 rounded-xl bg-black hover:bg-gold-primary hover:text-black text-white text-xs font-black uppercase tracking-wider cursor-pointer">
              Publish Blog Post
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

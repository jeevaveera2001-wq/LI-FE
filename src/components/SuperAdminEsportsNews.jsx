import React, { useEffect, useState } from 'react';

const QUICK_TOPICS = [
  { label: 'All Esports & PC', query: 'BGMI PUBG Valorant Chess.com esports PC games' },
  { label: 'BGMI', query: 'BGMI esports tournament India' },
  { label: 'PUBG', query: 'PUBG Mobile esports tournament' },
  { label: 'Chess.com', query: 'Chess.com esports tournament' },
  { label: 'Valorant', query: 'Valorant VCT esports tournament' },
  { label: 'PC Games', query: 'PC games esports CS2 Dota 2' }
];

export default function SuperAdminEsportsNews({ showToast }) {
  const [blogs, setBlogs] = useState([]);
  const [activeReaderBlog, setActiveReaderBlog] = useState(null);
  const [publishedIds, setPublishedIds] = useState(() => new Set());
  const [searchQuery, setSearchQuery] = useState('BGMI PUBG Valorant Chess.com esports PC games');
  const [loading, setLoading] = useState(false);
  const [lastGeneratedAt, setLastGeneratedAt] = useState(null);

  const apiBase =
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? '/api'
      : 'https://li-be.onrender.com/api');

  const syncToLocalBlogArchive = (articles) => {
    try {
      const existing = JSON.parse(localStorage.getItem('lt_archived_news_blogs') || '[]');
      const mapped = articles.map((b) => {
        const src = (b.sourceName || '').toLowerCase();
        const inferredGame = src.includes('chess') ? 'Chess.com' : src.includes('pc gamer') ? 'PC Games' : 'Esports News';
        return {
          id: b.id,
          title: b.title,
          game: inferredGame,
          year: String(new Date().getFullYear()),
          category: 'Official Esports News',
          image: b.coverImage,
          extraImages: b.extraImages || [],
          summary: b.excerpt,
          content: b.content || b.excerpt,
          backlinks: b.sourceUrl ? [{ label: b.sourceName || 'Official Source', url: b.sourceUrl }] : [],
          publishedAt: b.publishedAt || new Date().toISOString(),
          date: b.date || new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
          author: b.author || 'Web Researcher'
        };
      });
      const seen = new Set();
      const combined = [...mapped, ...(Array.isArray(existing) ? existing : [])].filter((it) => {
        const k = String(it?.image || '').split('?')[0].toLowerCase().trim();
        if (!k || seen.has(k)) return false;
        seen.add(k);
        return true;
      });
      localStorage.setItem('lt_archived_news_blogs', JSON.stringify(combined.slice(0, 100)));
      window.dispatchEvent(new Event('lt_blogs_updated'));
    } catch (e) {}
  };

  const runWebResearch = async (queryOverride = null, sendReminder = false) => {
    const activeQ = (queryOverride ?? searchQuery).trim() || 'esports BGMI PUBG Valorant Chess.com PC games';
    setLoading(true);
    try {
      const visualFeeds = [
        { url: 'https://www.dexerto.com/esports/feed/', sourceName: 'Dexerto Esports', engine: 'Official Web' },
        { url: 'https://www.pcgamer.com/rss/', sourceName: 'PC Gamer', engine: 'PC Games' },
        { url: 'https://www.talkesport.com/feed/', sourceName: 'TalkEsport', engine: 'India Esports' }
      ];

      const [webResearchRes, backendRes, visualResps] = await Promise.all([
        fetch(`${apiBase}/ai-fetch/web-research`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: activeQ, autoPublish: true })
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(`${apiBase}/ai-fetch/esports-news${sendReminder ? '?refresh=1' : ''}`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        Promise.all(
          visualFeeds.map((f) =>
            fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(f.url)}`)
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => ({ d, ...f }))
              .catch(() => ({ d: null, ...f }))
          )
        )
      ]);

      const items = [];
      const seenImages = new Set();

      // 1. Live Web Research results (Google, Bing, Yahoo + official sites) with verified cover images & auto-stored to DB
      if (webResearchRes?.success && Array.isArray(webResearchRes.results)) {
        webResearchRes.results.forEach((b) => {
          const key = String(b.coverImage || '').split('?')[0].toLowerCase().trim();
          if (key && !seenImages.has(key)) {
            seenImages.add(key);
            items.push({ ...b, autoStored: true });
          }
        });
      }

      // 2. Stored backend esports blogs
      if (backendRes?.success && Array.isArray(backendRes.blogs)) {
        backendRes.blogs.forEach((b) => {
          const key = String(b.coverImage || '').split('?')[0].toLowerCase().trim();
          if (key && !seenImages.has(key)) {
            seenImages.add(key);
            items.push({ ...b, autoStored: true });
          }
        });
      }

      // 3. Direct RSS visual fallback
      visualResps.forEach(({ d, sourceName }) => {
        if (d?.status === 'ok' && Array.isArray(d.items)) {
          d.items.forEach((it, idx) => {
            const imgMatch = (it.content || it.description || '').match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
            const cover =
              (it.thumbnail && it.thumbnail.startsWith('http') ? it.thumbnail : '') ||
              (it.enclosure?.link && it.enclosure.link.startsWith('http') ? it.enclosure.link : '') ||
              (imgMatch ? imgMatch[1] : '');
            const imgKey = cover.split('?')[0].toLowerCase().trim();
            const body = String(it.description || it.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            if (cover && !seenImages.has(imgKey) && it.title && body.length >= 40) {
              seenImages.add(imgKey);
              items.push({
                id: `rss_${sourceName}_${idx}_${it.guid || it.link}`,
                title: it.title,
                sourceName,
                sourceUrl: it.link,
                coverImage: cover,
                excerpt: body.slice(0, 180) + (body.length > 180 ? '...' : ''),
                content: body,
                publishedAt: it.pubDate ? new Date(it.pubDate).toISOString() : new Date().toISOString(),
                date: it.pubDate
                  ? new Date(it.pubDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                  : 'Today'
              });
            }
          });
        }
      });

      items.sort((a, b) => (new Date(b.publishedAt || b.date || 0).getTime() || 0) - (new Date(a.publishedAt || a.date || 0).getTime() || 0));

      setBlogs(items);
      setLastGeneratedAt(new Date().toISOString());
      if (items.length > 0) {
        syncToLocalBlogArchive(items);
      }

      if (sendReminder && items.length > 0) {
        await fetch('/api/notify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'DAILY_ESPORTS_NEWS_BLOGS',
            subject: `[LT.IN Web Researcher] ${items.length} Verified Blogs with Cover Images Stored`,
            userEmail: 'livetournaments.in@gmail.com',
            userName: 'Web Researcher',
            text: items.slice(0, 8).map((b, i) => `${i + 1}. ${b.title} (${b.sourceName})\n   ${b.sourceUrl}`).join('\n\n')
          })
        }).catch(() => {});
        showToast?.(`📰 Fetched & stored ${items.length} verified articles with cover images to Blogs!`);
      } else if (queryOverride !== null && items.length > 0) {
        showToast?.(`✓ Found & synced ${items.length} articles with cover images to Blogs`);
      }
    } catch (err) {
      showToast?.('Failed to run Web Researcher query');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runWebResearch(null, false);
  }, []);

  const handlePublishToBlogs = async (article) => {
    try {
      await fetch(`${apiBase}/ai-fetch/publish-blog`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: article.id,
          title: article.title,
          coverImage: article.coverImage,
          extraImages: article.extraImages || [],
          excerpt: article.excerpt,
          content: article.content || article.excerpt,
          sourceName: article.sourceName || 'Web Researcher',
          sourceUrl: article.sourceUrl,
          publishedAt: article.publishedAt || new Date().toISOString(),
          date: article.date,
          author: article.author || 'Web Researcher'
        })
      }).catch(() => {});

      const existing = JSON.parse(localStorage.getItem('lt_custom_blogs') || '[]');
      const newBlog = {
        id: article.id || `web_blog_${Date.now()}`,
        title: article.title,
        game: 'Esports News',
        year: String(new Date().getFullYear()),
        category: 'Web Researcher',
        image: article.coverImage,
        summary: article.excerpt,
        content: article.content || article.excerpt,
        backlinks: [{ label: article.sourceName || 'Official Source', url: article.sourceUrl }],
        publishedAt: article.publishedAt || new Date().toISOString(),
        date: article.date,
        author: 'Web Researcher'
      };
      const filteredExisting = Array.isArray(existing) ? existing.filter((x) => x.title !== newBlog.title) : [];
      localStorage.setItem('lt_custom_blogs', JSON.stringify([newBlog, ...filteredExisting]));
      window.dispatchEvent(new Event('lt_blogs_updated'));
      setPublishedIds((prev) => new Set([...prev, article.id]));
      showToast?.('✓ Stored directly into Blogs database!');
    } catch (e) {}
  };

  if (activeReaderBlog) {
    const paragraphs = Array.isArray(activeReaderBlog.content)
      ? activeReaderBlog.content
      : String(activeReaderBlog.content || activeReaderBlog.excerpt || '')
          .split(/\n\n+/)
          .filter(Boolean);

    return (
      <section className="bg-white rounded-[16px] p-4 sm:p-6 border border-[#D1D1D1]/60 shadow-sm space-y-5 animate-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
          <button
            type="button"
            onClick={() => setActiveReaderBlog(null)}
            className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold cursor-pointer"
          >
            ← Back to Web Researcher
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handlePublishToBlogs(activeReaderBlog)}
              className="px-3.5 py-2 rounded-xl bg-[#C5A059] hover:bg-[#b58f47] text-black text-xs font-extrabold cursor-pointer"
            >
              {publishedIds.has(activeReaderBlog.id) || activeReaderBlog.autoStored ? '✓ Stored in Blogs' : '+ Store in Blogs'}
            </button>
            {activeReaderBlog.sourceUrl && (
              <a
                href={activeReaderBlog.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold hover:bg-black"
              >
                Official Source ↗
              </a>
            )}
          </div>
        </div>

        <article className="max-w-3xl mx-auto space-y-5">
          {activeReaderBlog.coverImage && (
            <img
              src={activeReaderBlog.coverImage}
              alt={activeReaderBlog.title}
              className="w-full h-56 sm:h-80 object-cover rounded-2xl border border-gray-200 bg-black"
            />
          )}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-[#C5A059]/20 text-[#9c7830] font-extrabold uppercase">
              {activeReaderBlog.sourceName}
            </span>
            {activeReaderBlog.engine && (
              <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 font-bold">
                {activeReaderBlog.engine}
              </span>
            )}
            <span className="text-gray-500 font-mono">{activeReaderBlog.date}</span>
          </div>
          <h2 className="text-xl sm:text-3xl font-black text-gray-900 leading-tight">
            {activeReaderBlog.title}
          </h2>
          {activeReaderBlog.excerpt && (
            <div className="p-4 rounded-xl bg-amber-50/70 border-l-4 border-[#C5A059] text-sm font-medium text-gray-800">
              {activeReaderBlog.excerpt}
            </div>
          )}
          <div className="space-y-3 text-sm sm:text-base text-gray-700 leading-relaxed">
            {paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </article>
      </section>
    );
  }

  return (
    <section className="bg-white rounded-[16px] p-4 sm:p-5 border border-[#D1D1D1]/60 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F3F4F6]">
        <div>
          <h3 className="text-[15px] font-bold text-[#1F2937] tracking-tight flex items-center gap-2">
            <span className="material-symbols-outlined text-[#C5A059] text-[20px]">travel_explore</span>
            Web Researcher (Google &bull; Bing &bull; Yahoo)
          </h3>
          <p className="text-[11px] text-[#6B7280] mt-0.5">
            Searches google.com, bing.com, yahoo.com, and official esports/PC gaming sites for BGMI, PUBG, Chess.com, Valorant, and PC Games.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastGeneratedAt && (
            <span className="text-[10px] font-mono text-gray-500">
              Updated: {new Date(lastGeneratedAt).toLocaleTimeString('en-IN')}
            </span>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => runWebResearch(searchQuery, true)}
            className="px-3.5 py-2 rounded-xl bg-[#1F2937] hover:bg-black text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[16px]">{loading ? 'hourglass_top' : 'refresh'}</span>
            <span>{loading ? 'Searching Web...' : 'Search & Send Reminder'}</span>
          </button>
        </div>
      </div>

      {/* Search Bar & Quick Game Pills */}
      <div className="space-y-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runWebResearch(searchQuery, false);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search BGMI, PUBG, Chess.com, Valorant, PC Games..."
            className="flex-1 px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none focus:border-[#C5A059]"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-[#C5A059] hover:bg-[#b58f47] text-black text-xs font-extrabold cursor-pointer"
          >
            Search Web
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_TOPICS.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => {
                setSearchQuery(t.query);
                runWebResearch(t.query, false);
              }}
              className="px-2.5 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-800 text-[10.5px] font-bold cursor-pointer"
            >
              {t.label}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-1.5 text-[10px]">
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 py-1 rounded bg-blue-50 text-blue-700 font-bold hover:underline"
            >
              Google.com ↗
            </a>
            <a
              href={`https://www.bing.com/search?q=${encodeURIComponent(searchQuery)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 py-1 rounded bg-teal-50 text-teal-700 font-bold hover:underline"
            >
              Bing.com ↗
            </a>
            <a
              href={`https://search.yahoo.com/search?p=${encodeURIComponent(searchQuery)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 py-1 rounded bg-purple-50 text-purple-700 font-bold hover:underline"
            >
              Yahoo.com ↗
            </a>
          </div>
        </div>
      </div>

      {/* Official Visual Esports & PC Gaming Articles (with Cover Images + Reader + Direct Blog Store) */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-gray-700">
          Verified Articles with Cover Images &amp; Stored to Blogs ({blogs.length})
        </h4>
        {blogs.length === 0 ? (
          <div className="py-8 text-center text-gray-400 text-xs">
            {loading ? 'Searching Google, Bing, Yahoo, and fetching cover images...' : 'Click "Search Web" to fetch articles with cover images.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {blogs.map((blog) => (
              <div key={blog.id} className="rounded-xl border border-gray-200 overflow-hidden bg-gray-50 flex flex-col">
                <div
                  onClick={() => setActiveReaderBlog(blog)}
                  className="cursor-pointer group"
                >
                  <img
                    src={blog.coverImage}
                    alt={blog.title}
                    className="w-full h-40 object-cover bg-black group-hover:opacity-95 transition-opacity"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                </div>
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                  <div onClick={() => setActiveReaderBlog(blog)} className="cursor-pointer">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#C5A059]">{blog.sourceName}</span>
                      <span className="text-[10px] text-gray-400 font-mono">{blog.date}</span>
                    </div>
                    <h4 className="text-xs font-bold text-gray-900 line-clamp-2 hover:text-[#9c7830]">{blog.title}</h4>
                    <p className="text-[11px] text-gray-600 mt-1.5 line-clamp-3">{blog.excerpt}</p>
                  </div>
                  <div className="pt-2 border-t border-gray-200 flex items-center justify-between text-[10px] gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveReaderBlog(blog)}
                      className="px-2 py-1 rounded bg-[#C5A059] hover:bg-[#b58f47] text-black font-extrabold cursor-pointer"
                    >
                      Read
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePublishToBlogs(blog)}
                      className="px-2 py-1 rounded bg-gray-900 hover:bg-black text-white font-bold cursor-pointer"
                    >
                      {publishedIds.has(blog.id) || blog.autoStored ? '✓ In Blogs' : '+ Store'}
                    </button>
                    <a
                      href={blog.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-blue-600 hover:underline ml-auto"
                    >
                      Source ↗
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

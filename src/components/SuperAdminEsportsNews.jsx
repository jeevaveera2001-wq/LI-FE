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
  const [searchResults, setSearchResults] = useState([]);
  const [searchQuery, setSearchQuery] = useState('BGMI PUBG Valorant Chess.com esports PC games');
  const [loading, setLoading] = useState(false);
  const [lastGeneratedAt, setLastGeneratedAt] = useState(null);

  const apiBase =
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? '/api'
      : 'https://li-be.onrender.com/api');

  const runWebResearch = async (queryOverride = null, sendReminder = false) => {
    const activeQ = (queryOverride ?? searchQuery).trim() || 'esports BGMI PUBG Valorant Chess.com PC games';
    setLoading(true);
    try {
      const qEnc = encodeURIComponent(activeQ);
      const googleRss = `https://news.google.com/rss/search?q=${qEnc}&hl=en-IN&gl=IN&ceid=IN:en`;
      const bingRss = `https://www.bing.com/news/search?q=${qEnc}&format=rss`;
      const yahooRss = `https://news.search.yahoo.com/rss?p=${qEnc}`;

      const visualFeeds = [
        { url: 'https://www.dexerto.com/esports/feed/', sourceName: 'Dexerto Esports', engine: 'Official Web' },
        { url: 'https://www.pcgamer.com/rss/', sourceName: 'PC Gamer', engine: 'PC Games' },
        { url: 'https://www.talkesport.com/feed/', sourceName: 'TalkEsport', engine: 'India Esports' }
      ];

      const engineFeeds = [
        { url: googleRss, sourceName: 'Google News', engine: 'google.com' },
        { url: bingRss, sourceName: 'Microsoft Bing', engine: 'bing.com' },
        { url: yahooRss, sourceName: 'Yahoo Search', engine: 'yahoo.com' }
      ];

      const [backendRes, visualResps, engineResps] = await Promise.all([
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
        ),
        Promise.all(
          engineFeeds.map((f) =>
            fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(f.url)}`)
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => ({ d, ...f }))
              .catch(() => ({ d: null, ...f }))
          )
        )
      ]);

      // 1. Visual official esports & PC game articles (unique cover images)
      const items = [];
      const seenImages = new Set();

      if (backendRes?.success && Array.isArray(backendRes.blogs)) {
        backendRes.blogs.forEach((b) => {
          const key = String(b.coverImage || '').split('?')[0].toLowerCase().trim();
          if (key && !seenImages.has(key)) {
            seenImages.add(key);
            items.push(b);
          }
        });
      }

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
                date: it.pubDate
                  ? new Date(it.pubDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                  : 'Today'
              });
            }
          });
        }
      });

      // 2. Live Search Engine results from google.com, bing.com, and yahoo.com
      const engineItems = [];
      const seenLinks = new Set();
      engineResps.forEach(({ d, sourceName, engine }) => {
        if (d?.status === 'ok' && Array.isArray(d.items)) {
          d.items.forEach((it, idx) => {
            if (!it?.title || !it?.link || seenLinks.has(it.link)) return;
            seenLinks.add(it.link);
            const body = String(it.description || it.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            engineItems.push({
              id: `eng_${engine}_${idx}_${it.guid || it.link}`,
              title: it.title,
              sourceName,
              engine,
              url: it.link,
              excerpt: body.slice(0, 160),
              date: it.pubDate
                ? new Date(it.pubDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                : 'Today'
            });
          });
        }
      });

      setBlogs(items);
      setSearchResults(engineItems);
      setLastGeneratedAt(new Date().toISOString());

      if (sendReminder && items.length > 0) {
        await fetch('/api/notify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'DAILY_ESPORTS_NEWS_BLOGS',
            subject: `[LT.IN Web Researcher] ${items.length} Visual + ${engineItems.length} Search Results Ready`,
            userEmail: 'livetournaments.in@gmail.com',
            userName: 'Web Researcher',
            text: items.slice(0, 8).map((b, i) => `${i + 1}. ${b.title} (${b.sourceName})\n   ${b.sourceUrl}`).join('\n\n')
          })
        }).catch(() => {});
        showToast?.(`📰 Found ${items.length} visual articles & ${engineItems.length} Google/Bing/Yahoo results!`);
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

  const handlePublishToBlogs = (article) => {
    try {
      const existing = JSON.parse(localStorage.getItem('lt_custom_blogs') || '[]');
      const newBlog = {
        id: `web_blog_${Date.now()}`,
        title: article.title,
        game: 'Esports News',
        year: String(new Date().getFullYear()),
        category: 'Web Researcher',
        image: article.coverImage,
        summary: article.excerpt,
        content: article.content || article.excerpt,
        backlinks: [{ label: article.sourceName || 'Official Source', url: article.sourceUrl }],
        date: article.date,
        author: 'Web Researcher'
      };
      localStorage.setItem('lt_custom_blogs', JSON.stringify([newBlog, ...(Array.isArray(existing) ? existing : [])]));
      window.dispatchEvent(new Event('lt_blogs_updated'));
      showToast?.('✓ Added article to Blogs section!');
    } catch (e) {}
  };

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

      {/* Live Search Engine Results (Google, Bing, Yahoo) */}
      {searchResults.length > 0 && (
        <div className="space-y-2.5">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-gray-700">
            Search Engine Results ({searchResults.length} from Google, Bing &amp; Yahoo)
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
            {searchResults.map((item) => (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-3 rounded-xl border border-gray-200 hover:border-[#C5A059] bg-gray-50 flex flex-col justify-between gap-1.5 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded text-[9px] font-extrabold uppercase bg-gray-900 text-[#DFBD78]">
                    {item.engine}
                  </span>
                  <span className="text-[10px] font-mono text-gray-400">{item.date}</span>
                </div>
                <p className="text-xs font-bold text-gray-900 line-clamp-2">{item.title}</p>
                {item.excerpt && <p className="text-[11px] text-gray-600 line-clamp-2">{item.excerpt}</p>}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Official Visual Esports & PC Gaming Articles */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-gray-700">
          Verified Official Articles with Cover Images ({blogs.length})
        </h4>
        {blogs.length === 0 ? (
          <div className="py-8 text-center text-gray-400 text-xs">
            {loading ? 'Searching Google, Bing, Yahoo, and official esports sites...' : 'Click "Search Web" to fetch articles.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {blogs.map((blog) => (
              <div key={blog.id} className="rounded-xl border border-gray-200 overflow-hidden bg-gray-50 flex flex-col">
                <img
                  src={blog.coverImage}
                  alt={blog.title}
                  className="w-full h-40 object-cover bg-black"
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                />
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#C5A059]">{blog.sourceName}</span>
                      <span className="text-[10px] text-gray-400 font-mono">{blog.date}</span>
                    </div>
                    <h4 className="text-xs font-bold text-gray-900 line-clamp-2">{blog.title}</h4>
                    <p className="text-[11px] text-gray-600 mt-1.5 line-clamp-3">{blog.excerpt}</p>
                  </div>
                  <div className="pt-2 border-t border-gray-200 flex items-center justify-between text-[10px] gap-2">
                    <button
                      type="button"
                      onClick={() => handlePublishToBlogs(blog)}
                      className="px-2 py-1 rounded bg-gray-900 hover:bg-black text-white font-bold cursor-pointer"
                    >
                      + Add to Blogs
                    </button>
                    <a
                      href={blog.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-blue-600 hover:underline"
                    >
                      Official Source &rarr;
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

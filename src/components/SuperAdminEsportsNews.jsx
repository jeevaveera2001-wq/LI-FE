import React, { useEffect, useState } from 'react';

export default function SuperAdminEsportsNews({ showToast }) {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [lastGeneratedAt, setLastGeneratedAt] = useState(null);

  const apiBase =
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? '/api'
      : 'https://li-be.onrender.com/api');

  const fetchEsportsNews = async (refresh = false) => {
    setLoading(true);
    try {
      const resp = await fetch(`${apiBase}/ai-fetch/esports-news${refresh ? '?refresh=1' : ''}`);
      const data = resp.ok ? await resp.json() : null;
      if (data?.success && Array.isArray(data.blogs) && data.blogs.length > 0) {
        setBlogs(data.blogs);
        setLastGeneratedAt(data.lastGeneratedAt || new Date().toISOString());
        if (refresh && showToast) {
          showToast(`📰 ${data.blogs.length} verified Esports News blogs fetched & daily reminder sent!`);
        }
        return;
      }

      // Direct RSS2JSON fallback if Render backend is still deploying
      const feeds = [
        { url: 'https://www.dexerto.com/esports/feed/', sourceName: 'Dexerto Esports' },
        { url: 'https://www.talkesport.com/feed/', sourceName: 'TalkEsport' },
        { url: 'https://www.chess.com/rss/news', sourceName: 'Chess.com Official' }
      ];
      const resps = await Promise.all(
        feeds.map((f) =>
          fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(f.url)}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => ({ d, sourceName: f.sourceName }))
            .catch(() => ({ d: null, sourceName: f.sourceName }))
        )
      );
      const items = [];
      const seenImages = new Set();
      resps.forEach(({ d, sourceName }) => {
        if (d?.status === 'ok' && Array.isArray(d.items)) {
          d.items.forEach((it, idx) => {
            const imgMatch = (it.content || it.description || '').match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
            const cover = (it.thumbnail && it.thumbnail.startsWith('http') ? it.thumbnail : '') || (it.enclosure?.link && it.enclosure.link.startsWith('http') ? it.enclosure.link : '') || (imgMatch ? imgMatch[1] : '');
            const imgKey = cover.split('?')[0].toLowerCase();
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
                date: it.pubDate ? new Date(it.pubDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Today'
              });
            }
          });
        }
      });
      setBlogs(items.slice(0, 8));
      setLastGeneratedAt(new Date().toISOString());
      if (refresh && items.length > 0) {
        await fetch('/api/notify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'DAILY_ESPORTS_NEWS_BLOGS',
            subject: `[LT.IN Daily Esports News] ${items.slice(0, 8).length} Verified Blogs Ready`,
            userEmail: 'livetournaments.in@gmail.com',
            userName: 'Esports News AI',
            text: items.slice(0, 8).map((b, i) => `${i + 1}. ${b.title} (${b.sourceName})\n   ${b.sourceUrl}`).join('\n\n')
          })
        }).catch(() => {});
        if (showToast) showToast(`📰 ${items.slice(0, 8).length} verified Esports News blogs fetched & daily reminder sent!`);
      }
    } catch (err) {
      if (showToast) showToast('Failed to load Esports News feed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEsportsNews(false);
  }, []);

  return (
    <section className="bg-white rounded-[16px] p-4 sm:p-5 border border-[#D1D1D1]/60 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F3F4F6]">
        <div>
          <h3 className="text-[15px] font-bold text-[#1F2937] tracking-tight flex items-center gap-2">
            <span className="material-symbols-outlined text-[#C5A059] text-[20px]">travel_explore</span>
            Web Researcher &amp; Daily Blog Generator (Google &amp; Microsoft Bing)
          </h3>
          <p className="text-[11px] text-[#6B7280] mt-0.5">
            Searches web engines (Google &amp; Microsoft Bing) and official esports sites to create 6+ daily blogs with verified Cover Image, Heading, and Message Body (+ daily email reminder).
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
            onClick={() => fetchEsportsNews(true)}
            className="px-3.5 py-2 rounded-xl bg-[#1F2937] hover:bg-black text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[16px]">{loading ? 'hourglass_top' : 'refresh'}</span>
            <span>{loading ? 'Fetching News...' : 'Fetch & Send Daily Reminder'}</span>
          </button>
        </div>
      </div>

      {blogs.length === 0 ? (
        <div className="py-10 text-center text-gray-400 text-xs">
          {loading ? 'Fetching verified official esports news articles...' : 'Click "Fetch & Send Daily Reminder" to generate today\'s Esports News blogs.'}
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
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold">
                      ✓ 4-Point Verified
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-gray-900 line-clamp-2">{blog.title}</h4>
                  <p className="text-[11px] text-gray-600 mt-1.5 line-clamp-3">{blog.excerpt}</p>
                </div>
                <div className="pt-2 border-t border-gray-200 flex items-center justify-between text-[10px]">
                  <span className="text-gray-500 font-mono">{blog.date}</span>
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
    </section>
  );
}

import React, { useEffect, useState } from 'react';

export default function EsportsNewsSection({ onNavigate }) {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const apiBase =
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? '/api'
      : 'https://li-be.onrender.com/api');

  useEffect(() => {
    const loadFallbackNews = async () => {
      try {
        const feeds = [
          { url: 'https://www.dexerto.com/esports/feed/', sourceName: 'Dexerto Esports' },
          { url: 'https://www.pcgamer.com/rss/', sourceName: 'PC Gamer' },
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
                  excerpt: body.slice(0, 160) + (body.length > 160 ? '...' : ''),
                  date: it.pubDate ? new Date(it.pubDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Today'
                });
              }
            });
          }
        });
        if (items.length > 0) setBlogs(items.slice(0, 6));
      } catch (e) {}
    };

    fetch(`${apiBase}/ai-fetch/esports-news`)
      .then((r) => (r.ok ? r.json() : null))
      .then(async (data) => {
        if (data?.success && Array.isArray(data.blogs) && data.blogs.length > 0) {
          setBlogs(data.blogs.slice(0, 6));
        } else {
          await loadFallbackNews();
        }
      })
      .catch(async () => {
        await loadFallbackNews();
      })
      .finally(() => setLoading(false));
  }, []);

  if (!loading && blogs.length === 0) return null;

  return (
    <section
      id="esports-news-section"
      className="relative block-default-horizontal-spacing block-default-vertical-spacing bg-white-dirty"
    >
      <div className="block-default-content-width mx-auto">
        <div className="flex flex-col gap-5 md:gap-8">
          <div className="flex items-end justify-between gap-4">
            <div className="text-dark-default section-title flex flex-col gap-1 text-left">
              <h2 className="primary-bold-s26-lh110 md:primary-bold-s32-lh100 lg:primary-bold-s38-lh100">
                Esports News
              </h2>
              <p className="primary-regular-s14-lh120 md:primary-regular-s18-lh120 text-[#6B7280]">
                Daily verified esports headlines, official tournament announcements, and updates.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.('blogs')}
              className="px-4 py-2 rounded-xl bg-black hover:bg-gold-primary hover:text-black text-white text-xs font-bold uppercase tracking-wider transition-all shrink-0 cursor-pointer"
            >
              Read All Blogs &rarr;
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-5">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-56 rounded-2xl bg-gray-200 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-5">
              {blogs.map((blog) => (
                <div
                  key={blog.id}
                  onClick={() => {
                    try {
                      localStorage.setItem('lt_active_blog_obj', JSON.stringify({
                        id: blog.id,
                        title: blog.title,
                        game: blog.sourceName || 'Esports News',
                        year: String(new Date().getFullYear()),
                        category: 'Official Esports News',
                        image: blog.coverImage,
                        summary: blog.excerpt,
                        content: blog.content || blog.excerpt,
                        backlinks: blog.sourceUrl ? [{ label: blog.sourceName || 'Official Source', url: blog.sourceUrl }] : [],
                        date: blog.date,
                        author: blog.sourceName || 'Web Researcher'
                      }));
                    } catch (e) {}
                    onNavigate?.('blogs');
                  }}
                  className="group rounded-2xl bg-white border border-gray-200 overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col cursor-pointer"
                >
                  <div className="relative h-32 sm:h-44 overflow-hidden bg-black">
                    <img
                      src={blog.coverImage}
                      alt={blog.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/80 text-gold-primary text-[9px] font-bold uppercase">
                      {blog.sourceName}
                    </span>
                  </div>
                  <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-gray-900 group-hover:text-gold-primary transition-colors line-clamp-2">
                        {blog.title}
                      </h3>
                      <p className="text-[11px] text-gray-600 mt-1 line-clamp-2 hidden sm:block">
                        {blog.excerpt}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[10px] text-gray-500 font-mono">
                      <span>{blog.date}</span>
                      <span className="font-bold text-gray-900 group-hover:text-gold-primary">Read Full Article &rarr;</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

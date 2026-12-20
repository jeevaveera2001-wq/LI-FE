import { connectToDatabase } from '../lib/mongodb.js';
import { fetchRssFeeds, enrichAndVerifyArticles } from '../lib/newsFetcher.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const action = String(req.query?.aiFetchAction || req.query?.action || '').toLowerCase().trim();

  try {
    // 1. GET or POST /api/ai-fetch/web-research (POST for UI search, GET for 8:00 AM IST automated cron)
    if (action === 'web-research' && (req.method === 'POST' || req.method === 'GET')) {
      const query = String(
        req.body?.query || req.query?.query || 'BGMI PUBG Valorant Chess.com esports PC games'
      ).trim();
      const autoPublish = req.body?.autoPublish !== false;
      const qEnc = encodeURIComponent(query);

      const searchFeeds = [
        { url: `https://www.bing.com/news/search?q=${qEnc}&format=rss`, sourceName: 'Microsoft Bing News', engine: 'bing.com' },
        { url: `https://news.search.yahoo.com/rss?p=${qEnc}`, sourceName: 'Yahoo News', engine: 'yahoo.com' },
        { url: `https://news.google.com/rss/search?q=${qEnc}&hl=en-IN&gl=IN&ceid=IN:en`, sourceName: 'Google News', engine: 'google.com' }
      ];

      const rawItems = await fetchRssFeeds(searchFeeds, 8);
      const nowIso = new Date().toISOString();
      const verifiedResults = (await enrichAndVerifyArticles(rawItems, 20)).map((b, i) => ({
        ...b,
        fetchedAt: new Date(Date.now() - i * 10).toISOString()
      }));

      let storedCount = 0;
      if (autoPublish && verifiedResults.length > 0) {
        try {
          const { db } = await connectToDatabase();
          const col = db.collection('esports_blogs');
          for (const blog of verifiedResults) {
            const r = await col.updateOne(
              { sourceUrl: blog.sourceUrl },
              { $setOnInsert: { ...blog, fetchedAt: blog.fetchedAt || nowIso } },
              { upsert: true }
            );
            if (r.upsertedCount > 0) storedCount += 1;
          }
        } catch (dbErr) {
          console.warn('[Vercel Web Research] DB warning:', dbErr.message);
        }
      }

      return res.status(200).json({
        success: true,
        query,
        storedCount,
        count: verifiedResults.length,
        results: verifiedResults
      });
    }

    // 2. POST /api/ai-fetch/publish-blog
    if (action === 'publish-blog' && req.method === 'POST') {
      const blog = req.body || {};
      if (!blog.title || !(blog.coverImage || blog.image)) {
        return res.status(400).json({ success: false, error: 'Title and coverImage are required' });
      }
      const coverImage = blog.coverImage || blog.image;
      const nowIso = new Date().toISOString();
      const doc = {
        id: blog.id || `blog_${Date.now()}`,
        title: String(blog.title).trim(),
        category: blog.category || 'Esports News',
        coverImage,
        image: coverImage,
        extraImages: Array.isArray(blog.extraImages) ? blog.extraImages : [],
        excerpt: blog.excerpt || blog.summary || String(blog.content || '').slice(0, 180),
        content: blog.content || blog.excerpt || blog.summary || '',
        sourceName: blog.sourceName || 'LiveTournaments.in',
        sourceUrl: blog.sourceUrl || `https://livetournaments.in/blogs/${Date.now()}`,
        author: blog.author || 'Web Researcher',
        publishedAt: blog.publishedAt || nowIso,
        fetchedAt: nowIso,
        date: blog.date || new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      };

      const { db } = await connectToDatabase();
      const col = db.collection('esports_blogs');
      await col.updateOne({ sourceUrl: doc.sourceUrl }, { $set: doc }, { upsert: true });

      return res.status(200).json({ success: true, blog: doc });
    }

    // 3. GET /api/ai-fetch/esports-news (default)
    const { db } = await connectToDatabase();
    const col = db.collection('esports_blogs');

    if (req.query?.refresh === '1') {
      const feeds = [
        { url: 'https://www.dexerto.com/esports/feed/', sourceName: 'Dexerto Esports', engine: 'dexerto.com' },
        { url: 'https://www.pcgamer.com/rss/', sourceName: 'PC Gamer', engine: 'pcgamer.com' },
        { url: 'https://www.talkesport.com/feed/', sourceName: 'TalkEsport', engine: 'talkesport.com' },
        { url: 'https://www.chess.com/rss/news', sourceName: 'Chess.com Official', engine: 'chess.com' }
      ];
      const rawItems = await fetchRssFeeds(feeds, 5);
      const verified = await enrichAndVerifyArticles(rawItems, 16);
      for (const blog of verified) {
        await col.updateOne({ sourceUrl: blog.sourceUrl }, { $setOnInsert: blog }, { upsert: true });
      }
    }

    const archived = await col.find({}).sort({ fetchedAt: -1, publishedAt: -1 }).limit(100).toArray();
    const seen = new Set();
    const blogs = archived
      .filter((b) => {
        const k = String(b.coverImage || '').split('?')[0].toLowerCase().trim();
        if (!k || seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .sort((a, b) => (new Date(b.fetchedAt || b.publishedAt || 0).getTime() || 0) - (new Date(a.fetchedAt || a.publishedAt || 0).getTime() || 0));

    return res.status(200).json({
      success: true,
      count: blogs.length,
      blogs
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

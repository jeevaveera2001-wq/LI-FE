import { connectToDatabase } from '../../lib/mongodb.js';
import { fetchRssFeeds, enrichAndVerifyArticles } from '../../lib/newsFetcher.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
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

    const archived = await col.find({}).sort({ publishedAt: -1, fetchedAt: -1 }).limit(100).toArray();
    const seen = new Set();
    const blogs = archived
      .filter((b) => {
        const k = String(b.coverImage || '').split('?')[0].toLowerCase().trim();
        if (!k || seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .sort((a, b) => (new Date(b.publishedAt || b.fetchedAt || 0).getTime() || 0) - (new Date(a.publishedAt || a.fetchedAt || 0).getTime() || 0));

    return res.status(200).json({
      success: true,
      count: blogs.length,
      blogs
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

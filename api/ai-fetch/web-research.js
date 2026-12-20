import { connectToDatabase } from '../../lib/mongodb.js';
import { fetchRssFeeds, enrichAndVerifyArticles } from '../../lib/newsFetcher.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method not allowed' });

  try {
    const query = String(req.body?.query || 'esports BGMI PUBG Valorant Chess.com PC games').trim();
    const autoPublish = req.body?.autoPublish !== false;
    const qEnc = encodeURIComponent(query);

    const searchFeeds = [
      { url: `https://www.bing.com/news/search?q=${qEnc}&format=rss`, sourceName: 'Microsoft Bing News', engine: 'bing.com' },
      { url: `https://news.search.yahoo.com/rss?p=${qEnc}`, sourceName: 'Yahoo News', engine: 'yahoo.com' },
      { url: `https://news.google.com/rss/search?q=${qEnc}&hl=en-IN&gl=IN&ceid=IN:en`, sourceName: 'Google News', engine: 'google.com' }
    ];

    const rawItems = await fetchRssFeeds(searchFeeds, 8);
    const verifiedResults = await enrichAndVerifyArticles(rawItems, 20);

    let storedCount = 0;
    if (autoPublish && verifiedResults.length > 0) {
      try {
        const { db } = await connectToDatabase();
        const col = db.collection('esports_blogs');
        for (const blog of verifiedResults) {
          const r = await col.updateOne(
            { sourceUrl: blog.sourceUrl },
            { $setOnInsert: blog },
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
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

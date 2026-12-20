import { connectToDatabase } from '../../lib/mongodb.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method not allowed' });

  try {
    const blog = req.body || {};
    if (!blog.title || !(blog.coverImage || blog.image)) {
      return res.status(400).json({ success: false, error: 'Title and coverImage are required' });
    }
    const coverImage = blog.coverImage || blog.image;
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
      publishedAt: blog.publishedAt || new Date().toISOString(),
      fetchedAt: new Date().toISOString(),
      date: blog.date || new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    };

    const { db } = await connectToDatabase();
    const col = db.collection('esports_blogs');
    await col.updateOne({ sourceUrl: doc.sourceUrl }, { $set: doc }, { upsert: true });

    return res.status(200).json({ success: true, blog: doc });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

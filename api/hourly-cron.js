export default async function handler(req, res) {
  try {
    const resp = await fetch(
      'https://li-be.onrender.com/api/ai-fetch/social-research?platform=all&query=BGMI+Free+Fire+PUBG+Mobile+India+live+tournament'
    );
    const data = await resp.json();
    return res.status(200).json({
      success: true,
      triggeredAt: new Date().toISOString(),
      youtubeCount: data?.youtubeCount || 0,
      instagramCount: data?.instagramCount || 0,
      facebookCount: data?.facebookCount || 0
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

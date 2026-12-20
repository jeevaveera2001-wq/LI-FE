export function decodeHtmlEntities(str = '') {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

export function stripHtml(html = '') {
  return decodeHtmlEntities(
    String(html)
      .replace(/<!\[CDATA\[|\]\]>/g, '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

export function resolveSearchResultUrl(rawUrl = '') {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('bing.com') && u.searchParams.get('url')) {
      return u.searchParams.get('url');
    }
    const ruMatch = rawUrl.match(/\/RU=([^/]+)\//i);
    if (ruMatch && ruMatch[1]) {
      return decodeURIComponent(ruMatch[1]);
    }
  } catch (e) {}
  return rawUrl;
}

export async function fetchArticleDetails(rawUrl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5500);
  try {
    const resp = await fetch(rawUrl, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-IN,en;q=0.9'
      }
    });
    if (!resp.ok) return null;
    const html = await resp.text();
    const ogImage =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i)?.[1] ||
      html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i)?.[1] ||
      '';
    if (!ogImage || !ogImage.startsWith('http')) return null;

    const ogDesc =
      html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
      '';

    const paragraphs = [];
    const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
    let pMatch;
    while ((pMatch = pRegex.exec(html)) !== null && paragraphs.length < 5) {
      const cleanP = decodeHtmlEntities(pMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
      if (cleanP.length >= 60 && !cleanP.toLowerCase().includes('cookie')) {
        paragraphs.push(cleanP);
      }
    }

    const extraImages = [];
    const imgRegex = /<img[^>]+src=["'](https:\/\/[^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/gi;
    let imgMatch;
    while ((imgMatch = imgRegex.exec(html)) !== null && extraImages.length < 3) {
      const imgUrl = imgMatch[1];
      if (imgUrl !== ogImage && !imgUrl.includes('logo') && !imgUrl.includes('icon')) {
        extraImages.push(imgUrl);
      }
    }

    const body = paragraphs.length > 0 ? paragraphs.join('\n\n') : decodeHtmlEntities(ogDesc).trim();
    if (!body || body.length < 40) return null;

    return {
      finalUrl: resp.url || rawUrl,
      coverImage: ogImage,
      body,
      extraImages
    };
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchRssFeeds(feeds, maxPerFeed = 6) {
  const rawItems = [];
  await Promise.all(
    feeds.map(async (feed) => {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 6500);
      try {
        const resp = await fetch(feed.url, {
          signal: controller.signal,
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
        });
        if (!resp.ok) return;
        const xml = await resp.text();
        const itemRegex = /<item>([\s\S]*?)<\/item>/g;
        let match;
        let count = 0;
        while ((match = itemRegex.exec(xml)) !== null && count < maxPerFeed) {
          const block = match[1];
          const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '';
          const rawLink = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '';
          const rawPubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '';
          const rawContent = block.match(/<content:encoded>([\s\S]*?)<\/content:encoded>/)?.[1] || '';
          const rawDesc = block.match(/<description>([\s\S]*?)<\/description>/)?.[1] || '';
          const mediaImg =
            block.match(/<media:content[^>]+url=["'](https?:\/\/[^"']+)["']/i)?.[1] ||
            block.match(/<enclosure[^>]+url=["'](https?:\/\/[^"']+)["']/i)?.[1] ||
            block.match(/<media:thumbnail[^>]+url=["'](https?:\/\/[^"']+)["']/i)?.[1] ||
            (rawContent + ' ' + rawDesc).match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i)?.[1] ||
            '';

          const title = stripHtml(rawTitle);
          const url = resolveSearchResultUrl(stripHtml(rawLink));
          const body = stripHtml(rawContent || rawDesc);

          if (title && url && url.startsWith('http')) {
            rawItems.push({
              title,
              url,
              sourceName: feed.sourceName,
              engine: feed.engine || feed.sourceName,
              publishedAt: rawPubDate ? new Date(rawPubDate).toISOString() : new Date().toISOString(),
              rssImage: mediaImg,
              rssBody: body
            });
            count += 1;
          }
        }
      } catch (e) {
      } finally {
        clearTimeout(t);
      }
    })
  );
  return rawItems;
}

export async function enrichAndVerifyArticles(rawItems, limit = 18) {
  const enriched = await Promise.all(
    rawItems.slice(0, limit).map(async (item, idx) => {
      let coverImage = item.rssImage;
      let body = item.rssBody;
      let extraImages = [];
      let finalUrl = item.url;

      if (!coverImage || !coverImage.startsWith('http') || !body || body.length < 140) {
        const details = await fetchArticleDetails(item.url);
        if (details) {
          coverImage = details.coverImage && details.coverImage.startsWith('http') ? details.coverImage : coverImage;
          body = details.body && details.body.length > (body?.length || 0) ? details.body : body;
          extraImages = details.extraImages || [];
          finalUrl = details.finalUrl || finalUrl;
        }
      }

      if (!coverImage || !coverImage.startsWith('http') || !item.title || !body || body.length < 35) {
        return null;
      }

      return {
        id: `web_blog_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        title: item.title,
        category: 'Esports News',
        coverImage,
        image: coverImage,
        extraImages,
        excerpt: body.slice(0, 180) + (body.length > 180 ? '...' : ''),
        content: body,
        sourceName: item.sourceName,
        engine: item.engine,
        sourceUrl: finalUrl,
        author: `${item.sourceName} • Web Researcher`,
        publishedAt: item.publishedAt,
        fetchedAt: new Date().toISOString(),
        date: new Date(item.publishedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      };
    })
  );

  const seenCovers = new Set();
  return enriched
    .filter((b) => {
      if (!b || !b.coverImage) return false;
      const k = b.coverImage.split('?')[0].toLowerCase();
      if (seenCovers.has(k)) return false;
      seenCovers.add(k);
      return true;
    })
    .sort((a, b) => (new Date(b.publishedAt).getTime() || 0) - (new Date(a.publishedAt).getTime() || 0));
}

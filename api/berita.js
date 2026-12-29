const SUMBER = [
  ["Antara", "https://www.antaranews.com/rss/terkini.xml"],
  ["BBC Indonesia", "https://feeds.bbci.co.uk/indonesia/rss.xml"],
  ["Detik", "https://news.detik.com/berita/rss"],
  ["CNN Indonesia", "https://www.cnnindonesia.com/nasional/rss"],
  ["Republika", "https://www.republika.co.id/rss"],
  ["Tempo", "https://rss.tempo.co/nasional"]
];

function ambil(xml, tag) {
  const cocok = xml.match(new RegExp("<" + tag + "[^>]*>([\\s\\S]*?)</" + tag + ">", "i"));
  if (!cocok) return "";
  return cocok[1]
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&nbsp;/g, " ")
    .trim();
}

async function ambilSumber(nama, url) {
  try {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    const xml = await r.text();
    const item = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
    return item.slice(0, 10).map(i => {
      const gambar = i.match(/<media:content[^>]+url="([^"]+)"/i) ||
                     i.match(/<enclosure[^>]+url="([^"]+)"/i) ||
                     i.match(/<img[^>]+src="([^"]+)"/i);
      return {
        sumber: nama,
        title: ambil(i, "title"),
        link: ambil(i, "link"),
        pubDate: ambil(i, "pubDate"),
        description: ambil(i, "description"),
        thumbnail: gambar ? gambar[1] : ""
      };
    }).filter(b => b.title && b.link);
  } catch (e) {
    return [];
  }
}

export default async function handler(req, res) {
  const semua = await Promise.all(SUMBER.map(s => ambilSumber(s[0], s[1])));
  const gabungan = semua.flat()
    .sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate))
    .slice(0, 40);
  res.setHeader("Cache-Control", "s-maxage=300");
  res.status(200).json({ items: gabungan });
}

function ambil(xml, tag) {
  const cocok = xml.match(new RegExp("<" + tag + "[^>]*>([\\s\\S]*?)</" + tag + ">", "i"));
  if (!cocok) return "";
  return cocok[1]
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .trim();
}

export default async function handler(req, res) {
  const q = (req.query.q || "").trim();
  if (!q) return res.status(400).json({ items: [], pesan: "Kata kunci kosong" });

  try {
    const url = "https://www.bing.com/search?format=rss&count=20&cc=ID&setlang=id&q=" +
      encodeURIComponent(q);
    const r = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36",
        "Accept-Language": "id-ID,id;q=0.9"
      }
    });
    const xml = await r.text();
    const item = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
    const items = item.map(i => {
      const link = ambil(i, "link");
      let domain = "";
      try { domain = new URL(link).hostname.replace(/^www\./, ""); } catch (e) {}
      return {
        title: ambil(i, "title"),
        link: link,
        domain: domain,
        description: ambil(i, "description")
      };
    }).filter(b => b.title && b.link);

    res.setHeader("Cache-Control", "s-maxage=600");
    res.status(200).json({ q: q, items: items });
  } catch (e) {
    res.status(500).json({ items: [], pesan: "Pencarian gagal" });
  }
}

function bersihkan(teks) {
  return (teks || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function ambil(xml, tag) {
  const cocok = xml.match(new RegExp("<" + tag + "[^>]*>([\\s\\S]*?)</" + tag + ">", "i"));
  return cocok ? bersihkan(cocok[1]) : "";
}

const HEADER = {
  "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36",
  "Accept-Language": "id-ID,id;q=0.9"
};

function domainDari(link) {
  try { return new URL(link).hostname.replace(/^www\./, ""); } catch (e) { return ""; }
}

async function sekaliGoogleNews(q) {
  const url = "https://news.google.com/rss/search?q=" + encodeURIComponent(q) +
    "&hl=id&gl=ID&ceid=ID:id";
  const xml = await (await fetch(url, { headers: HEADER })).text();
  const item = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
  return item.slice(0, 15).map(i => {
    let judul = ambil(i, "title");
    const sumber = ambil(i, "source");
    if (sumber && judul.endsWith(" - " + sumber))
      judul = judul.slice(0, -(sumber.length + 3));
    return { title: judul, link: ambil(i, "link"),
      domain: sumber || "Google News", description: "",
      pubDate: ambil(i, "pubDate") };
  });
}

async function dariGoogleNews(q) {
  for (let coba = 0; coba < 3; coba++) {
    try {
      const hasil = await sekaliGoogleNews(q);
      if (hasil.length) return hasil;
    } catch (e) {}
    await new Promise(r => setTimeout(r, 600));
  }
  return [];
}

async function dariDuckDuckGo(q) {
  try {
    const url = "https://lite.duckduckgo.com/lite/?q=" + encodeURIComponent(q) + "&kl=id-id";
    const html = await (await fetch(url, { headers: HEADER })).text();
    const hasil = [];
    const pola = /<a[^>]+class='result-link'[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = pola.exec(html)) !== null && hasil.length < 15) {
      let link = m[1].replace(/&amp;/g, "&");
      const uddg = link.match(/[?&]uddg=([^&]+)/);
      if (uddg) link = decodeURIComponent(uddg[1]);
      if (link.startsWith("//")) link = "https:" + link;
      hasil.push({ title: bersihkan(m[2]), link: link,
        domain: domainDari(link), description: "", pubDate: "" });
    }
    return hasil;
  } catch (e) { return []; }
}

async function dariBing(q) {
  try {
    const url = "https://www.bing.com/search?format=rss&count=15&cc=ID&setlang=id&q=" +
      encodeURIComponent(q);
    const xml = await (await fetch(url, { headers: HEADER })).text();
    const item = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
    return item.map(i => {
      const link = ambil(i, "link");
      return { title: ambil(i, "title"), link: link,
        domain: domainDari(link), description: ambil(i, "description"), pubDate: "" };
    });
  } catch (e) { return []; }
}

export default async function handler(req, res) {
  const q = (req.query.q || "").trim();
  if (!q) return res.status(400).json({ items: [], pesan: "Kata kunci kosong" });

  const [google, ddg, bing] = await Promise.all([
    dariGoogleNews(q), dariDuckDuckGo(q), dariBing(q)
  ]);

  const kataKunci = q.toLowerCase().split(/\s+/).filter(k => k.length > 2);
  const relevan = b => {
    if (!kataKunci.length) return true;
    const teks = (b.title + " " + (b.description || "")).toLowerCase();
    return kataKunci.some(k => teks.includes(k));
  };

  const terlihat = new Set();
  const items = [...google, ...ddg, ...bing].filter(b => {
    if (!b.title || !b.link || !relevan(b)) return false;
    const kunci = b.title.toLowerCase().slice(0, 60);
    if (terlihat.has(kunci)) return false;
    terlihat.add(kunci);
    return true;
  }).slice(0, 30);

  if (items.length)
    res.setHeader("Cache-Control", "s-maxage=600");
  res.status(200).json({
    q: q,
    jumlah: { duckduckgo: ddg.length, bing: bing.length, googleNews: google.length },
    items: items
  });
}

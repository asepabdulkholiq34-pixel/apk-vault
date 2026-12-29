const HEADER = {
  "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36",
  "Accept-Language": "id-ID,id;q=0.9"
};

const SAMPAH = [
  /^(baca juga|simak juga|klik di sini|advertisement|iklan|lihat juga|tonton juga)/i,
  /download .{0,30}(apps|aplikasi)/i,
  /gabung ke (channel|grup) whatsapp/i,
  /ikuti (kami|channel|akun) .{0,40}(whatsapp|instagram|telegram|google news)/i,
  /add us on google/i,
  /this section summary/i,
  /ai-assisted/i,
  /take a deeper read/i,
  /read article/i,
  /scroll (ke bawah|untuk melanjutkan)/i,
  /halaman selanjutnya/i,
  /^(sumber|penulis|editor)\s*:/i,
  /dapatkan (berita|update|informasi) .{0,40}(whatsapp|telegram|aplikasi)/i,
  /jangan lewatkan .{0,60}(download|aplikasi|whatsapp)/i,
  /single data premium/i,
  /konten premium/i,
  /silakan berlangganan/i,
  /beli artikel ini/i,
  /hubungi (kic|kami) untuk/i,
  /video top \d/i,
  /static banner/i,
  /anda menyukai artikel/i,
  /bagikan url/i,
  /disalin memuat/i,
  /^makro komoditas/i,
  /^stories /i,
  /langsung baca artikel/i
];

function bersihkan(teks) {
  return (teks || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&hellip;/g, "...").replace(/&mdash;/g, "-").replace(/&ndash;/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function meta(html, nama) {
  const pola = new RegExp(
    "<meta[^>]+(?:property|name)=[\"']" + nama + "[\"'][^>]*>", "i");
  const tag = html.match(pola);
  if (!tag) return "";
  const isi = tag[0].match(/content=["']([^"']*)["']/i);
  return isi ? bersihkan(isi[1]) : "";
}

async function pecahkanGoogleNews(url) {
  try {
    const html = await (await fetch(url, { headers: HEADER })).text();
    const id = (html.match(/data-n-a-id="([^"]+)"/) || [])[1];
    const ts = (html.match(/data-n-a-ts="([^"]+)"/) || [])[1];
    const sg = (html.match(/data-n-a-sg="([^"]+)"/) || [])[1];
    if (!id || !ts || !sg) return url;

    const muatan = JSON.stringify([
      "Fbv4je",
      JSON.stringify([
        "garturlreq",
        [["X","X",["X","X"],null,null,1,1,"US:en",null,1,null,null,null,null,null,0,1],
         "X","X",1,[1,1,1],1,1,null,0,0,null,0],
        id, Number(ts), sg
      ])
    ]);
    const badan = "f.req=" + encodeURIComponent(JSON.stringify([[JSON.parse(muatan)]]));

    const r = await fetch(
      "https://news.google.com/_/DotsSplashUi/data/batchexecute",
      { method: "POST",
        headers: { ...HEADER, "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: badan });
    const teks = await r.text();
    const cocok = teks.match(/https?:\\?\/\\?\/[^"\\ ]+/g) || [];
    for (const c of cocok) {
      const bersih = c.replace(/\\\//g, "/");
      if (!bersih.includes("news.google.com") && !bersih.includes("google.com/")) return bersih;
    }
    return url;
  } catch (e) { return url; }
}

export default async function handler(req, res) {
  let url = (req.query.url || "").trim();
  if (!/^https?:\/\//i.test(url))
    return res.status(400).json({ pesan: "Alamat tidak valid" });

  let alamat;
  try { alamat = new URL(url); } catch (e) {
    return res.status(400).json({ pesan: "Alamat tidak valid" });
  }
  if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(alamat.hostname))
    return res.status(400).json({ pesan: "Alamat tidak diizinkan" });

  if (alamat.hostname.includes("news.google.com"))
    url = await pecahkanGoogleNews(url);

  try {
    const r = await fetch(url, { headers: HEADER, redirect: "follow" });
    const alamatAkhir = r.url;
    let html = await r.text();

    const judul = meta(html, "og:title") ||
      bersihkan((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]);
    const gambar = meta(html, "og:image");
    const ringkasan = meta(html, "og:description") || meta(html, "description");
    let domain = "";
    try { domain = new URL(alamatAkhir).hostname.replace(/^www\./, ""); } catch (e) {}

    html = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<header[\s\S]*?<\/header>/gi, " ")
      .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
      .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
      .replace(/<aside[\s\S]*?<\/aside>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ");

    const artikel = html.match(/<article[\s\S]*?<\/article>/i);
    const utama = html.match(/<main[\s\S]*?<\/main>/i);
    const badan = artikel ? artikel[0] : (utama ? utama[0] : html);

    const terlihat = new Set();
    const paragraf = [];
    const pola = /<p[^>]*>([\s\S]*?)<\/p>/gi;
    let m;
    while ((m = pola.exec(badan)) !== null) {
      const teks = bersihkan(m[1]);
      if (/^(pewarta|editor:|copyright|dilarang keras|©)/i.test(teks)) break;
      if (teks.length < 60) continue;
      if (SAMPAH.some(p => p.test(teks))) continue;
      if ((teks.match(/\/IDR/g) || []).length >= 4) continue;
      const kunci = teks.slice(0, 80).toLowerCase();
      if (terlihat.has(kunci)) continue;
      terlihat.add(kunci);
      paragraf.push(teks);
      if (paragraf.length >= 40) break;
    }

    res.setHeader("Cache-Control", "s-maxage=1800");
    res.status(200).json({
      judul: judul, domain: domain, gambar: gambar,
      ringkasan: ringkasan, paragraf: paragraf, link: alamatAkhir
    });
  } catch (e) {
    res.status(500).json({ pesan: "Gagal mengambil isi halaman" });
  }
}

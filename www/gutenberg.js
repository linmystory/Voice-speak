// Project Gutenberg qua Gutendex (API JSON miễn phí, không cần khóa): tìm sách, lấy đường dẫn ePub, bỏ phần giấy phép.
(() => {
  const API = 'https://gutendex.com/books/';
  const ebookId = s => (String(s).match(/\/ebooks\/(\d+)/) || [])[1];
  // Danh mục chính thức của Gutenberg (OPDS, XML Atom) dùng khi Gutendex chậm/hỏng. Không lọc được theo ngôn ngữ:
  // ngôn ngữ thật lấy từ siêu dữ liệu của ePub sau khi tải.
  async function searchOpds(get, q, lang) {
    const xml = await get('https://www.gutenberg.org/ebooks/search.opds/?query=' + encodeURIComponent(q), 30000);
    const out = [], seen = new Set();
    for (const m of xml.matchAll(/<entry[\s>][\s\S]*?<\/entry>/gi)) {
      const e = m[0], id = ebookId((e.match(/<id>([^<]*)<\/id>/i) || [])[1] || (e.match(/href="([^"]*\/ebooks\/\d+[^"]*)"/i) || [])[1]);
      const title = ((e.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').replace(/<[^>]*>/g, '').trim();
      if (!id || !title || seen.has(id)) continue;
      seen.add(id);
      const author = ((e.match(/<content[^>]*>([\s\S]*?)<\/content>/i) || e.match(/<name>([\s\S]*?)<\/name>/i) || [])[1] || '').replace(/<[^>]*>/g, '').trim();
      out.push({ id: Number(id), title, authors: author, lang: lang || '', downloads: 0, epub: 'https://www.gutenberg.org/ebooks/' + id + '.epub3.images' });
    }
    return out;
  }
  async function search(get, q, lang) {
    try { return await searchGutendex(get, q, lang); }
    catch (e) { // Gutendex chậm/hỏng: chuyển sang danh mục chính thức
      const found = await searchOpds(get, q, lang);
      found.fallback = true; return found;
    }
  }
  async function searchGutendex(get, q, lang) {
    const d = JSON.parse(await get(API + '?search=' + encodeURIComponent(q) + (lang ? '&languages=' + encodeURIComponent(lang) : ''), 40000));
    return (d.results || []).map(b => ({
      id: b.id, title: b.title, authors: (b.authors || []).map(a => a.name).join('; '), lang: (b.languages || [])[0] || 'en',
      downloads: b.download_count || 0, epub: b.formats?.['application/epub+zip'] || ''
    })).filter(b => /^https:\/\//.test(b.epub));
  }
  // Bỏ chữ trước "*** START OF …" và từ "*** END OF …" trở đi (giấy phép dài của Gutenberg)
  function clean(parts) {
    const out = []; let ended = false;
    for (const p of parts) {
      if (ended) break;
      let t = p.text;
      const s = t.search(/\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG EBOOK/i);
      if (s >= 0) { const nl = t.indexOf('\n', s); t = nl >= 0 ? t.slice(nl + 1) : ''; }
      const e = t.search(/\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG EBOOK/i);
      if (e >= 0) { t = t.slice(0, e); ended = true; }
      t = t.trim();
      if (t) out.push({ ...p, text: t });
    }
    return out.length ? out : parts;
  }
  const api = { search, searchOpds, clean };
  if (typeof module !== 'undefined') module.exports = api; else window.Gutenberg = api;
})();

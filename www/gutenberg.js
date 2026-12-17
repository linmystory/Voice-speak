// Project Gutenberg qua Gutendex (API JSON miễn phí, không cần khóa): tìm sách, lấy đường dẫn ePub, bỏ phần giấy phép.
(() => {
  const API = 'https://gutendex.com/books/';
  async function search(get, q, lang) {
    const d = JSON.parse(await get(API + '?search=' + encodeURIComponent(q) + (lang ? '&languages=' + encodeURIComponent(lang) : '')));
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
  const api = { search, clean };
  if (typeof module !== 'undefined') module.exports = api; else window.Gutenberg = api;
})();

const assert = require('assert'), { JSDOM } = require('jsdom'), W = require('../www/wikisource.js');
const Parser = new JSDOM('').window.DOMParser, urls = [];
const get = async u => {
  urls.push(u); const p = new URL(u).searchParams;
  if (p.get('list') === 'search' && p.get('srnamespace') !== '102') return JSON.stringify({ query: { search: [{ title: 'Truyện Kiều', wordcount: 22000, snippet: 'Trăm năm trong <span class="searchmatch">cõi</span> người ta' }] } });
  if (p.get('list') === 'allpages') return JSON.stringify({ query: { allpages: [{ title: 'Truyện Kiều/Chương 10' }, { title: 'Truyện Kiều/Chương 2' }, { title: 'Truyện Kiều/Chương 1' }] } });
  if (p.get('meta') === 'siteinfo') return JSON.stringify({ query: { namespaces: { 0: { id: 0, name: '' }, 102: { id: 102, canonical: 'Author', name: 'Tác giả' } } } });
  if (p.get('list') === 'search' && p.get('srnamespace') === '102') return JSON.stringify({ query: { search: [{ title: 'Tác giả:Nguyễn Du', snippet: 'nhà <b>thơ</b>' }] } });
  if (p.get('prop') === 'links') return JSON.stringify({ parse: { links: [{ ns: 0, exists: true, title: 'Truyện Kiều' }, { ns: 14, exists: true, title: 'Thể loại:Thơ' }, { ns: 0, exists: false, title: 'Chưa có' }, { ns: 0, exists: true, title: 'Truyện Kiều' }, { ns: 0, exists: true, title: 'Văn chiêu hồn' }] } });
  if (p.get('action') === 'parse' && p.get('page') === 'Rỗng') return JSON.stringify({ parse: { text: '<div class="toc">mục lục</div>' } });
  if (p.get('action') === 'parse') return JSON.stringify({ parse: { text: '<h2>Hồi một</h2><p>Câu một.<sup class="reference">[1]</sup></p><table><tr><td>bảng</td></tr></table><div class="poem"><p>Dòng 1<br>Dòng 2</p></div><span class="mw-editsection">sửa</span>' } });
  return JSON.stringify({ error: { info: 'lỗi giả' } });
};
(async () => {
  const r = await W.search(get, 'kiều & hết');
  assert.deepStrictEqual(r, [{ title: 'Truyện Kiều', words: 22000, snippet: 'Trăm năm trong cõi người ta' }]);
  assert(urls[0].startsWith('https://vi.wikisource.org/w/api.php?') && urls[0].includes('srsearch=ki%E1%BB%81u%20%26%20h%E1%BA%BFt'), 'từ khóa được mã hóa an toàn');
  assert.deepStrictEqual(await W.chapters(get, 'Truyện Kiều'), ['Truyện Kiều/Chương 1', 'Truyện Kiều/Chương 2', 'Truyện Kiều/Chương 10'], 'sắp xếp theo số, không theo chữ');
  const t = await W.text(get, 'Truyện Kiều/Chương 1', Parser);
  assert.strictEqual(t, 'Hồi một.\nCâu một.\nDòng 1\nDòng 2'.normalize('NFC'), 'bỏ chú thích, bảng, nút sửa; giữ xuống dòng của thơ');
  assert.deepStrictEqual(await W.authors(get, 'Nguyễn Du'), [{ title: 'Tác giả:Nguyễn Du', name: 'Nguyễn Du', snippet: 'nhà thơ' }]);
  assert.deepStrictEqual(await W.authorWorks(get, 'Tác giả:Nguyễn Du'), ['Truyện Kiều', 'Văn chiêu hồn'], 'chỉ tác phẩm có thật ở không gian chính, không trùng');
  await assert.rejects(() => W.text(get, 'Rỗng', Parser), /không có nội dung/);
  await assert.rejects(() => W.search(async () => JSON.stringify({ error: { info: 'hỏng' } }), 'x'), /hỏng/);
  console.log('wikisource test: OK');
})().catch(e => { console.error(e); process.exit(1); });

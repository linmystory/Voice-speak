const assert = require('assert'), G = require('../www/gutenberg.js');
const get = async u => JSON.stringify({ results: [
  { id: 1342, title: 'Pride and Prejudice', authors: [{ name: 'Austen, Jane' }, { name: 'B' }], languages: ['en'], download_count: 9, formats: { 'application/epub+zip': 'https://www.gutenberg.org/ebooks/1342.epub3.images', 'text/html': 'x' } },
  { id: 2, title: 'Không có ePub', authors: [], languages: ['vi'], formats: { 'text/plain': 'https://x' } },
  { id: 3, title: 'ePub http', authors: [], languages: ['fr'], formats: { 'application/epub+zip': 'http://x/3.epub' } }] });
(async () => {
  const r = await G.search(get, 'austen', 'en');
  assert.deepStrictEqual(r, [{ id: 1342, title: 'Pride and Prejudice', authors: 'Austen, Jane; B', lang: 'en', downloads: 9, epub: 'https://www.gutenberg.org/ebooks/1342.epub3.images' }], 'chỉ giữ sách có ePub https');
  let seen = ''; await G.search(async u => { seen = u; return '{}'; }, 'a b', 'vi');
  assert(seen.includes('search=a%20b') && seen.includes('languages=vi'));
  const parts = [{ title: 'Bìa', text: 'The Project Gutenberg eBook of X.\n*** START OF THE PROJECT GUTENBERG EBOOK X ***.\nChương một nội dung.' }, { title: 'Giữa', text: 'Phần giữa.' }, { title: 'Cuối', text: 'Hết truyện.\n*** END OF THE PROJECT GUTENBERG EBOOK X ***\nGiấy phép dài…' }, { title: 'Giấy phép', text: 'THE FULL PROJECT GUTENBERG LICENSE' }];
  const c = G.clean(parts);
  assert.deepStrictEqual(c.map(p => p.text), ['Chương một nội dung.', 'Phần giữa.', 'Hết truyện.'], 'bỏ giấy phép đầu/cuối và mọi phần sau dấu END');
  assert.strictEqual(G.clean([{ title: 'a', text: 'chỉ có chữ' }])[0].text, 'chỉ có chữ', 'không có dấu hiệu thì giữ nguyên');
  // Gutendex hỏng/timeout -> tự chuyển sang danh mục chính thức (OPDS)
  const opds = '<feed><entry><title>Pride and Prejudice</title><id>https://www.gutenberg.org/ebooks/1342.opds</id><content type="text">Austen, Jane</content></entry><entry><title>Trang kế</title><id>urn:uuid:xyz</id></entry><entry><title>Emma</title><link href="/ebooks/158.opds"/><author><name>Austen, Jane</name></author></entry><entry><title>Pride and Prejudice</title><id>https://www.gutenberg.org/ebooks/1342.opds</id></entry></feed>';
  const urls = [];
  const flaky = async (u, ms) => { urls.push(u + '|' + ms); if (u.includes('gutendex.com')) throw new Error('timeout'); return opds; };
  const fb = await G.search(flaky, 'austen', 'en');
  assert.strictEqual(fb.fallback, true);
  assert.deepStrictEqual(fb.map(b => [b.id, b.title, b.authors, b.epub]), [[1342, 'Pride and Prejudice', 'Austen, Jane', 'https://www.gutenberg.org/ebooks/1342.epub3.images'], [158, 'Emma', 'Austen, Jane', 'https://www.gutenberg.org/ebooks/158.epub3.images']], 'bỏ mục không phải sách và mục trùng');
  assert(urls[0].endsWith('|40000') && urls[1].includes('search.opds/?query=austen') && urls[1].endsWith('|30000'), 'Gutendex chờ 40 giây, OPDS 30 giây');
  console.log('gutenberg test: OK');
})().catch(e => { console.error(e); process.exit(1); });

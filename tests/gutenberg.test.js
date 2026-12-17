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
  console.log('gutenberg test: OK');
})().catch(e => { console.error(e); process.exit(1); });

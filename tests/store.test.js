require('fake-indexeddb/auto'); // thêm indexedDB giả cho Node
const { JSDOM } = require('jsdom'), fs = require('fs'), assert = require('assert');
(async () => {
  for (const withIdb of [true, false]) { // true: đường IndexedDB; false: đường bộ nhớ tạm
    const { window: w } = new JSDOM('', { url: 'https://localhost', runScripts: 'outside-only' });
    if (withIdb) w.indexedDB = indexedDB;
    w.eval(fs.readFileSync('www/store.js', 'utf8'));
    const S = w.Store, book = { title: 'Truyện thử', chapters: [{ title: 'Chương 1', text: 'Nội dung dài. '.repeat(1000) }], savedAt: 5 };
    await S.put('wiki:Truyện thử', book); await S.put('wiki:Khác', { title: 'Khác' });
    const got = await S.get('wiki:Truyện thử');
    assert.strictEqual(got.chapters[0].text.length, book.chapters[0].text.length, 'đọc lại đủ chữ');
    assert.deepStrictEqual([...(await S.keys())].sort(), ['wiki:Khác', 'wiki:Truyện thử']);
    await S.del('wiki:Khác'); assert.strictEqual(await S.get('wiki:Khác'), undefined, 'xóa rồi thì không còn');
    assert.strictEqual((await S.keys()).length, 1);
    w.close();
  }
  console.log('store test: OK');
})().catch(e => { console.error(e); process.exit(1); });

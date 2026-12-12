// Giọng đọc ONLINE (Google Cloud TTS, Azure Speech): cài đặt, danh sách giọng, đếm ký tự.
// Khóa API do người dùng nhập, lưu riêng trong bộ nhớ của app (không nằm trong mã hay trên GitHub).
(() => {
  const KEY = 'onlineCfg';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const save = c => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {} };
  const month = () => new Date().toISOString().slice(0, 7);
  const NAMES = { google: 'Google Cloud', azure: 'Azure Speech' };
  const FREE = { google: 'Google: Chirp 3 HD miễn phí 1 triệu ký tự/tháng, WaveNet và Standard 4 triệu.', azure: 'Azure: gói F0 có hạn mức miễn phí hằng tháng (khoảng 0,5 triệu ký tự).' };

  function config() {
    const c = load(), p = c.provider, s = c[p];
    if (!s || !s.key || !s.voice) return null;
    return { provider: p, key: s.key, region: s.region || 'southeastasia', voice: s.voice, lang: 'vi-VN' };
  }
  function addChars(n) {
    const c = load(), u = c.usage?.month === month() ? c.usage : { month: month(), chars: 0 };
    u.chars += Math.max(0, n | 0); c.usage = u; save(c);
  }
  async function http(url, headers) {
    if (!/^https:\/\//.test(url)) throw new Error('Địa chỉ không hợp lệ');
    const h = window.Capacitor?.Plugins?.CapacitorHttp;
    if (!h) throw new Error('Chỉ chạy trong app Android');
    const r = await h.get({ url, headers, responseType: 'json', connectTimeout: 10000, readTimeout: 15000 });
    if (r.status !== 200) throw new Error('Không tải được (mã ' + r.status + '). Kiểm tra khóa API.');
    return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
  }
  async function listVoices(provider, s) {
    if (provider === 'google') {
      const d = await http('https://texttospeech.googleapis.com/v1/voices?languageCode=vi-VN&key=' + encodeURIComponent(s.key), {});
      const rank = n => /Chirp3/i.test(n) ? 0 : /Neural2/i.test(n) ? 1 : /Wavenet/i.test(n) ? 2 : 3;
      return (d.voices || []).map(v => ({ id: v.name, label: v.name.replace('vi-VN-', '') + ' (' + ({ MALE: 'nam', FEMALE: 'nữ' }[v.ssmlGender] || '?') + ')' }))
        .sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
    }
    const region = (s.region || 'southeastasia').toLowerCase();
    if (!/^[a-z0-9]+$/.test(region)) throw new Error('Vùng không hợp lệ');
    const d = await http(`https://${region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, { 'Ocp-Apim-Subscription-Key': s.key });
    return d.filter(v => v.Locale === 'vi-VN').map(v => ({ id: v.ShortName, label: (v.LocalName || v.DisplayName) + ' (' + (v.Gender === 'Male' ? 'nam' : 'nữ') + ')' }));
  }

  // Gắn nhóm "Giọng online" vào bảng cài đặt
  function mount(panel, { el, head }) {
    head('Giọng online (Google, Azure)');
    const box = el('div', '', 'oline'), c = load();
    const provider = el('select'), key = el('input'), region = el('input'), voice = el('select'), load_ = el('button', 'Tải danh sách giọng', 'sbtn'), msg = el('small', '', 'sver');
    [['off', 'Tắt (dùng giọng máy)'], ['google', NAMES.google], ['azure', NAMES.azure]].forEach(([v, t]) => provider.append(new Option(t, v)));
    key.type = 'password'; key.placeholder = 'Khóa API của bạn'; key.autocomplete = 'off';
    region.placeholder = 'Vùng, ví dụ southeastasia';
    const cur = () => { const p = provider.value; return p === 'off' ? null : (c[p] = c[p] || {}); };
    const info = () => {
      const p = provider.value, u = c.usage?.month === month() ? c.usage.chars : 0;
      key.hidden = load_.hidden = voice.hidden = p === 'off'; region.hidden = p !== 'azure';
      msg.textContent = p === 'off' ? 'Văn bản chỉ được đọc bằng giọng trên máy.' : `Văn bản sẽ được gửi lên ${NAMES[p]} để tạo giọng. Đã dùng khoảng ${u.toLocaleString('vi-VN')} ký tự tháng này (ước tính). ${FREE[p]} Vượt hạn mức là bị tính phí.`;
    };
    const fill = () => {
      const s = cur(); voice.replaceChildren();
      (s?.voices || []).forEach(v => voice.append(new Option(v.label, v.id)));
      if (s?.voice) voice.value = s.voice;
    };
    const show = () => { const s = cur(); key.value = s?.key || ''; region.value = s?.region || ''; fill(); info(); };
    provider.value = c.provider || 'off'; show();
    provider.onchange = () => { c.provider = provider.value; save(c); show(); };
    key.onchange = () => { const s = cur(); if (s) { s.key = key.value.trim(); save(c); } };
    region.onchange = () => { const s = cur(); if (s) { s.region = region.value.trim().toLowerCase(); save(c); } };
    voice.onchange = () => { const s = cur(); if (s) { s.voice = voice.value; save(c); } };
    load_.onclick = async () => {
      const s = cur(); if (!s) return;
      s.key = key.value.trim(); s.region = region.value.trim().toLowerCase();
      msg.textContent = 'Đang tải danh sách giọng…';
      try {
        s.voices = await listVoices(provider.value, s);
        if (!s.voices.length) throw new Error('Không có giọng tiếng Việt nào.');
        if (!s.voices.some(v => v.id === s.voice)) s.voice = s.voices[0].id;
        save(c); fill(); info();
      } catch (e) { msg.textContent = e.message; }
    };
    box.append(provider, key, region, load_, voice, msg); panel.append(box);
  }
  window.OnlineVoice = { config, addChars, mount, listVoices };
})();

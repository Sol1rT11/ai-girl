'use strict';
/* AI Character World — vanilla JS, IndexedDB, без сборки. */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const A = 'assets/';
const LOCS = { home: 'Дом', cafe: 'Кафе', park: 'Парк', street: 'Улица', library: 'Библиотека', shop: 'Магазин', travel: 'Путешествие', fantasy: 'Фантастический мир' };
const TRAITS = ['добрая', 'спокойная', 'весёлая', 'серьёзная', 'застенчивая', 'уверенная', 'любознательная', 'саркастичная', 'общительная', 'загадочная'];
const LANGS = ['Русский', 'English', 'Español', '日本語', 'Français', 'Deutsch'];

/* ---------- стартовый каталог ---------- */
const SEED = [
  { id: 'a-sakura', style: 'anime', name: 'Сакура', age: 24, lang: 'Русский', theme: 'Книги и чай', origin: 'Япония', traits: ['спокойная', 'добрая', 'любознательная'], bio: 'Библиотекарь в маленьком городке. Любит дождь, старые книги и долгие разговоры за чаем.', portrait: A + 'anime/sakura_portrait.svg', full: A + 'anime/sakura_full.svg', loc: 'library' },
  { id: 'a-rin', style: 'anime', name: 'Рин', age: 22, lang: 'Русский', theme: 'Спорт и путешествия', origin: 'Япония', traits: ['весёлая', 'общительная', 'уверенная'], bio: 'Велокурьер и фотограф. Всегда знает, где в городе лучший кофе и самый красивый закат.', portrait: A + 'anime/rin_portrait.svg', full: A + 'anime/rin_full.svg', loc: 'street' },
  { id: 'a-yuna', style: 'anime', name: 'Юна', age: 27, lang: 'Русский', theme: 'Фэнтези и тайны', origin: 'Вымышленный мир', traits: ['загадочная', 'серьёзная', 'саркастичная'], bio: 'Хранительница архива волшебного города. Говорит загадками, но всегда помогает тем, кто честен.', portrait: A + 'anime/yuna_portrait.svg', full: A + 'anime/yuna_full.svg', loc: 'fantasy' },
  { id: 'a-kaede', style: 'anime', name: 'Каэдэ', age: 25, lang: 'Русский', theme: 'Технологии и игры', origin: 'Япония', traits: ['саркастичная', 'любознательная', 'застенчивая'], bio: 'Инженер-разработчик, ночами играет в инди-игры. Сначала молчит, потом не остановить.', portrait: A + 'anime/kaede_portrait.svg', full: A + 'anime/kaede_full.svg', loc: 'home' },
  { id: 'r-mei', style: 'realistic', name: 'Мэй', age: 26, lang: 'English', theme: 'Дизайн и кофе', origin: 'Восточная Азия', traits: ['добрая', 'весёлая', 'любознательная'], bio: 'Дизайнер интерьеров. Любит уютные кафе, пешие прогулки и разбирать идеи по полочкам.', portrait: A + 'realistic/mei_portrait.jpg', full: A + 'realistic/mei_full.jpg', loc: 'cafe' },
  { id: 'r-valeria', style: 'realistic', name: 'Валерия', age: 29, lang: 'Español', theme: 'Путешествия', origin: 'Латинская Америка', traits: ['уверенная', 'общительная', 'весёлая'], bio: 'Тревел-журналист. Объездила сорок стран и всегда готова рассказать историю из дороги.', portrait: A + 'realistic/valeria_portrait.jpg', full: A + 'realistic/valeria_full.jpg', loc: 'travel' },
  { id: 'r-amara', style: 'realistic', name: 'Амара', age: 25, lang: 'English', theme: 'Музыка и мода', origin: 'Африка', traits: ['весёлая', 'уверенная', 'общительная'], bio: 'Музыкальный продюсер и стилист. Заряжает энергией и умеет поддержать в нужный момент.', portrait: A + 'realistic/amara_portrait.jpg', full: A + 'realistic/amara_full.jpg', loc: 'street' },
  { id: 'r-clara', style: 'realistic', name: 'Клара', age: 28, lang: 'Deutsch', theme: 'Книги и природа', origin: 'Европа', traits: ['спокойная', 'застенчивая', 'добрая'], bio: 'Биолог и любитель походов. Рассказывает о природе так, что хочется выйти из дома.', portrait: A + 'realistic/clara_portrait.jpg', full: A + 'realistic/clara_full.jpg', loc: 'park' },
  { id: 'r-priya', style: 'realistic', name: 'Прия', age: 27, lang: 'English', theme: 'Кулинария и культура', origin: 'Южная Азия', traits: ['добрая', 'любознательная', 'общительная'], bio: 'Шеф-повар и автор кулинарного блога. Любит делиться рецептами и историями за каждым блюдом.', portrait: A + 'realistic/priya_portrait.jpg', full: A + 'realistic/priya_full.jpg', loc: 'shop' }
];

/* ---------- IndexedDB ---------- */
let _db;
function db() {
  return _db || (_db = new Promise((res, rej) => {
    const r = indexedDB.open('acw', 1);
    r.onupgradeneeded = () => { const d = r.result; ['characters', 'chats', 'settings'].forEach(s => d.createObjectStore(s, { keyPath: 'id' })); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
}
const tx = async (store, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(store, mode); const out = fn(t.objectStore(store)); t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined); t.onerror = () => rej(t.error); }); };
const dbAll = s => tx(s, 'readonly', st => st.getAll());
const dbPut = (s, v) => tx(s, 'readwrite', st => st.put(v));
const dbDel = (s, id) => tx(s, 'readwrite', st => st.delete(id));
async function getAll(s) { const d = await db(); return new Promise((res, rej) => { const r = d.transaction(s).objectStore(s).getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }

/* ---------- состояние ---------- */
const S = { view: 'menu', section: null, chars: [], chats: [], settings: { id: 'main', name: '', avatar: 'user1.png', favs: [] }, health: { gemini: false }, q: '', fTrait: '', fLang: '', fTheme: '', favOnly: false, chat: null, wiz: null, busy: false };
const app = () => $('#app');
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 2600); }
const allChars = () => [...SEED, ...S.chars];
const charById = id => allChars().find(c => c.id === id);

async function init() {
  try {
    S.chars = await getAll('characters'); S.chats = await getAll('chats');
    const st = await getAll('settings'); if (st[0]) S.settings = { ...S.settings, ...st[0] };
  } catch (e) { toast('Хранилище недоступно: данные не сохранятся'); }
  try { const r = await fetch('/api/health'); S.health = await r.json(); } catch (_) { S.health = { gemini: false, offline: true }; }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  render();
}
const saveSettings = () => dbPut('settings', S.settings).catch(() => toast('Не удалось сохранить настройки'));
function go(view, extra = {}) { Object.assign(S, extra, { view }); render(); window.scrollTo(0, 0); }

/* ---------- рендер ---------- */
function banner() {
  return S.health.gemini ? '<div class="banner ok">Gemini подключён</div>'
    : '<div class="banner"><b>DEMO MODE:</b> ключ Gemini не настроен — ответы шаблонные, это не настоящий ИИ.</div>';
}
function render() {
  const v = S.view;
  if (v === 'menu') return menu();
  if (v === 'catalog') return catalog();
  if (v === 'wizard') return wizard();
  if (v === 'chats') return chatsList();
  if (v === 'chat') return chatView();
  if (v === 'settings') return settingsView();
}
function menu() {
  app().innerHTML = `<div class="wrap">${banner()}
  <div class="top"><h1>AI Character World</h1><div class="row" style="flex:none"><button id="bChats">💬 Чаты (${S.chats.length})</button><button id="bSet">⚙️</button></div></div>
  <p class="mut">Выбери раздел. Все персонажи — вымышленные взрослые (18+).</p>
  <div class="hero">
   <button class="big" data-sec="anime"><img src="${A}anime/sakura_full.svg" alt=""><span>ANIME CHARACTERS<small>Аниме-персонажи</small></span></button>
   <button class="big" data-sec="realistic"><img src="${A}realistic/mei_full.jpg" alt=""><span>REALISTIC CHARACTERS<small>Реалистичные взрослые персонажи</small></span></button>
  </div></div>`;
  app().querySelectorAll('[data-sec]').forEach(b => b.onclick = () => go('catalog', { section: b.dataset.sec, q: '', fTrait: '', fLang: '', fTheme: '', favOnly: false }));
  $('#bChats').onclick = () => go('chats'); $('#bSet').onclick = () => go('settings');
}
function catalog() {
  const sec = S.section, list = allChars().filter(c => c.style === sec);
  const themes = [...new Set(list.map(c => c.theme))], langs = [...new Set(list.map(c => c.lang))];
  const q = S.q.toLowerCase();
  const shown = list.filter(c => (!q || (c.name + ' ' + c.bio).toLowerCase().includes(q)) && (!S.fTrait || c.traits.includes(S.fTrait)) && (!S.fLang || c.lang === S.fLang) && (!S.fTheme || c.theme === S.fTheme) && (!S.favOnly || S.settings.favs.includes(c.id)));
  const opt = (arr, cur, ph) => `<option value="">${ph}</option>` + arr.map(x => `<option ${x === cur ? 'selected' : ''}>${esc(x)}</option>`).join('');
  app().innerHTML = `<div class="wrap">${banner()}
  <div class="top"><button id="back">← Меню</button><h2>${sec === 'anime' ? 'ANIME CHARACTERS' : 'REALISTIC CHARACTERS'}</h2><button class="pri" id="mk">＋ Создать своего</button></div>
  <div class="filters"><input id="q" placeholder="Поиск по имени и описанию" value="${esc(S.q)}" aria-label="Поиск">
   <select id="ft" aria-label="Характер">${opt(TRAITS, S.fTrait, 'Любой характер')}</select>
   <select id="fl" aria-label="Язык">${opt(langs, S.fLang, 'Любой язык')}</select>
   <select id="fth" aria-label="Тематика">${opt(themes, S.fTheme, 'Любая тематика')}</select></div>
  <button class="ghost ${S.favOnly ? 'pri' : ''}" id="fv">${S.favOnly ? '★ Только избранное' : '☆ Избранное'}</button>
  ${shown.length ? '<div class="grid">' + shown.map(card).join('') + '</div>' : '<div class="empty">Никого не найдено. Измени фильтры или создай своего персонажа.</div>'}</div>`;
  $('#back').onclick = () => go('menu'); $('#mk').onclick = () => startWizard(sec);
  const rerender = () => { const p = $('#q'); const pos = p.selectionStart; catalog(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); };
  $('#q').oninput = e => { S.q = e.target.value; rerender(); };
  $('#ft').onchange = e => { S.fTrait = e.target.value; catalog(); }; $('#fl').onchange = e => { S.fLang = e.target.value; catalog(); }; $('#fth').onchange = e => { S.fTheme = e.target.value; catalog(); };
  $('#fv').onclick = () => { S.favOnly = !S.favOnly; catalog(); };
  app().querySelectorAll('[data-open]').forEach(b => b.onclick = () => detail(b.dataset.open));
  app().querySelectorAll('[data-fav]').forEach(b => b.onclick = e => { e.stopPropagation(); toggleFav(b.dataset.fav); catalog(); });
}
function card(c) {
  const f = S.settings.favs.includes(c.id);
  return `<div class="card"><div class="im"><img loading="lazy" src="${esc(c.portrait)}" alt="${esc(c.name)}"><button class="fav" data-fav="${esc(c.id)}" aria-label="Избранное" aria-pressed="${f}">${f ? '★' : '☆'}</button></div>
  <div class="b"><div class="nm">${esc(c.name)}, ${c.age}</div><div class="mut">${esc(c.theme)} · ${esc(c.lang)}</div><div class="tags">${c.traits.slice(0, 3).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div></div>
  <button class="open pri" data-open="${esc(c.id)}">Подробнее</button></div>`;
}
function toggleFav(id) { const f = S.settings.favs; const i = f.indexOf(id); i < 0 ? f.push(id) : f.splice(i, 1); saveSettings(); }
function modal(html) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; m.onclick = e => { if (e.target === m) m.remove(); }; document.body.appendChild(m); return m; }
function detail(id) {
  const c = charById(id); if (!c) return;
  const m = modal(`<div class="detail"><img src="${esc(c.full)}" alt="${esc(c.name)} в полный рост"><div><h2>${esc(c.name)}, ${c.age}</h2>
  <p class="mut">${esc(c.origin)} · ${esc(c.lang)} · ${esc(c.theme)}</p><p>${esc(c.bio)}</p>
  <div class="tags">${c.traits.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
  <div class="row" style="margin-top:14px"><button class="pri" id="st">Начать общение</button><button id="fvd">${S.settings.favs.includes(c.id) ? '★ В избранном' : '☆ В избранное'}</button></div>
  ${c.custom ? '<div class="row" style="margin-top:8px"><button id="ex">Экспорт JSON</button><button class="dng" id="dl">Удалить</button></div>' : ''}
  <button class="ghost" id="cl" style="margin-top:8px;width:100%">Закрыть</button></div></div>`);
  $('#cl', m).onclick = () => m.remove();
  $('#fvd', m).onclick = () => { toggleFav(c.id); m.remove(); render(); };
  $('#st', m).onclick = () => { m.remove(); newChat(c.id); };
  if (c.custom) {
    $('#ex', m).onclick = () => exportJSON(c);
    $('#dl', m).onclick = async () => { if (!confirm('Удалить персонажа? Его чаты тоже будут удалены.')) return; await dbDel('characters', c.id); S.chars = S.chars.filter(x => x.id !== c.id); for (const ch of S.chats.filter(x => x.charId === c.id)) await dbDel('chats', ch.id); S.chats = S.chats.filter(x => x.charId !== c.id); m.remove(); render(); };
  }
}
function exportJSON(c) { const b = new Blob([JSON.stringify({ acwCharacter: 1, ...c }, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = c.name + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }

/* ---------- мастер создания ---------- */
function startWizard(style) { S.wiz = { step: 0, d: { style, name: '', age: 22, lang: 'Русский', origin: '', bio: '', shot: 'portrait', hair: '', eyes: '', outfit: '', acc: '', look: '', traits: [], ownTrait: '', doing: '', wants: '', around: '', loc: 'home', locCustom: '', time: 'вечер', weather: 'ясно', atmo: '', len: 'medium', mood: 'calm', emoji: false, actions: 'sometimes', extra: '' } }; go('wizard'); }
const STEPS = ['Основа', 'Внешность', 'Характер', 'Ситуация', 'Локация', 'Стиль общения'];
function wizard() {
  const w = S.wiz, d = w.d, i = w.step;
  const f = (k, label, type = 'text', ph = '') => `<label for="w_${k}">${label}</label>${type === 'area' ? `<textarea id="w_${k}" placeholder="${ph}">${esc(d[k])}</textarea>` : `<input id="w_${k}" type="${type}" placeholder="${ph}" value="${esc(d[k])}" ${type === 'number' ? 'min="18" max="99"' : ''}>`}`;
  const sel = (k, label, opts) => `<label for="w_${k}">${label}</label><select id="w_${k}">${opts.map(([v, t]) => `<option value="${v}" ${d[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  let body = '';
  if (i === 0) body = f('name', 'Имя *') + f('age', 'Возраст (18+) *', 'number') + sel('lang', 'Язык общения', LANGS.map(x => [x, x])) + f('origin', 'Происхождение / культурный фон (необязательно)') + f('bio', 'Краткая биография', 'area', 'Кто она, чем живёт…');
  if (i === 1) body = sel('style', 'Стиль изображения', [['anime', 'Аниме'], ['realistic', 'Реалистичный']]) + sel('shot', 'Кадр', [['portrait', 'Портрет'], ['full', 'Полный рост']]) + f('hair', 'Волосы и причёска') + f('eyes', 'Цвет глаз') + f('outfit', 'Одежда') + f('acc', 'Аксессуары') + f('look', 'Свободное описание внешности', 'area') + '<p class="mut">Изображение для своего персонажа подбирается из готового набора выбранного стиля; описание внешности используется в диалоге.</p>';
  if (i === 2) body = `<label>Черты характера (можно несколько)</label><div class="chips">${TRAITS.map(t => `<button type="button" class="chip ${d.traits.includes(t) ? 'on' : ''}" data-tr="${t}" aria-pressed="${d.traits.includes(t)}">${t}</button>`).join('')}</div>` + f('ownTrait', 'Свой характер', 'area', 'Если пусто и ничего не выбрано — характер подберётся случайно');
  if (i === 3) body = '<p class="mut">Все поля необязательны. Если пусто — создадим нейтральную ситуацию.</p>' + f('doing', 'Что персонаж делает сейчас?') + f('wants', 'Чего персонаж хочет?') + f('around', 'Что происходит вокруг?');
  if (i === 4) body = sel('loc', 'Локация', [...Object.entries(LOCS), ['custom', 'Своя локация']]) + (d.loc === 'custom' ? f('locCustom', 'Опиши локацию') : '') + sel('time', 'Время суток', ['утро', 'день', 'вечер', 'ночь'].map(x => [x, x])) + sel('weather', 'Погода', ['ясно', 'облачно', 'дождь', 'снег', 'ветер', 'туман'].map(x => [x, x])) + f('atmo', 'Атмосфера и окружение', 'area');
  if (i === 5) body = sel('len', 'Длина ответов', [['short', 'Короткие'], ['medium', 'Средние'], ['long', 'Подробные']]) + sel('mood', 'Манера', [['calm', 'Спокойная'], ['emo', 'Эмоциональная']]) + sel('emoji', 'Эмодзи', [['false', 'Без эмодзи'], ['true', 'С эмодзи']]) + sel('actions', 'Описание действий', [['rare', 'Редко'], ['sometimes', 'Иногда'], ['often', 'Часто']]) + f('extra', 'Дополнительные инструкции', 'area');
  app().innerHTML = `<div class="wrap"><div class="top"><button id="cx">✕ Отмена</button><h2>Новый персонаж</h2><span class="mut">${i + 1}/${STEPS.length}</span></div>
  <div class="steps">${STEPS.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div><h3>${STEPS[i]}</h3>${body}
  <div class="row" style="margin-top:18px"><button id="pv" ${i === 0 ? 'disabled' : ''}>← Назад</button><button class="pri" id="nx">${i === 5 ? 'Сохранить ✓' : 'Далее →'}</button></div></div>`;
  const read = () => app().querySelectorAll('[id^=w_]').forEach(el => { const k = el.id.slice(2); d[k] = k === 'emoji' ? el.value === 'true' : k === 'age' ? Number(el.value) : el.value; });
  app().querySelectorAll('[id^=w_]').forEach(el => { if (el.tagName === 'SELECT' && (el.id === 'w_loc')) el.onchange = () => { read(); wizard(); }; });
  app().querySelectorAll('[data-tr]').forEach(b => b.onclick = () => { read(); const t = b.dataset.tr; const k = d.traits.indexOf(t); k < 0 ? d.traits.push(t) : d.traits.splice(k, 1); wizard(); });
  $('#cx').onclick = () => { if (confirm('Отменить создание?')) go('catalog', { section: d.style }); };
  $('#pv').onclick = () => { read(); w.step--; wizard(); };
  $('#nx').onclick = () => {
    read();
    if (i === 0) { if (!d.name.trim()) return toast('Введи имя'); if (!(d.age >= 18)) return toast('Возраст должен быть 18 или больше'); }
    if (i < 5) { w.step++; return wizard(); }
    finishWizard();
  };
}
async function finishWizard() {
  const d = S.wiz.d; let traits = [...d.traits], randomTrait = false;
  if (!traits.length && !d.ownTrait.trim()) { traits = [...TRAITS].sort(() => Math.random() - .5).slice(0, 3); randomTrait = true; }
  const pool = SEED.filter(c => c.style === d.style); const used = S.chars.filter(c => c.style === d.style).length;
  const img = pool[used % pool.length];
  const c = { id: 'c-' + uid(), custom: true, style: d.style, name: d.name.trim(), age: d.age, lang: d.lang, theme: 'Мой персонаж', origin: d.origin || '—', traits: traits, own: d.ownTrait.trim(), bio: d.bio.trim() || 'Персонаж, созданный пользователем.', portrait: img.portrait, full: img.full, loc: d.loc === 'custom' ? 'home' : d.loc, look: [d.hair && 'волосы: ' + d.hair, d.eyes && 'глаза: ' + d.eyes, d.outfit && 'одежда: ' + d.outfit, d.acc && 'аксессуары: ' + d.acc, d.look].filter(Boolean).join('; '),
    situation: { doing: d.doing || 'занимается своими делами', wants: d.wants || 'приятно провести время', around: d.around || 'вокруг спокойно' },
    place: { loc: d.loc, custom: d.locCustom, time: d.time, weather: d.weather, atmo: d.atmo }, comm: { len: d.len, mood: d.mood, emoji: d.emoji, actions: d.actions, extra: d.extra } };
  await dbPut('characters', c).catch(() => toast('Не удалось сохранить'));
  S.chars.push(c); S.wiz = null;
  if (randomTrait) { alert('Характер не был выбран — подобран случайно: ' + traits.join(', ')); }
  go('catalog', { section: c.style }); toast('Персонаж создан'); detail(c.id);
}

/* ---------- чаты ---------- */
async function newChat(charId) {
  const c = charById(charId);
  const ch = { id: 'ch-' + uid(), charId, title: 'Чат с ' + c.name, mode: 'chat', messages: [], memory: '', updated: Date.now() };
  S.chats.push(ch); await dbPut('chats', ch).catch(() => {}); openChat(ch.id);
}
function openChat(id) { S.chat = S.chats.find(c => c.id === id); go('chat'); }
function chatsList() {
  const q = (S.cq || '').toLowerCase();
  const list = [...S.chats].sort((a, b) => b.updated - a.updated).filter(ch => !q || (ch.title + ' ' + (charById(ch.charId)?.name || '')).toLowerCase().includes(q));
  app().innerHTML = `<div class="wrap"><div class="top"><button id="back">← Меню</button><h2>Чаты</h2><span></span></div>
  <input id="cq" placeholder="Поиск по чатам" value="${esc(S.cq || '')}" aria-label="Поиск по чатам">
  <div class="list">${list.length ? list.map(ch => { const c = charById(ch.charId); const last = ch.messages[ch.messages.length - 1]; return `<div class="item"><img src="${esc(c?.portrait || '')}" alt=""><div class="t"><b>${esc(ch.title)}</b><div class="mut">${esc(last ? last.text.replace(/\*/g, '').slice(0, 60) : 'Пусто')}</div></div><button data-o="${ch.id}">Открыть</button><button data-r="${ch.id}" aria-label="Переименовать">✏️</button><button class="dng" data-d="${ch.id}" aria-label="Удалить">🗑</button></div>`; }).join('') : '<div class="empty">Чатов пока нет. Выбери персонажа в каталоге.</div>'}</div></div>`;
  $('#back').onclick = () => go('menu');
  $('#cq').oninput = e => { S.cq = e.target.value; const p = e.target.selectionStart; chatsList(); const n = $('#cq'); n.focus(); n.setSelectionRange(p, p); };
  app().querySelectorAll('[data-o]').forEach(b => b.onclick = () => openChat(b.dataset.o));
  app().querySelectorAll('[data-r]').forEach(b => b.onclick = async () => { const ch = S.chats.find(x => x.id === b.dataset.r); const t = prompt('Новое название', ch.title); if (t && t.trim()) { ch.title = t.trim().slice(0, 60); await dbPut('chats', ch); chatsList(); } });
  app().querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { if (!confirm('Удалить чат?')) return; await dbDel('chats', b.dataset.d); S.chats = S.chats.filter(x => x.id !== b.dataset.d); chatsList(); });
}
function fmt(text) { // действия между * * — отдельным стилем; обычная речь без звёздочек
  return text.split(/\n/).map(line => { const t = line.trim(); if (!t) return ''; const m = t.match(/^\*(.+?)\*$/s); return m ? `<span class="act">${esc(m[1])}</span>` : esc(t.replace(/\*([^*]+)\*/g, '$1')); }).filter(Boolean).join('<br>');
}
function actionsHtml(text) { // смешанные строки: речь + *действие*
  return text.split(/\n/).map(line => { const t = line.trim(); if (!t) return ''; const parts = t.split(/(\*[^*]+\*)/).filter(Boolean); return parts.map(p => /^\*[^*]+\*$/.test(p) ? `<span class="act">${esc(p.slice(1, -1))}</span>` : esc(p)).join(' '); }).filter(Boolean).join('<br>');
}
function chatView() {
  const ch = S.chat, c = charById(ch.charId); if (!c) return go('chats');
  const story = ch.mode === 'story'; const place = c.place?.loc || c.loc;
  app().innerHTML = `<div class="chat ${story ? 'story' : ''}" style="background-image:url('${A}backgrounds/${esc(LOCS[place] ? place : 'home')}.jpg')">
  <div class="ch-head"><button id="back" aria-label="Назад">←</button><img src="${esc(c.portrait)}" alt=""><div class="t"><b>${esc(c.name)}</b><span class="mut">${S.health.gemini ? 'Gemini' : 'DEMO MODE'} · ${esc(ch.title)}</span></div>
   <div class="seg" role="group" aria-label="Режим"><button id="mc" class="${story ? '' : 'on'}">Chat</button><button id="ms" class="${story ? 'on' : ''}">Story</button></div><button id="mem" aria-label="Память">🧠</button><button id="mn" aria-label="Меню">⋯</button></div>
  ${S.health.gemini ? '' : '<div class="banner" style="margin:0;border-radius:0">DEMO MODE — шаблонные ответы, не настоящий ИИ.</div>'}
  <div class="msgs" id="msgs" aria-live="polite"></div>
  <div class="composer"><textarea id="inp" rows="1" placeholder="${story ? 'Что ты делаешь или говоришь?' : 'Напиши сообщение…'}" aria-label="Сообщение"></textarea><button class="pri" id="snd">➤</button></div></div>`;
  const box = $('#msgs');
  const draw = () => {
    box.innerHTML = ch.messages.length ? '' : `<div class="empty">${S.settings.name ? '' : 'Представься в первом сообщении — персонаж спросит, как к тебе обращаться.<br>'}Напиши первое сообщение.</div>`;
    ch.messages.forEach(m => { const d = document.createElement('div'); d.className = 'm ' + (m.role === 'user' ? 'u' : 'c'); d.innerHTML = actionsHtml(m.text); box.appendChild(d); });
    if (S.busy) { const t = document.createElement('div'); t.className = 'm c typing'; t.innerHTML = '<span class="spin"></span> печатает…'; box.appendChild(t); }
    if (ch.err) { const e = document.createElement('div'); e.className = 'err'; e.textContent = ch.err; box.appendChild(e); }
    box.scrollTop = box.scrollHeight;
  };
  draw(); S.drawChat = draw;
  $('#back').onclick = () => go('chats');
  $('#mc').onclick = () => setMode('chat'); $('#ms').onclick = () => setMode('story');
  const setMode = async m => { ch.mode = m; await dbPut('chats', ch); chatView(); };
  const send = () => { const i = $('#inp'); const t = i.value.trim(); if (!t || S.busy) return; i.value = ''; sendMessage(t); };
  $('#snd').onclick = send;
  $('#inp').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
  $('#mem').onclick = () => memoryDialog();
  $('#mn').onclick = () => chatMenu();
  if (!ch.messages.length && !S.busy) greet();
}
function chatMenu() {
  const ch = S.chat, c = charById(ch.charId);
  const m = modal(`<h3>Чат</h3><div style="display:grid;gap:8px;margin-top:10px"><button id="a1">✏️ Сменить моё имя (сейчас: ${esc(S.settings.name || 'не задано')})</button><button id="a2">Переименовать чат</button><button id="a3">Информация о персонаже</button><button class="dng" id="a4">Очистить историю и память чата</button><button class="ghost" id="a5">Закрыть</button></div>`);
  $('#a5', m).onclick = () => m.remove();
  $('#a1', m).onclick = () => { const n = prompt('Как к тебе обращаться?', S.settings.name); if (n !== null) { S.settings.name = n.trim().slice(0, 40); saveSettings(); toast('Имя обновлено'); } m.remove(); };
  $('#a2', m).onclick = async () => { const t = prompt('Название чата', ch.title); if (t && t.trim()) { ch.title = t.trim().slice(0, 60); await dbPut('chats', ch); } m.remove(); chatView(); };
  $('#a3', m).onclick = () => { m.remove(); detail(c.id); };
  $('#a4', m).onclick = async () => { if (!confirm('Очистить историю и память этого чата?')) return; ch.messages = []; ch.memory = ''; ch.err = ''; await dbPut('chats', ch); m.remove(); chatView(); };
}
function memoryDialog() {
  const ch = S.chat;
  const m = modal(`<h3>Память чата</h3><p class="mut">Сводка длинного диалога. Персонаж знает только то, что здесь и в последних сообщениях. Можно править вручную.</p><textarea id="mt" style="min-height:160px">${esc(ch.memory)}</textarea>
  <div class="row" style="margin-top:10px"><button class="pri" id="ms1">Сохранить</button><button id="ms2">Обновить автоматически</button><button class="dng" id="ms3">Очистить</button></div><button class="ghost" id="ms4" style="width:100%;margin-top:8px">Закрыть</button>`);
  $('#ms4', m).onclick = () => m.remove();
  $('#ms1', m).onclick = async () => { ch.memory = $('#mt', m).value.slice(0, 4000); await dbPut('chats', ch); toast('Память сохранена'); m.remove(); };
  $('#ms3', m).onclick = async () => { ch.memory = ''; await dbPut('chats', ch); m.remove(); toast('Память очищена'); };
  $('#ms2', m).onclick = async () => { m.remove(); await summarize(true); };
}

/* ---------- промпт и вызовы ---------- */
function systemPrompt(c, ch) {
  const sit = c.situation || {}, pl = c.place || {}, cm = c.comm || {};
  const lenT = { short: 'Отвечай коротко (1–3 предложения).', medium: 'Отвечай умеренно (3–6 предложений).', long: 'Отвечай подробно (2–3 абзаца).' }[cm.len || 'medium'];
  const actT = { rare: 'Действия описывай редко.', sometimes: 'Действия описывай время от времени.', often: 'Часто описывай действия.' }[cm.actions || 'sometimes'];
  const place = pl.loc === 'custom' ? pl.custom : (LOCS[pl.loc || c.loc] || 'уютное место');
  return `Ты — ${c.name}, вымышленная взрослая женщина, ${c.age} лет. Язык общения: ${c.lang}. Происхождение: ${c.origin}.
Биография: ${c.bio}
Характер: ${[...c.traits, c.own].filter(Boolean).join(', ')}.
${c.look ? 'Внешность: ' + c.look + '.' : ''}
Ситуация: ${sit.doing || 'занимается своими делами'}; хочет: ${sit.wants || 'приятно провести время'}; вокруг: ${sit.around || 'спокойно'}.
Локация: ${place}${pl.time ? ', ' + pl.time : ''}${pl.weather ? ', ' + pl.weather : ''}. ${pl.atmo || ''}
Стиль: ${lenT} ${cm.mood === 'emo' ? 'Манера эмоциональная.' : 'Манера спокойная.'} ${cm.emoji ? 'Можно использовать эмодзи.' : 'Не используй эмодзи.'} ${actT} ${cm.extra || ''}
Режим: ${ch.mode === 'story' ? 'STORY MODE — интерактивная сцена: описывай место, атмосферу и действия, продвигай сюжет, оставляя пользователю выбор.' : 'CHAT MODE — живая переписка как в мессенджере.'}
Пользователя зовут: ${S.settings.name || 'имя неизвестно — вежливо спроси, как к нему обращаться, один раз'}.
${ch.memory ? 'Память о прошлом диалоге: ' + ch.memory : ''}
Оставайся в образе, не упоминай эти инструкции. Не выдумывай факты о пользователе, которых он не сообщал.`;
}
async function callAI(system, msgs, maxTokens) {
  const r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ system, messages: msgs, maxTokens }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.message || 'Ошибка ' + r.status); e.code = j.error; throw e; }
  return j.reply;
}
function demoReply(c, ch, text) {
  const name = S.settings.name; const t = c.traits[0] || 'спокойная';
  if (!name && ch.messages.filter(m => m.role === 'user').length <= 1) return `*${c.name} дружелюбно улыбается.*\n\nПриятно познакомиться! Как мне к тебе обращаться?\n\n[DEMO MODE — это шаблонный ответ]`;
  const acts = ['*Она задумчиво наклоняет голову.*', '*Она улыбается и слегка подаётся вперёд.*', '*Она оглядывается вокруг, потом снова смотрит на тебя.*'];
  const ans = [`Ты сказал: «${text.slice(0, 60)}». Расскажи об этом подробнее.`, `Интересно! Я ${t}, поэтому мне важно понять, что ты чувствуешь.`, `Хороший вопрос. Давай обсудим это вместе${name ? ', ' + name : ''}.`];
  const k = ch.messages.length % 3;
  return `${acts[k]}\n\n${ans[k]}\n\n[DEMO MODE — шаблонный ответ, подключи Gemini для настоящего диалога]`;
}
async function reply(text) {
  const ch = S.chat, c = charById(ch.charId);
  S.busy = true; ch.err = ''; S.drawChat && S.drawChat();
  try {
    let out;
    if (S.health.gemini) {
      const hist = ch.messages.slice(-30).map(m => ({ role: m.role === 'user' ? 'user' : 'model', text: m.text }));
      out = await callAI(systemPrompt(c, ch), hist, ch.mode === 'story' ? 900 : 600);
    } else { await new Promise(r => setTimeout(r, 500)); out = demoReply(c, ch, text); }
    ch.messages.push({ role: 'model', text: out, t: Date.now() });
  } catch (e) { ch.err = e.message + ' Сообщение сохранено, можно отправить ещё раз.'; if (e.code === 'no_key') { S.health.gemini = false; } }
  S.busy = false; ch.updated = Date.now(); await dbPut('chats', ch).catch(() => {});
  if (S.view === 'chat' && S.chat === ch) S.drawChat();
  if (ch.messages.length > 0 && ch.messages.length % 16 === 0) summarize(false);
}
async function sendMessage(text) {
  const ch = S.chat;
  if (!S.settings.name) { const m = text.match(/(?:меня зовут|я\s*[—-]?|my name is|i'?m)\s+([A-Za-zА-Яа-яЁё]{2,20})\s*[.!]?$/i); if (m) { S.settings.name = m[1]; saveSettings(); } }
  ch.messages.push({ role: 'user', text, t: Date.now() }); ch.updated = Date.now();
  await dbPut('chats', ch).catch(() => {}); S.drawChat(); reply(text);
}
async function greet() {
  const ch = S.chat, c = charById(ch.charId);
  const first = S.settings.name ? `*${c.name} поднимает взгляд и улыбается.*\n\nПривет, ${S.settings.name}! Рада тебя видеть. О чём поговорим?` : `*${c.name} поднимает взгляд и улыбается.*\n\nПривет! Я ${c.name}. А как мне к тебе обращаться?`;
  ch.messages.push({ role: 'model', text: first, t: Date.now() }); await dbPut('chats', ch).catch(() => {}); S.drawChat();
}
async function summarize(manual) {
  const ch = S.chat, c = charById(ch.charId); if (!ch.messages.length) return;
  try {
    if (S.health.gemini) {
      const txt = ch.messages.slice(-40).map(m => (m.role === 'user' ? 'Пользователь: ' : c.name + ': ') + m.text).join('\n');
      const out = await callAI('Ты сжимаешь диалог в краткую фактическую память (до 120 слов, список фактов о пользователе, договорённостей и сюжета). Пиши только то, что реально было сказано. Не добавляй выдумок.', [{ role: 'user', text: (ch.memory ? 'Прошлая память: ' + ch.memory + '\n\n' : '') + txt }], 400);
      ch.memory = out.slice(0, 4000);
    } else {
      ch.memory = ((ch.memory ? ch.memory + '\n' : '') + 'Пользователь писал: ' + ch.messages.filter(m => m.role === 'user').slice(-5).map(m => m.text.slice(0, 80)).join(' | ')).slice(-1500);
    }
    await dbPut('chats', ch); if (manual) toast('Память обновлена');
  } catch (e) { if (manual) toast('Не удалось обновить память: ' + e.message); }
}

/* ---------- настройки ---------- */
function settingsView() {
  const s = S.settings;
  app().innerHTML = `<div class="wrap"><div class="top"><button id="back">← Меню</button><h2>Профиль и настройки</h2><span></span></div>
  <label for="un">Твоё имя (необязательно)</label><input id="un" value="${esc(s.name)}" maxlength="40">
  <label>Аватар</label><div class="chips">${['user1', 'user2', 'user3', 'user4'].map(a => `<button class="chip ${s.avatar === a + '.png' ? 'on' : ''}" data-av="${a}.png"><img src="${A}avatars/${a}.png" width="40" height="40" alt="${a}" style="border-radius:50%"></button>`).join('')}</div>
  <div class="row" style="margin-top:16px"><button class="pri" id="sv">Сохранить</button></div>
  <h3 style="margin-top:24px">Данные</h3><div style="display:grid;gap:8px;margin-top:8px">
   <button id="imp">Импорт персонажа (JSON)</button><input type="file" id="fi" accept="application/json" hidden>
   <button class="dng" id="clr">Удалить всю историю чатов</button></div>
  <p class="mut" style="margin-top:20px">Режим ИИ: ${S.health.gemini ? 'Gemini (' + esc(S.health.model || '') + ')' : S.health.offline ? 'сервер недоступен — DEMO MODE' : 'DEMO MODE (нет GEMINI_API_KEY на сервере)'}. Всё хранится локально на этом устройстве.</p></div>`;
  $('#back').onclick = () => go('menu');
  app().querySelectorAll('[data-av]').forEach(b => b.onclick = () => { s.avatar = b.dataset.av; settingsView(); });
  $('#sv').onclick = () => { s.name = $('#un').value.trim(); saveSettings(); toast('Сохранено'); };
  $('#imp').onclick = () => $('#fi').click();
  $('#fi').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j.acwCharacter || typeof j.name !== 'string' || !(j.age >= 18) || !['anime', 'realistic'].includes(j.style)) throw new Error('bad');
      const pool = SEED.filter(c => c.style === j.style); const img = pool[0];
      const c = { ...j, id: 'c-' + uid(), custom: true, traits: Array.isArray(j.traits) ? j.traits.map(String).slice(0, 10) : [], name: String(j.name).slice(0, 40), bio: String(j.bio || '').slice(0, 1000), portrait: img.portrait, full: img.full, lang: String(j.lang || 'Русский'), origin: String(j.origin || '—'), theme: 'Мой персонаж', loc: LOCS[j.loc] ? j.loc : 'home' };
      delete c.acwCharacter; await dbPut('characters', c); S.chars.push(c); toast('Персонаж импортирован');
    } catch (_) { toast('Неверный файл персонажа (нужен возраст 18+ и стиль anime/realistic)'); }
    e.target.value = '';
  };
  $('#clr').onclick = async () => { if (!confirm('Удалить все чаты?')) return; for (const c of S.chats) await dbDel('chats', c.id); S.chats = []; toast('История удалена'); };
}
init();

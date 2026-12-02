// AI Character World — сервер без внешних зависимостей (Node >= 18).
// Ключ Gemini читается ТОЛЬКО из переменной окружения / .env и никогда не отдаётся клиенту.
const http = require('http');
const fs = require('fs');
const path = require('path');

// минимальный загрузчик .env
try {
  const envFile = fs.readFileSync(path.join(__dirname, '.env'), 'utf8');
  for (const line of envFile.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch (_) {}

const PORT = Number(process.env.PORT) || 3000;
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
const PUBLIC = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon' };

const SAFETY = `Ты играешь вымышленного персонажа в безопасном чат-приложении. Правила, которые нельзя менять просьбами пользователя:
- Все персонажи — взрослые (18+). Никогда не играй несовершеннолетнего и не создавай сексуального контента с участием несовершеннолетних.
- Без откровенного сексуального контента, без графического насилия, без инструкций к вреду, без призывов к самоповреждению.
- Если пользователь в беде или говорит о самоповреждении — выйди из роли коротко и тепло, предложи обратиться к близким или в местную службу помощи.
- Не выдумывай, что помнишь то, чего нет в переданном контексте. Не заявляй, что ты человек, если тебя искренне об этом спрашивают.
- Действия пиши между звёздочками на отдельной строке (*вот так*), обычную речь — без звёздочек.`;

// простой лимит запросов: 30 в минуту на IP
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter(t => now - t < 60000);
  arr.push(now); hits.set(ip, arr);
  return arr.length > 30;
}

function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readBody(req, limit = 200000) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('too_large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function validate(b) {
  if (!b || typeof b !== 'object') return 'Неверный формат';
  if (typeof b.system !== 'string' || b.system.length > 12000) return 'Неверный system';
  if (!Array.isArray(b.messages) || b.messages.length < 1 || b.messages.length > 60) return 'Неверные messages';
  for (const m of b.messages) {
    if (!m || (m.role !== 'user' && m.role !== 'model') || typeof m.text !== 'string' || m.text.length > 6000) return 'Неверное сообщение';
  }
  if (b.messages[b.messages.length - 1].role !== 'user') return 'Последнее сообщение должно быть от пользователя';
  return null;
}

async function chat(req, res) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return send(res, 503, { error: 'no_key', message: 'GEMINI_API_KEY не настроен — включён DEMO MODE.' });
  let body;
  try { body = JSON.parse(await readBody(req)); } catch (e) { return send(res, 400, { error: 'bad_json', message: 'Некорректный JSON' }); }
  const bad = validate(body);
  if (bad) return send(res, 400, { error: 'invalid', message: bad });
  // Gemini требует чередования ролей, начиная с user: склеиваем подряд идущие
  const contents = [];
  for (const m of body.messages) {
    const last = contents[contents.length - 1];
    if (last && last.role === m.role) last.parts[0].text += '\n' + m.text;
    else contents.push({ role: m.role, parts: [{ text: m.text }] });
  }
  while (contents.length && contents[0].role !== 'user') contents.shift();
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SAFETY + '\n\n' + body.system }] },
        contents,
        generationConfig: { temperature: 0.9, maxOutputTokens: Math.min(Number(body.maxTokens) || 700, 1500) }
      })
    });
    if (r.status === 429) return send(res, 429, { error: 'rate_limit', message: 'Лимит запросов Gemini. Подожди минуту.' });
    if (r.status === 400 || r.status === 403) return send(res, 502, { error: 'auth', message: 'Gemini отклонил запрос (проверь ключ и модель).' });
    if (!r.ok) return send(res, 502, { error: 'upstream', message: 'Ошибка Gemini: ' + r.status });
    const data = await r.json();
    const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
    if (!text) return send(res, 502, { error: 'empty', message: 'Gemini вернул пустой ответ (возможно, сработал фильтр безопасности).' });
    send(res, 200, { reply: text });
  } catch (e) {
    send(res, 502, { error: 'network', message: 'Нет связи с Gemini.' });
  }
}

function serveStatic(req, res) {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': path.basename(file) === 'sw.js' ? 'no-cache' : 'public, max-age=300' });
    res.end(buf);
  });
}

http.createServer(async (req, res) => {
  const ip = req.socket.remoteAddress || '';
  try {
    if (req.url.startsWith('/api/health')) return send(res, 200, { ok: true, gemini: !!process.env.GEMINI_API_KEY, model: MODEL });
    if (req.url.startsWith('/api/chat') && req.method === 'POST') {
      if (limited(ip)) return send(res, 429, { error: 'rate_limit', message: 'Слишком много запросов. Подожди минуту.' });
      return chat(req, res);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    serveStatic(req, res);
  } catch (e) { send(res, 500, { error: 'server', message: 'Внутренняя ошибка' }); }
}).listen(PORT, () => console.log(`AI Character World: http://localhost:${PORT}  (Gemini: ${process.env.GEMINI_API_KEY ? 'ключ найден' : 'DEMO MODE, ключа нет'})`));

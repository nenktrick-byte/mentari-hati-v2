import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

function detectChatIntent(query) {
  const cleanQuery = String(query || '')
    .toLowerCase()
    .replace(/['`’-]/g, (m) => (m === '-' ? ' ' : ''))
    .replace(/[^\w\s\d]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleanQuery) return { intent: 'EMPTY' };
  if (cleanQuery.split(' ').length > 12) return { intent: 'SEARCH' };

  const startsWithAny = (patterns) =>
    patterns.some((p) => cleanQuery === p || cleanQuery.startsWith(`${p} `));

  const greetings = [
    'assalamualaikum',
    'assalamu alaikum',
    'aslm',
    'as salam',
    'salam',
    'selamat pagi',
    'selamat siang',
    'selamat sore',
    'selamat malam',
  ];
  if (startsWithAny(greetings)) {
    return {
      intent: 'GREETING',
      answer:
        "Wa'alaikumussalam warahmatullahi wabarakatuh.\n\nSelamat datang di Asisten Belajar.\n\nSilakan sampaikan pertanyaan mengenai tulisan Guru. Insya Allah saya akan membantu menemukan referensi yang paling relevan.",
    };
  }

  const identities = [
    'kamu siapa',
    'siapa kamu',
    'apa itu pustaka ilmu',
    'siapa pembuatmu',
    'apakah kamu guru',
    'apakah kamu ustadz',
    'apakah kamu memberi fatwa',
    'kamu ai',
  ];
  if (identities.some((id) => cleanQuery.includes(id))) {
    return {
      intent: 'IDENTITY',
      answer:
        'Saya adalah Asisten Belajar Mentari Hati.\n\nSaya bukan Guru.\nSaya bukan pemberi fatwa.\nSaya tidak mengatasnamakan Guru.\n\nTugas saya hanya membantu jamaah menemukan dan memahami tulisan Guru yang tersedia di sistem.',
    };
  }

  const helps = [
    'cara menggunakan',
    'bagaimana memakai',
    'fitur apa',
    'cara mencari',
    'cara pakai',
    'bantuan',
  ];
  if (helps.some((h) => cleanQuery.includes(h))) {
    return {
      intent: 'HELP',
      answer:
        'Anda dapat bertanya apa saja seputar tulisan atau materi yang pernah disampaikan oleh Guru.\n\nKetikkan kata kunci atau pertanyaan Anda di kolom chat, misalnya:\n- "Apa makna ikhlas?"\n- "Adab penuntut ilmu"\n- "Penjelasan tentang sabar"\n\nSaya akan mencarikan referensi tulisan Guru yang paling relevan.',
    };
  }

  const smallTalks = [
    'baik',
    'iya',
    'ya',
    'oke',
    'ok',
    'sip',
    'siap',
    'terima kasih',
    'terimakasih',
    'makasih',
    'thanks',
    'syukran',
    'jazakallah',
    'alhamdulillah',
    'masyaallah',
    'amin',
    'aamiin',
    'wassalam',
    'sampai jumpa',
    'dadah',
    'bye',
    'paham',
    'mengerti',
  ];
  if (startsWithAny(smallTalks) || smallTalks.includes(cleanQuery)) {
    let ans = 'Alhamdulillah.\n\nSilakan jika masih ada pertanyaan mengenai tulisan Guru.';
    if (/(kasih|makasih|thanks|syukran|jazakallah)/.test(cleanQuery)) {
      ans =
        'Alhamdulillah.\n\nSemoga jawaban yang diberikan bermanfaat dan menambah pemahaman terhadap tulisan Guru.\n\nSilakan bertanya kembali apabila masih ada yang ingin dipelajari.';
    } else if (/(wassalam|jumpa|bye|dadah)/.test(cleanQuery)) {
      ans =
        "Wa'alaikumussalam warahmatullahi wabarakatuh.\n\nSemoga Allah memberikan keberkahan dan kemudahan dalam memahami ilmu yang telah Guru sampaikan.\n\nSampai bertemu kembali.";
    }
    return { intent: 'SMALL_TALK', answer: ans };
  }

  return { intent: 'SEARCH' };
}

export function createApp(rootDir = __dirname) {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  // Health endpoint for readiness probes
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'Mentari Hati', version: '7.1.0' });
  });

  // Node.js runtime compatibility for production PHP proxy endpoints
  app.options(['/api/gemini.php', '/api/groq.php', '/api/chat.php'], (_req, res) => {
    res.status(204).end();
  });

  app.post('/api/gemini.php', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: { message: 'Layanan AI Gemini belum dikonfigurasi pada server ini.' },
      });
    }
    const body = req.body && typeof req.body === 'object' ? { ...req.body } : null;
    if (!body) {
      return res.status(400).json({ error: { message: 'Payload permintaan tidak valid.' } });
    }
    let model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : 'gemini-2.5-flash';
    if (['gemini-1.5-flash', 'gemini-flash-latest', 'gemini-3.5-flash-lite'].includes(model)) {
      model = 'gemini-2.5-flash';
    }
    delete body.model;

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const text = await upstream.text();
      res.status(upstream.status).type('application/json').send(text);
    } catch (err) {
      res.status(502).json({ error: { message: 'Gagal terhubung ke Gemini API.' } });
    }
  });

  app.post('/api/groq.php', async (req, res) => {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: { message: 'Layanan Groq/OpenRouter belum dikonfigurasi pada server ini.' },
      });
    }
    const body = req.body && typeof req.body === 'object' ? req.body : null;
    if (!body || !body.model || !Array.isArray(body.messages)) {
      return res.status(400).json({ error: { message: 'Payload permintaan tidak valid.' } });
    }
    const baseUrl = apiKey.startsWith('sk-or-')
      ? 'https://openrouter.ai/api/v1'
      : 'https://api.groq.com/openai/v1';

    try {
      const upstream = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'X-Title': 'Mentari Hati',
        },
        body: JSON.stringify(body),
      });
      const text = await upstream.text();
      res.status(upstream.status).type('application/json').send(text);
    } catch (err) {
      res.status(502).json({ error: { message: 'Gagal terhubung ke layanan AI.' } });
    }
  });

  app.post('/api/chat.php', async (req, res) => {
    const data = req.body && typeof req.body === 'object' ? req.body : {};
    const query = typeof data.question === 'string' ? data.question.trim() : '';
    if (!query) {
      return res.status(400).json({ status: 'error', answer: 'Pertanyaan tidak boleh kosong.' });
    }

    const intentResult = detectChatIntent(query);
    if (intentResult.intent !== 'SEARCH') {
      return res.json({
        status: 'success',
        mode: 'INTENT',
        retrievalResults: [],
        answer: intentResult.answer,
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        status: 'error',
        mode: 'ERROR',
        answer: 'Asisten AI belum diaktifkan pada server ini (GEMINI_API_KEY belum disetel). Silakan gunakan kolom pencarian utama untuk menelusuri tulisan Guru.',
      });
    }

    const providedContext = Array.isArray(data.context) ? data.context : [];
    if (providedContext.length === 0) {
      return res.json({
        status: 'success',
        mode: 'OFFLINE_FALLBACK',
        retrievalResults: [],
        answer: 'Saya belum menemukan tulisan Guru yang membahas hal tersebut sehingga saya tidak ingin mengatasnamakan beliau.',
      });
    }

    let contextString = 'BERIKUT ADALAH REFERENSI TULISAN GURU:\n\n';
    providedContext.slice(0, 5).forEach((ref, i) => {
      contextString += `REFERENSI ${i + 1}\nJudul: ${ref.title || 'Tanpa Judul'}\nIsi:\n${ref.fullContent || ''}\n==================\n\n`;
    });

    const systemPrompt =
      'Kamu adalah "Asisten Belajar Mentari Hati". Peranmu hanya membantu jamaah memahami REFERENSI TULISAN GURU yang diberikan. Jangan menambah informasi di luar referensi, jangan pakai markdown, dan jangan membuat daftar referensi.';

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
      const upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${contextString}\nPERTANYAAN JAMAAH:\n${query}` }] }],
          generationConfig: { temperature: 0.2 },
        }),
      });
      const result = await upstream.json();
      const answer = result?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!answer) {
        return res.status(502).json({
          status: 'error',
          mode: 'ERROR',
          answer: result?.error?.message || 'Gagal mendapatkan jawaban dari layanan AI.',
        });
      }
      return res.json({
        status: 'success',
        mode: 'GEMINI_API',
        retrievalResults: providedContext,
        answer: answer.trim(),
      });
    } catch (err) {
      return res.status(502).json({
        status: 'error',
        mode: 'ERROR',
        answer: 'Gagal terhubung dengan layanan AI.',
      });
    }
  });

  // Block direct exposure of non-web project artifacts and raw PHP/env files
  app.use((req, res, next) => {
    const reqPath = req.path.toLowerCase();
    if (
      reqPath.startsWith('/android') ||
      reqPath.startsWith('/.agents') ||
      reqPath.startsWith('/scripts') ||
      reqPath.startsWith('/tests') ||
      reqPath.startsWith('/.env') ||
      reqPath.endsWith('.php') ||
      reqPath.endsWith('.py') ||
      reqPath === '/server.js' ||
      reqPath === '/package.json' ||
      reqPath === '/package-lock.json'
    ) {
      return res.status(404).send('Not Found');
    }
    return next();
  });

  // Serve static HTML, CSS, JS, and assets from workspace root
  app.use(
    express.static(rootDir, {
      index: 'index.html',
      extensions: ['html'],
      etag: false,
      setHeaders: (res) => {
        res.setHeader('Cache-Control', 'no-cache');
      },
    })
  );

  // Fallback to index.html for unknown non-API routes
  app.use((req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'Not Found' });
    }
    const indexPath = path.join(rootDir, 'index.html');
    if (fs.existsSync(indexPath)) {
      return res.sendFile(indexPath);
    }
    return res.status(404).send('Not Found');
  });

  return app;
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  const app = createApp();
  app.listen(PORT, HOST, () => {
    console.log(`Mentari Hati dev server running at http://${HOST}:${PORT}`);
  });
}

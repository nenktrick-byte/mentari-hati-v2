import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.js';
import {
  estimateReadingMinutes,
  clampFontScale,
  extractLessonTitle,
  extractLessonExcerpt,
  getAdjacentLessons,
  applyQuickFilter,
  MIN_FONT_SCALE,
  MAX_FONT_SCALE,
  DEFAULT_FONT_SCALE,
} from '../js/reading-utils.js';
import {
  extractGoogleDriveFileId,
  resolvePrimaryAndFallbackAudio,
  buildAudioCandidateSources,
  convertDropboxToRawUrl,
} from '../js/audio-utils.js';

// ============================================================
// 1. Pure Logic Unit Tests: reading-utils.js
// ============================================================

test('estimateReadingMinutes calculates calm reading time accurately', () => {
  assert.equal(estimateReadingMinutes(''), 0);
  assert.equal(estimateReadingMinutes(null), 0);
  assert.equal(estimateReadingMinutes('Sabar dan ikhlas adalah kunci ketenangan hati.'), 1);
  const longText = Array(400).fill('hikmah').join(' ');
  assert.equal(estimateReadingMinutes(longText, 180), 3);
});

test('clampFontScale enforces safe min, max, and default bounds', () => {
  assert.equal(clampFontScale(null), DEFAULT_FONT_SCALE);
  assert.equal(clampFontScale('not-a-number'), DEFAULT_FONT_SCALE);
  assert.equal(clampFontScale(0.2), MIN_FONT_SCALE);
  assert.equal(clampFontScale(2.5), MAX_FONT_SCALE);
  assert.equal(clampFontScale(1.1), 1.1);
});

test('extractLessonTitle and extractLessonExcerpt clean markdown and build previews', () => {
  assert.equal(extractLessonTitle('**Bab Sabar**\nIsi panjang...', 42), 'Bab Sabar');
  assert.equal(extractLessonTitle('', 42), 'Materi 42');
  assert.equal(
    extractLessonExcerpt('*Refleksi Pagi*\n\nKetenangan lahir dari *syukur* dan ikhlas.'),
    'Ketenangan lahir dari syukur dan ikhlas.'
  );
  assert.equal(extractLessonExcerpt('Judul Saja'), '');
});

test('getAdjacentLessons finds previous and next lessons cleanly', () => {
  const sample = [
    { id: '101', fatwa: 'Materi Awal\nIsi' },
    { id: '102', fatwa: '**Materi Tengah**\nIsi' },
    { id: '103', fatwa: 'Materi Akhir\nIsi' },
  ];
  const middle = getAdjacentLessons(sample, '102');
  assert.equal(middle.prev?.id, '101');
  assert.equal(middle.prev?.title, 'Materi Awal');
  assert.equal(middle.next?.id, '103');
  assert.equal(middle.next?.title, 'Materi Akhir');

  const first = getAdjacentLessons(sample, '101');
  assert.equal(first.prev, null);
  assert.equal(first.next?.id, '102');

  const last = getAdjacentLessons(sample, '103');
  assert.equal(last.prev?.id, '102');
  assert.equal(last.next, null);
});

test('applyQuickFilter filters all, unread, audio, and nlm lessons', () => {
  const ranked = [
    { item: { id: '1', audioUrl: 'https://example.com/a.mp3' } },
    { item: { id: '2', nlmText: 'Ringkasan NotebookLM' } },
    { item: { id: '3' } },
  ];
  assert.equal(applyQuickFilter(ranked, 'all', ['1']).length, 3);
  assert.deepEqual(
    applyQuickFilter(ranked, 'unread', ['1']).map((r) => r.item.id),
    ['2', '3']
  );
  assert.deepEqual(
    applyQuickFilter(ranked, 'audio', []).map((r) => r.item.id),
    ['1']
  );
  assert.deepEqual(
    applyQuickFilter(ranked, 'nlm', []).map((r) => r.item.id),
    ['2']
  );
});

// ============================================================
// 1b. Pure Logic Unit Tests: audio-utils.js (Dropbox -> GDrive Fallback)
// ============================================================

test('extractGoogleDriveFileId parses standard share, open, and usercontent URLs', () => {
  assert.equal(
    extractGoogleDriveFileId('https://drive.google.com/file/d/1GycuA1T_eWRAFRVT7PAorGNB3BjLRNWy/view?usp=sharing'),
    '1GycuA1T_eWRAFRVT7PAorGNB3BjLRNWy'
  );
  assert.equal(
    extractGoogleDriveFileId('https://drive.google.com/open?id=1eID4YaUsTJalxvDY3wVyyYJReloOH3ab'),
    '1eID4YaUsTJalxvDY3wVyyYJReloOH3ab'
  );
  assert.equal(extractGoogleDriveFileId('https://www.dropbox.com/scl/fi/abc/test.mp3?dl=0'), '');
});

test('resolvePrimaryAndFallbackAudio prefers Dropbox and falls back to Google Drive when Dropbox is empty', () => {
  const both = resolvePrimaryAndFallbackAudio([
    'https://www.dropbox.com/scl/fi/abc/835.mp3?dl=0',
    'https://drive.google.com/file/d/1GycuA1T_eWRAFRVT7PAorGNB3BjLRNWy/view',
  ]);
  assert.equal(both.primary, 'https://www.dropbox.com/scl/fi/abc/835.mp3?dl=0');
  assert.equal(both.fallback, 'https://drive.google.com/file/d/1GycuA1T_eWRAFRVT7PAorGNB3BjLRNWy/view');

  const gdriveOnly = resolvePrimaryAndFallbackAudio([
    '',
    'https://drive.google.com/file/d/1GycuA1T_eWRAFRVT7PAorGNB3BjLRNWy/view',
  ]);
  assert.equal(gdriveOnly.primary, 'https://drive.google.com/file/d/1GycuA1T_eWRAFRVT7PAorGNB3BjLRNWy/view');
  assert.equal(gdriveOnly.fallback, '');
});

test('buildAudioCandidateSources produces ordered Dropbox -> GDrive embed cascade', () => {
  assert.equal(
    convertDropboxToRawUrl('https://www.dropbox.com/scl/fi/abc/835.mp3?dl=0'),
    'https://www.dropbox.com/scl/fi/abc/835.mp3?raw=1'
  );

  const cascade = buildAudioCandidateSources(
    'https://www.dropbox.com/scl/fi/abc/835.mp3?dl=0',
    'https://drive.google.com/file/d/1GycuA1T_eWRAFRVT7PAorGNB3BjLRNWy/view'
  );
  assert.deepEqual(
    cascade.map((c) => `${c.type}:${c.source}`),
    ['audio:dropbox', 'iframe:gdrive-embed']
  );

  const gdriveOnlyCascade = buildAudioCandidateSources(
    'https://drive.google.com/file/d/1GycuA1T_eWRAFRVT7PAorGNB3BjLRNWy/view'
  );
  assert.deepEqual(
    gdriveOnlyCascade.map((c) => `${c.type}:${c.source}`),
    ['iframe:gdrive-embed']
  );
});

// ============================================================
// 2. Express Server Route & Security Tests: server.js
// ============================================================

test('Express server serves production pages, handles AI API routes, and blocks private artifacts', async () => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    // Health
    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = await healthRes.json();
    assert.equal(healthBody.status, 'ok');
    assert.equal(healthBody.app, 'Mentari Hati');

    // Core pages
    for (const page of ['/', '/materi.html', '/games.html', '/welcome.html', '/refleksi.html', '/admin.html']) {
      const res = await fetch(`${base}${page}`);
      assert.equal(res.status, 200, `Expected 200 for ${page}`);
      const html = await res.text();
      assert.match(html, /Mentari Hati/i);
    }

    // Chat intent works cleanly without exposing PHP source
    const chatRes = await fetch(`${base}/api/chat.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Assalamualaikum' }),
    });
    assert.equal(chatRes.status, 200);
    const chatJson = await chatRes.json();
    assert.equal(chatJson.status, 'success');
    assert.equal(chatJson.mode, 'INTENT');
    assert.match(chatJson.answer, /Wa'alaikumussalam/i);

    // Blocking raw PHP GET and internal files
    for (const blocked of ['/api/chat.php', '/api/gemini.php', '/server.js', '/package.json', '/.env', '/android/SETUP.md']) {
      const res = await fetch(`${base}${blocked}`);
      assert.equal(res.status, 404, `Expected 404 for ${blocked}`);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

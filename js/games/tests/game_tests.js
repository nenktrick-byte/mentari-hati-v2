/**
 * game_tests.js — Unit Test Suite untuk Arsitektur Mentari Hati v3
 *
 * Tidak butuh Jest atau Node.js.
 * Jalankan di browser console:
 *   import('/js/games/tests/game_tests.js').then(m => m.runAll())
 *
 * Atau dari halaman dev:
 *   window.runGameTests()
 *
 * Output: console.log dengan warna (pass = hijau, fail = merah)
 */

// ─── Test Runner ─────────────────────────────────────────────────────────────

function createRunner(suiteName) {
    let passed = 0;
    let failed = 0;
    const errors = [];

    function assert(condition, message) {
        if (condition) {
            console.log(`%c  ✓ ${message}`, 'color: #34d399');
            passed++;
        } else {
            console.error(`  ✗ ${message}`);
            failed++;
            errors.push(message);
        }
    }

    function assertEqual(a, b, message) {
        const ok = JSON.stringify(a) === JSON.stringify(b);
        if (!ok) console.error(`    expected: ${JSON.stringify(b)}\n    received: ${JSON.stringify(a)}`);
        assert(ok, message);
    }

    function assertThrows(fn, message) {
        try {
            fn();
            assert(false, `${message} (tidak melempar error)`);
        } catch (_) {
            assert(true, message);
        }
    }

    function summary() {
        const color = failed === 0 ? '#34d399' : '#ef4444';
        console.log(`%c[${suiteName}] ${passed} passed, ${failed} failed`, `color: ${color}; font-weight: bold`);
        return { passed, failed, errors };
    }

    return { assert, assertEqual, assertThrows, summary };
}

// ─── Suite 1: Migration v1 → v2 ──────────────────────────────────────────────

async function testMigrationV1toV2() {
    const { migrate } = await import('../migrations/v1_to_v2.js?v=16.0');
    const t = createRunner('Migration v1→v2');
    console.log('%c[Migration v1→v2]', 'color: #60a5fa; font-weight: bold');

    // Decision
    const v1Decision = {
        scenario:    'Ahmad mendapat tekanan dari atasan untuk memanipulasi laporan.',
        options: [
            { text: 'Ikut instruksi agar aman.',       type: 'politikus'  },
            { text: 'Tolak dengan tegas meski risiko.', type: 'idealis'    },
            { text: 'Laporkan ke atasan yang lebih tinggi.', type: 'eksekutif' },
        ],
        explanation: 'Eksekutif melihat solusi menyeluruh.',
        meta: { dilemma_type: 'integritas', stakeholder: 'tim keuangan' },
    };
    const v2d = migrate(v1Decision);
    t.assertEqual(v2d.schemaVersion, '2.0.0',   'decision: schemaVersion naik ke 2.0.0');
    t.assertEqual(v2d.type,          'decision', 'decision: type diisi');
    t.assertEqual(v2d.choices.length, 3,         'decision: 3 pilihan dikonversi');
    t.assertEqual(v2d.choices[0].outcome, 'negative', 'decision: politikus → negative');
    t.assertEqual(v2d.choices[1].outcome, 'neutral',  'decision: idealis → neutral');
    t.assertEqual(v2d.choices[2].outcome, 'positive', 'decision: eksekutif → positive');
    t.assert(v2d.conflict.description.length > 0, 'decision: conflict.description terisi dari scenario');

    // Flow
    const v1Flow = {
        scenario:      'Gelas bocor terus diisi air namun tidak pernah penuh.',
        good_option:   'Menambal gelas bocor terlebih dahulu.',
        bad_option:    'Terus mengisi air tanpa memperbaiki masalah.',
        tadabbur_win:  'Bijak menangani akar masalah.',
        tadabbur_lose: 'Kerja keras tanpa arah tidak membawa hasil.',
        meta: { metaphor: 'gelas bocor', core_concept: 'amanah_kerja' },
    };
    const v2f = migrate(v1Flow);
    t.assertEqual(v2f.schemaVersion,    '2.0.0', 'flow: schemaVersion naik ke 2.0.0');
    t.assertEqual(v2f.type,             'flow',   'flow: type diisi');
    t.assertEqual(v2f.goodActions[0],   v1Flow.good_option.trim(), 'flow: good_option → goodActions[0]');
    t.assertEqual(v2f.badActions[0],    v1Flow.bad_option.trim(),  'flow: bad_option → badActions[0]');
    t.assertEqual(v2f.metaphor,         'gelas bocor', 'flow: metaphor dari meta');

    // Memory
    const v1Memory = {
        pairs: [
            { q: 'Laporan ditunda terus.', a: 'Kembalikan amanah tepat waktu.', meta: { concept: 'amanah' } },
            { q: 'Bekerja hanya jika diawasi.', a: 'Ikhlas mengerjakan tugas.',   meta: { concept: 'ikhlas' } },
        ],
    };
    const v2m = migrate(v1Memory);
    t.assertEqual(v2m.schemaVersion,    '2.0.0',  'memory: schemaVersion naik ke 2.0.0');
    t.assertEqual(v2m.pairs[0].problem,  'Laporan ditunda terus.', 'memory: q → problem');
    t.assertEqual(v2m.pairs[0].solution, 'Kembalikan amanah tepat waktu.', 'memory: a → solution');

    // Quiz
    const v1Quiz = {
        questions: [
            { q: 'Apa itu amanah?', opts: ['Kepercayaan', 'Keberanian', 'Kecepatan', 'Kecerdasan'], ans: 0 },
        ],
    };
    const v2q = migrate(v1Quiz);
    t.assertEqual(v2q.schemaVersion,          '2.0.0',      'quiz: schemaVersion naik ke 2.0.0');
    t.assertEqual(v2q.questions[0].question,  'Apa itu amanah?', 'quiz: q → question');
    t.assertEqual(v2q.questions[0].options,   v1Quiz.questions[0].opts, 'quiz: opts → options');
    t.assertEqual(v2q.questions[0].answer,    0,            'quiz: ans → answer');

    // Error handling
    t.assertThrows(
        () => migrate({ type: 'unknown_type' }),
        'migrate melempar error untuk type tidak dikenal'
    );

    return t.summary();
}

// ─── Suite 2: Migration v2 → v3 ──────────────────────────────────────────────

async function testMigrationV2toV3() {
    const { migrate } = await import('../migrations/v2_to_v3.js?v=16.0');
    const t = createRunner('Migration v2→v3');
    console.log('%c[Migration v2→v3]', 'color: #60a5fa; font-weight: bold');

    const v2Decision = {
        schemaVersion: '2.0.0',
        type:          'decision',
        fatwaId:       'fatwa_001',
        actor:         '',                          // kosong — harus diisi default
        environment:   'tim keuangan',
        conflict:      { description: 'Dilema integritas', pressure: false, risk: false },
        choices: [
            { id: 'A', label: 'Pilihan Mudah',   text: 'Ikut instruksi.', outcome: 'negative' },
            { id: 'B', label: 'Pilihan Tengah',  text: 'Minta pendapat.', outcome: 'neutral'  },
            { id: 'C', label: 'Pilihan Amanah',  text: 'Laporkan..',      outcome: 'positive' },
        ],
        lesson:   'Eksekutif melihat solusi menyeluruh.',
        verse:    null,
        coachTip: null,
    };
    const v3d = migrate(v2Decision);
    t.assertEqual(v3d.schemaVersion,       '3.0.0',    'decision: schemaVersion naik ke 3.0.0');
    t.assert(v3d.actor.length > 0,                     'decision: actor kosong diisi default');
    t.assertEqual(v3d.locale,             'id',         'decision: locale default id');
    t.assertEqual(v3d.choices[2].outcome, 'positive',  'decision: choices outcome dipertahankan');

    const v2Flow = {
        schemaVersion: '2.0.0',
        type:          'flow',
        fatwaId:       'fatwa_002',
        goodActions:   'Menambal gelas.',  // string, bukan array
        badActions:    'Terus mengisi.',   // string, bukan array
        reflection:    'Bijak menangani akar masalah.',
        metaphor:      'gelas bocor',
    };
    const v3f = migrate(v2Flow);
    t.assertEqual(v3f.schemaVersion, '3.0.0',                'flow: schemaVersion naik ke 3.0.0');
    t.assert(Array.isArray(v3f.goodActions),                 'flow: goodActions dijadikan array');
    t.assert(Array.isArray(v3f.badActions),                  'flow: badActions dijadikan array');
    t.assertEqual(v3f.goodActions[0], 'Menambal gelas.',     'flow: goodActions[0] benar');

    const v2Memory = {
        schemaVersion: '2.0.0',
        type:          'memory',
        fatwaId:       'fatwa_003',
        pairs: [
            { problem: 'Laporan ditunda.', solution: 'Tepat waktu.' },  // tanpa id
            { problem: 'Tidak ikhlas.',    solution: 'Bekerja tulus.'  },
        ],
    };
    const v3m = migrate(v2Memory);
    t.assertEqual(v3m.schemaVersion,   '3.0.0', 'memory: schemaVersion naik ke 3.0.0');
    t.assertEqual(v3m.pairs[0].id,     1,       'memory: id ditambahkan jika tidak ada');
    t.assertEqual(v3m.pairs[1].id,     2,       'memory: id auto-increment');

    const v2QuizZeroScore = {
        schemaVersion: '2.0.0',
        type:          'quiz',
        fatwaId:       'fatwa_004',
        questions:     [{ question: 'Apa itu amanah?', options: ['A', 'B', 'C', 'D'], answer: 0 }],
        passingScore:  0,           // nol — harus diisi default 60
    };
    const v3q = migrate(v2QuizZeroScore);
    t.assertEqual(v3q.schemaVersion, '3.0.0', 'quiz: schemaVersion naik ke 3.0.0');
    t.assertEqual(v3q.passingScore,  60,       'quiz: passingScore 0 → default 60');

    return t.summary();
}

// ─── Suite 3: Validator (pure function) ──────────────────────────────────────

async function testValidator() {
    const { validateBlueprint, assertValidBlueprint } = await import('../contracts/validator.js?v=16.0');
    const { ValidationError } = await import('../errors/ValidationError.js?v=16.0');
    const t = createRunner('Validator');
    console.log('%c[Validator]', 'color: #60a5fa; font-weight: bold');

    // Blueprint valid
    const validDecision = {
        schemaVersion: '3.0.0', type: 'decision', fatwaId: 'f1', category: 'amanah',
        actor: 'Ahmad', environment: 'Kantor', conflict: { description: 'Dilema', pressure: false, risk: false },
        choices: [{ id: 'A', label: 'Pilihan Amanah', text: 'Laporkan.', outcome: 'positive' }],
        lesson: 'Kejujuran penting.',
    };
    const { valid: v1, errors: e1 } = validateBlueprint('decision', validDecision);
    t.assert(v1,              'valid decision: diterima');
    t.assertEqual(e1.length, 0, 'valid decision: tidak ada error');

    // Blueprint hilang field wajib
    const { valid: v2, errors: e2 } = validateBlueprint('decision', { type: 'decision' });
    t.assert(!v2,            'invalid decision: ditolak');
    t.assert(e2.length > 0,  'invalid decision: ada error message');

    // Type tidak dikenal
    const { valid: v3 } = validateBlueprint('unknown', {});
    t.assert(!v3, 'unknown type: ditolak');

    // assertValidBlueprint melempar ValidationError
    t.assertThrows(
        () => assertValidBlueprint('decision', {}),
        'assertValidBlueprint melempar ValidationError'
    );

    // Blueprint quiz valid
    const validQuiz = {
        schemaVersion: '3.0.0', type: 'quiz', fatwaId: 'f2', category: 'jujur',
        questions: [{ question: 'Apa itu jujur?', options: ['A', 'B'], answer: 0 }],
        passingScore: 60,
    };
    const { valid: vq } = validateBlueprint('quiz', validQuiz);
    t.assert(vq, 'valid quiz: diterima');

    // Blueprint memory valid
    const validMemory = {
        schemaVersion: '3.0.0', type: 'memory', fatwaId: 'f3', category: 'amanah',
        pairs: [{ id: 1, problem: 'Masalah', solution: 'Solusi' }],
    };
    const { valid: vm } = validateBlueprint('memory', validMemory);
    t.assert(vm, 'valid memory: diterima');

    return t.summary();
}

// ─── Suite 4: CacheService ────────────────────────────────────────────────────

async function testCacheService() {
    const { createCacheService } = await import('../services/cache-service.js?v=16.0');
    const t = createRunner('CacheService');
    console.log('%c[CacheService]', 'color: #60a5fa; font-weight: bold');

    const cache = createCacheService({ ttlMs: 100 }); // TTL 100ms untuk test cepat

    const bp = { schemaVersion: '3.0.0', type: 'quiz', fatwaId: 'f1' };
    cache.set('f1', 'quiz', bp);

    t.assert(cache.get('f1', 'quiz') !== null,        'set+get: blueprint tersimpan');
    t.assertEqual(cache.get('f1', 'quiz'), bp,        'set+get: nilai sama');
    t.assert(cache.get('nonexist', 'quiz') === null,  'miss: return null untuk id tidak ada');

    cache.invalidate('f1', 'quiz');
    t.assert(cache.get('f1', 'quiz') === null,        'invalidate: entry dihapus');

    // TTL expiry
    const cache2 = createCacheService({ ttlMs: 1 }); // 1ms TTL
    cache2.set('f2', 'decision', { type: 'decision' });
    await new Promise(r => setTimeout(r, 10));       // tunggu expired
    t.assert(cache2.get('f2', 'decision') === null,  'TTL: entry expired setelah waktu habis');

    cache2.set('f3', 'flow', { type: 'flow' });
    cache2.clear();
    t.assert(cache2.get('f3', 'flow') === null,      'clear: semua entry dihapus');

    return t.summary();
}

// ─── Suite 5: Engine Registry ─────────────────────────────────────────────────

async function testEngineRegistry() {
    const { register, get } = await import('../engine/registry.js?v=16.0');
    const t = createRunner('Engine Registry');
    console.log('%c[Engine Registry]', 'color: #60a5fa; font-weight: bold');

    const mockEngine = { build: () => ({ type: 'test', schemaVersion: '3.0.0' }) };
    register('test_type', mockEngine);

    t.assert(get('test_type') === mockEngine, 'register+get: engine tersimpan dan dikembalikan');
    t.assert(get('nonexist') === undefined,   'get: undefined untuk type tidak terdaftar');

    return t.summary();
}

// ─── Suite 6: MigrationService (full chain) ───────────────────────────────────

async function testMigrationService() {
    const { migrate } = await import('../services/migration-service.js?v=16.0');
    const { MigrationError } = await import('../errors/MigrationError.js?v=16.0');
    const t = createRunner('MigrationService');
    console.log('%c[MigrationService]', 'color: #60a5fa; font-weight: bold');

    // Blueprint v3 tidak perlu migrasi
    const v3bp = { schemaVersion: '3.0.0', type: 'decision' };
    const result = await migrate(v3bp, '3.0.0');
    t.assert(result === v3bp || result.schemaVersion === '3.0.0', 'v3→v3: tidak ada perubahan');

    return t.summary();
}

// ─── Suite 7: Content API ─────────────────────────────────────────────────────

async function testContentAPI() {
    const { content } = await import('../content/index.js?v=16.0');
    const t = createRunner('Content API');
    console.log('%c[Content API]', 'color: #60a5fa; font-weight: bold');

    const cats = content.listCategories();
    t.assert(cats.includes('amanah'),   'listCategories: amanah ada');
    t.assert(cats.includes('jujur'),    'listCategories: jujur ada');
    t.assert(cats.includes('disiplin'), 'listCategories: disiplin ada');
    t.assert(cats.includes('syukur'),   'listCategories: syukur ada');
    t.assert(cats.includes('ikhlas'),   'listCategories: ikhlas ada');

    const cat = content.getCategory('amanah');
    t.assert(cat !== null,                     'getCategory: amanah ditemukan');
    t.assert(Array.isArray(cat.actors),        'getCategory: actors adalah array');
    t.assert(cat.actors.length > 0,            'getCategory: actors tidak kosong');
    t.assert(Array.isArray(cat.quiz),          'getCategory: quiz adalah array');
    t.assert(cat.quiz.length > 0,              'getCategory: quiz tidak kosong');

    t.assert(content.getCategory('unknown') === null, 'getCategory: null untuk kategori tidak ada');

    const actor = content.randomActor('amanah');
    t.assert(typeof actor === 'string' && actor.length > 0, 'randomActor: mengembalikan string');

    const verse = content.randomVerse('amanah');
    t.assert(verse !== null,               'randomVerse: tidak null untuk kategori yang ada');
    t.assert(typeof verse.surah === 'string', 'randomVerse: punya field surah');
    t.assert(typeof verse.text  === 'string', 'randomVerse: punya field text');

    t.assert(content.randomActor('unknown') === null, 'randomActor: null untuk kategori tidak ada');

    return t.summary();
}

// ─── Suite 8: Plugin Chain (immutability) ────────────────────────────────────

async function testPluginChain() {
    const trimPlugin     = (await import('../plugins/trim-plugin.js?v=16.0')).default;
    const normTextPlugin = (await import('../plugins/normalize-text-plugin.js?v=16.0')).default;
    const normRefsPlugin = (await import('../plugins/normalize-refs-plugin.js?v=16.0')).default;
    const t = createRunner('Plugin Chain');
    console.log('%c[Plugin Chain]', 'color: #60a5fa; font-weight: bold');

    const original = {
        id: 'f1', type: 'decision',
        blueprint: {
            actor:       '  ahmad   ',
            environment: '  kantor pusat  ',
            lesson:      '  kejujuran penting.  ',
            verse:       { surah: 'An-Nisa', ayat: 58, text: '  Sesungguhnya Allah...  ' },
        },
        metadata: {},
    };

    // Trim plugin
    const trimmed = trimPlugin(original);
    t.assert(trimmed !== original,                     'trim: mengembalikan object baru (immutable)');
    t.assertEqual(trimmed.blueprint.actor, 'ahmad',   'trim: actor di-trim');
    t.assertEqual(original.blueprint.actor, '  ahmad   ', 'trim: original tidak berubah (immutable)');

    // Normalize text plugin
    const normalized = normTextPlugin(trimmed);
    t.assert(normalized !== trimmed,                    'normText: mengembalikan object baru');
    t.assertEqual(normalized.blueprint.actor, 'Ahmad', 'normText: huruf pertama kapital');

    // Normalize refs plugin — verse incomplete (no text) → null
    const noTextAsset = {
        ...normalized,
        blueprint: {
            ...normalized.blueprint,
            verse: { surah: '', ayat: 0, text: '' },
        },
    };
    const normedRefs = normRefsPlugin(noTextAsset);
    t.assert(normedRefs.blueprint.verse === null, 'normRefs: verse kosong → null');

    // Normalize refs plugin — verse complete
    const withVerse = {
        ...normalized,
        blueprint: {
            ...normalized.blueprint,
            verse: { surah: 'An-Nisa', ayat: 58, text: 'Sesungguhnya Allah...' },
        },
    };
    const normedFull = normRefsPlugin(withVerse);
    t.assert(normedFull.blueprint.verse !== null,          'normRefs: verse lengkap dipertahankan');
    t.assertEqual(normedFull.blueprint.verse.ayat, 58,    'normRefs: ayat tetap number');

    return t.summary();
}

// ─── Suite 9: EventBus ────────────────────────────────────────────────────────

async function testEventBus() {
    const { createEventBus } = await import('../core/event-bus.js?v=16.0');
    const t = createRunner('EventBus');
    console.log('%c[EventBus]', 'color: #60a5fa; font-weight: bold');

    const bus = createEventBus();
    let received = null;

    const handler = (payload) => { received = payload; };
    bus.on('TEST_EVENT', handler);
    bus.emit('TEST_EVENT', { value: 42 });
    t.assertEqual(received, { value: 42 }, 'on+emit: handler dipanggil dengan payload');

    bus.off('TEST_EVENT', handler);
    received = null;
    bus.emit('TEST_EVENT', { value: 99 });
    t.assert(received === null, 'off: handler tidak dipanggil setelah off');

    // Error di handler tidak membunuh event lain
    let secondCalled = false;
    bus.on('MULTI', () => { throw new Error('handler error'); });
    bus.on('MULTI', () => { secondCalled = true; });
    bus.emit('MULTI');
    t.assert(secondCalled, 'error isolation: handler ke-2 tetap dipanggil walau handler ke-1 error');

    return t.summary();
}

// ─── Suite 10: Formatter ─────────────────────────────────────────────────────

async function testFormatters() {
    const decisionFormatter = await import('../formatter/decision.js?v=16.0');
    const quizFormatter     = await import('../formatter/quiz.js?v=16.0');
    const memoryFormatter   = await import('../formatter/memory.js?v=16.0');
    const flowFormatter     = await import('../formatter/flow.js?v=16.0');
    const t = createRunner('Formatters');
    console.log('%c[Formatters]', 'color: #60a5fa; font-weight: bold');

    // Decision
    const decBp = {
        schemaVersion: '3.0.0', type: 'decision', fatwaId: 'f1', category: 'amanah',
        seed: 'abc', locale: 'id', actor: 'Ahmad', environment: 'Kantor',
        conflict: { description: 'Dilema integritas', pressure: false, risk: false },
        choices: [{ id: 'A', label: 'Pilihan Amanah', text: 'Laporkan.', outcome: 'positive' }],
        lesson: 'Kejujuran penting.', verse: null, coachTip: null,
    };
    const decVm = decisionFormatter.format(decBp);
    t.assert(typeof decVm.title === 'string' && decVm.title.length > 0, 'decision formatter: title ada');
    t.assert(typeof decVm.story === 'string' && decVm.story.length > 0, 'decision formatter: story ada');
    t.assert(Array.isArray(decVm.choices),                              'decision formatter: choices array');
    t.assert('_meta' in decVm,                                          'decision formatter: _meta ada');
    t.assert(!decVm.title.includes('<'),                                'decision formatter: tidak ada HTML');

    // Quiz
    const quizBp = {
        schemaVersion: '3.0.0', type: 'quiz', fatwaId: 'f2', category: 'jujur', seed: 'def', locale: 'id',
        questions: [{ question: 'Apa itu jujur?', options: ['A', 'B', 'C', 'D'], answer: 0 }],
        passingScore: 60,
    };
    const quizVm = quizFormatter.format(quizBp);
    t.assert(typeof quizVm.title === 'string',         'quiz formatter: title ada');
    t.assertEqual(quizVm.total, 1,                     'quiz formatter: total soal benar');
    t.assertEqual(quizVm.passingScore, 60,             'quiz formatter: passingScore dipertahankan');
    t.assertEqual(quizVm.questions[0].index, 1,        'quiz formatter: index dimulai dari 1');

    // Memory
    const memBp = {
        schemaVersion: '3.0.0', type: 'memory', fatwaId: 'f3', category: 'amanah', seed: 'ghi', locale: 'id',
        pairs: [{ id: 1, problem: 'Masalah', solution: 'Solusi' }],
    };
    const memVm = memoryFormatter.format(memBp);
    t.assert(typeof memVm.title === 'string', 'memory formatter: title ada');
    t.assertEqual(memVm.total, 1,             'memory formatter: total pasangan benar');

    // Flow
    const flowBp = {
        schemaVersion: '3.0.0', type: 'flow', fatwaId: 'f4', category: 'disiplin', seed: 'jkl', locale: 'id',
        actor: 'Budi', metaphor: 'Gelas bocor', goodActions: ['Tambal gelas.'], badActions: ['Terus isi.'],
        reflection: 'Bijak menangani akar masalah.', verse: null, coachTip: null,
    };
    const flowVm = flowFormatter.format(flowBp);
    t.assert(typeof flowVm.title === 'string',        'flow formatter: title ada');
    t.assert(Array.isArray(flowVm.goodActions),       'flow formatter: goodActions array');
    t.assert('ttsText' in flowVm,                     'flow formatter: ttsText ada');

    return t.summary();
}

// ─── Runner Utama ─────────────────────────────────────────────────────────────

export async function runAll() {
    console.log('%c══════════════════════════════════════════════', 'color: #60a5fa');
    console.log('%c  Mentari Hati — Game Architecture Test Suite ', 'color: #f9fafb; font-weight: bold; background: #1e3a5f; padding: 4px 8px;');
    console.log('%c══════════════════════════════════════════════', 'color: #60a5fa');

    const suites = [
        testMigrationV1toV2,
        testMigrationV2toV3,
        testValidator,
        testCacheService,
        testEngineRegistry,
        testMigrationService,
        testContentAPI,
        testPluginChain,
        testEventBus,
        testFormatters,
    ];

    let totalPassed = 0;
    let totalFailed = 0;

    for (const suite of suites) {
        try {
            const { passed, failed } = await suite();
            totalPassed += passed;
            totalFailed += failed;
        } catch (err) {
            console.error(`Suite error: ${err.message}`);
            totalFailed++;
        }
        console.log('');
    }

    console.log('%c══════════════════════════════════════════════', 'color: #60a5fa');
    const allColor = totalFailed === 0 ? '#34d399' : '#ef4444';
    const allIcon  = totalFailed === 0 ? '✅' : '❌';
    console.log(
        `%c${allIcon} TOTAL: ${totalPassed} passed, ${totalFailed} failed`,
        `color: ${allColor}; font-weight: bold; font-size: 1.1em;`
    );
    console.log('%c══════════════════════════════════════════════', 'color: #60a5fa');

    return { totalPassed, totalFailed };
}

// Expose ke window untuk penggunaan dari console
if (typeof window !== 'undefined') {
    window.runGameTests = runAll;
    console.log('%c[GameTests] Siap. Jalankan: window.runGameTests()', 'color: #60a5fa');
}

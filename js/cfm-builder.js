/**
 * ============================================
 * CFM Builder — AI Assisted Facilitation
 * ============================================
 * Membantu admin menyusun alur fasilitasi CFM
 * (Coffee Morning Facilitation) secara bertahap
 * menggunakan AI sebagai co-facilitator.
 *
 * Sprint 1 features:
 * - Context setup: tujuan, peserta, durasi, kedalaman
 * - Wizard per-section (5 section inti)
 * - View Mode + Edit toggle
 * - Quality Score
 * - Facilitator Mode fullscreen
 * - Firestore: cfm_v1/{fatwaId}
 * ============================================
 */

import { GEMINI_API_ENDPOINT, GEMINI_MODEL, GROQ_API_ENDPOINT, GROQ_MODEL, db } from './firebase-config.js?v=16.0';
import { doc, getDoc, setDoc, Timestamp } from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js';
import { getCurrentUser } from './auth.js?v=16.0';
import { store } from './store.js?v=16.0';

// ============ CONSTANTS ============
const CFM_COLLECTION = 'cfm_v1';

const CFM_SECTIONS = [
    { key: 'objective', label: 'Tujuan', icon: '🎯', desc: 'Kesadaran utama yang ingin dicapai peserta', type: 'text', promptRole: 'Susun Tujuan CFM secara ULTRA-RINGKAS (maksimal 2 kalimat pendek, maksimal 50 kata). DILARANG menulis paragraf panjang. WAJIB gunakan kata "peserta" atau "jamaah" (DILARANG KERAS menyapa dengan Abang/Kakak/Anda di bagian Tujuan ini).' },
    { key: 'openingQuestions', label: 'Pembuka', icon: '🌱', desc: 'Membangun pengalaman bersama peserta', type: 'questions', promptRole: 'Buat 2-3 pertanyaan pembuka yang sangat konkret, santai, dan berasal dari pengalaman nyata sehari-hari. Mulai dari fenomena umum yang sering dialami orang.' },
    { key: 'explorationQuestions', label: 'Eksplorasi', icon: '🔍', desc: 'Menggali konflik berpikir & analogi konkret', type: 'questions', promptRole: 'Buat 3-4 pertanyaan eksplorasi yang memunculkan KONFLIK BERPIKIR dan memanfaatkan ANALOGI / CONTOH KONKRET yang ada di dalam materi (misal contoh kecoak, dot anak kecil, uang monopoli, rokok, marah, dll). Gali sampai peserta menyadari sendiri akar masalahnya.' },
    { key: 'reflectionQuestions', label: 'Refleksi', icon: '💭', desc: 'Menghubungkan dengan diri sendiri', type: 'questions', promptRole: 'Buat 2-3 pertanyaan refleksi personal pendek yang membawa peserta melihat ke dalam diri mereka sendiri secara jujur dan mendalam.' },
    { key: 'actionPlan', label: 'Aksi', icon: '⚡', desc: 'Pesan penutup & komitmen peserta', type: 'text', promptRole: 'Susun kesimpulan ULTRA-RINGKAS (1-2 kalimat pendek, maksimal 25 kata) berupa pesan penutup yang mengikat pemahaman peserta. Gunakan kata "peserta" atau "jamaah".' }
];

const CFM_PURPOSES = [
    { value: 'understanding', label: '📚 Memahami Materi' },
    { value: 'muhasabah', label: '🪞 Muhasabah' },
    { value: 'conflict', label: '🤝 Menyelesaikan Konflik' },
    { value: 'amal', label: '🌿 Persiapan Amal' },
    { value: 'strengthening', label: '💪 Penguatan Pengurus' }
];

const CFM_PARTICIPANTS = [
    { value: 'new', label: 'Anggota Baru' },
    { value: 'pengurus', label: 'Pengurus' },
    { value: 'remaja', label: 'Remaja' },
    { value: 'ortu', label: 'Orang Tua' },
    { value: 'campuran', label: 'Campuran' }
];

const CFM_DURATIONS = [
    { value: 15, label: '15 mnt' },
    { value: 30, label: '30 mnt' },
    { value: 60, label: '60 mnt' },
    { value: 90, label: '90 mnt' }
];

const CFM_DEPTHS = [
    { value: 'ringan', label: '☀️ Ringan' },
    { value: 'sedang', label: '🌤 Sedang' },
    { value: 'mendalam', label: '🌊 Mendalam' }
];

const CFM_GENDERS = [
    { value: 'abang', label: '👨 Abang (Pria)' },
    { value: 'kakak', label: '👩 Kakak (Wanita)' },
    { value: 'bapak_ibu', label: '🧕👨‍💼 Bapak / Ibu' },
    { value: 'sahabat', label: '🤝 Sahabat / Rekan' }
];

// ============ STATE ============
let _container = null;
let _fatwa = null;
let _allFatwas = [];
let _cfmData = null;
let _cfmContext = null;
let _activeSection = 0;
let _editingSection = null;

// ============ PUBLIC API ============

/**
 * Entry point dipanggil dari materi-renderer.js
 * @param {HTMLElement} container
 * @param {Object} fatwa
 * @param {Array} allFatwas
 */
export async function initCfmBuilder(container, fatwa, allFatwas = []) {
    _container = container;
    _fatwa = fatwa;
    _allFatwas = allFatwas.length ? allFatwas : store.getFatwas();
    _container.style.padding = '0';
    _renderLoading('Memuat data CFM...');
    try {
        _cfmData = await _loadCfmData(fatwa.id);
    } catch (e) {
        console.warn('[CFM] Gagal memuat:', e);
        _cfmData = null;
    }
    if (_cfmData && _cfmData.context) {
        _cfmContext = _cfmData.context;
        _renderWizard();
    } else {
        _renderContextSetup();
    }
}

// ============ FIRESTORE ============

async function _loadCfmData(fatwaId) {
    let localData = null;
    try {
        const localStr = localStorage.getItem(`cfm_draft_${fatwaId}`);
        if (localStr) {
            localData = JSON.parse(localStr);
        }
    } catch (e) {}

    if (localData && localData.context) {
        // Background sync with Firestore if online
        if (db && navigator.onLine) {
            getDoc(doc(db, CFM_COLLECTION, String(fatwaId))).then(snap => {
                if (snap.exists()) {
                    const cloudData = snap.data();
                    localStorage.setItem(`cfm_draft_${fatwaId}`, JSON.stringify(cloudData));
                }
            }).catch(() => {});
        }
        return localData;
    }

    if (!db) return null;
    try {
        const ref = doc(db, CFM_COLLECTION, String(fatwaId));
        const snap = await getDoc(ref);
        if (snap.exists()) {
            const cloudData = snap.data();
            try { localStorage.setItem(`cfm_draft_${fatwaId}`, JSON.stringify(cloudData)); } catch(e) {}
            return cloudData;
        }
    } catch (e) {
        console.warn('[CFM] Gagal memuat dari Firestore:', e);
    }
    return null;
}

async function _saveCfmData() {
    if (!_fatwa || !_cfmData) return;

    // 1. Instantly save to LocalStorage
    try {
        localStorage.setItem(`cfm_draft_${_fatwa.id}`, JSON.stringify(_cfmData));
    } catch (e) {}

    // 2. Persist to Firestore
    if (!db) return;
    try {
        const user = getCurrentUser();
        const ref = doc(db, CFM_COLLECTION, String(_fatwa.id));
        const payload = {
            ..._cfmData,
            fatwaId: String(_fatwa.id),
            updatedAt: Timestamp.now(),
            updatedBy: user?.email || 'admin'
        };
        if (!_cfmData.createdAt) {
            payload.createdAt = Timestamp.now();
            payload.createdBy = user?.email || 'admin';
        }
        await setDoc(ref, payload, { merge: true });
        console.log('[CFM] Saved draft to LocalStorage & Firestore');
    } catch (e) {
        console.warn('[CFM] Gagal menyimpan ke Firestore:', e);
    }
}

// ============ RELATED FATWAS ============

function _findRelatedFatwas(limit = 3) {
    if (!_fatwa || !_allFatwas.length) return [];
    return _allFatwas
        .filter(f => String(f.id) !== String(_fatwa.id) && f.category === _fatwa.category && f.fatwa)
        .slice(0, limit);
}

// ============ AI PROMPT ============

function _buildPrompt(sectionKey, sectionMeta) {
    const ctx = _cfmContext;
    const related = _findRelatedFatwas(3);
    const materiText = (_fatwa.fatwa || '').substring(0, 3000);
    const relatedText = related.map((f, i) => {
        const title = f.fatwa ? f.fatwa.trim().split('\n')[0].replace(/[*_~#`]/g, '').trim() : `Materi ${f.id}`;
        const snippet = (f.fatwa || '').substring(0, 400);
        return `\n--- Materi Terkait ${i + 1}: ${title} ---\n${snippet}...`;
    }).join('\n');
    const participantLabel = CFM_PARTICIPANTS.find(p => p.value === ctx.participants)?.label || ctx.participants;
    const purposeLabel = CFM_PURPOSES.find(p => p.value === ctx.purpose)?.label || ctx.purpose;
    const genderLabel = CFM_GENDERS.find(g => g.value === ctx.gender)?.label || ctx.gender;
    const questionsCount = ctx.duration <= 15 ? 2 : ctx.duration <= 30 ? 3 : 4;
    const objectiveText = _cfmData?.sections?.objective?.content ? `\nTujuan CFM (sudah disetujui): ${_cfmData.sections.objective.content}` : '';
    const fatwaTitle = _fatwa.fatwa ? _fatwa.fatwa.trim().split('\n')[0].replace(/[*_~#`]/g, '').trim() : `Materi ${_fatwa.id}`;

    const genderDirectRules = {
        'abang': '1. WAJIB gunakan kata "Abang" atau "Bang". DILARANG KERAS menggunakan kata "kamu", "anda", atau akhiran "-mu" (misal: "perasaanmu", "pikiranmu"). Ganti dengan "perasaan Abang", "pikiran Abang".\n2. DILARANG menempelkan "Abang, " di awal setiap kalimat secara robotik. Kata "Abang" harus mengalir ALAMI di dalam kalimat (Contoh BAGUS: "Pernahkah Abang merasa...", "Apa yang biasa Abang lakukan...").',
        'kakak': '1. WAJIB gunakan kata "Kakak" atau "Kak". DILARANG KERAS menggunakan kata "kamu", "anda", atau akhiran "-mu" (misal: "perasaanmu", "pikiranmu"). Ganti dengan "perasaan Kakak", "pikiran Kakak".\n2. DILARANG menempelkan "Kakak, " di awal setiap kalimat secara robotik. Kata "Kakak" harus mengalir ALAMI di dalam kalimat (Contoh BAGUS: "Pernahkah Kakak merasa...", "Apa yang biasa Kakak lakukan...").',
        'bapak_ibu': '1. WAJIB gunakan kata "Bapak/Ibu" atau "Pak/Bu". DILARANG KERAS menggunakan kata "kamu", "anda", atau akhiran "-mu".\n2. DILARANG menempelkan sapaan di awal kalimat secara robotik. Sapaan harus mengalir ALAMI di dalam kalimat.',
        'sahabat': '1. WAJIB gunakan kata "Sahabat" atau "Rekan-rekan". DILARANG KERAS menggunakan kata "kamu", "anda", atau akhiran "-mu".\n2. DILARANG menempelkan sapaan di awal kalimat secara robotik. Sapaan harus mengalir ALAMI di dalam kalimat.'
    };

    const isQuestionSection = sectionMeta.type === 'questions';
    const languageRule = isQuestionSection
        ? `- ${genderDirectRules[ctx.gender] || 'DILARANG KERAS menggunakan kata "kamu" atau "Anda". Gunakan sapaan dialog yang sesuai.'}\n- Bahasa pertanyaan dialog harus hangat, santai, akrab, seperti sahabat dekat yang bertukar pikiran.`
        : `- Bagian ini adalah PANDUAN FASILITATOR (deskripsi tujuan/aksi, bukan dialog langsung ke peserta).\n- WAJIB gunakan kata "peserta" atau "jamaah" (misal: "Peserta diharapkan dapat..."). DILARANG KERAS menggunakan sapaan langsung seperti Abang/Kakak/Anda/Kamu di bagian ini.`;

    const systemPrompt = `Kamu adalah Co-Facilitator CFM (Coffee Morning Facilitation) tingkat Master.

KAIDAH UTAMA CFM:
1. DILARANG KERAS membuat pertanyaan akademis, teoretis, atau seperti soal ujian sekolah (HINDARI kata seperti "konteks kepribadian", "menganalisis dampak", "strategi perubahan perilaku").
2. Buka diskusi dari PENGALAMAN SEHARI-HARI yang sangat konkret dan dekat dengan peserta.
3. Gunakan ANALOGI, METAFORA, CONTOH JELAS & ELEMEN CERITA yang ada di dalam teks materi (misalnya: kecoak goreng, dot anak kecil, uang monopoli, rokok, marah, dll).
4. Fasilitator BUKAN GURU yang ceramah. Fasilitator melempar pertanyaan pendek yang menggiring peserta menyadari sendiri intinya.
5. Pertanyaan harus pendek, lugas, dan seperti dialog santai (bukan kalimat majemuk bertingkat).

ATURAN BAHASA SANGAT KETAT:
${languageRule}

KONTEKS SESSION:
- Tujuan Sesi: ${purposeLabel}
- Peserta: ${participantLabel}
- Panggilan Dialog: ${genderLabel}
- Durasi: ${ctx.duration} menit
- Kedalaman: ${ctx.depth}
- Target Jumlah Pertanyaan: ${questionsCount}

INSTRUKSI SECTION:
${sectionMeta.promptRole}

OUTPUT WAJIB: JSON valid saja, tanpa teks atau penjelasan di luar JSON.`;

    let userPrompt = `Materi Utama:\n--- ${fatwaTitle} ---\n${materiText}`;
    if (relatedText) userPrompt += relatedText;
    if (objectiveText) userPrompt += objectiveText;
    userPrompt += `\n\nGenerate section "${sectionMeta.label}" dalam format JSON:`;

    if (sectionMeta.type === 'text') {
        userPrompt += `\n{"content":"Teks ${sectionMeta.label} CFM (2-3 kalimat natural dan jelas)..."}`;
    } else {
        userPrompt += `
{
  "questions": [
    {
      "text": "Pertanyaan fasilitator (singkat, bernas, konkret, manfaatkan analogi dari materi jika ada)...",
      "purpose": "Langkah alur (misal: Membangun konflik berpikir / Memunculkan analogi)",
      "expectedInsight": "Perkiraan jawaban/respon peserta (misal: 'Peserta menjawab: marah, merokok, gosip...') & insight utama",
      "followUp": "Pertanyaan lanjutan fasilitator jika peserta menjawab atau diam (misal: 'Kenapa menurut Abang kebiasaan itu sulit dihentikan?')",
      "type": "${sectionKey.includes('opening') ? 'opening' : sectionKey.includes('explore') ? 'exploration' : 'reflection'}",
      "difficulty": "easy | medium | deep",
      "estimatedMinutes": 3
    }
  ]
}

Hasilkan ${questionsCount} pertanyaan yang mengikuti kaidah murni CFM di atas.`;
    }
    return { systemPrompt, userPrompt };
}

// ============ POST-PROCESSING SANITIZER ============

function _sanitizeQuestionText(text, gender) {
    if (!text) return '';
    const honorificMap = {
        'abang': 'Abang',
        'kakak': 'Kakak',
        'bapak_ibu': 'Bapak/Ibu',
        'sahabat': 'Sahabat'
    };
    const honorific = honorificMap[gender] || 'Abang';

    let s = text.trim();

    // 1. Remove robotic leading honorific like "Abang, " or "Kakak, " at sentence start
    s = s.replace(new RegExp(`^(${honorific}|Bang|Kak|Pak|Bu|Sahabat),\\s*`, 'i'), '');
    if (s.length > 0) {
        s = s.charAt(0).toUpperCase() + s.slice(1);
    }

    // 2. Replace standalone pronouns "kamu", "anda", "engkau" with honorific
    s = s.replace(/\b(kamu|anda|engkau)\b/gi, honorific);

    // 3. Replace possessive suffix -mu (e.g. perasaanmu -> perasaan Abang, pikiranmu -> pikiran Abang)
    s = s.replace(/(\w+)(mu)\b/gi, (match, prefix, suffix) => {
        const lowerPrefix = prefix.toLowerCase();
        if (['kamu', 'tamu', 'ilmu', 'bertemu', 'temu'].includes(lowerPrefix)) return match;
        return `${prefix} ${honorific}`;
    });

    return s;
}

// ============ AI CALL ============

async function _callGeminiApi(systemPrompt, userPrompt) {
    const payload = {
        model: GEMINI_MODEL,
        system_instruction: {
            parts: [{ text: systemPrompt }]
        },
        contents: [
            {
                role: 'user',
                parts: [{ text: userPrompt }]
            }
        ],
        generationConfig: {
            response_mime_type: 'application/json',
            temperature: 0.7,
            maxOutputTokens: 4096
        }
    };

    const res = await fetch(GEMINI_API_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `Gemini HTTP ${res.status}`);
    }

    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) throw new Error('Gemini API tidak menghasilkan output.');
    return raw;
}

async function _callGroqApi(systemPrompt, userPrompt) {
    const response = await fetch(GROQ_API_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: GROQ_MODEL,
            messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
            temperature: 0.7,
            max_tokens: 1500,
            response_format: { type: 'json_object' }
        })
    });
    if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err?.error?.message || `Groq HTTP ${response.status}`);
    }
    const result = await response.json();
    const raw = result?.choices?.[0]?.message?.content;
    if (!raw) throw new Error('Groq API tidak menghasilkan output.');
    return raw;
}

async function _generateSection(sectionKey) {
    const sectionMeta = CFM_SECTIONS.find(s => s.key === sectionKey);
    if (!sectionMeta) throw new Error('Section tidak dikenal: ' + sectionKey);
    const { systemPrompt, userPrompt } = _buildPrompt(sectionKey, sectionMeta);

    let raw = null;
    let engineUsed = 'Gemini 1.5 Flash';

    // 1. Primary: Try Gemini API
    try {
        console.log('[CFM AI] Generating section via Gemini 1.5 Flash (Default)...');
        raw = await _callGeminiApi(systemPrompt, userPrompt);
    } catch (geminiErr) {
        console.warn('[CFM AI] Gemini API failed/limit, auto-falling back to Groq:', geminiErr);
        engineUsed = 'Groq Llama-3.3-70b';
        // 2. Fallback: Try Groq API
        raw = await _callGroqApi(systemPrompt, userPrompt);
    }

    // Clean and parse JSON safely with auto-repair fallback
    const parsed = _safeParseJson(raw);

    // Sanitize questions if question section
    if (parsed.questions && Array.isArray(parsed.questions)) {
        parsed.questions = parsed.questions.map(q => ({
            ...q,
            text: _sanitizeQuestionText(q.text, _cfmContext?.gender),
            followUp: _sanitizeQuestionText(q.followUp, _cfmContext?.gender)
        }));
    }

    parsed._engine = engineUsed;
    return parsed;
}

// ============ SAFE JSON PARSER WITH AUTO-REPAIR ============

function _safeParseJson(raw) {
    if (!raw) throw new Error('AI tidak menghasilkan output.');
    let clean = raw.trim();
    if (clean.startsWith('```')) {
        clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    }

    try {
        return JSON.parse(clean);
    } catch (e1) {
        console.warn('[CFM AI] Direct JSON.parse failed, attempting auto-repair...', e1);
        let repaired = clean.replace(/[\r\n]+/g, " ");
        try {
            return JSON.parse(repaired);
        } catch (e2) {
            // If question section JSON was truncated, extract valid individual question objects
            const questionMatches = repaired.match(/\{[^{}]*"text"\s*:\s*"[^"]*"[^{}]*\}/g);
            if (questionMatches && questionMatches.length > 0) {
                const validQuestions = [];
                for (const qStr of questionMatches) {
                    try { validQuestions.push(JSON.parse(qStr)); } catch(qErr) {}
                }
                if (validQuestions.length > 0) {
                    return { questions: validQuestions };
                }
            }
            if (repaired.includes('"content"')) {
                const contentMatch = repaired.match(/"content"\s*:\s*"([^"]+)"/);
                if (contentMatch) return { content: contentMatch[1] };
            }
            throw new Error('Hasil AI terpotong atau format JSON kurang sempurna. Silakan klik "Coba Lagi".');
        }
    }
}

// ============ QUALITY SCORE ============

function _calcQuality() {
    const sections = _cfmData?.sections || {};
    const notes = [];
    let score = 0;
    if (CFM_SECTIONS.every(s => sections[s.key]?.status === 'approved')) { score += 20; notes.push({ text: 'Semua section sudah disetujui', type: 'pass' }); }
    if (sections.objective?.content) { score += 15; notes.push({ text: 'Tujuan CFM tertulis jelas', type: 'pass' }); }
    if ((sections.openingQuestions?.questions || []).length >= 2) { score += 15; notes.push({ text: 'Pertanyaan pembuka memadai', type: 'pass' }); }
    const allQs = [
        ...(sections.openingQuestions?.questions || []),
        ...(sections.explorationQuestions?.questions || []),
        ...(sections.reflectionQuestions?.questions || [])
    ];
    const hasFollowUp = allQs.length > 0 && allQs.every(q => q.followUp && q.followUp.length > 5);
    if (hasFollowUp) { score += 15; notes.push({ text: 'Setiap pertanyaan memiliki follow-up', type: 'pass' }); }
    else if (allQs.length > 0) { notes.push({ text: 'Beberapa pertanyaan belum punya follow-up', type: 'warn' }); }
    if ((sections.reflectionQuestions?.questions || []).length >= 1) { score += 15; notes.push({ text: 'Ada pertanyaan refleksi personal', type: 'pass' }); }
    else { notes.push({ text: 'Pertanyaan refleksi belum diisi', type: 'warn' }); }
    if (sections.actionPlan?.content) { score += 10; notes.push({ text: 'Action plan konkret tersedia', type: 'pass' }); }
    const longQs = allQs.filter(q => q.text && q.text.split(' ').length > 20);
    if (longQs.length > 0) { score -= 5; notes.push({ text: `${longQs.length} pertanyaan terlalu panjang (>20 kata)`, type: 'warn' }); }
    else if (allQs.length > 0) { score += 10; notes.push({ text: 'Semua pertanyaan ringkas dan jelas', type: 'pass' }); }
    return { score: Math.max(0, Math.min(100, score)), notes };
}

// ============ COLLECT ALL QUESTIONS ============

function _getAllQuestions() {
    const sections = _cfmData?.sections || {};
    const all = [];
    if (sections.objective?.content) all.push({ section: 'Tujuan CFM', text: sections.objective.content, purpose: 'Pengantar fasilitator', isObjective: true });
    for (const s of CFM_SECTIONS) {
        if (s.type !== 'questions') continue;
        (sections[s.key]?.questions || []).forEach(q => all.push({ section: s.label, ...q }));
    }
    if (sections.actionPlan?.content) all.push({ section: 'Rencana Aksi', text: sections.actionPlan.content, purpose: 'Closing — peserta menyusun komitmen', isActionPlan: true });
    return all;
}

// ============ RENDER: LOADING ============

function _renderLoading(msg = 'Memuat...') {
    _container.innerHTML = `<div class="cfm-loading"><div class="cfm-loading-spinner"></div><div class="cfm-loading-text">${msg}</div></div>`;
}

// ============ RENDER: CONTEXT SETUP ============

function _renderContextSetup() {
    const materiFatwaTitle = _fatwa?.fatwa
        ? _fatwa.fatwa.trim().split('\n')[0].replace(/[*_~#`]/g, '').trim().substring(0, 60)
        : `Materi #${_fatwa?.id}`;

    _container.innerHTML = `
<div class="cfm-context-form">
    <div class="cfm-context-title">☕ Susun Alur CFM</div>
    <div class="cfm-context-subtitle">
        Sebelum AI mulai bekerja, bantu kami memahami konteks CFM ini agar hasilnya sesuai kebutuhan lapangan.<br><br>
        <span style="color:var(--emerald-400);font-weight:700;">📖 ${_escapeHtml(materiFatwaTitle)}</span>
    </div>
    <div class="cfm-context-group">
        <span class="cfm-context-label">① Apa tujuan CFM hari ini?</span>
        <div class="cfm-chip-group">
            ${CFM_PURPOSES.map(p => `<div class="cfm-chip" data-group="purpose" data-value="${p.value}">${p.label}</div>`).join('')}
        </div>
    </div>
    <div class="cfm-context-group">
        <span class="cfm-context-label">② Profil peserta</span>
        <div class="cfm-chip-group">
            ${CFM_PARTICIPANTS.map(p => `<div class="cfm-chip" data-group="participants" data-value="${p.value}">${p.label}</div>`).join('')}
        </div>
    </div>
    <div class="cfm-context-group">
        <span class="cfm-context-label">③ Durasi sesi</span>
        <div class="cfm-chip-group">
            ${CFM_DURATIONS.map(d => `<div class="cfm-chip duration" data-group="duration" data-value="${d.value}">${d.label}</div>`).join('')}
        </div>
    </div>
    <div class="cfm-context-group">
        <span class="cfm-context-label">④ Kedalaman diskusi</span>
        <div class="cfm-chip-group">
            ${CFM_DEPTHS.map(d => `<div class="cfm-chip" data-group="depth" data-value="${d.value}">${d.label}</div>`).join('')}
        </div>
    </div>
    <div class="cfm-context-group">
        <span class="cfm-context-label">⑤ Panggilan Peserta</span>
        <div class="cfm-chip-group">
            ${CFM_GENDERS.map(g => `<div class="cfm-chip" data-group="gender" data-value="${g.value}">${g.label}</div>`).join('')}
        </div>
    </div>
    <div class="cfm-context-divider"></div>
    <button class="cfm-start-btn" id="cfmStartBtn" disabled><span>✨</span> Susun Draft CFM</button>
    <div style="font-size:0.75rem;color:var(--text-muted);margin-top:10px;text-align:center;">AI akan bekerja bertahap — section per section</div>
</div>`;

    const context = { purpose: null, participants: null, duration: null, depth: null, gender: null };
    _container.querySelectorAll('.cfm-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const group = chip.dataset.group;
            _container.querySelectorAll(`.cfm-chip[data-group="${group}"]`).forEach(c => c.classList.remove('selected'));
            chip.classList.add('selected');
            context[group] = group === 'duration' ? parseInt(chip.dataset.value) : chip.dataset.value;
            const btn = _container.querySelector('#cfmStartBtn');
            if (context.purpose && context.participants && context.duration && context.depth && context.gender) btn.disabled = false;
        });
    });
    _container.querySelector('#cfmStartBtn').addEventListener('click', () => {
        _cfmContext = { ...context };
        _cfmData = { fatwaId: String(_fatwa.id), context: _cfmContext, sections: {}, createdAt: null, qualityScore: null };
        _activeSection = 0;
        _renderWizard();
        _saveCfmData();
    });
}

// ============ RENDER: WIZARD ============

function _renderWizard() {
    const sections = _cfmData?.sections || {};
    const allApproved = CFM_SECTIONS.every(s => sections[s.key]?.status === 'approved');

    const sidebarItems = CFM_SECTIONS.map((s, i) => {
        const secData = sections[s.key];
        let stateClass = '';
        let iconContent = i + 1;
        if (secData?.status === 'approved') { stateClass = 'cfm-step--approved'; iconContent = '✓'; }
        else if (secData?.status === 'draft') { stateClass = 'cfm-step--draft'; iconContent = '~'; }
        else if (i > _activeSection && !secData) stateClass = 'cfm-step--disabled';
        if (i === _activeSection) stateClass = 'cfm-step--active';
        return `<div class="cfm-step ${stateClass}" data-step-index="${i}" id="cfmStep${i}"><div class="cfm-step-icon">${iconContent}</div><span>${s.icon} ${s.label}</span></div>`;
    }).join('');

    const qualityHtml = allApproved ? _renderQualityHtml() : '';
    const facilitatorBtn = allApproved ? `
        <div style="margin-top:12px;">
            <button class="btn btn-primary" id="cfmFacilitatorBtn" style="width:100%;background:linear-gradient(135deg,var(--emerald-600),var(--emerald-500));font-weight:800;font-size:0.95rem;padding:12px 20px;">
                ▶ Mulai Mode Fasilitator
            </button>
        </div>
    ` : '';

    _container.innerHTML = `
<div style="padding:16px 20px 12px;border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
    <div>
        <div style="font-size:0.68rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.8px;margin-bottom:4px;">☕ CFM Builder</div>
        <div style="font-size:0.82rem;display:flex;gap:6px;flex-wrap:wrap;">
            ${_cfmContext ? `
                <span class="cfm-context-badge">${CFM_PURPOSES.find(p => p.value === _cfmContext.purpose)?.label || _cfmContext.purpose}</span>
                <span class="cfm-context-badge">👥 ${CFM_PARTICIPANTS.find(p => p.value === _cfmContext.participants)?.label || _cfmContext.participants}</span>
                <span class="cfm-context-badge">🗣 ${CFM_GENDERS.find(g => g.value === _cfmContext.gender)?.label || _cfmContext.gender}</span>
                <span class="cfm-context-badge">⏱ ${_cfmContext.duration} mnt</span>
                <span class="cfm-context-badge">${CFM_DEPTHS.find(d => d.value === _cfmContext.depth)?.label || _cfmContext.depth}</span>
            ` : ''}
        </div>
    </div>
    <button class="btn btn-secondary" id="cfmResetCtxBtn" style="font-size:0.76rem;padding:5px 12px;">⚙ Ubah Konteks</button>
</div>

${allApproved ? `
<div style="padding: 16px 20px; border-bottom: 1px solid var(--border-subtle); background: rgba(16, 185, 129, 0.03);">
    ${qualityHtml}
    ${facilitatorBtn}
</div>
` : ''}

<div class="cfm-layout" style="border:none;border-radius:0;min-height:500px;">
    <div class="cfm-sidebar"><div class="cfm-sidebar-title">Alur CFM</div>${sidebarItems}</div>
    <div class="cfm-panel" id="cfmPanelContent">${_renderSectionPanel()}</div>
</div>`;

    CFM_SECTIONS.forEach((_, i) => {
        const stepEl = _container.querySelector(`#cfmStep${i}`);
        if (stepEl && !stepEl.classList.contains('cfm-step--disabled')) {
            stepEl.addEventListener('click', () => {
                _activeSection = i;
                _editingSection = null;
                _rerenderSidebar();
                const panel = _container.querySelector('#cfmPanelContent');
                panel.innerHTML = _renderSectionPanel();
                _bindPanelEvents();
            });
        }
    });
    _container.querySelector('#cfmResetCtxBtn')?.addEventListener('click', () => {
        if (confirm('Ubah konteks akan membuat draft CFM baru. Lanjutkan?')) {
            try { localStorage.removeItem(`cfm_draft_${_fatwa.id}`); } catch(e) {}
            _cfmData = null; _cfmContext = null; _renderContextSetup();
        }
    });
    _container.querySelector('#cfmFacilitatorBtn')?.addEventListener('click', _renderFacilitatorMode);
    _bindPanelEvents();
}

function _rerenderSidebar() {
    const sections = _cfmData?.sections || {};
    CFM_SECTIONS.forEach((s, i) => {
        const stepEl = _container.querySelector(`#cfmStep${i}`);
        if (!stepEl) return;
        const secData = sections[s.key];
        stepEl.className = 'cfm-step';
        let iconContent = i + 1;
        if (secData?.status === 'approved') { stepEl.classList.add('cfm-step--approved'); iconContent = '✓'; }
        else if (secData?.status === 'draft') { stepEl.classList.add('cfm-step--draft'); iconContent = '~'; }
        if (i === _activeSection) stepEl.classList.add('cfm-step--active');
        stepEl.querySelector('.cfm-step-icon').textContent = iconContent;
    });
}

// ============ RENDER: SECTION PANEL ============

function _renderSectionPanel() {
    const s = CFM_SECTIONS[_activeSection];
    const secData = _cfmData?.sections?.[s.key];
    const status = secData?.status;
    const isEditing = _editingSection === s.key;
    const isLastSec = _activeSection === CFM_SECTIONS.length - 1;
    let contentHtml = '';

    if (!secData) {
        contentHtml = `
<div class="cfm-empty">
    <div class="cfm-empty-icon">${s.icon}</div>
    <div class="cfm-empty-title">Belum ada draft ${s.label}</div>
    <div class="cfm-empty-desc">${s.desc}</div>
</div>
<div class="cfm-action-bar">
    <button class="btn btn-primary" id="cfmGenerateBtn" data-section="${s.key}">✨ Generate ${s.label}</button>
</div>`;
    } else if (s.type === 'text') {
        if (isEditing) {
            contentHtml = `
<textarea class="cfm-content-edit" id="cfmEditTextarea">${_escapeHtml(secData.content || '')}</textarea>
<div class="cfm-action-bar">
    <button class="btn btn-secondary" id="cfmCancelEditBtn">Batal</button>
    <button class="btn btn-secondary" id="cfmGenerateBtn" data-section="${s.key}">🔄 Buat Ulang</button>
    <button class="btn btn-primary" id="cfmSaveEditBtn" data-section="${s.key}" style="margin-left:auto;">💾 Simpan & Setujui</button>
</div>`;
        } else {
            const approveBtnText = isLastSec ? '✓ Setuju & Selesai' : '✓ Setuju — Lanjut →';
            const actionButtons = status === 'draft'
                ? `<button class="btn btn-secondary" id="cfmEditBtn" data-section="${s.key}">✏ Edit</button>
                   <button class="btn btn-secondary" id="cfmGenerateBtn" data-section="${s.key}">🔄 Buat Ulang</button>
                   <button class="btn btn-primary" id="cfmApproveBtn" data-section="${s.key}" style="margin-left:auto;">${approveBtnText}</button>`
                : `<span style="font-size:0.8rem;color:var(--emerald-400);font-weight:700;">✓ Disetujui</span>
                   <button class="btn btn-secondary" id="cfmEditBtn" data-section="${s.key}">✏ Edit</button>
                   <button class="btn btn-secondary" id="cfmGenerateBtn" data-section="${s.key}">🔄 Buat Ulang</button>
                   ${!isLastSec ? `<button class="btn btn-secondary" id="cfmNextBtn" style="margin-left:auto;">Lanjut →</button>` : ''}`;

            contentHtml = `
<div class="cfm-content-view">${_escapeHtml(secData.content || '')}</div>
<div class="cfm-action-bar">
    ${actionButtons}
</div>`;
        }
    } else {
        const questions = secData.questions || [];
        const questionsHtml = questions.map((q, qi) => `
<div class="cfm-question-card">
    <div class="cfm-question-number">Pertanyaan ${qi + 1}</div>
    <div class="cfm-question-badges">
        <span class="cfm-badge cfm-badge--${q.difficulty === 'easy' ? 'easy' : q.difficulty === 'deep' ? 'deep' : 'medium'}">${q.difficulty || 'medium'}</span>
        <span class="cfm-badge cfm-badge--time">⏱ ~${q.estimatedMinutes || 3} mnt</span>
    </div>
    <div class="cfm-question-text">${_escapeHtml(q.text || '')}</div>
    <div class="cfm-question-meta">
        <div class="cfm-meta-item"><div class="cfm-meta-label">🎯 Tujuan</div><div class="cfm-meta-value">${_escapeHtml(q.purpose || '-')}</div></div>
        <div class="cfm-meta-item"><div class="cfm-meta-label">💡 Insight yang Diharapkan</div><div class="cfm-meta-value">${_escapeHtml(q.expectedInsight || '-')}</div></div>
        <div class="cfm-meta-item full-width"><div class="cfm-meta-label">🔁 Follow-up Jika Diam</div><div class="cfm-meta-value">${_escapeHtml(q.followUp || '-')}</div></div>
    </div>
</div>`).join('');

        const approveBtnText = isLastSec ? '✓ Setuju & Selesai' : '✓ Setuju — Lanjut →';
        const actionButtons = status === 'draft'
            ? `<button class="btn btn-secondary" id="cfmGenerateBtn" data-section="${s.key}">🔄 Buat Ulang</button>
               <button class="btn btn-primary" id="cfmApproveBtn" data-section="${s.key}" style="margin-left:auto;">${approveBtnText}</button>`
            : `<span style="font-size:0.8rem;color:var(--emerald-400);font-weight:700;">✓ Disetujui</span>
               <button class="btn btn-secondary" id="cfmGenerateBtn" data-section="${s.key}">🔄 Buat Ulang</button>
               ${!isLastSec ? `<button class="btn btn-secondary" id="cfmNextBtn" style="margin-left:auto;">Lanjut →</button>` : ''}`;

        contentHtml = `
${questionsHtml}
<div class="cfm-action-bar">
    ${actionButtons}
</div>`;
    }

    return `
<div class="cfm-panel-header">
    <div class="cfm-panel-title">${s.icon} ${s.label}</div>
    <div class="cfm-panel-desc">${s.desc}</div>
</div>
${contentHtml}`;
}

function _bindPanelEvents() {
    const panel = _container.querySelector('#cfmPanelContent');
    if (!panel) return;

    panel.querySelector('#cfmGenerateBtn')?.addEventListener('click', async (e) => { await _doGenerate(e.currentTarget.dataset.section); });

    panel.querySelector('#cfmApproveBtn')?.addEventListener('click', async (e) => {
        const sectionKey = e.currentTarget.dataset.section;
        _cfmData.sections[sectionKey].status = 'approved';
        await _saveCfmData();
        if (_activeSection < CFM_SECTIONS.length - 1) _activeSection++;
        _editingSection = null;
        _rerenderSidebar();
        panel.innerHTML = _renderSectionPanel();
        _bindPanelEvents();
        if (CFM_SECTIONS.every(s => _cfmData.sections[s.key]?.status === 'approved')) _renderWizard();
    });

    panel.querySelector('#cfmEditBtn')?.addEventListener('click', (e) => { _editingSection = e.currentTarget.dataset.section; panel.innerHTML = _renderSectionPanel(); _bindPanelEvents(); });
    panel.querySelector('#cfmCancelEditBtn')?.addEventListener('click', () => { _editingSection = null; panel.innerHTML = _renderSectionPanel(); _bindPanelEvents(); });

    panel.querySelector('#cfmSaveEditBtn')?.addEventListener('click', async (e) => {
        const sectionKey = e.currentTarget.dataset.section;
        const textarea = panel.querySelector('#cfmEditTextarea');
        if (!textarea) return;
        _cfmData.sections[sectionKey].content = textarea.value;
        _cfmData.sections[sectionKey].status = 'approved';
        _editingSection = null;
        await _saveCfmData();
        _rerenderSidebar();
        panel.innerHTML = _renderSectionPanel();
        _bindPanelEvents();
    });

    panel.querySelector('#cfmNextBtn')?.addEventListener('click', () => {
        if (_activeSection < CFM_SECTIONS.length - 1) { _activeSection++; _editingSection = null; _rerenderSidebar(); panel.innerHTML = _renderSectionPanel(); _bindPanelEvents(); }
    });
}

// ============ GENERATE SECTION ============

async function _doGenerate(sectionKey) {
    const panel = _container.querySelector('#cfmPanelContent');
    const s = CFM_SECTIONS.find(sec => sec.key === sectionKey);
    panel.innerHTML = `<div class="cfm-loading"><div class="cfm-loading-spinner"></div><div class="cfm-loading-text">AI sedang menyusun ${s?.label || sectionKey}...</div><div style="font-size:0.78rem;color:var(--text-muted);margin-top:4px;">Biasanya memerlukan 5–15 detik</div></div>`;
    try {
        const result = await _generateSection(sectionKey);
        if (!_cfmData.sections) _cfmData.sections = {};
        if (s.type === 'text') {
            _cfmData.sections[sectionKey] = { content: result.content || '', status: 'draft', generatedAt: new Date().toISOString() };
        } else {
            _cfmData.sections[sectionKey] = { questions: result.questions || [], status: 'draft', generatedAt: new Date().toISOString() };
        }
        await _saveCfmData();
        _rerenderSidebar();
        panel.innerHTML = _renderSectionPanel();
        _bindPanelEvents();
    } catch (err) {
        console.error('[CFM] Generate failed:', err);
        panel.innerHTML = `<div class="cfm-empty"><div class="cfm-empty-icon">⚠️</div><div class="cfm-empty-title">Gagal generate ${s?.label || sectionKey}</div><div class="cfm-empty-desc">${_escapeHtml(err.message)}</div></div><div class="cfm-action-bar"><button class="btn btn-primary" id="cfmGenerateBtn" data-section="${sectionKey}">🔄 Coba Lagi</button></div>`;
        _bindPanelEvents();
    }
}

// ============ QUALITY SCORE RENDER ============

function _renderQualityHtml() {
    const { score, notes } = _calcQuality();
    const notesHtml = notes.map(n => `<li class="${n.type}">${n.type === 'pass' ? '✓' : n.type === 'warn' ? '⚠' : '✗'} ${_escapeHtml(n.text)}</li>`).join('');
    const barColor = score >= 80 ? 'linear-gradient(90deg,var(--emerald-600),var(--emerald-400))' : score >= 60 ? 'linear-gradient(90deg,var(--gold-600),var(--gold-400))' : 'linear-gradient(90deg,#dc2626,#f87171)';
    return `
<div class="cfm-quality-wrap" style="margin:0 20px 16px;">
    <div class="cfm-quality-header">
        <div>
            <div class="cfm-quality-score">${score}%</div>
            <div class="cfm-quality-label">CFM Quality Score</div>
            <div class="cfm-quality-bar-wrap"><div class="cfm-quality-bar-fill" style="width:${score}%;background:${barColor};"></div></div>
        </div>
        <ul class="cfm-quality-notes">${notesHtml}</ul>
    </div>
</div>`;
}

// ============ FACILITATOR MODE ============

function _renderFacilitatorMode() {
    const questions = _getAllQuestions();
    let currentIdx = 0;
    const overlay = document.createElement('div');
    overlay.className = 'cfm-facilitator-overlay';
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';

    let keyFn = null;

    function renderSlide(idx) {
        const q = questions[idx];
        const isLast = idx === questions.length - 1;
        const isLongText = (q.text || '').length > 150;
        const dotsHtml = questions.map((_, i) => `<div class="cfm-dot ${i === idx ? 'active' : ''}"></div>`).join('');

        overlay.innerHTML = `
<div class="cfm-facilitator-counter">${idx + 1} / ${questions.length}</div>
<button class="cfm-facilitator-close" id="cfmFacClose">✕ Tutup</button>

<div class="cfm-facilitator-slide-body">
    <div class="cfm-facilitator-section-label">${_escapeHtml(q.section)}</div>
    <div class="cfm-facilitator-question ${isLongText ? 'is-long' : ''}">${_escapeHtml(q.text)}</div>
    <div class="cfm-facilitator-meta">
        ${q.purpose ? `<div class="cfm-facilitator-purpose">💡 ${_escapeHtml(q.purpose)}</div>` : ''}
        ${q.followUp ? `<div class="cfm-facilitator-followup">🔁 Jika diam: "${_escapeHtml(q.followUp)}"</div>` : ''}
    </div>
</div>

<div class="cfm-facilitator-nav">
    <button class="cfm-facilitator-btn prev" id="cfmFacPrev" ${idx === 0 ? 'disabled' : ''}>← Sebelumnya</button>
    <div class="cfm-facilitator-dots">${dotsHtml}</div>
    <button class="cfm-facilitator-btn next" id="cfmFacNext" ${isLast ? 'disabled' : ''}>Selanjutnya →</button>
</div>`;

        const closeFn = () => {
            document.body.removeChild(overlay);
            document.body.style.overflow = '';
            if (keyFn) document.removeEventListener('keydown', keyFn);
        };
        overlay.querySelector('#cfmFacClose').addEventListener('click', closeFn);
        overlay.querySelector('#cfmFacPrev')?.addEventListener('click', () => { if (currentIdx > 0) { currentIdx--; renderSlide(currentIdx); } });
        overlay.querySelector('#cfmFacNext')?.addEventListener('click', () => { if (currentIdx < questions.length - 1) { currentIdx++; renderSlide(currentIdx); } });

        if (keyFn) document.removeEventListener('keydown', keyFn);
        keyFn = (e) => {
            if (e.key === 'ArrowRight' && currentIdx < questions.length - 1) { currentIdx++; renderSlide(currentIdx); }
            if (e.key === 'ArrowLeft' && currentIdx > 0) { currentIdx--; renderSlide(currentIdx); }
            if (e.key === 'Escape') closeFn();
        };
        document.addEventListener('keydown', keyFn);
    }

    if (!questions.length) {
        overlay.innerHTML = `<div class="cfm-empty"><div class="cfm-empty-icon">☕</div><div class="cfm-empty-title">Belum ada pertanyaan</div><div class="cfm-empty-desc">Selesaikan semua section terlebih dahulu.</div></div><button class="cfm-facilitator-close" id="cfmFacClose">✕ Tutup</button>`;
        overlay.querySelector('#cfmFacClose').addEventListener('click', () => { document.body.removeChild(overlay); document.body.style.overflow = ''; });
        return;
    }
    renderSlide(0);
}

// ============ UTILITY ============

function _escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

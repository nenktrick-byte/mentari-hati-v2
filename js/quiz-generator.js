import { GEMINI_API_ENDPOINT, GEMINI_MODEL, GROQ_API_ENDPOINT, GROQ_MODEL, db } from './firebase-config.js?v=16.0';
import { doc, getDoc, setDoc, Timestamp, writeBatch } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";
import { getCurrentUser, getCurrentUserJob, isAdmin, waitForAuth } from './auth.js?v=16.0';
import { PROMPT_REVISION, DNA_SCHEMA_REVISION, VERSION_LABEL, QUIZ_COLLECTION } from './games/constants/quiz-version.js?v=16.0';
const MAX_RETRIES = 3;
export const TOTAL_QUESTIONS = 10;

// Wait for Firebase auth to resolve before checking current user (fixes race condition on page load)
async function waitAndGetCurrentUser() {
    await waitForAuth();
    const user = getCurrentUser();
    if (!user) throw new Error('Pengguna belum login.');
    return user;
}

// Q_TYPES_TEMPLATE removed in favor of explicit batch balancing

// ============================================
// UTILITIES
// ============================================
async function sha256(text) {
    const enc = new TextEncoder().encode(text);
    const buf = await crypto.subtle.digest("SHA-256", enc);
    return Array.from(new Uint8Array(buf))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

async function _callAiEngine({ systemPrompt = '', userPrompt = '', temperature = 0.7, maxTokens = 4096 }) {
    let raw = null;
    try {
        console.log('[Quiz AI] Calling Gemini 3.5 Flash-Lite...');
        const payload = {
            model: GEMINI_MODEL,
            contents: [
                { role: 'user', parts: [{ text: userPrompt }] }
            ],
            generationConfig: {
                temperature: temperature,
                maxOutputTokens: Math.max(maxTokens, 4096)
            }
        };
        if (systemPrompt) {
            payload.system_instruction = { parts: [{ text: systemPrompt }] };
        }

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
        raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!raw) throw new Error('Gemini API tidak menghasilkan output.');
        return raw;
    } catch (geminiErr) {
        console.warn('[Quiz AI] Gemini API failed/limit, auto-falling back to Groq:', geminiErr);
        const messages = [];
        if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
        messages.push({ role: 'user', content: userPrompt });

        const response = await fetch(GROQ_API_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: GROQ_MODEL,
                messages: messages,
                temperature: temperature,
                max_tokens: Math.min(maxTokens, 3000),
                response_format: { type: 'json_object' }
            })
        });

        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err?.error?.message || `Groq HTTP ${response.status}`);
        }

        const result = await response.json();
        raw = result?.choices?.[0]?.message?.content;
        if (!raw) throw new Error('Groq API tidak menghasilkan output.');
        return raw;
    }
}

export function cleanProtagonistName(name) {
    if (!name) return "";
    return name
        .toLowerCase()
        .trim()
        .replace(/^((pak|ibu|bu|ustadz|ustad|ust|kh|kiai|kyai|mba|mas|kak|neng|uung|ummi|umi|dr|prof|dokter|haji|hj|h)\.?\s+)+/g, '')
        .trim();
}

export function simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = (hash << 5) - hash + str.charCodeAt(i);
        hash |= 0;
    }
    return Math.abs(hash).toString(16);
}

function truncateAtSentence(text, max = 3500) {
    if (text.length <= max) return text;
    const cut = text.substring(0, max);
    const last = Math.max(
        cut.lastIndexOf('.'),
        cut.lastIndexOf('!'),
        cut.lastIndexOf('?'),
        cut.lastIndexOf('\n')
    );
    return last > max * 0.7 ? cut.substring(0, last + 1) : cut;
}

export function seededRandom(seedStr) {
    let h = 0xdeadbeef;
    for (let i = 0; i < seedStr.length; i++)
        h = Math.imul(h ^ seedStr.charCodeAt(i), 2654435761);
    let state = ((h ^ h >>> 16) >>> 0) + 1;
    return function () {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 4294967296;
    }
}

const STOPWORDS = new Set([
    "yang",
    "dan",
    "di",
    "ke",
    "dari",
    "untuk",
    "atau",
    "coba",
    "renungkan",
    "apakah",
    "sejauh",
    "ini",
    "itu"
]);

export function normalizeText(text) {
    if (!text) return "";
    return text
        .toLowerCase()
        .replace(/_/g, ' ')
        .replace(/[^\p{L}\p{N}\s]/gu, '')
        .replace(/\s+/g, ' ')
        .trim();
}

export function looseContains(text, phrase, threshold = 0.75) {
    const normText = normalizeText(text);
    const normPhrase = normalizeText(phrase);

    if (!normText || !normPhrase) return false;

    const phraseWords = normPhrase.split(' ')
        .filter(Boolean)
        .filter(w => !STOPWORDS.has(w));
    if (phraseWords.length === 0) return false;

    const matchedWords = phraseWords.filter(w => normText.includes(w));
    return matchedWords.length / phraseWords.length >= threshold;
}

function calculateWordOverlap(text1, text2) {
    const words1 = normalizeText(text1).split(' ').filter(Boolean).filter(w => !STOPWORDS.has(w));
    const words2 = normalizeText(text2).split(' ').filter(Boolean).filter(w => !STOPWORDS.has(w));
    if (words1.length === 0 || words2.length === 0) return { overlap: 0, intersectionSize: 0 };

    const set1 = new Set(words1);
    const set2 = new Set(words2);
    const intersection = new Set([...set1].filter(x => set2.has(x)));
    const union = new Set([...set1, ...set2]);
    return {
        overlap: intersection.size / union.size,
        intersectionSize: intersection.size
    };
}

// ============================================
// SCENARIO DNA GENERATOR
// ============================================
export function generateScenarioDNA(seedStr) {

    // Narrative variety for "penerapan" (emotional context only)
    const emotions = [
        "baru menyadari kebiasaan spiritualnya belum tepat",
        "tergugah setelah mempelajari materi tentang tadabbur",
        "merasa sudah banyak belajar tapi belum merasakan perubahan nyata",
        "terinspirasi tapi masih bingung cara memulainya",
        "malu menyadari selama ini hanya mengumpulkan ilmu tanpa mengamalkan",
        "bersemangat tapi khawatir salah langkah dalam bertadabbur"
    ];

    // Setting variety for "penerapan" (where the moment of realization happens)
    const locations = [
        "setelah kajian rutin", "saat membaca Al-Qur'an sendirian",
        "dalam percakapan reflektif dengan teman", "setelah mendengar ceramah",
        "dalam suasana majelis taklim", "dalam momen refleksi pribadi"
    ];

    // Decision Dilemmas for "penerapan" (varying the core decision structure)
    const dilemmas = [
        "langkah awal",
        "pilihan terbaik",
        "evaluasi diri",
        "rencana perubahan"
    ];

    // Perfect distribution: each answer position appears 2–3× across 10 questions
    const baseAnsPattern = [0, 0, 1, 1, 1, 2, 2, 3, 3, 3];

    const rng = seededRandom(seedStr);
    const shuffle = (array) => {
        let arr = [...array];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    };

    // FIX #4: Distribusi seimbang antar batch (10 soal total)
    const batch1Types = shuffle(["pemahaman", "penerapan", "refleksi"]);
    const batch2Types = shuffle(["pemahaman", "penerapan", "penerapan"]);
    const batch3Types = shuffle(["pemahaman", "penerapan", "penerapan", "refleksi"]);
    const sTypes = [...batch1Types, ...batch2Types, ...batch3Types];

    const sE = shuffle(emotions);
    const sL = shuffle(locations);
    const sDilemmas = shuffle(dilemmas);
    const sAns = shuffle(baseAnsPattern);

    const dna = [];
    let penerapanIdx = 0;
    let penerapan_seq = 0;
    let pemahaman_seq = 0; // seq 0: dominant analogy, 1: key analogy, 2: core concept
    let refleksi_seq = 0; // maps to dominant_metaphors array

    for (let i = 0; i < TOTAL_QUESTIONS; i++) {
        const type = sTypes[i];
        const entry = {
            type,
            conceptIndex: i,      // modular index into extracted concept arrays
            correctIndex: sAns[i]
        };

        if (type === "penerapan") {
            entry.emotion = sE[penerapanIdx % sE.length];
            entry.location = sL[penerapanIdx % sL.length];
            entry.dilemma = sDilemmas[penerapanIdx % sDilemmas.length];
            entry.principleIndex = penerapanIdx;
            entry.penerapan_seq = penerapan_seq++;
            entry.cognitiveLevel = "memilih tindakan";
            penerapanIdx++;
        } else if (type === "pemahaman") {
            if (pemahaman_seq >= 3) {
                throw new Error("Jumlah soal pemahaman melebihi desain DNA.");
            }
            entry.pemahaman_seq = pemahaman_seq;
            entry.cognitiveLevel = ["mengidentifikasi konsep", "membedakan makna", "menyimpulkan pesan"][pemahaman_seq];
            pemahaman_seq++;
        } else { // refleksi
            entry.refleksi_seq = refleksi_seq++;
            entry.cognitiveLevel = "mengevaluasi diri";
        }

        dna.push(entry);
    }
    return dna;
}

// ============================================
// CACHE KEY BUILDER
// ============================================
async function buildCacheDocId(uid, fatwaId, userJob) {
    const jobHash = await sha256(userJob);
    return `${uid}_${fatwaId}_${jobHash.slice(0, 12)}_${PROMPT_REVISION}`;
}

// ============================================
// INTERNAL: EXTRACT MATERIAL ANALYSIS
// Dipisahkan menjadi API call sendiri agar deterministic dan bisa divalidasi
// sebelum generate batch 1.
// ============================================
// ============================================
// INTERNAL: EXTRACT MATERIAL ANALYSIS
// Dipisahkan menjadi API call sendiri agar deterministic dan bisa divalidasi
// sebelum generate batch 1.
// ============================================
async function _extractMaterialAnalysis(safeText, totalPenerapan) {
    const prompt = `LANGKAH 1 — ANALISIS MATERI (hasilkan "material_analysis" dalam JSON output):
Baca materi berikut, lalu ekstrak:
  a) core_concepts    : 6–10 konsep utama (slug format, misal: "tadabbur_mengubah_perilaku")
  b) dominant_analogy : 1 analogi/kiasan/perumpamaan (figure of speech/metaphor) PALING SENTRAL/DOMINAN dalam materi (FRASA SINGKAT max 6 kata, misal: "menulis di atas batu" atau "menjadi gado-gado"). DILARANG KERAS menggunakan topik harfiah (misal: "sampah organik anorganik" bukan kiasan/perumpamaan, melainkan topik harfiah). DILARANG menggunakan contoh "beras menjadi nasi" jika tidak relevan.
  c) key_analogies    : 3–5 kiasan/analogi/perumpamaan kunci (FRASA SINGKAT max 6 kata) dari materi. Ingat: Harus berupa kiasan/metafora/analogi, bukan topik harfiah.
  d) behavior_gaps    : 5–8 kesenjangan perilaku yang SECARA EKSPLISIT disebut atau tersirat kuat dalam materi (frasa max 8 kata, misal: "Hafal banyak tapi akhlak belum berubah"). DILARANG membuat gap generik (misal: "kurang disiplin", "kurang sabar") yang bisa muncul di semua materi.
  e) material_principles: 4–6 prinsip inti materi (frasa max 8 kata, misal: "Tadabbur mengubah ilmu menjadi tindakan nyata")
  f) reflection_pairs: 4–8 pasang tema refleksi dan metafora aslinya dari teks.
     - "theme": tema cermin diri (slug format, misal: "evaluasi_kualitas_interaksi_dengan_quran")
     - "metaphor": FRASA ASLI dari teks materi yang paling pas untuk tema tersebut (copy langsung, maksimal 18 kata).

MATERI:
"""
${safeText}
"""

FORMAT OUTPUT — JSON MURNI (tanpa \`\`\`json):
{
  "material_analysis": {
    "core_concepts": ["slug_1"],
    "dominant_analogy": "frasa analogi dominan",
    "key_analogies": ["frasa analogi 1"],
    "behavior_gaps": ["frasa gap 1"],
    "material_principles": ["prinsip 1"],
    "reflection_pairs": [
      { "theme": "slug_1", "metaphor": "Frasa asli dari materi..." }
    ]
  }
}`;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
            const rawContent = await _callAiEngine({ userPrompt: prompt, temperature: 0.7, maxTokens: 2048 });
            let cleanJson = rawContent.trim();
            if (cleanJson.startsWith('```')) cleanJson = cleanJson.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
            const parsed = JSON.parse(cleanJson);
            const analysis = parsed.material_analysis;

            _validateMaterialAnalysis(analysis, totalPenerapan);
            console.log(`[${VERSION_LABEL}] Ekstraksi materi OK (attempt ${attempt})`);
            return analysis;

        } catch (err) {
            console.warn(`[${VERSION_LABEL}] Ekstraksi materi attempt ${attempt} gagal: ${err.message}`);
            if (attempt === MAX_RETRIES) throw new Error("Gagal mengekstrak materi: " + err.message);
        }
    }
}

// ============================================
// INTERNAL: VALIDATE EXTRACTED MATERIAL DNA
// ============================================
export function _validateMaterialAnalysis(analysis, totalPenerapan) {
    if (!analysis) throw new Error("material_analysis kosong/tidak ditemukan.");
    if (!analysis.dominant_analogy?.trim()) throw new Error("dominant_analogy kosong.");
    if (!Array.isArray(analysis.core_concepts) || analysis.core_concepts.length < 4) throw new Error("core_concepts kurang dari 4.");
    if (!Array.isArray(analysis.key_analogies) || analysis.key_analogies.length < 2) throw new Error("key_analogies kurang dari 2.");
    // Deduplicate behavior gaps to ensure we have enough unique ones
    const uniqueGaps = Array.from(new Set(
        (analysis.behavior_gaps || [])
            .map(g => g.toLowerCase().trim().replace(/\s+/g, ' '))
            .filter(Boolean)
    ));
    if (uniqueGaps.length < totalPenerapan) {
        throw new Error(`behavior_gaps unik kurang dari ${totalPenerapan} (ditemukan ${uniqueGaps.length}).`);
    }
    if (!Array.isArray(analysis.material_principles) || analysis.material_principles.length < 3) throw new Error("material_principles kurang dari 3.");
    if (!Array.isArray(analysis.reflection_pairs) || analysis.reflection_pairs.length < 4) throw new Error("reflection_pairs kurang dari 4.");
}

// ============================================
// INTERNAL: VALIDATE DILEMMA INTENT KEYWORDS
// ============================================
function validateDilemmaIntent(text, dilemma) {
    const norm = text.toLowerCase();
    if (dilemma === "langkah awal") {
        const patterns = [
            "langkah apa", "dilakukan pertama", "langkah pertama", "tindakan pertama",
            "langkah awal", "memulai", "langkah konkrit pertama", "langkah nyata pertama",
            "apa yang pertama", "tindakan awal", "mulai dari", "pertama kali",
            "langkah konkret", "tindakan konkrit", "bagaimana memulai", "cara memulai",
            "sebaiknya dimulai", "perlu dilakukan pertama", "hal pertama", "upaya awal"
        ];
        return patterns.some(p => norm.includes(p));
    }
    if (dilemma === "pilihan terbaik") {
        const patterns = [
            "mana yang perlu didahulukan", "prioritas", "pilihan terbaik", "pilihan paling",
            "tindakan paling", "paling utama", "pilihan utama", "didahulukan",
            "mana yang lebih", "opsi terbaik", "yang seharusnya dipilih", "lebih tepat",
            "paling tepat", "lebih baik", "mana yang harus", "sebaiknya memilih",
            "pilihan yang paling", "tindakan yang paling sesuai", "yang paling bijak",
            "keputusan terbaik", "mana yang lebih bijak"
        ];
        return patterns.some(p => norm.includes(p));
    }
    if (dilemma === "evaluasi diri") {
        const patterns = [
            "evaluasi", "mengevaluasi", "kebiasaan", "menilai", "merenungkan",
            "bagaimana sikap", "sikap tokoh", "mengevaluasi diri", "penyebab",
            "instropeksi", "introspeksi", "merefleksi", "merenung", "muhasabah",
            "mengukur", "mengecheck", "mengecek", "melihat kembali", "meninjau kembali",
            "sejauh mana", "sudah sejauh", "apakah selama ini", "apakah sudah",
            "bagaimana cara menilai", "mengevaluasi kebiasaan", "mengukur diri"
        ];
        return patterns.some(p => norm.includes(p));
    }
    if (dilemma === "rencana perubahan") {
        const patterns = [
            "rencana", "perubahan", "tahap", "bertahap", "berkelanjutan",
            "langkah bertahap", "program", "jangka panjang",
            "ke depan", "ke depannya", "kedepan", "membangun kebiasaan",
            "merencanakan", "rencana ke depan", "strategi", "langkah selanjutnya",
            "langkah ke depan", "melangkah", "berubah", "mengubah kebiasaan",
            "membiasakan", "konsisten", "secara bertahap", "mulai mengubah",
            "perbaikan", "meningkatkan", "plan", "upaya perbaikan", "tindak lanjut",
            "ke depannya", "untuk ke depan", "langkah perbaikan", "apa yang akan"
        ];
        return patterns.some(p => norm.includes(p));
    }
    return true;
}

// ============================================
// INTERNAL: VALIDATE A SINGLE QUESTION vs DNA
// ============================================
export function _validateQuestion(q, dna, globalIdx) {
    const label = `Soal ${globalIdx + 1}`;

    if (!q?.q || !Array.isArray(q.opts) || q.opts.length !== 4)
        throw new Error(`${label}: format tidak lengkap.`);
    if (typeof q.ans !== 'number' || q.ans < 0 || q.ans > 3)
        throw new Error(`${label}: ans tidak valid (${q.ans}).`);
    if (q.ans !== dna.correctIndex)
        throw new Error(`${label}: ans mismatch. Expected ${dna.correctIndex}, got ${q.ans}`);
    if (q.type !== dna.type)
        throw new Error(`${label}: type mismatch. Expected "${dna.type}", got "${q.type}"`);

    // FIX #7 & #3 (dari rev 10.4): Cek duplikasi/kemiripan opsi untuk memastikan distraktor berkualitas
    for (let i = 0; i < q.opts.length; i++) {
        for (let j = i + 1; j < q.opts.length; j++) {
            const { overlap, intersectionSize } = calculateWordOverlap(q.opts[i], q.opts[j]);
            const len1 = normalizeText(q.opts[i]).length;
            const len2 = normalizeText(q.opts[j]).length;
            if (overlap > 0.85 && intersectionSize >= 6 && len1 > 25 && len2 > 25) {
                throw new Error(`${label}: opsi ${i} dan ${j} terlalu mirip (overlap > 85%).`);
            }
        }
    }

    if (dna.type === "penerapan") {
        if (!q.meta?.protagonist?.trim())
            throw new Error(`${label}: protagonist kosong.`);
        if (!q.meta?.emotion?.trim())
            throw new Error(`${label}: emotion kosong.`);
        if (!q.meta?.setting?.trim())
            throw new Error(`${label}: setting kosong.`);
        if (!q.meta?.behavior_gap?.trim())
            throw new Error(`${label}: behavior_gap kosong.`);
        if (!q.meta?.material_principle?.trim())
            throw new Error(`${label}: material_principle kosong.`);
        if (!q.meta?.decision_dilemma?.trim())
            throw new Error(`${label}: decision_dilemma kosong.`);

        const normDnaEmotion = normalizeText(dna.emotion);
        const normMetaEmotion = normalizeText(q.meta.emotion);
        if (!normDnaEmotion.includes(normMetaEmotion) && !normMetaEmotion.includes(normDnaEmotion) && !looseContains(dna.emotion, q.meta.emotion, 0.5)) {
            throw new Error(`${label}: emotion mismatch. Expected "${dna.emotion}", got "${q.meta.emotion}"`);
        }
        const normDnaLocation = normalizeText(dna.location);
        const normMetaSetting = normalizeText(q.meta.setting);
        if (!normDnaLocation.includes(normMetaSetting) && !normMetaSetting.includes(normDnaLocation) && !looseContains(dna.location, q.meta.setting, 0.5)) {
            throw new Error(`${label}: setting mismatch. Expected "${dna.location}", got "${q.meta.setting}"`);
        }
        if (normalizeText(q.meta.behavior_gap) !== normalizeText(dna.assignedBehaviorGap)) {
            throw new Error(`${label}: behavior_gap mismatch. Expected "${dna.assignedBehaviorGap}", got "${q.meta.behavior_gap}"`);
        }
        if (normalizeText(q.meta.material_principle) !== normalizeText(dna.assignedPrinciple)) {
            throw new Error(`${label}: material_principle mismatch. Expected "${dna.assignedPrinciple}", got "${q.meta.material_principle}"`);
        }
        if (normalizeText(q.meta.decision_dilemma) !== normalizeText(dna.dilemma)) {
            throw new Error(`${label}: decision_dilemma mismatch. Expected "${dna.dilemma}", got "${q.meta.decision_dilemma}"`);
        }
        if (!validateDilemmaIntent(q.q, dna.dilemma)) {
            throw new Error(`${label}: intent dilema "${dna.dilemma}" tidak terdeteksi dalam teks soal.`);
        }
    } else {
        // pemahaman / refleksi: concept field must be non-empty
        if (!q.meta?.concept?.trim())
            throw new Error(`${label}: "concept" kosong pada tipe ${dna.type}.`);

        if (dna.type === "pemahaman" && dna.pemahaman_seq === 2) {
            if (q.meta.concept !== dna.requiredConcept && normalizeText(q.meta.concept) !== normalizeText(dna.requiredConcept)) {
                throw new Error(`${label}: metadata concept ("${q.meta.concept}") harus identik dengan "${dna.requiredConcept}".`);
            }
            const cleanConcept = dna.requiredConcept.replace(/_/g, ' ');
            if (!looseContains(q.q, cleanConcept, 0.75)) {
                console.warn(`[${VERSION_LABEL} WARNING] ${label}: konsep "${cleanConcept}" tidak ditemukan di teks soal (tetap diloloskan karena metadata concept cocok).`);
            }
        }

        // Validasi bahwa analogi/metafora yang diwajibkan benar-benar muncul di teks soal
        if (dna.type === "pemahaman" && dna.requiredAnalogy) {
            const exactMatch = normalizeText(q.q).includes(normalizeText(dna.requiredAnalogy));
            const looseMatch = looseContains(q.q, dna.requiredAnalogy, 0.5);
            if (!exactMatch && !looseMatch) {
                // Fallback: check if at least one key word (excluding short words) is present
                const phraseWords = normalizeText(dna.requiredAnalogy).split(' ').filter(w => w.length > 3 && !STOPWORDS.has(w));
                const hasKeyWord = phraseWords.some(w => normalizeText(q.q).includes(w));
                if (!hasKeyWord) {
                    throw new Error(`${label}: analogi wajib "${dna.requiredAnalogy}" tidak muncul secara eksplisit maupun paraphrase ringan di teks soal.`);
                } else {
                    console.warn(`[${VERSION_LABEL} WARNING] ${label}: analogi "${dna.requiredAnalogy}" tidak lulus looseMatch(0.5) tetapi diloloskan karena terdapat pencocokan kata kunci.`);
                }
            }
        }
        if (dna.type === "refleksi" && dna.requiredMetaphor) {
            const exactMatch = normalizeText(q.q).includes(normalizeText(dna.requiredMetaphor));
            const looseMatch = looseContains(q.q, dna.requiredMetaphor, 0.5);
            if (!exactMatch && !looseMatch) {
                // Fallback: check if at least one key word (excluding short words) is present
                const phraseWords = normalizeText(dna.requiredMetaphor).split(' ').filter(w => w.length > 3 && !STOPWORDS.has(w));
                const hasKeyWord = phraseWords.some(w => normalizeText(q.q).includes(w));
                if (!hasKeyWord) {
                    throw new Error(`${label}: metafora wajib "${dna.requiredMetaphor}" tidak muncul secara eksplisit maupun paraphrase ringan di teks soal.`);
                } else {
                    console.warn(`[${VERSION_LABEL} WARNING] ${label}: metafora "${dna.requiredMetaphor}" tidak lulus looseMatch(0.5) tetapi diloloskan karena terdapat pencocokan kata kunci.`);
                }
            }
        }
    }
}

// ============================================
// INTERNAL: ENRICH DNA WITH MATERIAL ANALYSIS
// Dipanggil setelah material_analysis berhasil diekstrak.
// Menyimpan analogi/metafora yang "wajib muncul" langsung ke dalam entry DNA
// sehingga validator bisa mengecek tanpa perlu rekonstruksi ulang.
// ============================================
export function _enrichDNAWithMaterial(scenarioDNA, materialAnalysis, currentSeed, options = {}) {
    const { excludeBehaviorGaps = [], excludeMetaphors = [], episodeOffset = 0 } = options;
    const dominantAnalogy = materialAnalysis.dominant_analogy || "";
    const keyAnalogies = materialAnalysis.key_analogies || [];
    const coreConcepts = materialAnalysis.core_concepts || [];

    // FIX #4: Filter analogy secara case-insensitive & loose
    const alternativeAnalogies = keyAnalogies.filter(a =>
        normalizeText(a) !== normalizeText(dominantAnalogy)
    );
    const safeKeyAnalogies = alternativeAnalogies.length > 0
        ? alternativeAnalogies
        : keyAnalogies; // fallback: pakai semua jika semua sama (edge case ekstrem)

    const rng = seededRandom(currentSeed + "_enrich");
    const shuffleArr = (array) => {
        let arr = [...array];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    };

    // Deduplicate behavior gaps to ensure uniqueness when assigning to DNA entries
    // Preserve original casing and trim extra spaces using normalizeText as unique Map key
    const excludeGapSet = new Set(excludeBehaviorGaps.map(g => normalizeText(g)));
    const behaviorGapMap = new Map();
    for (const gap of materialAnalysis.behavior_gaps || []) {
        const norm = normalizeText(gap);
        if (norm && !behaviorGapMap.has(norm) && !excludeGapSet.has(norm)) {
            behaviorGapMap.set(norm, gap.trim());
        }
    }
    const uniqueBehaviorGaps = [...behaviorGapMap.values()];
    let shuffledBehaviorGaps = shuffleArr(uniqueBehaviorGaps.length > 0 ? uniqueBehaviorGaps : ["behavior gap"]);

    const excludeMetaphorSet = new Set(excludeMetaphors.map(m => normalizeText(m)));
    const uniqueReflections = (materialAnalysis.reflection_pairs || []).filter(pair => {
        const normMetaphor = normalizeText(pair.metaphor);
        return normMetaphor && !excludeMetaphorSet.has(normMetaphor);
    });
    let shuffledReflections = shuffleArr(uniqueReflections.length > 0 ? uniqueReflections : (materialAnalysis.reflection_pairs || [{ theme: "refleksi", metaphor: "" }]));
    let shuffledPrinciples = shuffleArr(materialAnalysis.material_principles || ["prinsip_materi"]);

    // Build a pool of concepts ensuring even distribution across TOTAL_QUESTIONS
    // Shuffle bag with round specific seeding to prevent pattern duplication
    const conceptPool = [];
    let round = 0;
    while (conceptPool.length < TOTAL_QUESTIONS) {
        const roundRng = seededRandom(currentSeed + "_enrich_round" + round);
        const shuffleRound = (array) => {
            let arr = [...array];
            for (let i = arr.length - 1; i > 0; i--) {
                const j = Math.floor(roundRng() * (i + 1));
                [arr[i], arr[j]] = [arr[j], arr[i]];
            }
            return arr;
        };
        conceptPool.push(...shuffleRound(coreConcepts));
        round++;
    }
    const finalConceptPool = conceptPool.slice(0, TOTAL_QUESTIONS);

    let keyAnalogyIdx = 0;
    scenarioDNA.forEach((dna, idx) => {
        dna.assignedConcept = finalConceptPool[idx] || coreConcepts[0] || "konsep_materi";

        if (dna.type === "pemahaman") {
            if (dna.pemahaman_seq === 0) {
                dna.requiredAnalogy = dominantAnalogy;
            } else if (dna.pemahaman_seq === 1) {
                dna.requiredAnalogy =
                    safeKeyAnalogies[keyAnalogyIdx++ % safeKeyAnalogies.length];
            }
            if (dna.pemahaman_seq === 2) {
                dna.requiredConcept = dna.assignedConcept;
            }
        } else if (dna.type === "penerapan") {
            if (idx >= episodeOffset) {
                if (shuffledBehaviorGaps.length === 0) {
                    shuffledBehaviorGaps = shuffleArr(uniqueBehaviorGaps.length > 0 ? uniqueBehaviorGaps : ["behavior gap"]);
                }
                dna.assignedBehaviorGap = shuffledBehaviorGaps.pop();

                if (shuffledPrinciples.length === 0) {
                    shuffledPrinciples = shuffleArr(materialAnalysis.material_principles || ["prinsip_materi"]);
                }
                dna.assignedPrinciple = shuffledPrinciples.pop() || "prinsip_materi";
            } else {
                dna.assignedBehaviorGap = "gap_past_episode";
                dna.assignedPrinciple = "prinsip_past_episode";
            }
        } else if (dna.type === "refleksi") {
            if (idx >= episodeOffset) {
                if (shuffledReflections.length === 0) {
                    shuffledReflections = shuffleArr(uniqueReflections.length > 0 ? uniqueReflections : (materialAnalysis.reflection_pairs || [{ theme: "refleksi", metaphor: "" }]));
                }
                const pair = shuffledReflections.pop();
                dna.requiredMetaphor = pair.metaphor || "";
                dna.assignedTheme = pair.theme || "refleksi_diri";
            } else {
                dna.requiredMetaphor = "metaphor_past_episode";
                dna.assignedTheme = "theme_past_episode";
            }
        }
    });
}

// ============================================
// INTERNAL: BUILD BLUEPRINT TEXT FOR PROMPT
// ============================================
function _buildBlueprintText(dnaEpisodes, episodeOffset, materialAnalysis, userJob) {
    const materialPrinciples = materialAnalysis?.material_principles || ["tadabbur_mengubah_ilmu_menjadi_tindakan"];

    // Build a mandatory type summary at the top to prevent AI from defaulting to wrong type
    const typeSummaryLines = dnaEpisodes.map((dna, i) => {
        const ep = episodeOffset + i + 1;
        if (dna.type === "penerapan") {
            return `  ✅ Episode ${ep} → PENERAPAN (WAJIB: field "type":"penerapan" + meta dengan protagonist/behavior_gap/decision_dilemma)`;
        } else if (dna.type === "pemahaman") {
            return `  ✅ Episode ${ep} → PEMAHAMAN (WAJIB: field "type":"pemahaman" + meta.concept, TANPA protagonist)`;
        } else {
            return `  ✅ Episode ${ep} → REFLEKSI (WAJIB: field "type":"refleksi" + meta.concept, perspektif introspektif)`;
        }
    }).join('\n');

    let text = `⚠️ TIPE WAJIB PER EPISODE — TIDAK BOLEH DILANGGAR. Field "type" di JSON HARUS sama persis:\n${typeSummaryLines}\n\n`;
    dnaEpisodes.forEach((dna, i) => {
        const ep = episodeOffset + i + 1;

        if (dna.type === "pemahaman") {
            if (dna.pemahaman_seq === 0) {
                text +=
                    `Episode ${ep} [TIPE: PEMAHAMAN — ⚠️ WAJIB gunakan ANALOGI DOMINAN]:\n` +
                    `- Analogi dominan yang HARUS EKSPLISIT dalam teks soal (q): "${dna.requiredAnalogy}"\n` +
                    `- Konsep pendukung: "${dna.assignedConcept.replace(/_/g, ' ')}" (metadata concept: "${dna.assignedConcept}")\n` +
                    `- Level Kognitif: ${dna.cognitiveLevel}\n\n`;
            } else if (dna.pemahaman_seq === 1) {
                text +=
                    `Episode ${ep} [TIPE: PEMAHAMAN — Analogi Kunci]:\n` +
                    `- Analogi yang HARUS EKSPLISIT dalam teks soal (q): "${dna.requiredAnalogy}"\n` +
                    `- Konsep pendukung: "${dna.assignedConcept.replace(/_/g, ' ')}" (metadata concept: "${dna.assignedConcept}")\n` +
                    `- Level Kognitif: ${dna.cognitiveLevel}\n\n`;
            } else {
                text +=
                    `Episode ${ep} [TIPE: PEMAHAMAN — Konsep materi]:\n` +
                    `- Konsep yang diuji: "${dna.assignedConcept.replace(/_/g, ' ')}" (metadata concept: "${dna.assignedConcept}")\n` +
                    `- Level Kognitif: ${dna.cognitiveLevel}\n\n`;
            }

        } else if (dna.type === "penerapan") {
            text +=
                `Episode ${ep} [TIPE: PENERAPAN]:\n` +
                `- Konteks profesi: tokoh dari pekerjaan "${userJob}"\n` +
                `- Level Kognitif: ${dna.cognitiveLevel}\n` +
                `- Emosi awal tokoh: ${dna.emotion}\n` +
                `- Setting waktu/tempat: ${dna.location}\n` +
                `- Dilema keputusan tokoh: ${dna.dilemma}\n` +
                `- behavior_gap tokoh: "${dna.assignedBehaviorGap}"\n` +
                `- material_principle yang harus dicapai: "${dna.assignedPrinciple.replace(/_/g, ' ')}" (metadata material_principle: "${dna.assignedPrinciple}")\n\n`;

        } else { // refleksi
            text +=
                `Episode ${ep} [TIPE: REFLEKSI — ⚠️ WAJIB gunakan bahasa asli materi]:\n` +
                `- Tema cermin diri: ${dna.assignedTheme}\n` +
                `- Level Kognitif: ${dna.cognitiveLevel}\n` +
                `- Frasa/metafora dari materi yang WAJIB muncul EKSPLISIT di teks soal: "${dna.requiredMetaphor}"\n\n`;
        }
    });
    return text;
}

// ============================================
// INTERNAL: SEMANTIC ALIGNMENT AUDITOR (RUN ONLY)
// ============================================
export async function _runSemanticAudit(questions, episodeOffset, isAdversarial = false) {
    // Cost and Token optimization:
    // Batch 1 (offset === 0) -> audit all question types (pemahaman, penerapan, refleksi).
    // Batch 2 & 3 (offset > 0) -> audit only "penerapan" type questions.
    const itemsToAudit = questions.map((q, i) => ({
        question: q,
        index: i,
        episode: episodeOffset + i + 1
    })).filter(item => {
        if (episodeOffset === 0) return true;
        return item.question.type === "penerapan";
    });

    // Initialize default results map as valid
    const resultsMap = new Map();
    questions.forEach((q, i) => {
        const ep = episodeOffset + i + 1;
        resultsMap.set(ep, {
            episode: ep,
            valid: true,
            reason: "Bypassed semantic audit (non-penerapan type in Batch 2/3)"
        });
    });

    if (itemsToAudit.length === 0) {
        return Array.from(resultsMap.values());
    }

    const url = GROQ_API_ENDPOINT;

    const quizData = itemsToAudit.map(item => {
        const q = item.question;
        if (q.type === "penerapan") {
            return {
                episode: item.episode,
                type: q.type,
                question: q.q,
                correct_option: q.opts[q.ans],
                decision_dilemma: q.meta?.decision_dilemma || "",
                behavior_gap: q.meta?.behavior_gap || "",
                material_principle: q.meta?.material_principle || ""
            };
        } else {
            return {
                episode: item.episode,
                type: q.type,
                question: q.q,
                correct_option: q.opts[q.ans],
                concept_or_theme: q.meta?.concept || ""
            };
        }
    });

    const prompt = isAdversarial
        ? `Bertindaklah sebagai "Skeptical Reviewer" independen untuk draf soal kuis tadabbur Al-Qur'an.
Tugas Anda adalah meninjau ulang draf soal kuis bertipe "penerapan" secara objektif. Peninjau sebelumnya menganggap draf soal ini "tidak layak".
Nilailah secara kritis apakah soal tersebut benar-benar salah secara fatal (seperti: jawaban benar keliru secara konsep Islami, menyesatkan akidah, atau tidak nyambung sama sekali dengan materi), atau apakah kritik auditor pertama terlalu kaku/literal. Jangan mencari alasan untuk meloloskan maupun menggagalkan secara membabi buta.

Kriteria Kelayakan:
1. TIPE PENERAPAN: JAWABAN BENAR (correct_option) harus berupa tindakan terukur dan solusi nyata menyelesaikan masalah kesenjangan perilaku (behavior_gap) sesuai prinsip materi (material_principle).
2. TIPE PEMAHAMAN & REFLEKSI: JAWABAN BENAR akurat secara konsep (concept_or_theme) dan tidak bertentangan dengan tadabbur.

Hanya nyatakan "valid": false jika draf tersebut memang benar-benar salah secara fatal dan tidak layak saji.

SOAL YANG DIUJI:
${JSON.stringify(quizData, null, 2)}

FORMAT OUTPUT — JSON MURNI (tanpa \`\`\`json):
{
  "results": [
    {
      "episode": 1,
      "valid": true,
      "reason": "Penjelasan kritis mengapa soal ini sebenarnya layak atau tidak layak"
    }
  ]
}`
        : `Bertindaklah sebagai "Auditor Tadabbur Senior". Tugas Anda adalah melakukan verifikasi semantik terhadap draf soal kuis tadabbur.

Untuk setiap soal, Anda harus memverifikasi kelayakan pedagogis, kebenaran jawaban, dan kualitas pilihan berdasarkan panduan berikut:
1. TIPE PENERAPAN:
   - JAWABAN BENAR (correct_option) harus berupa tindakan terukur dan solusi nyata yang secara langsung menyelesaikan masalah kesenjangan perilaku (behavior_gap) tokoh sesuai dengan prinsip materi (material_principle) yang ditentukan.
   - Jawaban benar tidak boleh berupa sekadar janji ritual/retorika belaka (Politikus) atau tindakan ekstrem tanpa prinsip (Idealis).
2. TIPE PEMAHAMAN & REFLEKSI:
   - JAWABAN BENAR harus akurat secara konseptual berdasarkan konsep/tema materi yang ditentukan (concept_or_theme) dan tidak bertentangan dengan prinsip tadabbur.
3. KUALITAS UMUM:
   - Pastikan JAWABAN BENAR (correct_option) adalah satu-satunya pilihan yang benar secara materi. Opsi pengecoh/distraktor tidak boleh secara tidak sengaja menjadi jawaban yang benar.

SOAL YANG DIUJI:
${JSON.stringify(quizData, null, 2)}

FORMAT OUTPUT — JSON MURNI (tanpa \`\`\`json):
{
  "results": [
    {
      "episode": 1,
      "valid": true,
      "reason": "Penjelasan singkat mengapa valid/tidak"
    }
  ]
}`;

    try {
        const rawContent = await _callAiEngine({ userPrompt: prompt, temperature: 0.3, maxTokens: 2048 });
        let cleanJson = rawContent.trim();
        if (cleanJson.startsWith('```')) cleanJson = cleanJson.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
        const parsed = JSON.parse(cleanJson);
        const results = parsed.results || [];

        results.forEach(r => {
            const ep = r.episode;
            if (resultsMap.has(ep)) {
                resultsMap.set(ep, {
                    episode: ep,
                    valid: r.valid !== false,
                    reason: r.reason || "Audited semantically"
                });
            }
        });
    } catch (e) {
        console.warn(`[QuizGenerator] Semantic audit failed:`, e.message);
    }

    return Array.from(resultsMap.values());
}

// ============================================
// INTERNAL: SEMANTIC ALIGNMENT VALIDATOR (SECOND PASS)
// ============================================
async function _validateSemantics(questions, episodeOffset) {
    const results = await _runSemanticAudit(questions, episodeOffset);
    const invalidResults = results.filter(res => res.valid === false);
    if (invalidResults.length > 0) {
        console.warn(`[${VERSION_LABEL}] Pertama kali gagal audit semantik untuk episode: ${invalidResults.map(r => r.episode).join(', ')}. Menjalankan audit kedua (double check)...`);

        const failedMap = invalidResults.map(r => ({
            episode: r.episode,
            question: questions[r.episode - episodeOffset - 1]
        }));

        // Run a second audit (blind, adversarial) specifically on the failed questions with offset 0 and isAdversarial = true
        const doubleCheckResults = await _runSemanticAudit(failedMap.map(x => x.question), 0, true);

        // voting rule: lulus jika MINIMAL salah satu auditor menyatakan valid.
        const confirmedInvalid = failedMap.filter((item, idx) => {
            const isSecondValid = doubleCheckResults[idx]?.valid;
            if (isSecondValid) {
                console.log(`[${VERSION_LABEL}] Skeptical Reviewer membatalkan penolakan pertama untuk Episode ${item.episode}: ${doubleCheckResults[idx].reason}`);
            }
            return !isSecondValid;
        });

        if (confirmedInvalid.length > 0) {
            const firstFailed = confirmedInvalid[0];
            const failIdx = failedMap.findIndex(item => item.episode === firstFailed.episode);
            throw new Error(`Gagal Verifikasi Semantik Episode ${firstFailed.episode} (Telah dikonfirmasi oleh 2 auditor): ${doubleCheckResults[failIdx].reason}`);
        }

        console.log(`[${VERSION_LABEL}] Audit kedua (Skeptical Reviewer) meloloskan semua kegagalan sebelumnya.`);
    }
    console.log(`[${VERSION_LABEL}] Verifikasi semantik untuk batch ep ${episodeOffset + 1}–${episodeOffset + questions.length} sukses.`);
}

// ============================================
// INTERNAL: GENERATE ONE BATCH
// ============================================
export async function _generateBatch({
    dnaEpisodes, episodeOffset, userJob, currentSeed,
    usedProtagonists = [],
    previousQuestions = [],
    materialAnalysis,
    materialSnippet = "",
    skipSemanticValidation = false,
    abortSignal = null
}) {
    // Clone usedProtagonists to avoid mutating caller's array
    usedProtagonists = [...usedProtagonists];

    if (!materialAnalysis) throw new Error("materialAnalysis diperlukan untuk generate batch.");

    const n = dnaEpisodes.length;

    const usedNamesNote = usedProtagonists.length > 0
        ? `NAMA TOKOH SUDAH DIPAKAI (DILARANG diulang): ${usedProtagonists.join(', ')}\n`
        : '';

    let lastError = null;
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        let parsed = null;
        try {
            console.group(`[Batch ep${episodeOffset + 1}–${episodeOffset + n} - Attempt ${attempt}]`);
            console.time("1. AI Generation");
            const temperatures = [0.75, 0.55, 0.35];
            const temperature = temperatures[Math.min(attempt - 1, temperatures.length - 1)];
            const typeSummary = dnaEpisodes.map(d => d.type).join(', ');
            const blueprintText = _buildBlueprintText(dnaEpisodes, episodeOffset, materialAnalysis, userJob);

            const reflectionPairsSummary = (materialAnalysis.reflection_pairs || [])
                .map(p => `[${p.theme}: "${p.metaphor}"]`)
                .join(' | ');

            const materialSection = `KONSEP YANG SUDAH DIEKSTRAK DARI MATERI (gunakan sebagai landasan semua soal):
dominant_analogy  : ${materialAnalysis.dominant_analogy || '-'}
key_analogies     : ${(materialAnalysis.key_analogies || []).join(' | ')}
behavior_gaps     : ${(materialAnalysis.behavior_gaps || []).join(' | ')}
material_principles: ${(materialAnalysis.material_principles || []).join(' | ')}
reflection_pairs  : ${reflectionPairsSummary}`;

            const snippetSection = materialSnippet ? `\nMATERI ASLI (referensi tambahan untuk menjaga nuansa bahasa asli):\n"""\n${materialSnippet}\n"""\n` : "";

            const prompt = `Bertindaklah sebagai "Mentor Tadabbur" — pakar kuis berbasis tadabbur Al-Qur'an dan pertumbuhan spiritual Islami.

MISI UTAMA: Kuis ini bukan sekadar evaluasi belajar. Tujuannya adalah membuat peserta merenung: "Selama ini, apakah saya hanya mengoleksi beras premium, atau sudah memasaknya menjadi nasi yang mengubah hidup saya?"

• PENTING: DILARANG menyalin kiasan beras/nasi dari MISI UTAMA tersebut ke dalam teks soal/pilihan jawaban kuis kecuali jika kiasan tersebut secara nyata tertera pada Blueprint DNA.

• PENTING TENTANG FORMAT TEKS: DILARANG KERAS menampilkan format slug dengan underscore (_) dalam kalimat soal (q), pilihan jawaban, maupun penjelasan (exp). Semua konsep dan prinsip materi harus ditulis menggunakan spasi biasa (misal: "pentingnya kerja keras dan bertumbuh"). Underscore hanya boleh digunakan di dalam objek metadata JSON ("meta") agar sesuai persis dengan Blueprint DNA.

• PENTING TENTANG NADA BAHASA: Semua opsi (termasuk distraktor) HARUS DITULIS dengan nada bahasa yang sama-sama bijak, profesional, dan meyakinkan. Jangan membuat jawaban benar terlalu menonjol hanya dari gaya bahasanya. Peserta harus menebak berdasarkan "kebenaran materi", bukan "kebenaran nada".
• Archetype opsi:
  - "Politikus"     : Distraktor — Terdengar sangat bijak namun tidak menjawab inti konsep materi.
  - "Idealis"       : Distraktor — Sangat menggebu-gebu tapi keliru memahami prinsip utama.
  - "Pecundang"     : Distraktor — Realistis tapi berujung pada penyangkalan pesan materi.
  - "Eksekutif/Pro" : JAWABAN BENAR — Memahami konsep secara tepat dan terukur.

📘 TIPE "pemahaman" — Pemahaman konsep & analogi materi:
• Fokus untuk menguji pemahaman peserta terhadap konsep utama, analogi dominan, atau analogi kunci yang ada di dalam materi.
• Jika Blueprint mewajibkan analogi dominan atau analogi kunci, maka analogi tersebut HARUS muncul secara eksplisit (atau parafrase sangat dekat) di dalam teks soal (q).
• Hindari menggunakan nama protagonist/tokoh di dalam soal tipe pemahaman.
• Meta: { "concept": "nama_konsep_materi" } (harus disalin persis dari Blueprint DNA, misalnya: "tadabbur_mengubah_perilaku" atau jika tidak ditentukan, gunakan konsep materi yang diuji).
• Archetype opsi (semua harus terdengar sama-sama bijak dan meyakinkan): Politikus (penafsiran yang terdengar indah tapi secara konsep keliru/salah sasaran), Idealis (pemahaman ekstrem/berlebihan), Pecundang (sikap pesimis/meremehkan pemahaman materi), Eksekutif/Pro (JAWABAN BENAR: pemahaman konsep/analogi yang tepat sesuai isi materi).

📗 TIPE "penerapan" — Case study tadabbur:
• Fokus pada 4 elemen inti dari Blueprint:
  1. protagonist : nama orang/tokoh riil (misal: Budi, Ahmad, Siti, Rahmat, dll. DILARANG menggunakan nama profesi/pekerjaan sebagai nama tokoh) dari profesi tokoh tersebut (sesuai Job Context peserta di bagian bawah) yang mengalami behavior_gap
  2. behavior_gap: kesenjangan antara amalan/kebiasaan tokoh vs ideal materi (dari Blueprint)
  3. material_principle: prinsip materi yang seharusnya diterapkan (dari Blueprint)
  4. decision_dilemma: dilema keputusan tokoh (dari Blueprint)
• Skenario bisa singkat dan tajam.
• Pertanyaan HARUS secara eksplisit menguji dilema keputusan (decision_dilemma) tokoh:
  - Jika dilema adalah "langkah awal", kalimat pertanyaan harus menanyakan langkah pertama/tindakan awal (misal: "Langkah pertama apa yang sebaiknya...", "Langkah awal apa...").
  - Jika dilema adalah "pilihan terbaik", kalimat pertanyaan harus menanyakan prioritas/mana yang didahulukan (misal: "Pilihan prioritas mana...", "Mana tindakan yang perlu didahulukan...").
  - Jika dilema adalah "evaluasi diri", kalimat pertanyaan harus menanyakan cara mengevaluasi kebiasaan/menilai diri (misal: "Bagaimana cara mengevaluasi kebiasaan...", "Bagaimana sikap evaluasi...").
  - Jika dilema adalah "rencana perubahan", kalimat pertanyaan harus menanyakan rencana bertahap/langkah berkelanjutan (misal: "Bagaimana rencana perubahan...", "Langkah bertahap apa...").
• Meta: { "protagonist": "Nama", "emotion": "...", "setting": "...", "decision_dilemma": "langkah awal | pilihan terbaik | evaluasi diri | rencana perubahan", "behavior_gap": "...", "material_principle": "..." }
• Emotion, setting, dan decision_dilemma HARUS IDENTIK with Blueprint DNA.
• Protagonist wajib unik: Setiap soal tipe penerapan dalam batch ini HARUS menggunakan nama tokoh yang berbeda satu sama lain (dilarang menggunakan nama tokoh yang sama untuk beberapa soal dalam batch ini), dan dilarang menggunakan nama tokoh yang sudah dipakai di batch sebelumnya (tercantum di bawah).
• Archetype opsi (semua harus terdengar sama-sama bijak dan meyakinkan): Politikus (ritual tanpa hasil), Idealis (ekstrem/keliru), Pecundang (pasrah yang disamarkan), Eksekutif/Pro (JAWABAN BENAR: bertindak nyata sesuai materi).

📕 TIPE "refleksi" — Cermin diri dengan bahasa asli materi (TIDAK MENGHAKIMI):
• ⚠️ WAJIB masukkan frasa dari Blueprint ("Frasa/metafora dari materi") EKSPLISIT dalam teks soal (q).
• Soal harus menggunakan KATA-KATA DARI MATERI, bukan parafrase generik.
• GUNAKAN SUDUT PANDANG INTROSPEKTIF. Hindari asumsi negatif terhadap peserta (jangan menuduh). Gunakan frasa seperti "mungkin", "pernahkah", "sejauh ini", "coba renungkan". Tujuannya mengundang muhasabah secara halus.
• Contoh soal yang BENAR:
  "Coba renungkan, sejauh ini apakah kita lebih sering menjadi 'kolektor beras premium yang tidak pernah memasaknya', atau seseorang yang berusaha memasak dan memakan nasinya?"
• Contoh soal yang SALAH: "Anda adalah kolektor beras premium..." (Menuduh/menghakimi).
• Tidak perlu protagonist. Meta: { "concept": "deskripsi singkat tema refleksi ini" }.
• Archetype opsi (semua harus terdengar sama-sama bijak dan meyakinkan): Politikus (retorika introspeksi tanpa niat), Idealis (introspeksi ekstrem), Pecundang (realistis yang keliru), Eksekutif/Pro (JAWABAN BENAR: jujur dan berkomitmen bertahap).

=== INPUT CONTEXT & DATA ===
[JOB CONTEXT: PESERTA = ${userJob}]

${materialSection}
${snippetSection}

=== TUGAS ANDA ===
SEED: ${currentSeed}_batch${episodeOffset}_attempt${attempt}
${usedNamesNote}

BLUEPRINT DNA — WAJIB DIIKUTI PERSIS:
${blueprintText}

FORMAT OUTPUT HARUS BERUPA JSON DENGAN STRUKTUR BERIKUT (tanpa \`\`\`json).
⚠️ PERHATIAN: Nilai field "type" pada setiap soal HARUS IDENTIK dengan tipe yang tertera di RINGKASAN TIPE WAJIB di atas. JANGAN gunakan tipe lain.
{
  "questions": [
    {
      "type": "<tipe sesuai Blueprint: pemahaman | penerapan | refleksi>",
      "meta": {
        "concept": "<untuk pemahaman/refleksi: nama konsep>",
        "protagonist": "<untuk penerapan: nama tokoh>",
        "emotion": "<untuk penerapan: emosi awal>",
        "setting": "<untuk penerapan: lokasi/waktu>",
        "decision_dilemma": "<untuk penerapan: langkah awal | pilihan terbaik | evaluasi diri | rencana perubahan>",
        "behavior_gap": "<untuk penerapan: kesenjangan perilaku>",
        "material_principle": "<untuk penerapan: prinsip materi>"
      },
      "q": "Teks pertanyaan...",
      "options_list": [
        { "archetype": "Politikus",     "text": "..." },
        { "archetype": "Idealis",       "text": "..." },
        { "archetype": "Pecundang",     "text": "..." },
        { "archetype": "Eksekutif/Pro", "text": "..." }
      ],
      "exp": "Tadabbur: ..."
    }
  ]
}
            `;

            const rawContent = await _callAiEngine({ userPrompt: prompt, temperature, maxTokens: 4096 });
            console.timeEnd("1. AI Generation");
            console.time("2. JSON Parse");
            let cleanJson = rawContent.trim();
            if (cleanJson.startsWith('```')) cleanJson = cleanJson.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
            parsed = JSON.parse(cleanJson);
            console.timeEnd("2. JSON Parse");

            const questions = parsed.questions;

            if (!Array.isArray(questions) || questions.length !== n)
                throw new Error(`Batch menghasilkan ${questions?.length ?? 0} soal, butuh ${n}.`);

            // Clean up underscores inside words in user-facing fields (q, options_list, exp)
            questions.forEach(q => {
                const replaceSlugs = (text) => {
                    if (!text) return text;
                    return text.replace(/([a-zA-Z0-9]+)_([a-zA-Z0-9]+)/g, (match) => match.replace(/_/g, ' '));
                };
                q.q = replaceSlugs(q.q);
                if (Array.isArray(q.options_list)) {
                    q.options_list.forEach(opt => {
                        if (opt && typeof opt.text === 'string') {
                            opt.text = replaceSlugs(opt.text);
                        }
                    });
                }
                q.exp = replaceSlugs(q.exp);
            });

            // ── Transform options_list → opts + ans, then validate ────────────
            const localNames = new Set();
            questions.forEach((q, i) => {
                const dna = dnaEpisodes[i];
                const label = `Soal ${episodeOffset + i + 1}`;

                if (!Array.isArray(q.options_list) || q.options_list.length !== 4)
                    throw new Error(`${label}: options_list tidak valid.`);

                const archetypes = q.options_list.map(o => o.archetype);
                if (!archetypes.includes("Politikus") || !archetypes.includes("Idealis") ||
                    !archetypes.includes("Pecundang") || !archetypes.includes("Eksekutif/Pro"))
                    throw new Error(`${label}: archetype tidak lengkap. Ditemukan: ${archetypes.join(', ')}`);

                // Deterministically place Eksekutif/Pro at seeded correct-answer position
                const targetAnsIdx = dna.correctIndex;
                const proOpt = q.options_list.find(o => o.archetype === "Eksekutif/Pro");
                if (!proOpt) throw new Error(`${label}: Eksekutif/Pro tidak ditemukan`);
                const otherOpts = q.options_list.filter(o => o.archetype !== "Eksekutif/Pro");

                const rngBatch = seededRandom(`${currentSeed}_${episodeOffset}_${i}`);
                const shuffleArr = (array) => {
                    let arr = [...array];
                    for (let k = arr.length - 1; k > 0; k--) {
                        const j = Math.floor(rngBatch() * (k + 1));
                        [arr[k], arr[j]] = [arr[j], arr[k]];
                    }
                    return arr;
                };

                const sOthers = shuffleArr(otherOpts);
                const finalOpts = [];
                const finalArchetypes = [];
                let otherIdx = 0;

                for (let j = 0; j < 4; j++) {
                    if (j === targetAnsIdx) {
                        finalOpts[j] = proOpt.text;
                        finalArchetypes[j] = proOpt.archetype;
                    } else {
                        finalOpts[j] = sOthers[otherIdx].text;
                        finalArchetypes[j] = sOthers[otherIdx].archetype;
                        otherIdx++;
                    }
                }

                q.opts = finalOpts;
                q.ans = targetAnsIdx;
                q.archetypes = finalArchetypes;
                delete q.options_list;

                if (dna.type === "refleksi") {
                    if (!q.meta) q.meta = {};
                    q.meta.requiredMetaphor = dna.requiredMetaphor;
                }

                // Auto-correct type field from DNA (source of truth).
                // AI occasionally returns wrong type label (e.g. "pemahaman" instead of "penerapan")
                // even though the content structure is correct. We override here and let
                // _validateQuestion catch any real structural issues (missing protagonist, etc.).
                if (q.type !== dna.type) {
                    console.warn(`[${VERSION_LABEL}] ${label}: AI returned type "${q.type}", DNA expected "${dna.type}". Auto-correcting.`);
                    q.type = dna.type;
                }

                _validateQuestion(q, dna, episodeOffset + i);

                // Protagonist uniqueness: only applies to "penerapan"
                if (dna.type === "penerapan") {
                    const pName = cleanProtagonistName(q.meta?.protagonist);
                    if (!pName) throw new Error(`${label}: protagonist kosong.`);
                    if (localNames.has(pName))
                        throw new Error(`Nama tokoh ganda dalam batch: ${pName}`);
                    if (usedProtagonists.map(cleanProtagonistName).includes(pName))
                        throw new Error(`Nama tokoh ganda dengan batch sebelumnya: ${pName}`);
                    localNames.add(pName);
                }
            });

            // Cek kemiripan antar soal (termasuk soal dari batch sebelumnya) - Optimized word Set comparison
            const checkQuestions = [...previousQuestions, ...questions];
            const questionWordSets = checkQuestions.map(q => {
                const words = normalizeText(q.q)
                    .split(' ')
                    .filter(Boolean)
                    .filter(w => !STOPWORDS.has(w));
                return new Set(words);
            });

            for (let i = 0; i < checkQuestions.length; i++) {
                const set1 = questionWordSets[i];
                if (set1.size === 0) continue;
                for (let j = i + 1; j < checkQuestions.length; j++) {
                    const set2 = questionWordSets[j];
                    if (set2.size === 0) continue;

                    const intersection = new Set([...set1].filter(x => set2.has(x)));
                    const union = new Set([...set1, ...set2]);
                    const sim = intersection.size / union.size;

                    let threshold = checkQuestions[i].type === "refleksi" ? 0.92 : 0.85;
                    let minIntersection = 8;

                    if (checkQuestions[i].type === "refleksi" && checkQuestions[j].type === "refleksi") {
                        const m1 = checkQuestions[i].meta?.requiredMetaphor;
                        const m2 = checkQuestions[j].meta?.requiredMetaphor;
                        if (m1 && m2 && normalizeText(m1) === normalizeText(m2)) {
                            threshold = 0.75;
                            minIntersection = 6;
                        }
                    }

                    if (sim > threshold && intersection.size >= minIntersection && checkQuestions[i].type === checkQuestions[j].type) {
                        throw new Error(`kemiripan antar soal tinggi: Soal ${i + 1} dan Soal ${j + 1} overlap ${(sim * 100).toFixed(0)}%.`);
                    }
                }
            }

            // Validate uniqueness of behavior gaps across penerapan questions globally
            const appliedBehaviorGaps = new Set();
            for (let i = 0; i < checkQuestions.length; i++) {
                const q = checkQuestions[i];
                if (q.type === "penerapan" && q.meta?.behavior_gap) {
                    const normGap = q.meta.behavior_gap.toLowerCase().trim().replace(/\s+/g, ' ');
                    if (appliedBehaviorGaps.has(normGap)) {
                        throw new Error(`behavior_gap ganda antar soal penerapan: "${q.meta.behavior_gap}"`);
                    }
                    appliedBehaviorGaps.add(normGap);
                }
            }

            console.timeEnd("2. Local Validation");

            // Second-pass semantic validation using Groq
            if (!skipSemanticValidation) {
                console.time("3. Semantic Audit");
                await _validateSemantics(questions, episodeOffset);
                console.timeEnd("3. Semantic Audit");
            }

            console.log(`[${VERSION_LABEL}] Batch ep${episodeOffset + 1}–${episodeOffset + n} OK (attempt ${attempt}, types: ${typeSummary})`);
            console.table(
                questions.map((q, i) => {
                    const dna = dnaEpisodes[i];
                    const isPenerapan = dna.type === "penerapan";

                    const expectedGap = isPenerapan ? dna.assignedBehaviorGap : (dna.requiredConcept || dna.assignedConcept || "-");
                    const actualGap = isPenerapan ? q.meta?.behavior_gap : (q.meta?.concept || "-");

                    const expectedDilemma = isPenerapan ? dna.dilemma : "-";
                    const actualDilemma = isPenerapan ? q.meta?.decision_dilemma : "-";

                    return {
                        ep: episodeOffset + i + 1,
                        type: dna.type,
                        protagonist: q.meta?.protagonist || "-",
                        expected_gap: expectedGap,
                        actual_gap: actualGap,
                        gap_match: normalizeText(expectedGap) === normalizeText(actualGap),
                        expected_dilemma: expectedDilemma,
                        actual_dilemma: actualDilemma,
                        dilemma_match: isPenerapan ? (normalizeText(expectedDilemma) === normalizeText(actualDilemma)) : "N/A"
                    };
                })
            );
            console.groupEnd();
            return { questions };

        } catch (err) {
            console.groupEnd();
            lastError = err;
            console.warn(`[${VERSION_LABEL}] Batch ep${episodeOffset + 1}–${episodeOffset + n} attempt ${attempt} gagal: ${err.message}`);
        }
    }

    throw new Error(`Batch ep${episodeOffset + 1}–${episodeOffset + n} gagal (${MAX_RETRIES}x): ${lastError?.message || lastError || "Error tidak diketahui"}`);
}

// ============================================
// 1. GET CACHED QUIZ
// ============================================
export async function getCachedQuiz(fatwaId) {
    if (!db) return null;
    const user = getCurrentUser();
    if (!user) return null;

    const userJob = getCurrentUserJob() || "peserta kajian";
    try {
        const docId = await buildCacheDocId(user.uid, fatwaId, userJob);
        const snap = await getDoc(doc(db, QUIZ_COLLECTION, docId));
        console.log(`[${VERSION_LABEL}] Cache check: exists=${snap.exists()}, id=${docId}`);
        if (snap.exists()) {
            const data = snap.data();
            return {
                questions: data.questions,
                materialDNA: data.materialDNA || data.materialAnalysisSnapshot || null
            };
        }
    } catch (e) {
        // Jika permission denied, re-throw agar tidak dianggap "dokumen tidak ada".
        // Ini mencegah kuis yang sudah ada digenerate ulang karena rules belum di-deploy.
        if (e.code === 'permission-denied') {
            console.error(`[${VERSION_LABEL}] Cache read PERMISSION DENIED — pastikan Firestore Rules sudah di-deploy (firebase deploy --only firestore:rules). Error:`, e.message);
            throw e;
        }
        console.warn(`[${VERSION_LABEL}] Gagal cek cache (non-permission error):`, e.code, e.message);
    }
    return null;
}

// ============================================
// 2. GENERATE QUIZ — PROGRESSIVE (3 + 3 + 4)
// ============================================
// ============================================
// 2. GET OR GENERATE SHARED QUIZ (Q1-Q4)
// ============================================
export async function getOrGenerateSharedQuiz(fatwaId, fatwaText, abortSignal = null) {
    const safeText = truncateAtSentence(fatwaText, 3500);

    const sharedDocId = `shared_${fatwaId}_${PROMPT_REVISION}`;
    const sharedDocRef = doc(db, QUIZ_COLLECTION, sharedDocId);

    try {
        const sharedSnap = await getDoc(sharedDocRef);
        console.log(`[${VERSION_LABEL}] Shared quiz check: exists=${sharedSnap.exists()}, id=${sharedDocId}`);
        if (sharedSnap.exists()) {
            console.log(`[${VERSION_LABEL}] Shared quiz Q1-Q4 found.`);
            const data = sharedSnap.data();
            return {
                questions: data.questions,
                materialDNA: data.materialDNA || data.materialAnalysisSnapshot,
                scenarioDNA: data.scenarioDNA
            };
        }
    } catch (e) {
        // Jika permission denied, re-throw dengan pesan yang jelas.
        if (e.code === 'permission-denied') {
            console.error(`[${VERSION_LABEL}] Shared quiz read PERMISSION DENIED untuk "${sharedDocId}".`, e.message);
            throw new Error(`Akses kuis ditolak oleh Firestore (${e.code}). Pastikan rules sudah di-deploy.`);
        }
        console.warn(`[${VERSION_LABEL}] Gagal mengambil shared kuis (${e.code}):`, e.message);
    }

    // Dokumen kuis belum ada -> perlu generate kuis baru -> periksa auth & admin status
    const user = await waitAndGetCurrentUser();
    if (!isAdmin()) {
        throw new Error("Kuis materi ini belum tersedia. Silakan hubungi Administrator untuk men-generate kuis.");
    }

    console.log(`[${VERSION_LABEL}] Belum ada shared kuis. Menjana Q1-Q4 umum.`);

    const sharedSeed = String(fatwaId) + "_umum_" + PROMPT_REVISION;
    const scenarioDNA = generateScenarioDNA(sharedSeed);
    const totalPenerapan = scenarioDNA.filter(d => d.type === "penerapan").length;
    const materialSnippet = truncateAtSentence(safeText, 3500);

    const extractedAnalysis = await _extractMaterialAnalysis(safeText, totalPenerapan);
    _enrichDNAWithMaterial(scenarioDNA, extractedAnalysis, sharedSeed, {
        episodeOffset: 0
    });

    const dna1 = scenarioDNA.slice(0, 4);

    const { questions: batch1 } = await _generateBatch({
        dnaEpisodes: dna1,
        episodeOffset: 0,
        userJob: "umum", // General/common job context
        currentSeed: sharedSeed,
        usedProtagonists: [],
        previousQuestions: [],
        materialAnalysis: extractedAnalysis,
        materialSnippet,
        abortSignal
    });

    try {
        await setDoc(sharedDocRef, {
            fatwaId: String(fatwaId),
            questions: batch1,
            materialDNA: extractedAnalysis,
            materialAnalysisSnapshot: extractedAnalysis,
            scenarioDNA: scenarioDNA,
            promptRevision: PROMPT_REVISION,
            dnaRevision: DNA_SCHEMA_REVISION,
            generatedAt: new Date().toISOString(),
            version: VERSION_LABEL
        });
        console.log(`[${VERSION_LABEL}] Shared quiz Q1-Q4 saved.`);
    } catch (e) {
        console.warn(`[${VERSION_LABEL}] Gagal menyimpan shared kuis:`, e);
    }

    return {
        questions: batch1,
        materialDNA: extractedAnalysis,
        scenarioDNA: scenarioDNA
    };
}

// ============================================
// 3. GENERATE BATCH 2 (Q5-Q7)
// ============================================
export async function generateQuizBatch2(fatwaId, fatwaText, materialDNA, scenarioDNA, batch1Questions, abortSignal = null) {
    const safeText = truncateAtSentence(fatwaText, 3500);
    const user = await waitAndGetCurrentUser();
    const userJob = getCurrentUserJob() || "peserta kajian";

    const currentSeed = String(fatwaId) + "_" + user.uid + "_" + String(userJob) + "_" + PROMPT_REVISION;
    const materialSnippet = truncateAtSentence(safeText, 3500);

    const dna2 = scenarioDNA.slice(4, 7); // Q5-Q7

    const usedNames = batch1Questions
        .filter(q => q.type === "penerapan")
        .map(q => q.meta?.protagonist)
        .filter(Boolean);

    console.log(`[${VERSION_LABEL}] Generating Batch 2 (Q5-Q7) for job: ${userJob}`);
    const { questions: batch2 } = await _generateBatch({
        dnaEpisodes: dna2,
        episodeOffset: 4,
        userJob,
        currentSeed,
        usedProtagonists: usedNames,
        previousQuestions: batch1Questions,
        materialAnalysis: materialDNA,
        materialSnippet,
        skipSemanticValidation: true,
        abortSignal
    });

    return batch2;
}

// ============================================
// 4. GENERATE BATCH 3 (Q8-Q10)
// ============================================
export async function generateQuizBatch3(fatwaId, fatwaText, materialDNA, scenarioDNA, previousQuestions, abortSignal = null) {
    const safeText = truncateAtSentence(fatwaText, 3500);
    const user = await waitAndGetCurrentUser();
    const userJob = getCurrentUserJob() || "peserta kajian";

    const currentSeed = String(fatwaId) + "_" + user.uid + "_" + String(userJob) + "_" + PROMPT_REVISION;
    const materialSnippet = truncateAtSentence(safeText, 3500);

    const dna3 = scenarioDNA.slice(7, 10); // Q8-Q10

    const usedNames = previousQuestions
        .filter(q => q.type === "penerapan")
        .map(q => q.meta?.protagonist)
        .filter(Boolean);

    console.log(`[${VERSION_LABEL}] Generating Batch 3 (Q8-Q10) for job: ${userJob}`);
    const { questions: batch3 } = await _generateBatch({
        dnaEpisodes: dna3,
        episodeOffset: 7,
        userJob,
        currentSeed,
        usedProtagonists: usedNames,
        previousQuestions,
        materialAnalysis: materialDNA,
        materialSnippet,
        skipSemanticValidation: true,
        abortSignal
    });

    return batch3;
}

// ============================================
// 5. SAVE COMPLETED QUIZ TO CACHE
// ============================================
export async function saveCompletedQuizToCache(fatwaId, allQuestions, materialDNA) {
    const user = getCurrentUser();
    if (!user || !db) return;
    const userJob = getCurrentUserJob() || "peserta kajian";
    const currentSeed = String(fatwaId) + "_" + user.uid + "_" + String(userJob) + "_" + PROMPT_REVISION;

    try {
        const cacheDocId = await buildCacheDocId(user.uid, fatwaId, userJob);
        const generatedAt = new Date();
        const expiresAt = new Date(generatedAt.getTime() + 90 * 24 * 60 * 60 * 1000);
        await setDoc(doc(db, QUIZ_COLLECTION, cacheDocId), {
            fatwaId: String(fatwaId),
            userUid: user.uid,
            userJob,
            quizSeed: currentSeed,
            questions: allQuestions,
            materialDNA: materialDNA,
            materialAnalysisSnapshot: materialDNA,
            promptRevision: PROMPT_REVISION,
            dnaRevision: DNA_SCHEMA_REVISION,
            generatedAt: generatedAt.toISOString(),
            expiresAt: Timestamp.fromDate(expiresAt),
            version: VERSION_LABEL
        });
        console.log(`[${VERSION_LABEL}] Personalized 10-question quiz cached successfully.`);
    } catch (e) {
        console.warn(`[${VERSION_LABEL}] Gagal simpan cache:`, e);
    }
}

// ============================================
// 6. DELETE CACHED QUIZ (for reset button)
// ============================================
export async function deleteCachedQuiz(fatwaId) {
    const user = getCurrentUser();
    if (!user || !db) return;
    const userJob = getCurrentUserJob() || "peserta kajian";
    const jobSlug = userJob.toLowerCase().replace(/\s+/g, '_').substring(0, 30);
    const docId = await buildCacheDocId(user.uid, fatwaId, userJob);

    const toDelete = [
        doc(db, QUIZ_COLLECTION, docId),
        doc(db, QUIZ_COLLECTION, `shared_${fatwaId}_${PROMPT_REVISION}`),
        doc(db, 'quizzes_v10_4', `${user.uid}_${fatwaId}_${jobSlug}_v10.4_20260617`),
        doc(db, 'quizzes_v10_3', `${user.uid}_${fatwaId}_${jobSlug}_v10.3_20260617`),
        doc(db, 'quizzes_v10_2', `${user.uid}_${fatwaId}_${jobSlug}_v10.2_20260617`),
        doc(db, 'quizzes_v10_1', `${user.uid}_${fatwaId}_${jobSlug}_v10.1_20260617`),
        doc(db, 'quizzes_v10', `${user.uid}_${fatwaId}_${jobSlug}_v10.0_20260617`),
        doc(db, 'quizzes_v9', `${user.uid}_${fatwaId}_${jobSlug}_v9.0_20260617`),
        doc(db, 'quizzes_v8', `${user.uid}_${fatwaId}_${jobSlug}_v8.0_20260617`),
        doc(db, 'quizzes_v7', `${user.uid}_${fatwaId}_${jobSlug}_v7.3_20260616`),
        doc(db, 'quizzes_v6', `${user.uid}_${fatwaId}_v6_20260616`),
        doc(db, 'quizzes_v5', `${user.email}_${fatwaId}`)
    ];

    try {
        const batch = writeBatch(db);
        for (const ref of toDelete) {
            batch.delete(ref);
        }
        await batch.commit();
        console.log(`[${VERSION_LABEL}] Cache clean-up completed successfully using writeBatch.`);
    } catch (e) {
        console.warn(`[${VERSION_LABEL}] Gagal membersihkan cache dengan writeBatch:`, e);
    }
}

export async function preGenerateFullSharedQuiz(fatwaId, fatwaText, abortSignal = null) {
    const safeText = truncateAtSentence(fatwaText, 3500);
    const user = await waitAndGetCurrentUser();

    console.log(`[${VERSION_LABEL}] Generating full 10-question quiz (pure) for Materi #${fatwaId}...`);
    
    const sharedSeed = String(fatwaId) + "_umum_" + PROMPT_REVISION;
    const scenarioDNA = generateScenarioDNA(sharedSeed);
    const totalPenerapan = scenarioDNA.filter(d => d.type === "penerapan").length;
    const materialSnippet = truncateAtSentence(safeText, 3500);

    const extractedAnalysis = await _extractMaterialAnalysis(safeText, totalPenerapan);
    _enrichDNAWithMaterial(scenarioDNA, extractedAnalysis, sharedSeed, {
        episodeOffset: 0
    });

    // 1. Generate Batch 1 (Q1-Q4)
    const dna1 = scenarioDNA.slice(0, 4);
    const { questions: batch1 } = await _generateBatch({
        dnaEpisodes:      dna1,
        episodeOffset:    0,
        userJob:          "umum",
        currentSeed:      sharedSeed,
        usedProtagonists: [],
        previousQuestions: [],
        materialAnalysis: extractedAnalysis,
        materialSnippet,
        abortSignal
    });

    const usedNames = batch1
        .filter(q => q.type === "penerapan")
        .map(q => q.meta?.protagonist)
        .filter(Boolean);

    // 2. Generate Batch 2 (Q5-Q7)
    const dna2 = scenarioDNA.slice(4, 7);
    const { questions: batch2 } = await _generateBatch({
        dnaEpisodes:      dna2,
        episodeOffset:    4,
        userJob:          "umum",
        currentSeed:      sharedSeed,
        usedProtagonists: usedNames,
        previousQuestions: batch1,
        materialAnalysis: extractedAnalysis,
        materialSnippet,
        skipSemanticValidation: true,
        abortSignal
    });

    const allUsedNames = [
        ...usedNames,
        ...batch2.filter(q => q.type === "penerapan").map(q => q.meta?.protagonist).filter(Boolean)
    ];
    const previousQ = [...batch1, ...batch2];

    // 3. Generate Batch 3 (Q8-Q10)
    const dna3 = scenarioDNA.slice(7, 10);
    const { questions: batch3 } = await _generateBatch({
        dnaEpisodes:      dna3,
        episodeOffset:    7,
        userJob:          "umum",
        currentSeed:      sharedSeed,
        usedProtagonists: allUsedNames,
        previousQuestions: previousQ,
        materialAnalysis: extractedAnalysis,
        materialSnippet,
        skipSemanticValidation: true,
        abortSignal
    });

    const fullQuestions = [...batch1, ...batch2, ...batch3];

    console.log(`[${VERSION_LABEL}] Full 10-question shared quiz generated (pure).`);
    return {
        schemaVersion: '3.0.0',
        type: 'material-quiz',
        fatwaId: String(fatwaId),
        questions: fullQuestions,
        materialDNA: extractedAnalysis,
        scenarioDNA: scenarioDNA
    };
}

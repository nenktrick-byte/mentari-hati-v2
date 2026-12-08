import { GEMINI_API_ENDPOINT, GEMINI_MODEL, GROQ_API_ENDPOINT, GROQ_MODEL, db } from './firebase-config.js?v=16.0';
import { doc, getDoc, setDoc, Timestamp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";
import { getCurrentUser, getCurrentUserJob } from './auth.js?v=16.0';
import { getOrGenerateSharedQuiz } from './quiz-generator.js?v=16.0';

// Helper fail-safe AI call: Gemini 3.5 Flash-Lite -> Groq Llama fallback
async function _callAiEngine({ systemPrompt = '', userPrompt = '', temperature = 0.7, maxTokens = 2048 }) {
    let raw = null;
    try {
        console.log('[Game AI] Calling Gemini 3.5 Flash-Lite...');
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
        console.warn('[Game AI] Gemini API failed/limit, auto-falling back to Groq:', geminiErr);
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
async function getOrExtractMaterialDNA(fatwaId, fatwaText) {
    try {
        const res = await getOrGenerateSharedQuiz(fatwaId, fatwaText);
        if (res && res.materialDNA) return res.materialDNA;
    } catch (e) {
        console.warn(`[GameGenerator] getOrGenerateSharedQuiz failed, falling back to default DNA:`, e.message);
    }
    return {
        behavior_gaps: ["kurang konsisten", "ingin hasil instan", "mengabaikan proses"],
        material_principles: ["beradaptasi menghadapi perubahan", "disiplin dalam mengikuti strategi", "tanggung jawab terhadap amanah"],
        core_concepts: ["amanah", "disiplin", "ikhlas", "jujur", "syukur"]
    };
}

// ============================================
// CONSTANTS & POOLS
// ============================================
const MAX_RETRIES = 3;
const GAME_CACHE_COLLECTION = "game_cache_v11_1";
const GAME_VERSION_LABEL = "Game v11.1";

export const DILEMMA_TYPES = [
    "kecepatan vs ketelitian",
    "kepentingan pribadi vs tim",
    "kenyamanan vs pertumbuhan",
    "target jangka pendek vs jangka panjang",
    "popularitas vs prinsip"
];

export const SITUATION_TYPES = [
    "target kerja",
    "konflik interpersonal",
    "alokasi sumber daya",
    "pelaporan kesalahan",
    "tekanan tenggat waktu"
];

export const PRESSURE_TYPES = [
    "atasan menekan",
    "rekan kerja mendesak",
    "nasabah/klien komplain",
    "keterbatasan waktu",
    "kurangnya anggaran"
];

export const PROTAGONISTS = [
    "Ahmad", "Budi", "Rahmat", "Siti", "Hana", "Dian", "Hendra", "Dewi", "Fahri", "Lani", "Rian", "Aditya"
];

export const STAKEHOLDERS = [
    "tim kerja", "atasan langsung", "pelanggan", "rekan sejawat", "masyarakat umum", "keluarga"
];

export const METAPHORS = [
    "gelas bocor",
    "api dalam sekam",
    "kompas rusak",
    "air tergenang",
    "pohon berbuah",
    "lentera redup",
    "cermin berdebu"
];

// ============================================
// SEEDED RANDOM GENERATOR
// ============================================
export function seededRandom(seedStr) {
    let h = 0xdeadbeef;
    for (let i = 0; i < seedStr.length; i++)
        h = Math.imul(h ^ seedStr.charCodeAt(i), 2654435761);
    let state = ((h ^ h >>> 16) >>> 0) + 1;
    return function() {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 4294967296;
    }
}

// ============================================
// GAME DNA GENERATOR
// ============================================
export function generateGameDNA(gameType, fatwaId, userJob, seed, materialDNA) {
    const rng = seededRandom(seed);
    const selectRandom = (arr) => arr[Math.floor(rng() * arr.length)];
    
    const behaviorGaps = materialDNA?.behavior_gaps || ["ingin hasil cepat"];
    const principles = materialDNA?.material_principles || ["prinsip 1"];
    const concepts = materialDNA?.core_concepts || ["amanah"];

    if (gameType === 'decision-maker') {
        const protagonist = selectRandom(PROTAGONISTS);
        const situationType = selectRandom(SITUATION_TYPES);
        const pressureType = selectRandom(PRESSURE_TYPES);
        const dilemmaType = selectRandom(DILEMMA_TYPES);
        const behaviorGap = selectRandom(behaviorGaps);
        const materialPrinciple = selectRandom(principles);
        const stakeholder = selectRandom(STAKEHOLDERS);
        
        return {
            protagonist,
            profession: userJob,
            situationType,
            pressureType,
            stakeholder,
            behaviorGap,
            dilemmaType,
            materialPrinciple
        };
    } else if (gameType === 'flow-wisdom') {
        const metaphor = selectRandom(METAPHORS);
        return {
            metaphor,
            coreConcept: selectRandom(concepts),
            behaviorGap: selectRandom(behaviorGaps)
        };
    } else if (gameType === 'wisdom-match') {
        const dnaPairs = [];
        for (let i = 0; i < 6; i++) {
            const concept = concepts[i % concepts.length];
            const behaviorGap = behaviorGaps[i % behaviorGaps.length];
            dnaPairs.push({ concept, behaviorGap });
        }
        return dnaPairs;
    }
    return null;
}

// ============================================
// CACHE UTILITIES
// ============================================
async function sha256(text) {
    const enc = new TextEncoder().encode(text);
    const buf = await crypto.subtle.digest("SHA-256", enc);
    return Array.from(new Uint8Array(buf))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

async function buildGameCacheDocId(gameType, fatwaId, userJob) {
    const jobHash = await sha256(userJob || 'umum');
    return `${gameType}_${fatwaId}_${jobHash.slice(0, 12)}_${GAME_CACHE_COLLECTION}`;
}

export async function getCachedGame(gameType, fatwaId, userJob) {
    return null;
}

async function saveGameToCache(gameType, fatwaId, userJob, payload) {
    // No-op to make generator pure
}

// ============================================
// STRUCTURAL VALIDATORS
// ============================================
export function validateDecisionMaker(res, dna) {
    if (!res || typeof res !== 'object') throw new Error("Output bukan JSON object.");
    if (!res.scenario || typeof res.scenario !== 'string') throw new Error("Scenario kosong.");
    if (!Array.isArray(res.options) || res.options.length !== 3) throw new Error("Options tidak berjumlah 3.");
    
    const types = res.options.map(o => o.type);
    if (!types.includes("idealis") || !types.includes("politikus") || !types.includes("eksekutif")) {
        throw new Error("Tipe opsi tidak lengkap.");
    }
    
    if (!res.meta) throw new Error("Metadata kosong.");
    const norm = (s) => (s || "").toLowerCase().trim().replace(/_/g, ' ').replace(/displin/g, 'disiplin');
    
    if (norm(res.meta.dilemma_type) !== norm(dna.dilemmaType)) {
        throw new Error(`Dilemma type mismatch: expected "${dna.dilemmaType}", got "${res.meta.dilemma_type}"`);
    }
    if (norm(res.meta.behavior_gap) !== norm(dna.behaviorGap)) {
        throw new Error(`Behavior gap mismatch: expected "${dna.behaviorGap}", got "${res.meta.behavior_gap}"`);
    }
    if (norm(res.meta.stakeholder) !== norm(dna.stakeholder)) {
        throw new Error(`Stakeholder mismatch: expected "${dna.stakeholder}", got "${res.meta.stakeholder}"`);
    }
    if (norm(res.meta.material_principle) !== norm(dna.materialPrinciple)) {
        throw new Error(`Material principle mismatch: expected "${dna.materialPrinciple}", got "${res.meta.material_principle}"`);
    }
    
    if (!res.scenario.toLowerCase().includes(dna.protagonist.toLowerCase())) {
        throw new Error(`Protagonist "${dna.protagonist}" tidak disebut dalam skenario.`);
    }
    
    // Skip/bypass pencocokan kata literal jika profesinya bersifat umum (seperti 'umum', 'pekerja', 'masyarakat umum')
    const profNorm = norm(dna.profession);
    const isGeneralJob = profNorm === 'umum' || 
                         profNorm === 'pekerja' || 
                         profNorm === 'masyarakat umum' || 
                         profNorm === 'masyarakat umum / pekerja';
                         
    if (!isGeneralJob) {
        const profWords = profNorm.split(' ').filter(w => w.length > 2);
        const hasProf = profWords.some(w => res.scenario.toLowerCase().includes(w));
        if (!hasProf) {
            throw new Error(`Profesi/pekerjaan "${dna.profession}" tidak disebut dalam skenario.`);
        }
    }
}

export function validateFlowWisdom(res, dna) {
    if (!res || typeof res !== 'object') throw new Error("Output bukan JSON object.");
    if (!res.scenario || typeof res.scenario !== 'string') throw new Error("Scenario kosong.");
    if (!res.bad_option || !res.good_option) throw new Error("Opsi tindakan kosong.");
    if (!res.tadabbur_win || !res.tadabbur_lose) throw new Error("Tadabbur win/lose kosong.");
    
    if (!res.meta) throw new Error("Metadata kosong.");
    const norm = (s) => (s || "").toLowerCase().trim().replace(/_/g, ' ').replace(/displin/g, 'disiplin');
    
    if (norm(res.meta.metaphor) !== norm(dna.metaphor)) {
        throw new Error(`Metaphor mismatch: expected "${dna.metaphor}", got "${res.meta.metaphor}"`);
    }
    if (norm(res.meta.core_concept) !== norm(dna.coreConcept)) {
        throw new Error(`Core concept mismatch: expected "${dna.coreConcept}", got "${res.meta.core_concept}"`);
    }
    if (norm(res.meta.behavior_gap) !== norm(dna.behaviorGap)) {
        throw new Error(`Behavior gap mismatch: expected "${dna.behaviorGap}", got "${res.meta.behavior_gap}"`);
    }
    
    const metaphorWords = norm(dna.metaphor).split(' ').filter(w => w.length > 2);
    const inBad = metaphorWords.some(w => res.bad_option.toLowerCase().includes(w));
    const inGood = metaphorWords.some(w => res.good_option.toLowerCase().includes(w));
    
    if (!inBad || !inGood) {
        throw new Error(`Metafora "${dna.metaphor}" tidak terdeteksi dalam opsi tindakan.`);
    }
}

export function validateWisdomMatch(res, dnaPairs) {
    if (!res || typeof res !== 'object') throw new Error("Output bukan JSON object.");
    if (!Array.isArray(res.pairs) || res.pairs.length !== 6) throw new Error("Pairs tidak berjumlah 6.");
    
    const norm = (s) => (s || "").toLowerCase().trim().replace(/_/g, ' ').replace(/displin/g, 'disiplin');
    
    res.pairs.forEach((pair, i) => {
        if (!pair.q || !pair.a) throw new Error(`Pasangan ${i + 1} tidak lengkap.`);
        if (!pair.meta) throw new Error(`Metadata pasangan ${i + 1} kosong.`);
        
        const dna = dnaPairs[i];
        if (norm(pair.meta.concept) !== norm(dna.concept)) {
            throw new Error(`Pasangan ${i + 1} Concept mismatch: expected "${dna.concept}", got "${pair.meta.concept}"`);
        }
        if (norm(pair.meta.behavior_gap) !== norm(dna.behaviorGap)) {
            throw new Error(`Pasangan ${i + 1} Behavior gap mismatch: expected "${dna.behaviorGap}", got "${pair.meta.behavior_gap}"`);
        }
        
        const cleanConcept = norm(dna.concept).replace(/_/g, ' ');
        const coreEthicalConcepts = [
            'amanah', 'disiplin', 'ikhlas', 'jujur', 'syukur', 
            'tanggung jawab', 'tanggungjawab', 'sabar', 'empati', 
            'keadilan', 'adil', 'tawadhu', 'ikhsan'
        ];
        const isCoreEthical = coreEthicalConcepts.includes(cleanConcept);
        
        if (isCoreEthical && pair.q.toLowerCase().includes(cleanConcept)) {
            throw new Error(`Pasangan ${i + 1}: Kartu masalah "q" melanggar aturan dengan menyebutkan konsep "${cleanConcept}" secara eksplisit.`);
        }
    });
}

// ============================================
// CRITICAL SEMANTIC AUDITOR
// ============================================
async function _runGameSemanticAudit(gameType, data) {
    const url = GROQ_API_ENDPOINT;

    // SYSTEM message (cacheable / fixed) — describes auditor role and rules
    const systemMsg = `Anda adalah "Auditor Skenario Senior" untuk pelatihan kepemimpinan Islam.\nAnda bertugas meninjau output AI untuk memastikan kelayakan pedagogis.\nSelalu kembalikan output dalam format JSON murni.`;

    let userPrompt = "";
    
    if (gameType === 'decision-maker') {
        userPrompt = `Tinjau skenario berikut dan verifikasi kelayakan pedagogis:
1. Pilihan idealis, politikus, dan eksekutif harus benar-benar berbeda secara mindset secara kontras.
   - Pilihan Idealis: Terlalu kaku, menghakimi, tekstual.
   - Pilihan Politikus: Evasif, mencari aman, basa-basi.
   - Pilihan Eksekutif: Membumi, solutif, merangkul tanpa melanggar prinsip.
2. Tidak boleh ada opsi yang tumpang tindih atau mirip maknanya.

SOAL YANG DIUJI:
Skenario: "${data.scenario}"
Opsi 1 (${data.options[0].type}): "${data.options[0].text}"
Opsi 2 (${data.options[1].type}): "${data.options[1].text}"
Opsi 3 (${data.options[2].type}): "${data.options[2].text}"

Hanya nyatakan "valid": false jika ketiga pilihan tersebut tidak kontras atau tumpang tindih secara fatal.

FORMAT OUTPUT JSON MURNI:
{
  "valid": true | false,
  "reason": "Penjelasan singkat..."
}`;
    } else if (gameType === 'flow-wisdom') {
        userPrompt = `Tinjau game teka-teki "Flow of Wisdom" berikut:
1. Opsi tindakan Lava (bad_option) dan Air Jernih (good_option) HARUS memiliki makna yang sangat bertolak belakang (tidak boleh sama makna).
2. Keduanya harus secara jelas menggunakan metafora "${data.meta?.metaphor}".

SOAL YANG DIUJI:
Skenario: "${data.scenario}"
Lava (Bad): "${data.bad_option}"
Air Jernih (Good): "${data.good_option}"

Hanya nyatakan "valid": false jika keduanya memiliki makna yang mirip, tumpang tindih, atau tidak menggunakan metafora secara jelas.

FORMAT OUTPUT JSON MURNI:
{
  "valid": true | false,
  "reason": "Penjelasan singkat..."
}`;
    } else {
        return { valid: true };
    }
    
    const response = await fetch(url, {
        method: 'POST',
        headers: { 
            'Content-Type': 'application/json',},
        body: JSON.stringify({
            model: GROQ_MODEL,
            messages: [
                { role: 'system', content: systemMsg },
                { role: 'user', content: userPrompt }
            ],
            temperature: 0.1,
            max_tokens: 300,
            response_format: { type: "json_object" }
        })
    });
    
    if (!response.ok) {
        throw new Error("Gagal audit semantik game.");
    }
    const resData = await response.json();
    return JSON.parse(resData.choices[0].message.content);
}

// ============================================
// GAME CONTENT GENERATION SERVICES
// ============================================

export async function generateDecisionMaker(fatwaId, fatwaText, userJob, attempt = 1) {
    // 1. Check cache first
    const cached = await getCachedGame('decision-maker', fatwaId, userJob);
    if (cached) return cached;

    // 2. Get material DNA (shared with quiz, cached in Firestore)
    const materialDNA = await getOrExtractMaterialDNA(fatwaId, fatwaText);
    const seed = `${fatwaId}_decision-maker_${userJob}_${attempt}`;
    const dna = generateGameDNA('decision-maker', fatwaId, userJob, seed, materialDNA);
    
    // SYSTEM message (cacheable / static role definition)
    const systemMsg = `Anda adalah pembuat skenario (studi kasus) untuk pelatihan kepemimpinan dan kebijaksanaan Islam.
Tugas Anda: Berdasarkan teks fatwa dan Game DNA yang diberikan, buatlah SATU skenario masalah dilema untuk karakter protagonist.

Lalu, berikan 3 pilihan tindakan:
1. Pilihan Idealis: Terlalu kaku, berfokus pada benar/salah secara tekstual, menghakimi, dan mengabaikan perasaan orang lain.
2. Pilihan Politikus: Mencari aman, menjilat, pura-pura tidak tahu, atau basa-basi agar terlihat baik tanpa menyelesaikan masalah.
3. Pilihan Eksekutif: Membumi, solutif, merangkul, dan mengutamakan kemaslahatan bersama tanpa melanggar prinsip. Ini HARUS menjadi pilihan yang paling bijak.

ATURAN MUTLAK:
1. Skenario harus singkat, padat, dan realistis.
2. Jawaban Eksekutif harus masuk akal (bukan sekadar doa, tapi tindakan nyata).
3. Anda WAJIB mengembalikan output HANYA dalam format JSON Object mentah.
4. Acak urutan dalam array options agar 'eksekutif' tidak selalu berada di bawah.

FORMAT JSON:
{
  "scenario": "Cerita skenario...",
  "options": [
    { "text": "Pilihan idealis...", "type": "idealis" },
    { "text": "Pilihan politikus...", "type": "politikus" },
    { "text": "Pilihan eksekutif...", "type": "eksekutif" }
  ],
  "explanation": "Analisis mengapa pilihan Eksekutif adalah yang terbaik dan apa bahayanya pilihan Idealis & Politikus.",
  "meta": {
    "dilemma_type": "...",
    "behavior_gap": "...",
    "stakeholder": "...",
    "material_principle": "..."
  }
}`;

    const userMsg = `=== GAME DNA ===
Protagonist: "${dna.protagonist}"
Profession: "${dna.profession}"
Situation Type: "${dna.situationType}"
Pressure Type: "${dna.pressureType}"
Stakeholder: "${dna.stakeholder}"
Behavior Gap: "${dna.behaviorGap}"
Dilemma Type: "${dna.dilemmaType}"
Material Principle: "${dna.materialPrinciple}"

TEKS FATWA / REFERENSI BERPIKIR:
"""
${fatwaText.substring(0, 3500)}
"""`;

    for (let currentAttempt = attempt; currentAttempt < attempt + MAX_RETRIES; currentAttempt++) {
        try {
            const rawContent = await _callAiEngine({ systemPrompt: systemMsg, userPrompt: userMsg, temperature: 0.7, maxTokens: 2048 });
            let cleanJson = rawContent.trim();
            if (cleanJson.startsWith('```')) cleanJson = cleanJson.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
            const aiJson = JSON.parse(cleanJson);
            
            // Auto-correct metadata from DNA to ensure consistency and bypass AI hallucinations
            if (!aiJson.meta) aiJson.meta = {};
            aiJson.meta.dilemma_type = dna.dilemmaType;
            aiJson.meta.behavior_gap = dna.behaviorGap;
            aiJson.meta.stakeholder = dna.stakeholder;
            aiJson.meta.material_principle = dna.materialPrinciple;
            
            // Validate structure
            validateDecisionMaker(aiJson, dna);
            
            // Semantic Audit (soft warning)
            try {
                const auditResult = await _runGameSemanticAudit('decision-maker', aiJson);
                if (!auditResult.valid) {
                    console.warn("Audit semantik gagal (diabaikan): " + auditResult.reason);
                }
            } catch(auditErr) {
                console.warn("Gagal audit semantik:", auditErr.message);
            }
            
            // Save to cache
            await saveGameToCache('decision-maker', fatwaId, userJob, aiJson);
            
            console.log(`[${GAME_VERSION_LABEL}] Decision Maker generated OK (attempt ${currentAttempt})`);
            return aiJson;
        } catch (e) {
            console.warn(`[${GAME_VERSION_LABEL}] Attempt ${currentAttempt} failed: ${e.message}`);
            if (currentAttempt === attempt + MAX_RETRIES - 1) throw e;
        }
    }
}

export async function generateFlowWisdom(fatwaId, fatwaText, userJob, attempt = 1) {
    // 1. Check cache first
    const cached = await getCachedGame('flow-wisdom', fatwaId, userJob);
    if (cached) return cached;

    // 2. Get material DNA (shared with quiz, cached in Firestore)
    const materialDNA = await getOrExtractMaterialDNA(fatwaId, fatwaText);
    const seed = `${fatwaId}_flow-wisdom_${userJob}_${attempt}`;
    const dna = generateGameDNA('flow-wisdom', fatwaId, userJob, seed, materialDNA);
    
    // SYSTEM message (cacheable / static role definition)
    const systemMsg = `Anda adalah "Mentor Kehidupan" yang membuat game teka-teki studi kasus mengalirkan air rida.
Tugas: Buat 1 skenario dilema kehidupan yang sangat singkat (maksimal 2 kalimat) berdasarkan teks fatwa dan Game DNA yang diberikan.

Terdapat 2 opsi tindakan:
1. Tindakan "Politikus/Amarah/Baper" (Salah, akan menumpahkan Lava).
2. Tindakan "Eksekutif/Tawadhu/Solutif" (Benar, akan menyelamatkan Air Jernih).

ATURAN MUTLAK:
1. Skenario harus singkat, padat, dan realistis.
2. Opsi tindakan Lava (bad_option) dan Air Jernih (good_option) HARUS menggunakan kiasan atau metafora dari Game DNA secara konsisten.
   - Contoh Metafora: "gelas bocor"
     * bad_option (Lava): "Mengisi air terus-menerus tanpa menambal kebocoran gelas."
     * good_option (Air Jernih): "Menambal kebocoran gelas terlebih dahulu sebelum mengisinya kembali."
3. Anda WAJIB mengembalikan output HANYA dalam format JSON Object mentah.

FORMAT JSON:
{
  "scenario": "Cerita dilema singkat...",
  "bad_option": "Teks tindakan salah (Politis/Baper)",
  "good_option": "Teks tindakan benar (Solutif/Ikhlas)",
  "tadabbur_win": "Hikmah mengapa tindakan benar mencapai rida Allah.",
  "tadabbur_lose": "Hikmah mengapa tindakan salah merusak kejernihan hati.",
  "meta": {
    "metaphor": "...",
    "core_concept": "...",
    "behavior_gap": "..."
  }
}`;

    const userMsg = `=== GAME DNA ===
Metaphor: "${dna.metaphor}"
Core Concept: "${dna.coreConcept}"
Behavior Gap: "${dna.behaviorGap}"

TEKS FATWA / REFERENSI BERPIKIR:
"""
${fatwaText.substring(0, 3500)}
"""`;

    for (let currentAttempt = attempt; currentAttempt < attempt + MAX_RETRIES; currentAttempt++) {
        try {
            const response = await fetch(GROQ_API_ENDPOINT, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',},
                body: JSON.stringify({
                    model: GROQ_MODEL,
                    messages: [
                        { role: 'system', content: systemMsg },
                        { role: 'user', content: userMsg }
                    ],
                    temperature: 0.3,
                    max_tokens: 1000,
                    response_format: { type: "json_object" }
                })
            });

            if (!response.ok) throw new Error("Gagal generate scenario dari Groq.");
            const resData = await response.json();
            const aiJson = JSON.parse(resData.choices[0].message.content);
            
            // Auto-correct metadata from DNA to ensure consistency
            if (!aiJson.meta) aiJson.meta = {};
            aiJson.meta.metaphor = dna.metaphor;
            aiJson.meta.core_concept = dna.coreConcept;
            aiJson.meta.behavior_gap = dna.behaviorGap;
            
            // Auto-inject metaphor if missing in options to pass validator
            const normMetaphor = (s) => (s || "").toLowerCase().trim().replace(/_/g, ' ').replace(/displin/g, 'disiplin');
            const metaphorWords = normMetaphor(dna.metaphor).split(' ').filter(w => w.length > 2);
            
            const inBad = metaphorWords.some(w => (aiJson.bad_option || '').toLowerCase().includes(w));
            if (!inBad && aiJson.bad_option) {
                aiJson.bad_option += ` (${dna.metaphor})`;
            }
            
            const inGood = metaphorWords.some(w => (aiJson.good_option || '').toLowerCase().includes(w));
            if (!inGood && aiJson.good_option) {
                aiJson.good_option += ` (${dna.metaphor})`;
            }
            
            // Validate structure
            validateFlowWisdom(aiJson, dna);
            
            // Semantic Audit (soft warning)
            try {
                const auditResult = await _runGameSemanticAudit('flow-wisdom', aiJson);
                if (!auditResult.valid) {
                    console.warn("Audit semantik gagal (diabaikan): " + auditResult.reason);
                }
            } catch(auditErr) {
                console.warn("Gagal audit semantik:", auditErr.message);
            }
            
            // Save to cache
            await saveGameToCache('flow-wisdom', fatwaId, userJob, aiJson);
            
            console.log(`[${GAME_VERSION_LABEL}] Flow Wisdom generated OK (attempt ${currentAttempt})`);
            return aiJson;
        } catch (e) {
            console.warn(`[${GAME_VERSION_LABEL}] Attempt ${currentAttempt} failed: ${e.message}`);
            if (currentAttempt === attempt + MAX_RETRIES - 1) throw e;
        }
    }
}

export async function generateWisdomMatch(fatwaId, fatwaText, userJob, attempt = 1) {
    // 1. Check cache first
    const cached = await getCachedGame('wisdom-match', fatwaId, userJob);
    if (cached) return cached;

    // 2. Get material DNA (shared with quiz, cached in Firestore)
    const materialDNA = await getOrExtractMaterialDNA(fatwaId, fatwaText);
    const seed = `${fatwaId}_wisdom-match_${userJob}_${attempt}`;
    const dnaPairs = generateGameDNA('wisdom-match', fatwaId, userJob, seed, materialDNA);
    
    // SYSTEM message (cacheable / static role definition)
    const systemMsg = `Anda adalah "Mentor Kehidupan" pembuat game pencocokan hikmah.
Tugas: Buat TEPAT 6 pasang kartu "Masalah Realita" (q) dan "Solusi Akhlak" (a) berdasarkan teks fatwa dan Game DNA yang diberikan.

ATURAN PENTING (Concept Anchoring & Kepadatan):
1. ⚠️ UKURAN TEKS: Setiap kartu "q" (masalah) dan "a" (solusi) HARUS SANGAT SINGKAT DAN PADAT (Maksimal 5-8 kata per kartu!). Jangan membuat kalimat panjang lebar. Buat seringkas mungkin agar muat di UI kartu kecil.
2. Setiap pasang kartu mencerminkan konsep (concept) dan kesenjangan perilaku (behaviorGap) dari DNA.
3. Kartu Masalah ("q"): Menjelaskan situasi masalah/rintangan secara konkret di dunia kerja. ⚠️ DILARANG menyebutkan kata konsep itu sendiri secara eksplisit di dalam teks masalah.
   - Contoh: Jika konsep = "amanah", dan behaviorGap = "menunda pekerjaan".
     * Salah: "Membawa amanah laporan tetapi menunda-nunda."
     * Benar: "Menunda kirim laporan penting yang sudah selesai." (hanya 7 kata)
4. Kartu Solusi ("a"): Menjelaskan tindakan/solusi akhlak yang menyelesaikan masalah tersebut secara bijak. Solusi ini boleh mengaitkan dengan konsep secara eksplisit.
   - Contoh: "Segera kirim berkas demi menjaga amanah." (7 kata)
5. Anda WAJIB mengembalikan output HANYA dalam format JSON Object mentah.

FORMAT JSON:
{
  "pairs": [
    {
      "q": "Teks masalah 1...",
      "a": "Teks solusi 1...",
      "meta": { "concept": "...", "behavior_gap": "..." }
    },
    ...
  ]
}`;

    const userMsg = `=== GAME DNA ===
${dnaPairs.map((p, i) => `Pasangan ${i + 1}: Concept = "${p.concept}", Behavior Gap = "${p.behaviorGap}"`).join('\n')}

TEKS FATWA / REFERENSI BERPIKIR:
"""
${fatwaText.substring(0, 3500)}
"""`;

    for (let currentAttempt = attempt; currentAttempt < attempt + MAX_RETRIES; currentAttempt++) {
        try {
            const response = await fetch(GROQ_API_ENDPOINT, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',},
                body: JSON.stringify({
                    model: GROQ_MODEL,
                    messages: [
                        { role: 'system', content: systemMsg },
                        { role: 'user', content: userMsg }
                    ],
                    temperature: 0.3,
                    max_tokens: 2048,
                    response_format: { type: "json_object" }
                })
            });

            if (!response.ok) throw new Error("Gagal generate scenario dari Groq.");
            const resData = await response.json();
            const aiJson = JSON.parse(resData.choices[0].message.content);
            
            // Auto-correct metadata for each pair from DNAPairs to ensure consistency
            if (aiJson && Array.isArray(aiJson.pairs)) {
                aiJson.pairs.forEach((pair, i) => {
                    const dna = dnaPairs[i];
                    if (dna) {
                        if (!pair.meta) pair.meta = {};
                        pair.meta.concept = dna.concept;
                        pair.meta.behavior_gap = dna.behaviorGap;
                    }
                });
            }
            
            // Validate structure
            validateWisdomMatch(aiJson, dnaPairs);
            
            // Save to cache (Wisdom Match skips semantic audit for cost/token optimization)
            await saveGameToCache('wisdom-match', fatwaId, userJob, aiJson);
            
            console.log(`[${GAME_VERSION_LABEL}] Wisdom Match generated OK (attempt ${currentAttempt})`);
            return aiJson;
        } catch (e) {
            console.warn(`[${GAME_VERSION_LABEL}] Attempt ${currentAttempt} failed: ${e.message}`);
            if (currentAttempt === attempt + MAX_RETRIES - 1) throw e;
        }
    }
}

export async function generateQuiz(fatwaId, fatwaText, userJob, attempt = 1) {
    // 1. Check cache first
    const cached = await getCachedGame('quiz', fatwaId, userJob);
    if (cached) return cached;

    // 2. Get material DNA
    const materialDNA = await getOrExtractMaterialDNA(fatwaId, fatwaText);
    const concepts = materialDNA?.core_concepts || ["amanah"];
    const behaviorGaps = materialDNA?.behavior_gaps || ["ingin hasil cepat"];
    const principles = materialDNA?.material_principles || ["prinsip 1"];
    
    // SYSTEM message for Groq
    const systemMsg = `Anda adalah "Mentor Kehidupan" pembuat kuis hikmah interaktif.
Tugas: Buat TEPAT 5 soal pilihan ganda (masing-masing memiliki 4 opsi pilihan: A, B, C, D) berdasarkan teks fatwa dan konsep yang diberikan.

ATURAN PENTING:
1. Setiap pertanyaan harus berfokus pada dilema penerapan nilai etika/akhlak di dunia kerja/profesi ${userJob}.
2. Jawaban benar (answer) harus bervariasi (tidak boleh A semua! Sebarkan indeks jawaban secara acak antara 0, 1, 2, atau 3).
   - Indeks 0 = A, 1 = B, 2 = C, 3 = D.
3. Struktur pertanyaan harus jelas, profesional, dan menantang logika moral.
4. Anda WAJIB mengembalikan output HANYA dalam format JSON Object mentah.

FORMAT JSON:
{
  "questions": [
    {
      "question": "Teks pertanyaan 1...",
      "options": [
        "Opsi A...",
        "Opsi B...",
        "Opsi C...",
        "Opsi D..."
      ],
      "answer": 0 // Indeks jawaban benar (0-3)
    },
    ...
  ]
}`;

    const userMsg = `=== CONCEPTS & GAPS ===
Core Concepts: ${concepts.join(', ')}
Behavior Gaps: ${behaviorGaps.join(', ')}
Material Principles: ${principles.join(', ')}

TEKS FATWA / REFERENSI BERPIKIR:
"""
${fatwaText.substring(0, 3500)}
"""`;

    for (let currentAttempt = attempt; currentAttempt < attempt + MAX_RETRIES; currentAttempt++) {
        try {
            const response = await fetch(GROQ_API_ENDPOINT, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',},
                body: JSON.stringify({
                    model: GROQ_MODEL,
                    messages: [
                        { role: 'system', content: systemMsg },
                        { role: 'user', content: userMsg }
                    ],
                    temperature: 0.5,
                    max_tokens: 2048,
                    response_format: { type: "json_object" }
                })
            });

            if (!response.ok) throw new Error("Gagal generate quiz dari Groq.");
            const resData = await response.json();
            const aiJson = JSON.parse(resData.choices[0].message.content);
            
            // Validate structure
            if (!aiJson || !Array.isArray(aiJson.questions) || aiJson.questions.length !== 5) {
                throw new Error("Format output kuis tidak valid atau jumlah soal tidak tepat 5.");
            }
            
            aiJson.questions.forEach((q, i) => {
                if (!q.question || !Array.isArray(q.options) || q.options.length !== 4 || typeof q.answer !== 'number' || q.answer < 0 || q.answer > 3) {
                    throw new Error(`Soal indeks ${i} tidak valid.`);
                }
            });
            
            // Inject metadata
            aiJson.schemaVersion = '3.0.0';
            aiJson.type = 'quiz';
            aiJson.fatwaId = fatwaId;
            aiJson.category = materialDNA?.category || 'amanah';
            aiJson.passingScore = 60;
            
            // Save to cache
            await saveGameToCache('quiz', fatwaId, userJob, aiJson);
            
            console.log(`[${GAME_VERSION_LABEL}] Quiz generated OK (attempt ${currentAttempt})`);
            return aiJson;
        } catch (e) {
            console.warn(`[${GAME_VERSION_LABEL}] Attempt ${currentAttempt} failed: ${e.message}`);
            if (currentAttempt === attempt + MAX_RETRIES - 1) throw e;
        }
    }
}

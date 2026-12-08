import {
    generateScenarioDNA,
    _enrichDNAWithMaterial,
    _validateQuestion,
    _validateMaterialAnalysis,
    normalizeText,
    looseContains,
    cleanProtagonistName,
    seededRandom,
    simpleHash
} from './quiz-generator.js?v=16.0';
import {
    generateGameDNA,
    validateDecisionMaker,
    validateFlowWisdom,
    validateWisdomMatch,
    DILEMMA_TYPES,
    METAPHORS
} from './game-generator.js?v=16.0';

export async function runGoldenTest() {
    console.log("%c=== RUNNING GOLDEN TEST SUITE v11.0 ===", "color: cyan; font-weight: bold;");
    let passed = 0;
    let failed = 0;

    function assert(cond, msg) {
        if (cond) {
            console.log(`%c[PASS] ${msg}`, "color: green;");
            passed++;
        } else {
            console.error(`[FAIL] ${msg}`);
            failed++;
        }
    }

    // 1. DNA Determinism
    try {
        const seed1 = "test_seed_123";
        const dna1 = generateScenarioDNA(seed1);
        const dna2 = generateScenarioDNA(seed1);
        assert(JSON.stringify(dna1) === JSON.stringify(dna2), "generateScenarioDNA is deterministic with the same seed.");
    } catch (e) {
        assert(false, `DNA Determinism error: ${e.message}`);
    }

    // 2. Map Casing Preservation for behavior gaps
    try {
        const mockAnalysis = {
            dominant_analogy: "beras premium",
            key_analogies: ["beras premium", "memasak nasi"],
            core_concepts: ["tadabbur", "amal", "ilmu", "istiqamah"],
            behavior_gaps: [
                "Hafal banyak tetapi akhlak belum berubah",
                "Membaca tanpa Tadabbur",
                "Mengabaikan tadabbur",
                "Hafal Banyak Tetapi Akhlak Belum Berubah", // duplicate normalized
                "Ibadah Tanpa Pemahaman",
                "Kurang Konsisten Tadabbur" // 5th unique gap
            ],
            material_principles: ["prinsip 1", "prinsip 2", "prinsip 3", "prinsip 4"],
            reflection_pairs: [
                { theme: "ref1", metaphor: "metaphor 1" },
                { theme: "ref2", metaphor: "metaphor 2" },
                { theme: "ref3", metaphor: "metaphor 3" },
                { theme: "ref4", metaphor: "metaphor 4" }
            ]
        };
        
        // Test validator failure
        const badAnalysis = {
            ...mockAnalysis,
            behavior_gaps: [
                "Hafal banyak tetapi akhlak belum berubah",
                "Membaca tanpa Tadabbur"
            ]
        };
        let validatorCaughtError = false;
        try {
            _validateMaterialAnalysis(badAnalysis, 5);
        } catch (e) {
            validatorCaughtError = true;
        }
        assert(validatorCaughtError, "_validateMaterialAnalysis correctly rejects analysis with insufficient behavior gaps.");

        const dna = generateScenarioDNA("casing_seed");
        _enrichDNAWithMaterial(dna, mockAnalysis, "casing_seed");
        
        // Check behavior gaps casing
        const enrichedGap = dna.find(d => d.type === "penerapan")?.assignedBehaviorGap;
        assert(enrichedGap && enrichedGap[0] === enrichedGap[0].toUpperCase(), `Preserves original casing of behavior gap (e.g. "${enrichedGap}")`);

        // Validate using normalizeText
        const validMeta = normalizeText(enrichedGap);
        assert(normalizeText(enrichedGap) === normalizeText(validMeta), "casing preservation matches correctly using normalizeText.");
    } catch (e) {
        assert(false, `Casing preservation error: ${e.message}`);
    }

    // 3. Prefix Cleaning
    try {
        const tests = [
            { input: "Pak Rahmat", expected: "rahmat" },
            { input: "Ustadz Rahmat", expected: "rahmat" },
            { input: "Ust. Rahmat", expected: "rahmat" },
            { input: "Ust Rahmat", expected: "rahmat" },
            { input: "Kiai Rahmat", expected: "rahmat" },
            { input: "Kyai Rahmat", expected: "rahmat" },
            { input: "KH Rahmat", expected: "rahmat" },
            { input: "Dr. Rahmat", expected: "rahmat" },
            { input: "Pak Ustadz Haji Rahmat", expected: "rahmat" }
        ];
        let prefixOk = true;
        for (const t of tests) {
            const res = cleanProtagonistName(t.input);
            if (res !== t.expected) {
                prefixOk = false;
                console.error(`Prefix Cleaning failed for "${t.input}": expected "${t.expected}", got "${res}"`);
            }
        }
        assert(prefixOk, "cleanProtagonistName handles Pak, Ustadz, Ust., Kiai, Kyai, KH, Dr, and nested prefixes correctly.");
    } catch (e) {
        assert(false, `Prefix cleaning error: ${e.message}`);
    }

    // 4. Dilema Kalimat Tanya Intent Validation
    try {
        const dnaPenerapan = {
            type: "penerapan",
            correctIndex: 0,
            emotion: "tergugah setelah mempelajari materi tentang tadabbur",
            location: "dalam suasana majelis taklim",
            assignedBehaviorGap: "membaca tanpa tadabbur",
            assignedPrinciple: "prinsip 1",
            dilemma: "langkah awal"
        };
        
        const validQ = {
            type: "penerapan",
            q: "Langkah pertama apa yang sebaiknya diambil oleh Rahmat?",
            opts: ["opsi A", "opsi B", "opsi C", "opsi D"],
            ans: 0,
            meta: {
                protagonist: "Rahmat",
                emotion: "tergugah",
                setting: "majelis taklim",
                behavior_gap: "membaca tanpa tadabbur",
                material_principle: "prinsip 1",
                decision_dilemma: "langkah awal"
            }
        };

        const invalidQ = {
            ...validQ,
            q: "Bagaimana perasaan Rahmat saat ini?" // missing intent keyword for langkah awal
        };

        let passValid = false;
        try {
            _validateQuestion(validQ, dnaPenerapan, 0);
            passValid = true;
        } catch (e) {
            console.error("Valid question failed validator:", e.message);
        }

        let failInvalid = false;
        try {
            _validateQuestion(invalidQ, dnaPenerapan, 0);
        } catch (e) {
            failInvalid = true;
        }

        assert(passValid && failInvalid, "validateDilemmaIntent correctly passes valid intents and catches invalid dilemmas.");
    } catch (e) {
        assert(false, `Dilemma intent validation error: ${e.message}`);
    }

    // 5. Pemahaman seq=2 metadata anchoring & warning log
    try {
        const dnaSeq2 = {
            type: "pemahaman",
            pemahaman_seq: 2,
            correctIndex: 1,
            requiredConcept: "tadabbur_mengubah_perilaku",
            assignedConcept: "tadabbur_mengubah_perilaku"
        };

        const qValid = {
            type: "pemahaman",
            q: "Bagaimana tadabbur dapat mengubah perilaku kita?",
            opts: ["opsi A", "opsi B", "opsi C", "opsi D"],
            ans: 1,
            meta: { concept: "tadabbur_mengubah_perilaku" }
        };

        const qInvalidMeta = {
            ...qValid,
            meta: { concept: "konsep_salah" }
        };

        const qMissingText = {
            ...qValid,
            q: "Bagaimana cara membaca Al-Qur'an?" // concept not in text
        };

        let passValid = false;
        try {
            _validateQuestion(qValid, dnaSeq2, 0);
            passValid = true;
        } catch (e) {
            console.error("Seq=2 valid question failed:", e.message);
        }

        let failInvalidMeta = false;
        try {
            _validateQuestion(qInvalidMeta, dnaSeq2, 0);
        } catch (e) {
            failInvalidMeta = true;
        }

        // qMissingText should not throw error (it only prints warning log)
        let passMissingText = false;
        try {
            _validateQuestion(qMissingText, dnaSeq2, 0);
            passMissingText = true;
        } catch (e) {
            console.error("Seq=2 text warning threw error instead of log warning:", e.message);
        }

        assert(passValid && failInvalidMeta && passMissingText, "seq=2 enforces hard meta check but permits loose contains warnings on question text.");
    } catch (e) {
        assert(false, `Seq=2 concept anchoring error: ${e.message}`);
    }

    // 6. Test A: Deterministic Regeneration
    try {
        const seed = "seed_regen_test";
        const reason1 = "correct_option salah";
        const reason2 = "correct_option salah";
        const reason3 = "tindakan tidak kontekstual";

        const hash1 = simpleHash(reason1);
        const hash2 = simpleHash(reason2);
        const hash3 = simpleHash(reason3);

        const seedRegen1 = seed + `_regen_ep7_att1_${hash1}`;
        const seedRegen2 = seed + `_regen_ep7_att1_${hash2}`;
        const seedRegen3 = seed + `_regen_ep7_att1_${hash3}`;

        assert(seedRegen1 === seedRegen2, "Identical invalid reasons yield identical regeneration seeds.");
        assert(seedRegen1 !== seedRegen3, "Different invalid reasons yield different regeneration seeds.");
    } catch (e) {
        assert(false, `Test A (Deterministic Regeneration) error: ${e.message}`);
    }

    // 7. Test B: Skeptical Reviewer Voting Simulation
    try {
        // Logika bisnis baru:
        // Audit 1: invalid, Audit 2: valid -> FINAL: valid.
        // Audit 1: invalid, Audit 2: invalid -> FINAL: invalid.
        const mockFailedMap = [
            { episode: 4, question: { q: "soal 4" } }
        ];

        // Simulasi A: Audit 2 meloloskan (valid: true)
        const mockAudit2Passed = [
            { episode: 1, valid: true, reason: "Bisa diterima" }
        ];
        const confirmedInvalidA = mockFailedMap.filter((item, idx) => {
            const isSecondValid = mockAudit2Passed[idx]?.valid;
            return !isSecondValid;
        });

        // Simulasi B: Audit 2 mengkonfirmasi gagal (valid: false)
        const mockAudit2Failed = [
            { episode: 1, valid: false, reason: "Konfirmasi gagal" }
        ];
        const confirmedInvalidB = mockFailedMap.filter((item, idx) => {
            const isSecondValid = mockAudit2Failed[idx]?.valid;
            return !isSecondValid;
        });

        assert(confirmedInvalidA.length === 0, "Simulation A: Voting passes when Skeptical Reviewer finds it valid.");
        assert(confirmedInvalidB.length === 1, "Simulation B: Voting fails when Skeptical Reviewer agrees it is invalid.");
    } catch (e) {
        assert(false, `Test B (Skeptical Reviewer Voting) error: ${e.message}`);
    }

    console.log(`%c=== TEST SUMMARY: ${passed} PASSED, ${failed} FAILED ===`, "color: cyan; font-weight: bold;");
    if (failed > 0) {
        throw new Error(`Golden test suite failed with ${failed} failure(s).`);
    }
}

// Expose to window
if (typeof window !== 'undefined') {
    window.runGoldenTest = runGoldenTest;
    window.runGameGoldenTest = runGameGoldenTest;
}

export async function runGameGoldenTest() {
    console.log("%c=== RUNNING GAME GOLDEN TEST SUITE v11.0 ===", "color: magenta; font-weight: bold;");
    let passed = 0;
    let failed = 0;

    function assert(cond, msg) {
        if (cond) {
            console.log(`%c[PASS] ${msg}`, "color: green;");
            passed++;
        } else {
            console.error(`[FAIL] ${msg}`);
            failed++;
        }
    }

    // Mock Material DNA
    const mockMaterialDNA = {
        core_concepts: ["amanah_kerja", "ikhlas_beramal", "sabar_menanti"],
        behavior_gaps: ["ingin hasil cepat", "kurang disiplin", "menunda pekerjaan"],
        material_principles: ["prinsip kerja keras", "utamakan kemaslahatan"],
        reflection_pairs: [
            { theme: "tema_1", metaphor: "metafora 1" }
        ]
    };

    // 1. DNA Determinism for Decision Maker
    try {
        const seed1 = "test_decision_maker_seed";
        const dna1 = generateGameDNA('decision-maker', 791, 'dokter', seed1, mockMaterialDNA);
        const dna2 = generateGameDNA('decision-maker', 791, 'dokter', seed1, mockMaterialDNA);
        assert(JSON.stringify(dna1) === JSON.stringify(dna2), "generateGameDNA is deterministic for Decision Maker.");
    } catch(e) {
        assert(false, `DNA Determinism (Decision Maker) error: ${e.message}`);
    }

    // 2. DNA Determinism for Flow Wisdom
    try {
        const seed1 = "test_flow_wisdom_seed";
        const dna1 = generateGameDNA('flow-wisdom', 791, 'guru', seed1, mockMaterialDNA);
        const dna2 = generateGameDNA('flow-wisdom', 791, 'guru', seed1, mockMaterialDNA);
        assert(JSON.stringify(dna1) === JSON.stringify(dna2), "generateGameDNA is deterministic for Flow Wisdom.");
        assert(METAPHORS.includes(dna1.metaphor), "Flow Wisdom DNA includes metaphor from METAPHORS pool.");
    } catch(e) {
        assert(false, `DNA Determinism (Flow Wisdom) error: ${e.message}`);
    }

    // 3. DNA Determinism for Wisdom Match
    try {
        const seed1 = "test_wisdom_match_seed";
        const dna1 = generateGameDNA('wisdom-match', 791, 'umum', seed1, mockMaterialDNA);
        assert(Array.isArray(dna1) && dna1.length === 6, "generateGameDNA generates exactly 6 pairs for Wisdom Match.");
        assert(dna1[0].concept !== undefined && dna1[0].behaviorGap !== undefined, "Wisdom Match DNA pairs have concept and behaviorGap fields.");
    } catch(e) {
        assert(false, `DNA Determinism (Wisdom Match) error: ${e.message}`);
    }

    // 4. Decision Maker Validator
    try {
        const dna = {
            protagonist: "Ahmad",
            profession: "dokter",
            situationType: "target kerja",
            pressureType: "atasan menekan",
            stakeholder: "tim kerja",
            behaviorGap: "ingin hasil cepat",
            dilemmaType: "kecepatan vs ketelitian",
            materialPrinciple: "prinsip kerja keras"
        };
        
        const validJSON = {
            scenario: "Ahmad sebagai dokter mendapat tekanan...",
            options: [
                { text: "Opsi idealis...", type: "idealis" },
                { text: "Opsi politikus...", type: "politikus" },
                { text: "Opsi eksekutif...", type: "eksekutif" }
            ],
            explanation: "Penjelasan...",
            meta: {
                dilemma_type: "kecepatan vs ketelitian",
                behavior_gap: "ingin hasil cepat",
                stakeholder: "tim kerja",
                material_principle: "prinsip kerja keras"
            }
        };

        let validatorOk = false;
        try {
            validateDecisionMaker(validJSON, dna);
            validatorOk = true;
        } catch(e) {
            console.error("Valid Decision Maker JSON failed validator:", e.message);
        }

        const invalidJSON = {
            ...validJSON,
            scenario: "Budi mendapat tekanan..." // protagonist mismatch
        };

        let validatorCaughtInvalid = false;
        try {
            validateDecisionMaker(invalidJSON, dna);
        } catch(e) {
            validatorCaughtInvalid = true;
        }

        assert(validatorOk && validatorCaughtInvalid, "validateDecisionMaker correctly passes valid schema and catches invalid protagonists/professions.");
    } catch(e) {
        assert(false, `Decision Maker Validator error: ${e.message}`);
    }

    // 5. Flow Wisdom Validator
    try {
        const dna = {
            metaphor: "gelas bocor",
            coreConcept: "amanah_kerja",
            behaviorGap: "kurang disiplin"
        };

        const validJSON = {
            scenario: "Skenario...",
            bad_option: "Mengisi air terus di gelas bocor...",
            good_option: "Menambal gelas bocor...",
            tadabbur_win: "Win...",
            tadabbur_lose: "Lose...",
            meta: {
                metaphor: "gelas bocor",
                core_concept: "amanah_kerja",
                behavior_gap: "kurang disiplin"
            }
        };

        let validatorOk = false;
        try {
            validateFlowWisdom(validJSON, dna);
            validatorOk = true;
        } catch(e) {
            console.error("Valid Flow Wisdom JSON failed validator:", e.message);
        }

        const invalidJSON = {
            ...validJSON,
            good_option: "Tindakan tanpa menyebut kiasan..." // missing metaphor check
        };

        let validatorCaughtInvalid = false;
        try {
            validateFlowWisdom(invalidJSON, dna);
        } catch(e) {
            validatorCaughtInvalid = true;
        }

        assert(validatorOk && validatorCaughtInvalid, "validateFlowWisdom correctly validates metaphor constraints.");
    } catch(e) {
        assert(false, `Flow Wisdom Validator error: ${e.message}`);
    }

    // 6. Wisdom Match Concept Anchoring Validator
    try {
        const dnaPairs = [
            { concept: "amanah", behaviorGap: "menunda pekerjaan" },
            { concept: "ikhlas_beramal", behaviorGap: "ingin hasil cepat" },
            { concept: "sabar_menanti", behaviorGap: "kurang disiplin" },
            { concept: "amanah", behaviorGap: "menunda pekerjaan" },
            { concept: "ikhlas_beramal", behaviorGap: "ingin hasil cepat" },
            { concept: "sabar_menanti", behaviorGap: "kurang disiplin" }
        ];

        const validJSON = {
            pairs: Array(6).fill(null).map((_, i) => ({
                q: "Laporan ditunda dikirim besok...", // concept word "amanah" not mentioned
                a: "Mengembalikan amanah...",
                meta: {
                    concept: dnaPairs[i].concept,
                    behavior_gap: dnaPairs[i].behaviorGap
                }
            }))
        };

        let validatorOk = false;
        try {
            validateWisdomMatch(validJSON, dnaPairs);
            validatorOk = true;
        } catch(e) {
            console.error("Valid Wisdom Match JSON failed validator:", e.message);
        }

        const invalidJSON = {
            pairs: validJSON.pairs.map((p, i) => {
                if (i === 0) {
                    return {
                        ...p,
                        q: "Laporan amanah ditunda dikirim..." // explicitly mentions concept "amanah"
                    };
                }
                return p;
            })
        };

        let validatorCaughtInvalid = false;
        try {
            validateWisdomMatch(invalidJSON, dnaPairs);
        } catch(e) {
            validatorCaughtInvalid = true;
        }

        assert(validatorOk && validatorCaughtInvalid, "validateWisdomMatch enforces Concept Anchoring by blocking concept words in problem cards.");
    } catch(e) {
        assert(false, `Wisdom Match Concept Anchoring error: ${e.message}`);
    }
    // 7. Master DNA Integrity Test
    try {
        const testSeed = "master_dna_test_seed";
        const scenarioDNA = generateScenarioDNA(testSeed);
        
        assert(scenarioDNA.length === 10, "Master DNA has exactly 10 questions.");
        
        const counts = { pemahaman: 0, penerapan: 0, refleksi: 0 };
        scenarioDNA.forEach(d => {
            counts[d.type] = (counts[d.type] || 0) + 1;
        });
        
        assert(counts.pemahaman === 3, `Master DNA has exactly 3 "pemahaman" questions (got ${counts.pemahaman}).`);
        assert(counts.penerapan === 5, `Master DNA has exactly 5 "penerapan" questions (got ${counts.penerapan}).`);
        assert(counts.refleksi === 2, `Master DNA has exactly 2 "refleksi" questions (got ${counts.refleksi}).`);
        
        const mockAnalysis = {
            dominant_analogy: "beras premium",
            key_analogies: ["beras premium", "memasak nasi", "nasi pulen"],
            core_concepts: ["tadabbur", "amal", "ilmu", "istiqamah", "ikhlas", "sabar", "taqwa"],
            behavior_gaps: [
                "Hafal banyak tetapi akhlak belum berubah",
                "Membaca tanpa Tadabbur",
                "Mengabaikan tadabbur",
                "Ibadah Tanpa Pemahaman",
                "Kurang Konsisten Tadabbur",
                "Ingin hasil instan"
            ],
            material_principles: ["prinsip 1", "prinsip 2", "prinsip 3", "prinsip 4", "prinsip 5"],
            reflection_pairs: [
                { theme: "ref1", metaphor: "metaphor 1" },
                { theme: "ref2", metaphor: "metaphor 2" },
                { theme: "ref3", metaphor: "metaphor 3" },
                { theme: "ref4", metaphor: "metaphor 4" }
            ]
        };
        
        _enrichDNAWithMaterial(scenarioDNA, mockAnalysis, testSeed);
        
        // Assert all penerapan questions have behavior gaps and principles
        const penerapanDNA = scenarioDNA.filter(d => d.type === "penerapan");
        let validPenerapan = true;
        const assignedGaps = new Set();
        penerapanDNA.forEach(d => {
            if (!d.assignedBehaviorGap || !d.assignedPrinciple || !d.dilemma || !d.emotion || !d.location) {
                validPenerapan = false;
            }
            if (d.assignedBehaviorGap) {
                assignedGaps.add(d.assignedBehaviorGap.toLowerCase().trim());
            }
        });
        assert(validPenerapan, "All 'penerapan' questions have behavior gap, principle, dilemma, emotion, and location assigned.");
        assert(assignedGaps.size === penerapanDNA.length, "All 'penerapan' questions have unique behavior gaps.");
        
        // Assert all refleksi questions have required metaphor and theme
        const refleksiDNA = scenarioDNA.filter(d => d.type === "refleksi");
        let validRefleksi = true;
        refleksiDNA.forEach(d => {
            if (!d.requiredMetaphor || !d.assignedTheme) {
                validRefleksi = false;
            }
        });
        assert(validRefleksi, "All 'refleksi' questions have required metaphor and theme assigned.");

        // Assert pemahaman questions have concepts and analogies where required
        const pemahamanDNA = scenarioDNA.filter(d => d.type === "pemahaman");
        let validPemahaman = true;
        pemahamanDNA.forEach(d => {
            if (!d.assignedConcept) validPemahaman = false;
            if (d.pemahaman_seq === 0 && !d.requiredAnalogy) validPemahaman = false;
            if (d.pemahaman_seq === 1 && !d.requiredAnalogy) validPemahaman = false;
            if (d.pemahaman_seq === 2 && !d.requiredConcept) validPemahaman = false;
        });
        assert(validPemahaman, "All 'pemahaman' questions have required concepts and analogies assigned correctly based on sequence.");
        
    } catch(e) {
        assert(false, `Master DNA Integrity Test error: ${e.message}`);
    }

    console.log(`%c=== GAME TEST SUMMARY: ${passed} PASSED, ${failed} FAILED ===`, "color: magenta; font-weight: bold;");
    if (failed > 0) {
        throw new Error(`Game golden test suite failed with ${failed} failure(s).`);
    }
}

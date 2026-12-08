/**
 * ============================================
 * Quiz UI & Logic
 * ============================================
 */
import { getCachedQuiz, getOrGenerateSharedQuiz, generateQuizBatch2, generateQuizBatch3, saveCompletedQuizToCache, deleteCachedQuiz, TOTAL_QUESTIONS } from './quiz-generator.js?v=16.0';
import { db } from './firebase-config.js?v=16.0';
import { getCurrentUser, isAdmin } from './auth.js?v=16.0';
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";
import { saveReflection, saveProgress, BEHAVIOR_GAPS } from './learning-platform.js?v=16.0';
import { AssetCatalogService } from './games/services/asset-catalog-service.js?v=16.0';

const COMMITMENT_TEMPLATES = {
    'berpikir': [
        "Pekan ini saya akan mengambil waktu 15 menit hening untuk memikirkan dampak jangka panjang sebelum meluncurkan program.",
        "Pekan ini saya akan menulis analisis pro-kontra di kertas sebelum memutuskan solusi operasional di MZ."
    ],
    'minta_masukan': [
        "Pekan ini saya akan menanyakan masukan kepada minimal 3 jamaah mengenai pelayanan di MZ.",
        "Pekan ini saya akan meminta kritik terbuka dari 2 orang rekan pengurus mengenai cara kerja saya."
    ],
    'outcome_vs_aktivitas': [
        "Pekan ini saya akan mengevaluasi apakah daftar tugas harian saya benar-benar berkontribusi langsung ke kenyamanan jamaah.",
        "Pekan ini saya akan memangkas 1 prosedur administrasi yang terlalu rumit dan tidak berdampak langsung bagi jamaah."
    ],
    'evaluasi': [
        "Pekan ini saya akan mengadakan sesi review singkat (15 menit) bersama tim kerja tepat setelah selesai kegiatan.",
        "Pekan ini saya akan memeriksa ulang hasil tugas pekan lalu dan mencatat 2 hal penting yang harus diperbaiki."
    ],
    'disiplin': [
        "Pekan ini saya akan hadir 15 menit sebelum waktu piket atau pertemuan pengurus dimulai.",
        "Pekan ini saya akan menyelesaikan dan menyerahkan laporan berkala MZ tepat sebelum batas waktu hari Jumat."
    ],
    'ilmu_amal': [
        "Pekan ini saya akan membagikan 1 kutipan pemikiran YM ke grup pengurus MZ dan menulis cara mempraktikkannya.",
        "Pekan ini saya akan mencoba mempraktikkan 1 ajaran materi pembinaan langsung saat melayani jamaah di lapangan."
    ],
    'ownership': [
        "Pekan ini saya akan berinisiatif merapikan fasilitas MZ yang berantakan tanpa menunggu perintah atau jadwal piket.",
        "Pekan ini saya akan mengambil keputusan perbaikan mendesak fasilitas di bawah Rp 300 ribu secara mandiri."
    ],
    'kenyamanan_jamaah': [
        "Pekan ini saya akan memeriksa kebersihan toilet dan ruang wudu MZ minimal 2 kali seminggu secara berkala.",
        "Pekan ini saya akan merapikan barisan sendal jamaah di area pintu masuk masjid setiap waktu salat berjamaah."
    ],
    'akhlak': [
        "Pekan ini saya akan membiasakan menyapa setiap jamaah yang berkunjung ke MZ dengan senyum ramah dan ucapan salam.",
        "Pekan ini saya akan menahan diri dari menyalahkan rekan kerja secara langsung di depan umum saat ada kendala."
    ],
    'delegasi': [
        "Pekan ini saya akan menyerahkan tanggung jawab pelaksanaan 1 kegiatan kecil ke rekan pengurus baru dan mendampinginya.",
        "Pekan ini saya akan membagi tugas kepanitiaan secara merata agar tidak semua pekerjaan menumpuk di diri saya."
    ],
    'budaya': [
        "Pekan ini saya akan membuat sesi diskusi terbuka di mana seluruh anggota tim boleh mengkritik keputusan saya tanpa khawatir.",
        "Pekan ini saya akan mengapresiasi dan memuji secara jujur inisiatif dari 2 rekan kerja di grup koordinasi MZ."
    ],
    'servant_leadership': [
        "Pekan ini saya akan bertanya kepada minimal 2 anggota tim: 'Apa satu hal yang bisa saya bantu untuk mempermudah tugas Anda?'",
        "Pekan ini saya akan ikut langsung membantu pekerjaan fisik tim lapangan (membersihkan karpet/toilet) bersama-sama."
    ],
    'amanah': [
        "Pekan ini saya akan menghubungi kembali dan menyelesaikan minimal 1 keluhan jamaah yang tertunda.",
        "Pekan ini saya akan menuntaskan pembuatan laporan keuangan bulanan MZ yang masih menjadi tanggungan saya."
    ],
    'default': [
        "Pekan ini saya akan meluangkan waktu 15 menit untuk memikirkan satu perbaikan kecil yang bisa dilakukan di MZ.",
        "Pekan ini saya akan berdiskusi dengan satu orang rekan pengurus mengenai cara terbaik meningkatkan pelayanan jamaah."
    ]
};

export async function initQuiz(container, fatwaId, fatwaText) {
    container.innerHTML = `
        <div style="text-align:center; padding: 40px;">
            <div class="skeleton-badge" style="margin: 0 auto 20px;"></div>
            <h3>Menyiapkan Kuis...</h3>
            <p class="text-muted">Sedang mengambil soal pilihan ganda.</p>
        </div>
    `;

    let questions = [];
    let materialDNA = null;
    let scenarioDNA = null;
    let batch2Promise = null;
    let batch3Promise = null;
    let isFullyLoaded = false;

    window._quizBackgroundError = null;

    try {
        const cachedResult = await getCachedQuiz(fatwaId);
        if (cachedResult && cachedResult.questions && cachedResult.questions.length === TOTAL_QUESTIONS) {
            questions = cachedResult.questions;
            materialDNA = cachedResult.materialDNA;
            isFullyLoaded = true;
        } else {
            container.innerHTML = `
                <div style="text-align:center; padding: 40px;">
                    <div class="skeleton-badge" style="margin: 0 auto 20px;"></div>
                    <h3>Mengambil Kuis Materi...</h3>
                    <p class="text-muted">Sedang mengunduh kuis pilihan ganda dari database.</p>
                </div>
            `;

            const result = await getOrGenerateSharedQuiz(fatwaId, fatwaText);
            questions = result.questions;
            materialDNA = result.materialDNA;
            scenarioDNA = result.scenarioDNA;
            if (questions && questions.length === 10) {
                isFullyLoaded = true;
            }
        }
    } catch (err) {
        // ── Kasus 1: Firestore Rules belum di-deploy ──────────────────────────────
        // Ini BERBEDA dari "kuis belum ada". Dokumen mungkin sudah ada tapi rules menolak akses.
        if (err.code === 'permission-denied' || err.message?.includes('permission-denied') || err.message?.includes('Akses kuis ditolak')) {
            console.error("[Quiz UI] PERMISSION DENIED saat membaca kuis. Rules Firestore belum di-deploy?", err);
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🔒</div>
                    <h3 style="margin-bottom:8px;">Akses Ditolak Sementara</h3>
                    <p style="font-size:0.9rem; color:var(--text-muted); margin-bottom:16px; max-width: 440px; margin-left: auto; margin-right: auto; line-height:1.5;">
                        Kuis mungkin sudah tersedia namun akses Firestore sedang diperbaiki. Silakan coba lagi dalam beberapa menit.
                    </p>
                    <button class="btn btn-primary" onclick="window.location.reload()">Coba Lagi</button>
                    <p style="font-size:0.72rem; color:#f87171; margin-top:12px; font-family:monospace;">${err.message}</p>
                </div>
            `;
            return;
        }

        // ── Kasus 2: Kuis memang belum di-generate oleh admin ─────────────────────
        if (err.message && (err.message.includes("belum tersedia") || err.message.includes("tidak tersedia"))) {
            // Daftarkan request secara otomatis ke asset_catalog
            let debugMsg = "";
            try {
                await AssetCatalogService.requestAsset({ assetType: 'material-quiz', fatwaId });
            } catch (reqErr) {
                console.warn("[Quiz UI] Gagal mendaftarkan request kuis ke catalog:", reqErr);
                debugMsg = `<p style="font-size:0.78rem; color:#f87171; margin-top:12px; font-family:monospace;">Debug: ${reqErr.message || reqErr}</p>`;
            }
            
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon" style="font-size:3rem; margin-bottom:16px;">📝</div>
                    <h3 style="margin-bottom:8px;">Kuis Belum Tersedia</h3>
                    <p style="font-size:0.9rem; color:var(--text-muted); margin-bottom:24px; max-width: 420px; margin-left: auto; margin-right: auto; line-height:1.5;">
                        Kuis interaktif untuk materi ini sedang dipersiapkan oleh Administrator. Kami telah mengirimkan permintaan pembuatan kuis otomatis. Silakan kembali beberapa saat lagi.
                    </p>
                    ${debugMsg}
                </div>
            `;
            return;
        }

        // ── Kasus 3: Error lainnya (jaringan, dsb) ────────────────────────────────
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">⚠️</div>
                <h3>Gagal Memuat Kuis</h3>
                <p>${err.message}</p>
                <button class="btn btn-primary" onclick="window.location.reload()">Coba Lagi</button>
            </div>
        `;
        return;
    }

    const retryBatch2 = () => {
        batch2Promise = null;
        window._quizBackgroundError = null;
        console.log("Retrying generation of Batch 2 (Q5-Q7)...");
        batch2Promise = generateQuizBatch2(fatwaId, fatwaText, materialDNA, scenarioDNA, questions)
            .then(batch2Result => {
                questions = [...questions, ...batch2Result];
                console.log("Batch 2 retry successful.", questions);
            })
            .catch(err => {
                window._quizBackgroundError = err;
            });
        return batch2Promise;
    };

    const retryBatch3 = () => {
        batch3Promise = null;
        window._quizBackgroundError = null;
        console.log("Retrying generation of Batch 3 (Q8-Q10)...");
        batch3Promise = generateQuizBatch3(fatwaId, fatwaText, materialDNA, scenarioDNA, questions)
            .then(batch3Result => {
                questions = [...questions, ...batch3Result];
                isFullyLoaded = true;
                saveCompletedQuizToCache(fatwaId, questions, materialDNA);
                console.log("Batch 3 retry successful.", questions);
            })
            .catch(err => {
                window._quizBackgroundError = err;
            });
        return batch3Promise;
    };

    const triggerBackgroundGenerationIfNeeded = (newQIndex) => {
        if (isFullyLoaded) return;

        if (newQIndex === 2 && !batch2Promise) {
            console.log("Triggering generation of Batch 2 (Q5-Q7)...");
            batch2Promise = generateQuizBatch2(fatwaId, fatwaText, materialDNA, scenarioDNA, questions)
                .then(batch2Result => {
                    questions = [...questions, ...batch2Result];
                    console.log("Batch 2 generated successfully.", questions);
                })
                .catch(err => {
                    window._quizBackgroundError = err;
                });
        }

        if (newQIndex === 5 && !batch3Promise) {
            console.log("Triggering generation of Batch 3 (Q8-Q10)...");
            batch3Promise = generateQuizBatch3(fatwaId, fatwaText, materialDNA, scenarioDNA, questions)
                .then(batch3Result => {
                    questions = [...questions, ...batch3Result];
                    isFullyLoaded = true;
                    saveCompletedQuizToCache(fatwaId, questions, materialDNA);
                    console.log("Batch 3 generated successfully and cached.", questions);
                })
                .catch(err => {
                    window._quizBackgroundError = err;
                });
        }
    };

    const showRetryScreen = (errMessage, targetQIndex, isForBatch3 = false) => {
        const batchLabel = isForBatch3 ? 'Soal 8–10' : 'Soal 5–7';
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">⚠️</div>
                <h3>Gagal Memuat ${batchLabel}</h3>
                <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:8px;">${errMessage}</p>
                <p style="font-size:0.8rem; color:var(--text-muted); margin-bottom:24px;">Anda dapat mencoba lagi tanpa mengulang dari awal.</p>
                <button class="btn btn-primary" id="qzRetryBatchBtn">🔄 Coba Lagi</button>
            </div>
        `;
        const retryBtn = container.querySelector('#qzRetryBatchBtn');
        retryBtn.addEventListener('click', () => {
            container.innerHTML = `
                <div style="text-align:center; padding: 40px;">
                    <div class="skeleton-badge" style="margin: 0 auto 20px;"></div>
                    <h3>Mencoba Lagi...</h3>
                    <p class="text-muted">AI sedang memproses ulang soal berikutnya. Mohon tunggu.</p>
                </div>
            `;
            const retryFn = isForBatch3 ? retryBatch3() : retryBatch2();
            retryFn.then(() => {
                if (questions[targetQIndex]) {
                    currentQ = targetQIndex;
                    renderQuestion();
                } else if (window._quizBackgroundError) {
                    showRetryScreen(window._quizBackgroundError.message, targetQIndex, isForBatch3);
                }
            });
            // Also poll in case the promise resolves before we attach listener
            const waitInterval = setInterval(() => {
                if (questions[targetQIndex]) {
                    clearInterval(waitInterval);
                    currentQ = targetQIndex;
                    renderQuestion();
                } else if (window._quizBackgroundError) {
                    clearInterval(waitInterval);
                    showRetryScreen(window._quizBackgroundError.message, targetQIndex, isForBatch3);
                }
            }, 500);
        });
    };

    let currentQ = 0;
    let userAnswers = Array(TOTAL_QUESTIONS).fill(null);

    // Event delegation for reset button (registered once on container)
    container.addEventListener('click', async (e) => {
        const resetBtn = e.target.closest('#qzResetBtn');
        if (resetBtn) {
            e.preventDefault();
            if (!isAdmin()) {
                alert("Hanya Admin yang dapat membuat ulang kuis.");
                return;
            }
            if (confirm("Anda yakin ingin menghapus kuis ini dan menyuruh AI membuatnya ulang dari awal?")) {
                resetBtn.textContent = "Menghapus...";
                try {
                    await deleteCachedQuiz(fatwaId);
                    window.location.reload();
                } catch (err) {
                    alert("Gagal mereset kuis: " + err.message);
                    resetBtn.textContent = "🔄 Buat Ulang Kuis";
                }
            }
        }
    });

    const renderStyles = () => `
        <style>
            .qz-progress { background: rgba(255,255,255,0.1); height: 8px; border-radius: 4px; margin-bottom: 24px; overflow: hidden; }
            .qz-progress-fill { background: linear-gradient(90deg, var(--emerald-600), var(--emerald-400)); height: 100%; transition: width 0.3s ease; }
            .qz-question { font-size: 1.1rem; font-weight: 700; margin-bottom: 20px; line-height: 1.5; }
            .qz-options { display: flex; flex-direction: column; gap: 12px; margin-bottom: 24px; }
            .qz-opt {
                background: var(--bg-input); border: 2px solid var(--border-subtle); padding: 16px 20px;
                border-radius: var(--radius-md); cursor: pointer; transition: var(--transition);
                font-weight: 500; display: flex; align-items: center; gap: 12px;
            }
            .qz-opt:hover:not(.disabled) { border-color: var(--emerald-500); background: rgba(16, 185, 129, 0.05); }
            .qz-opt.selected { border-color: var(--emerald-400); background: rgba(16, 185, 129, 0.1); }
            .qz-opt.correct { border-color: #34d399; background: rgba(52, 211, 153, 0.15); }
            .qz-opt.wrong { border-color: #ef4444; background: rgba(239, 68, 68, 0.15); }
            .qz-opt.disabled { cursor: not-allowed; opacity: 0.8; }
            .qz-opt-letter { 
                width: 32px; height: 32px; border-radius: 8px; background: rgba(255,255,255,0.1);
                display: flex; align-items: center; justify-content: center; font-weight: 700;
            }
            .qz-feedback { padding: 16px; border-radius: var(--radius-md); margin-bottom: 24px; display: none; animation: tabFadeIn 0.3s ease; }
            .qz-feedback.correct { background: rgba(52, 211, 153, 0.1); border: 1px solid rgba(52, 211, 153, 0.3); }
            .qz-feedback.wrong { background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); }
            .qz-feedback-title { font-weight: 700; margin-bottom: 4px; display: flex; align-items: center; gap: 8px; }
            .qz-feedback-text { font-size: 0.9rem; color: var(--text-secondary); }

            .qz-type-badge {
                display: inline-flex; align-items: center; gap: 6px;
                font-size: 0.72rem; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase;
                padding: 4px 10px; border-radius: 20px; margin-bottom: 12px;
            }
            .qz-type-badge.pemahaman { background: rgba(96, 165, 250, 0.15); color: #60a5fa; border: 1px solid rgba(96, 165, 250, 0.3); }
            .qz-type-badge.penerapan { background: rgba(52, 211, 153, 0.15); color: #34d399; border: 1px solid rgba(52, 211, 153, 0.3); }
            .qz-type-badge.refleksi  { background: rgba(251, 146, 60, 0.15); color: #fb923c;  border: 1px solid rgba(251, 146, 60, 0.3); }

            .qz-score-box { text-align: center; padding: 40px 20px; }
            .qz-score-circle {
                width: 150px; height: 150px; border-radius: 50%; margin: 0 auto 24px;
                background: linear-gradient(135deg, var(--emerald-800), var(--emerald-600));
                display: flex; align-items: center; justify-content: center; flex-direction: column;
                box-shadow: var(--shadow-glow); border: 4px solid var(--emerald-400);
            }
            .qz-score-num { font-size: 3rem; font-weight: 800; color: white; line-height: 1; }
            .qz-score-label { font-size: 0.9rem; color: var(--emerald-100); font-weight: 600; }
        </style>
    `;

    const renderQuestion = () => {
        const q = questions[currentQ];
        const letters = ['A', 'B', 'C', 'D'];

        const renderTypeBadge = (type) => {
            const map = {
                pemahaman: { icon: '📘', label: 'Pemahaman Materi' },
                penerapan: { icon: '📗', label: 'Penerapan Tadabbur' },
                refleksi: { icon: '📕', label: 'Refleksi Diri' },
            };
            const { icon, label } = map[type] || { icon: '📝', label: 'Soal' };
            return `<div class="qz-type-badge ${type || ''}"><span>${icon}</span><span>${label}</span></div>`;
        };

        const previousAns = userAnswers[currentQ];

        container.innerHTML = renderStyles() + `
            <div class="qz-progress"><div class="qz-progress-fill" style="width: ${((currentQ) / TOTAL_QUESTIONS) * 100}%"></div></div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <div style="font-size:0.85rem; color:var(--text-muted); font-weight:600;">Pertanyaan ${currentQ + 1} dari ${TOTAL_QUESTIONS}</div>
                ${isAdmin() ? `<button id="qzResetBtn" style="background:none; border:none; color:var(--emerald-500); font-size:0.8rem; cursor:pointer; text-decoration:underline;" title="Hapus cache kuis ini dan buat ulang dengan AI">🔄 Buat Ulang Kuis</button>` : ''}
            </div>
            ${renderTypeBadge(q.type)}
            <div class="qz-question">${q.q}</div>
            
            <div class="qz-options">
                ${q.opts.map((opt, i) => {
            let extraClass = '';
            if (previousAns) {
                extraClass = 'disabled';
                if (i === previousAns.selected) {
                    extraClass += ' selected ' + (previousAns.selected === previousAns.correct ? 'correct' : 'wrong');
                } else if (i === previousAns.correct) {
                    extraClass += ' correct';
                }
            }
            return `
                        <div class="qz-opt ${extraClass}" data-idx="${i}">
                            <div class="qz-opt-letter">${letters[i]}</div>
                            <div class="qz-opt-text">${opt}</div>
                        </div>
                    `;
        }).join('')}
            </div>

            <div class="qz-feedback" id="qzFeedback" style="${previousAns ? 'display:block;' : 'display:none;'}">
                <div class="qz-feedback-title" id="qzFbTitle">
                    ${previousAns ? (previousAns.selected === previousAns.correct ? '<span style="color:#34d399">✅ Tepat Sekali!</span>' : '<span style="color:#ef4444">❌ Kurang Tepat</span>') : ''}
                </div>
                <div class="qz-feedback-text" id="qzFbText">${previousAns ? previousAns.exp : ''}</div>
            </div>

            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 20px;">
                <div>
                    ${currentQ > 0 ? `<button class="btn btn-secondary" id="qzPrevBtn">← Sebelumnya</button>` : ''}
                </div>
                <div>
                    <button class="btn btn-primary" id="qzNextBtn" style="${previousAns ? '' : 'display:none;'}">
                        ${currentQ === TOTAL_QUESTIONS - 1 ? 'Lihat Hasil Akhir' : 'Selanjutnya →'}
                    </button>
                </div>
            </div>
        `;

        const opts = container.querySelectorAll('.qz-opt');
        const feedback = container.querySelector('#qzFeedback');
        const fbTitle = container.querySelector('#qzFbTitle');
        const fbText = container.querySelector('#qzFbText');
        const nextBtn = container.querySelector('#qzNextBtn');
        const prevBtn = container.querySelector('#qzPrevBtn');

        opts.forEach(opt => {
            opt.addEventListener('click', () => {
                if (opt.classList.contains('disabled')) return;

                const idx = parseInt(opt.dataset.idx);
                let correctAns = q.ans;
                if (typeof correctAns === 'string') {
                    const mapped = { 'A': 0, 'B': 1, 'C': 2, 'D': 3, 'a': 0, 'b': 1, 'c': 2, 'd': 3 };
                    correctAns = mapped[correctAns] !== undefined ? mapped[correctAns] : (parseInt(correctAns) || 0);
                }
                const isCorrect = (idx === correctAns);

                userAnswers[currentQ] = { selected: idx, correct: correctAns, exp: q.exp };

                opts.forEach(o => o.classList.add('disabled'));
                opt.classList.add('selected');

                if (isCorrect) {
                    opt.classList.add('correct');
                    feedback.className = 'qz-feedback correct';
                    fbTitle.innerHTML = '✅ Tepat Sekali!';
                    fbTitle.style.color = '#34d399';
                } else {
                    opt.classList.add('wrong');
                    if (opts[correctAns]) opts[correctAns].classList.add('correct');
                    feedback.className = 'qz-feedback wrong';
                    fbTitle.innerHTML = '❌ Kurang Tepat';
                    fbTitle.style.color = '#ef4444';
                }

                fbText.textContent = q.exp;
                feedback.style.display = 'block';

                nextBtn.style.display = 'inline-flex';
            });
        });

        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                if (currentQ > 0) {
                    currentQ--;
                    renderQuestion();
                }
            });
        }

        nextBtn.addEventListener('click', () => {
            const nextQIndex = currentQ + 1;
            triggerBackgroundGenerationIfNeeded(nextQIndex);

            if (nextQIndex < TOTAL_QUESTIONS) {
                currentQ = nextQIndex;
                const isForBatch3 = currentQ >= 7;
                if (questions[currentQ]) {
                    renderQuestion();
                } else if (window._quizBackgroundError) {
                    showRetryScreen(window._quizBackgroundError.message, currentQ, isForBatch3);
                } else {
                    container.innerHTML = `
                        <div style="text-align:center; padding: 40px;">
                            <div class="skeleton-badge" style="margin: 0 auto 20px;"></div>
                            <h3>Menyiapkan Soal Berikutnya...</h3>
                            <p class="text-muted">AI sedang memproses sisa kuis di latar belakang.</p>
                        </div>
                    `;
                    const checkInterval = setInterval(() => {
                        if (questions[currentQ]) {
                            clearInterval(checkInterval);
                            renderQuestion();
                        } else if (window._quizBackgroundError) {
                            clearInterval(checkInterval);
                            showRetryScreen(window._quizBackgroundError.message, currentQ, isForBatch3);
                        }
                    }, 500);
                }
            }
            else showResult();
        });
    };

    const showResult = async () => {
        const correctAnswersCount = userAnswers.filter(ans => ans && ans.selected === ans.correct).length;
        const finalScore = Math.round((correctAnswersCount / TOTAL_QUESTIONS) * 100);
        let msg = '';
        if (finalScore >= 90) msg = "Sempurna! Pemahaman yang luar biasa.";
        else if (finalScore >= 70) msg = "Bagus! Anda memahami sebagian besar materi.";
        else msg = "Terus semangat belajar dan ulangi materinya ya!";

        // Resolve title
        let titleText = `Materi ${fatwaId}`;
        if (fatwaText) {
            const firstLine = fatwaText.trim().split('\n')[0];
            titleText = firstLine.replace(/[\*\_~#`]/g, '').trim();
        }

        // Display Score screen with a button to continue to Reflection
        container.innerHTML = renderStyles() + `
            <div class="qz-score-box">
                <div class="qz-score-circle">
                    <div class="qz-score-num">${finalScore}</div>
                    <div class="qz-score-label">SKOR ANDA</div>
                </div>
                <h3 style="margin-bottom:8px;">${msg}</h3>
                <p class="text-muted" style="margin-bottom: 30px;">Anda menjawab ${correctAnswersCount} dari ${TOTAL_QUESTIONS} dengan benar.</p>
                <button class="btn btn-primary" id="qzToRefBtn">Lanjutkan ke Refleksi & Komitmen →</button>
            </div>
        `;

        // Save score to DB and mark as read
        const user = getCurrentUser();
        if (user && db) {
            try {
                const docRef = doc(db, 'scores', `${fatwaId}__${user.uid}`);
                await setDoc(docRef, {
                    userId: user.uid,
                    userName: user.displayName,
                    fatwaId: fatwaId,
                    score: finalScore,
                    completedAt: new Date().toISOString()
                }, { merge: true });

                // Automatically mark as read/progressed
                await saveProgress(user.email.toLowerCase(), fatwaId, true, false);
            } catch (e) { console.warn("Gagal simpan skor/progres:", e); }
        }

        const toRefBtn = container.querySelector('#qzToRefBtn');
        toRefBtn.addEventListener('click', () => {
            renderReflectionFlow(titleText);
        });
    };

    const renderReflectionFlow = (titleText) => {
        let currentStep = 1;
        let selectedImpact = null;
        let selectedGapIndex = null;

        const renderStep = () => {
            if (currentStep === 1) {
                // Step 1: Impact level selector
                container.innerHTML = renderStyles() + `
                    <div class="reflection-card">
                        <div class="ref-section-title">
                            <span>💡</span> Langkah 1: Seberapa besar materi ini mempengaruhi Anda?
                        </div>
                        <div class="impact-selector">
                            <button class="impact-btn" data-level="1">
                                <span class="impact-btn-level">⚪</span>
                                <span class="impact-btn-title">Tidak Terlalu</span>
                                <span class="impact-btn-desc">Materi ini sekadar informasi biasa bagi saya saat ini.</span>
                            </button>
                            <button class="impact-btn" data-level="2">
                                <span class="impact-btn-level">💡</span>
                                <span class="impact-btn-title">Ada yang Menarik</span>
                                <span class="impact-btn-desc">Ada gagasan baru atau perspektif menarik yang saya dapatkan.</span>
                            </button>
                            <button class="impact-btn" data-level="3">
                                <span class="impact-btn-level">⚡</span>
                                <span class="impact-btn-title">Sangat Menampar</span>
                                <span class="impact-btn-desc">Sangat relevan dan menyadarkan saya atas kekurangan selama ini.</span>
                            </button>
                            <button class="impact-btn" data-level="4">
                                <span class="impact-btn-level">🌟</span>
                                <span class="impact-btn-title">Mengubah Cara Berpikir</span>
                                <span class="impact-btn-desc">Mengubah secara mendasar bagaimana saya melihat masalah ini ke depan.</span>
                            </button>
                        </div>
                        <div style="text-align: right;">
                            <button class="btn btn-primary" id="refNextBtn" disabled>Lanjutkan →</button>
                        </div>
                    </div>
                `;

                const impactBtns = container.querySelectorAll('.impact-btn');
                const nextBtn = container.querySelector('#refNextBtn');

                impactBtns.forEach(btn => {
                    btn.addEventListener('click', () => {
                        impactBtns.forEach(b => b.classList.remove('active'));
                        btn.classList.add('active');
                        selectedImpact = btn.dataset.level;
                        nextBtn.disabled = false;
                    });
                });

                nextBtn.addEventListener('click', () => {
                    currentStep = 2;
                    renderStep();
                });
            } else if (currentStep === 2) {
                // Step 2: Behavior Gap selector
                container.innerHTML = renderStyles() + `
                    <div class="reflection-card">
                        <div class="ref-section-title">
                            <span>🔍</span> Langkah 2: Dalam kehidupan Anda, mana situasi yang paling terasa/sering dialami?
                        </div>
                        <div class="gap-option-list">
                            ${BEHAVIOR_GAPS.map((bg, idx) => `
                                <div class="gap-option" data-idx="${idx}">
                                    <div class="gap-radio-circle"></div>
                                    <div>${bg.situation}</div>
                                </div>
                            `).join('')}
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <button class="btn btn-secondary" id="refPrevBtn">← Kembali</button>
                            <button class="btn btn-primary" id="refNextBtn" disabled>Lanjutkan →</button>
                        </div>
                    </div>
                `;

                const gapOpts = container.querySelectorAll('.gap-option');
                const nextBtn = container.querySelector('#refNextBtn');
                const prevBtn = container.querySelector('#refPrevBtn');

                gapOpts.forEach(opt => {
                    opt.addEventListener('click', () => {
                        gapOpts.forEach(o => o.classList.remove('active'));
                        opt.classList.add('active');
                        selectedGapIndex = opt.dataset.idx;
                        nextBtn.disabled = false;
                    });
                });

                prevBtn.addEventListener('click', () => {
                    currentStep = 1;
                    renderStep();
                });

                nextBtn.addEventListener('click', () => {
                    currentStep = 3;
                    renderStep();
                });
            } else if (currentStep === 3) {
                // Step 3: Commitment & Favorite Insight input
                const selectedGap = BEHAVIOR_GAPS[selectedGapIndex];
                const conceptTemplates = COMMITMENT_TEMPLATES[selectedGap.conceptId] || COMMITMENT_TEMPLATES['default'];

                container.innerHTML = renderStyles() + `
                    <div class="reflection-card">
                        <div class="ref-section-title">
                            <span>📝</span> Langkah 3: Apa gagasan dan komitmen tindakan nyata Anda?
                        </div>
                        <p class="text-secondary" style="margin-bottom: 16px; font-size: 0.9rem;">
                            <strong>Gap Terpilih:</strong> "${selectedGap.situation}"
                        </p>
                        
                        <!-- 1. Favorite Insight Field -->
                        <div style="margin-bottom: 18px;">
                            <span style="font-size: 0.8rem; color: var(--text-muted); font-weight: 700; margin-bottom: 8px; display: block;">💡 Kalimat / ide apa yang paling membekas bagi Anda dari materi ini? (Favorite Insight)</span>
                            <input type="text" class="form-input" id="insightText" placeholder="Contoh: BKMZ adalah partner, bukan atasan" style="width: 100%; height: 42px; background: rgba(10,26,20,0.6); border: 2px solid var(--border-subtle); border-radius: var(--radius-sm); padding: 10px; color: var(--text-primary); font-family: inherit; font-size: 0.82rem; transition: var(--transition);">
                        </div>
                        
                        <!-- 2. Commitment Action Field -->
                        <div style="margin-bottom: 18px;">
                            <span style="font-size: 0.8rem; color: var(--text-muted); font-weight: 700; margin-bottom: 8px; display: block;">🚀 Tuliskan 1 tindakan konkret, realistis, dan berukuran kecil untuk 7 hari ke depan:</span>
                            <textarea class="commitment-textarea" id="commitmentText" placeholder="Contoh: Saya akan menanyakan masukan dari minimal 2 rekan sebelum memutuskan rancangan tugas minggu ini."></textarea>
                        </div>
                        
                        <!-- 3. Concept Specific Dynamic Templates -->
                        <div class="commitment-templates" style="margin-top: 14px; margin-bottom: 20px;">
                            <span style="font-size: 0.8rem; color: var(--text-muted); font-weight: 700; margin-bottom: 8px; display: block;">💡 Rekomendasi Template Komitmen (Sesuai Gap Anda):</span>
                            <div style="display: flex; flex-direction: column; gap: 8px;">
                                ${conceptTemplates.map(tpl => `
                                    <button type="button" class="btn btn-secondary qz-template-btn" style="text-align: left; font-size: 0.82rem; padding: 10px 14px; justify-content: flex-start; white-space: normal; line-height: 1.4; border: 1px solid var(--border-card); background: rgba(10,26,20,0.5);" data-text="${tpl}">
                                        ${tpl}
                                    </button>
                                `).join('')}
                            </div>
                        </div>

                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <button class="btn btn-secondary" id="refPrevBtn">← Kembali</button>
                            <button class="btn btn-primary" id="refSaveBtn" disabled>Simpan Komitmen & Selesai ✓</button>
                        </div>
                    </div>
                `;

                const textarea = container.querySelector('#commitmentText');
                const insightInput = container.querySelector('#insightText');
                const saveBtn = container.querySelector('#refSaveBtn');
                const prevBtn = container.querySelector('#refPrevBtn');
                const templateBtns = container.querySelectorAll('.qz-template-btn');

                const validateInputs = () => {
                    const commitVal = textarea.value.trim();
                    const insightVal = insightInput.value.trim();
                    saveBtn.disabled = commitVal.length < 5 || insightVal.length < 5;
                };

                textarea.addEventListener('input', validateInputs);
                insightInput.addEventListener('input', validateInputs);

                templateBtns.forEach(btn => {
                    btn.addEventListener('click', () => {
                        textarea.value = btn.dataset.text;
                        validateInputs();
                    });
                });

                prevBtn.addEventListener('click', () => {
                    currentStep = 2;
                    renderStep();
                });

                saveBtn.addEventListener('click', async () => {
                    saveBtn.disabled = true;
                    saveBtn.textContent = "Menyimpan...";

                    const user = getCurrentUser();
                    if (!user) {
                        alert("Sesi login berakhir. Silakan login kembali.");
                        window.location.reload();
                        return;
                    }

                    try {
                        const sourceConceptIds = (materialDNA && materialDNA.core_concepts) ? materialDNA.core_concepts : [];
                        await saveReflection(
                            user.email.toLowerCase(),
                            user.displayName,
                            fatwaId,
                            titleText,
                            selectedImpact,
                            selectedGapIndex,
                            textarea.value.trim(),
                            insightInput.value.trim(),
                            sourceConceptIds
                        );

                        // Success screen
                        container.innerHTML = renderStyles() + `
                            <div class="qz-score-box" style="animation: cardFadeIn 0.4s ease forwards;">
                                <div style="font-size: 4rem; margin-bottom: 16px;">🌱</div>
                                <h3 style="color: var(--emerald-400); margin-bottom: 8px;">Refleksi & Komitmen Tersimpan!</h3>
                                <p class="text-secondary" style="max-width: 500px; margin: 0 auto 24px; font-size: 0.95rem; line-height: 1.5;">
                                    Komitmen Anda untuk: <em>"${textarea.value.trim()}"</em> telah tercatat.
                                </p>
                                <p class="text-muted" style="max-width: 500px; margin: 0 auto 30px; font-size: 0.85rem;">
                                    Kami akan mengingatkan Anda untuk mengevaluasi progres tindakan nyata ini dalam 7 hari di halaman Refleksi.
                                </p>
                                <button class="btn btn-primary" onclick="window.location.href='refleksi.html'">Pergi ke Dashboard Refleksi</button>
                            </div>
                        `;
                    } catch (err) {
                        console.error(err);
                        alert("Gagal menyimpan refleksi: " + err.message);
                        saveBtn.disabled = false;
                        saveBtn.textContent = "Simpan Komitmen & Selesai ✓";
                    }
                });
            }
        };

        renderStep();
    };

    renderQuestion();
}

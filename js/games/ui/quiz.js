/**
 * UI – Kuis (Quiz Game)
 *
 * Game baru — tidak ada file lama yang perlu dimigrasikan.
 * Menerima ViewModel dari GameService dan merender tampilan kuis interaktif.
 *
 * ViewModel yang digunakan (dari formatter/quiz.js):
 *   vm.title          → judul kuis
 *   vm.questions[]    → { index, question, options[], answer }
 *   vm.passingScore   → nilai minimum lulus (0–100)
 *   vm.total          → jumlah soal
 *   vm._meta          → { fatwaId, category, seed, schemaVersion }
 */

import { createGameService }      from '../core/game-service.js?v=16.0';
import { createRepository }       from '../core/repository.js?v=16.0';
import { createCacheService }     from '../services/cache-service.js?v=16.0';
import { createConsoleTelemetry } from '../core/telemetry.js?v=16.0';
import { eventBus }               from '../core/event-bus.js?v=16.0';
import { storageProvider }        from '../providers/storage-provider.js?v=16.0';
import { bootstrap }              from '../bootstrap.js?v=16.0';
import { getAllData }              from '../../data.js?v=16.0';
import { getCurrentUserJob }      from '../../auth.js?v=16.0';
import { GAME_TYPES }             from '../constants/game-types.js?v=16.0';
import { DEFAULT_DIFFICULTY }     from '../constants/difficulty.js?v=16.0';
import { DEFAULT_ROLE }           from '../constants/roles.js?v=16.0';

const repository   = createRepository(storageProvider);
const cacheService = createCacheService();
const telemetry    = createConsoleTelemetry();
const gameService  = createGameService({ repository, cacheService, eventBus, telemetry });

/**
 * Entry point — dipanggil oleh halaman utama.
 * @param {HTMLElement} container
 */
export async function initQuiz(container) {
    container.innerHTML = `
        <div style="padding: 40px 20px; text-align: center;">
            <div class="skeleton-badge" style="margin: 0 auto 20px; width: 50px; height: 50px; animation: pulse 1s infinite;"></div>
            <h3 style="margin-bottom: 12px;">Menyiapkan Kuis...</h3>
            <p class="text-muted" style="max-width: 400px; margin: 0 auto;">Menyusun soal-soal kebijaksanaan untuk Anda.</p>
        </div>
    `;

    try {
        await bootstrap();

        const allData = await getAllData();
        if (!allData || allData.length === 0) {
            throw new Error('Data fatwa masih kosong. Harap lakukan migrasi.');
        }

        const randomFatwa = allData[Math.floor(Math.random() * allData.length)];
        const userJob     = getCurrentUserJob() ?? DEFAULT_ROLE;

        const viewModel = await gameService.load({
            type:       GAME_TYPES.QUIZ,
            fatwa:      {
                id:       randomFatwa.id,
                title:    randomFatwa.title ?? '',
                category: randomFatwa.category ?? 'amanah',
            },
            difficulty: DEFAULT_DIFFICULTY,
            role:       userJob,
        });

        if (!Array.isArray(viewModel.questions) || viewModel.questions.length === 0) {
            throw new Error('Tidak ada soal kuis yang tersedia untuk materi ini.');
        }

        renderQuiz(container, viewModel, randomFatwa);

    } catch (err) {
        container.innerHTML = `
            <div class="empty-state" style="text-align: center; padding: 40px;">
                <div class="empty-icon" style="font-size: 3rem;">⚠️</div>
                <h3 style="margin: 16px 0;">Gagal Memuat Kuis</h3>
                <p style="color: var(--text-muted); margin-bottom: 24px;">${err.message}</p>
                <button class="btn btn-primary" onclick="openGame('quiz')">Coba Lagi</button>
            </div>
        `;
    }
}

/**
 * Render kuis dari ViewModel.
 * Satu soal ditampilkan per layar. Navigasi Next setelah memilih jawaban.
 *
 * @param {HTMLElement} container
 * @param {Object} vm - ViewModel dari formatter/quiz.js
 * @param {Object} fatwa
 */
function renderQuiz(container, vm, fatwa) {
    // State kuis
    let currentIndex = 0;
    let score        = 0;
    const answers    = [];   // { questionIndex, chosen, correct }

    container.innerHTML = `
        <style>
            .qz-wrapper    { max-width: 680px; margin: 0 auto; }
            .qz-header     { text-align: center; margin-bottom: 28px; }
            .qz-badge      { display: inline-block; background: rgba(16,185,129,0.1); color: var(--emerald-500); padding: 8px 18px; border-radius: 20px; font-weight: 800; font-size: 0.9rem; margin-bottom: 12px; letter-spacing: 0.5px; text-transform: uppercase; }
            .qz-context-bar { display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 16px; flex-wrap: wrap; }
            .qz-context-tag { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; background: rgba(16,185,129,0.1); color: var(--emerald-400); border-radius: 20px; font-size: 0.75rem; font-weight: 600; }

            .qz-progress-bar { width: 100%; height: 6px; background: var(--bg-input); border-radius: 10px; margin-bottom: 28px; overflow: hidden; }
            .qz-progress-fill { height: 100%; background: linear-gradient(90deg, var(--emerald-500), #34d399); border-radius: 10px; transition: width 0.4s ease; }

            .qz-card { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: var(--radius-xl); padding: 28px; margin-bottom: 20px; box-shadow: var(--shadow-md); }
            .qz-q-number { font-size: 0.75rem; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: var(--emerald-400); margin-bottom: 12px; display: block; }
            .qz-q-text { font-size: 1.1rem; font-weight: 600; line-height: 1.6; color: var(--text-primary); margin-bottom: 24px; }

            .qz-options { display: flex; flex-direction: column; gap: 10px; }
            .qz-opt { background: var(--bg-input); border: 2px solid var(--border-subtle); padding: 14px 18px; border-radius: var(--radius-md); cursor: pointer; transition: all 0.25s; font-size: 0.95rem; color: var(--text-primary); text-align: left; line-height: 1.5; display: flex; align-items: center; gap: 12px; }
            .qz-opt:hover:not(.locked) { border-color: var(--emerald-400); background: rgba(16,185,129,0.05); transform: translateX(5px); }
            .qz-opt.correct  { border-color: #34d399; background: rgba(52,211,153,0.12); color: #34d399; font-weight: 600; }
            .qz-opt.wrong    { border-color: #ef4444; background: rgba(239,68,68,0.10); color: #f87171; }
            .qz-opt.locked   { cursor: default; }
            .qz-opt-label    { width: 28px; height: 28px; border-radius: 50%; background: rgba(255,255,255,0.08); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 0.85rem; flex-shrink: 0; }

            .qz-feedback { margin-top: 16px; padding: 14px 18px; border-radius: var(--radius-md); font-size: 0.9rem; line-height: 1.6; display: none; animation: tabFadeIn 0.3s ease; }
            .qz-feedback.correct { background: rgba(52,211,153,0.1); border: 1px solid rgba(52,211,153,0.3); color: #34d399; }
            .qz-feedback.wrong   { background: rgba(239,68,68,0.1);   border: 1px solid rgba(239,68,68,0.3);  color: #f87171; }

            .qz-nav { display: flex; justify-content: flex-end; margin-top: 20px; }
            .qz-btn-next { display: none; }

            /* Result screen */
            .qz-result { text-align: center; padding: 40px 20px; animation: tabFadeIn 0.5s ease; }
            .qz-result-circle { width: 120px; height: 120px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 2.5rem; font-weight: 900; margin: 0 auto 24px; border: 4px solid; }
            .qz-result-circle.pass { border-color: #34d399; background: rgba(52,211,153,0.1); color: #34d399; }
            .qz-result-circle.fail { border-color: #ef4444; background: rgba(239,68,68,0.1);  color: #ef4444; }
            .qz-result-actions { display: flex; gap: 12px; justify-content: center; margin-top: 28px; flex-wrap: wrap; }

            .qz-review { margin-top: 32px; text-align: left; }
            .qz-review-item { background: var(--bg-card); border-radius: var(--radius-md); padding: 14px 18px; margin-bottom: 10px; border-left: 4px solid; font-size: 0.9rem; line-height: 1.6; }
            .qz-review-item.correct { border-color: #34d399; }
            .qz-review-item.wrong   { border-color: #ef4444; }
        </style>

        <div class="qz-wrapper">
            <div class="qz-header">
                <div class="qz-badge">📝 Kuis Hikmah</div>
                <div class="qz-context-bar">
                    <span class="qz-context-tag">📖 Materi #${fatwa.id}</span>
                    <span class="qz-context-tag">${vm.total} Soal</span>
                    <span class="qz-context-tag">Lulus ≥ ${vm.passingScore}%</span>
                </div>
            </div>

            <div class="qz-progress-bar">
                <div class="qz-progress-fill" id="qzProgressFill" style="width: 0%;"></div>
            </div>

            <div id="qzQuestionArea"></div>
        </div>
    `;

    const questionArea  = container.querySelector('#qzQuestionArea');
    const progressFill  = container.querySelector('#qzProgressFill');

    function showQuestion(idx) {
        const q         = vm.questions[idx];
        const labels    = ['A', 'B', 'C', 'D'];
        const progress  = (idx / vm.total) * 100;
        progressFill.style.width = `${progress}%`;

        questionArea.innerHTML = `
            <div class="qz-card">
                <span class="qz-q-number">Soal ${q.index} dari ${vm.total}</span>
                <div class="qz-q-text">${q.question}</div>
                <div class="qz-options" id="qzOptions">
                    ${q.options.map((opt, i) => `
                        <button class="qz-opt" data-idx="${i}" id="qzOpt_${i}">
                            <span class="qz-opt-label">${labels[i] ?? i + 1}</span>
                            ${opt}
                        </button>
                    `).join('')}
                </div>
                <div class="qz-feedback" id="qzFeedback"></div>
            </div>
            <div class="qz-nav">
                <button class="btn btn-primary qz-btn-next" id="qzNext">
                    ${idx + 1 < vm.total ? 'Soal Berikutnya →' : 'Lihat Hasil'}
                </button>
            </div>
        `;

        const opts     = questionArea.querySelectorAll('.qz-opt');
        const feedback = questionArea.querySelector('#qzFeedback');
        const btnNext  = questionArea.querySelector('#qzNext');

        opts.forEach(opt => {
            opt.addEventListener('click', () => {
                const chosen    = parseInt(opt.dataset.idx, 10);
                const isCorrect = chosen === q.answer;

                // Kunci semua opsi
                opts.forEach(o => {
                    o.classList.add('locked');
                    if (parseInt(o.dataset.idx, 10) === q.answer) o.classList.add('correct');
                });
                if (!isCorrect) opt.classList.add('wrong');

                // Feedback
                feedback.style.display = 'block';
                if (isCorrect) {
                    feedback.className       = 'qz-feedback correct';
                    feedback.innerHTML       = '✅ <strong>Benar!</strong> Pilihan yang tepat.';
                    score++;
                } else {
                    const correctText = q.options[q.answer] ?? '';
                    feedback.className = 'qz-feedback wrong';
                    feedback.innerHTML = `❌ <strong>Belum tepat.</strong> Jawaban yang benar: <em>${correctText}</em>`;
                }

                answers.push({ questionIndex: idx, chosen, correct: isCorrect });
                btnNext.style.display = 'inline-flex';
            });
        });

        btnNext.addEventListener('click', () => {
            currentIndex++;
            if (currentIndex < vm.total) {
                showQuestion(currentIndex);
            } else {
                showResult();
            }
        });
    }

    function showResult() {
        const finalScore = Math.round((score / vm.total) * 100);
        const passed     = finalScore >= vm.passingScore;
        progressFill.style.width = '100%';

        questionArea.innerHTML = `
            <div class="qz-result">
                <div class="qz-result-circle ${passed ? 'pass' : 'fail'}">
                    ${finalScore}%
                </div>
                <h2 style="margin-bottom: 8px; color: ${passed ? '#34d399' : '#ef4444'};">
                    ${passed ? '🌟 Lulus!' : '📚 Perlu Belajar Lagi'}
                </h2>
                <p style="color: var(--text-secondary); font-size: 1.05rem; margin-bottom: 8px;">
                    ${score} dari ${vm.total} soal benar
                </p>
                <p style="color: var(--text-muted); font-size: 0.9rem;">
                    ${passed
                        ? 'Subhanallah! Pemahaman Anda terhadap materi ini sangat baik.'
                        : `Nilai minimum lulus ${vm.passingScore}%. Pelajari lagi materi ini, insya Allah bisa!`
                    }
                </p>

                <div class="qz-result-actions">
                    <button class="btn btn-primary" onclick="openGame('quiz')">🔄 Coba Kuis Baru</button>
                    <button class="btn btn-secondary" onclick="closeGame()">← Kembali ke Pilihan</button>
                </div>

                <div class="qz-review">
                    <h3 style="margin-bottom: 16px; font-size: 1rem; color: var(--text-secondary);">📋 Ringkasan Jawaban</h3>
                    ${answers.map((a, i) => {
                        const q    = vm.questions[a.questionIndex];
                        const icon = a.correct ? '✅' : '❌';
                        return `
                            <div class="qz-review-item ${a.correct ? 'correct' : 'wrong'}">
                                <strong>${icon} Soal ${i + 1}:</strong> ${q.question}<br>
                                <span style="opacity:0.8; font-size:0.85rem;">
                                    Jawaban Anda: <em>${q.options[a.chosen] ?? '-'}</em>
                                    ${!a.correct ? `&nbsp;·&nbsp; Benar: <em>${q.options[q.answer] ?? '-'}</em>` : ''}
                                </span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    // Mulai dari soal pertama
    showQuestion(0);
}

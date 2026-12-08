/**
 * UI – Decision Maker
 *
 * Sebelumnya: import generateDecisionMaker dari game-generator.js (AI di runtime)
 * Sekarang:   terima ViewModel dari GameService, render DOM saja.
 *
 * Catatan: Logging pilihan user ke Firestore TETAP ada di sini —
 * itu adalah UI concern (mencatat interaksi user), bukan AI concern.
 */

import { createGameService }      from '../core/game-service.js?v=16.0';
import { createRepository }       from '../core/repository.js?v=16.0';
import { createCacheService }     from '../services/cache-service.js?v=16.0';
import { createConsoleTelemetry } from '../core/telemetry.js?v=16.0';
import { eventBus }               from '../core/event-bus.js?v=16.0';
import { storageProvider }        from '../providers/storage-provider.js?v=16.0';
import { bootstrap }              from '../bootstrap.js?v=16.0';
import { getAllData }              from '../../data.js?v=16.0';
import { getCurrentUser, getCurrentUserJob } from '../../auth.js?v=16.0';
import { db }                     from '../../firebase-config.js?v=16.0';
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
export async function initDecisionMaker(container) {
    container.innerHTML = `
        <div style="padding: 40px 20px; text-align: center;">
            <div class="skeleton-badge" style="margin: 0 auto 20px; width: 50px; height: 50px; animation: pulse 1s infinite;"></div>
            <h3 style="margin-bottom: 12px;">Menyusun Skenario...</h3>
            <p class="text-muted" style="max-width: 400px; margin: 0 auto;">Menyiapkan dilema sosial untuk Anda.</p>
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

        // GameService — tidak ada AI, tidak ada game-generator
        const viewModel = await gameService.load({
            type:       GAME_TYPES.DECISION,
            fatwa:      {
                id:       randomFatwa.id,
                title:    randomFatwa.title ?? '',
                category: randomFatwa.category ?? 'amanah',
            },
            difficulty: DEFAULT_DIFFICULTY,
            role:       userJob,
        });

        renderGame(container, viewModel, randomFatwa);

    } catch (err) {
        container.innerHTML = `
            <div class="empty-state" style="text-align: center; padding: 40px;">
                <div class="empty-icon" style="font-size: 3rem;">⚠️</div>
                <h3 style="margin: 16px 0;">Gagal Memuat Skenario</h3>
                <p style="color: var(--text-muted); margin-bottom: 24px;">${err.message}</p>
                <button class="btn btn-primary" onclick="openGame('decision-maker')">Coba Lagi</button>
            </div>
        `;
    }
}

/**
 * Render game board dari ViewModel.
 * UI layer — hanya menangani DOM dan interaksi.
 *
 * @param {HTMLElement} container
 * @param {Object} vm - ViewModel dari formatter/decision.js
 * @param {Object} fatwa
 */
function renderGame(container, vm, fatwa) {
    container.innerHTML = `
        <style>
            .dm-context-bar { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; padding: 12px 16px; background: rgba(16,185,129,0.06); border: 1px solid rgba(16,185,129,0.15); border-radius: var(--radius-md); flex-wrap: wrap; }
            .dm-context-tag { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; background: rgba(16,185,129,0.1); color: var(--emerald-400); border-radius: 20px; font-size: 0.75rem; font-weight: 600; }

            .dm-scenario { font-size: 1.05rem; line-height: 1.7; text-align: left; background: var(--bg-input); padding: 24px; border-radius: var(--radius-lg); border-left: 4px solid var(--emerald-500); margin-bottom: 28px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); }
            .dm-scenario-label { display: block; font-size: 0.75rem; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: var(--emerald-400); margin-bottom: 12px; }

            .dm-opt { display: block; width: 100%; text-align: left; background: var(--bg-card); border: 2px solid var(--border-subtle); padding: 16px 24px; border-radius: var(--radius-md); margin-bottom: 14px; cursor: pointer; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); font-size: 1rem; color: var(--text-primary); line-height: 1.5; }
            .dm-opt:hover { border-color: var(--emerald-400); background: rgba(16,185,129,0.05); transform: translateX(8px); }
            .dm-opt.selected { border-color: var(--emerald-500); background: rgba(16,185,129,0.1); }
            .dm-opt.disabled { pointer-events: none; opacity: 0.7; }

            .dm-result { display: none; text-align: left; margin-top: 28px; padding: 24px; border-radius: var(--radius-lg); animation: tabFadeIn 0.5s ease; }
            .dm-result.success { background: rgba(52, 211, 153, 0.1); border: 1px solid rgba(52, 211, 153, 0.3); }
            .dm-result.fail    { background: rgba(239, 68, 68, 0.1);  border: 1px solid rgba(239, 68, 68, 0.4); }

            .dm-badge { display: inline-block; padding: 6px 14px; border-radius: 20px; font-size: 0.75rem; font-weight: 800; letter-spacing: 1px; margin-bottom: 16px; text-transform: uppercase; }
            .badge-positive { background: #34d399; color: #064e3b; }
            .badge-neutral  { background: #fbbf24; color: #78350f; }
            .badge-negative { background: #f87171; color: #7f1d1d; }

            .dm-coach { margin-top: 16px; padding: 12px 16px; background: rgba(16,185,129,0.07); border-left: 3px solid var(--emerald-500); border-radius: 6px; font-size: 0.9rem; color: var(--text-secondary); font-style: italic; }
            .dm-actions { display: flex; gap: 12px; justify-content: center; margin-top: 28px; flex-wrap: wrap; }
        </style>

        <div style="max-width: 800px; margin: 0 auto;">
            <div class="dm-context-bar">
                <span class="dm-context-tag">⚖️ MOBA Kehidupan</span>
                <span class="dm-context-tag">📖 Materi #${fatwa.id}</span>
                <span class="dm-context-tag">🎯 ${vm._meta.category}</span>
            </div>

            <div class="dm-scenario">
                <strong class="dm-scenario-label">📋 Studi Kasus:</strong>
                ${vm.story}
            </div>

            <div id="dmOptions">
                ${vm.choices.map((c, i) => `
                    <button class="dm-opt" data-outcome="${c.outcome}" data-idx="${i}">
                        <strong style="font-size:0.75rem; text-transform:uppercase; letter-spacing:0.5px; opacity:0.6; display:block; margin-bottom:4px;">${c.label}</strong>
                        ${c.text}
                    </button>
                `).join('')}
            </div>

            <div id="dmResult" class="dm-result">
                <div id="dmResultBadge" class="dm-badge"></div>
                <h3 id="dmResultTitle" style="margin-bottom: 16px; font-size: 1.3rem;"></h3>
                <div id="dmResultExp" style="line-height: 1.7; color: var(--text-primary); font-size: 1rem;"></div>
                ${vm.coachTip ? `<div class="dm-coach">💬 ${vm.coachTip}</div>` : ''}
                ${vm.verse    ? `<div class="dm-coach" style="margin-top:10px;">📖 ${vm.verse}</div>` : ''}
                <div class="dm-actions">
                    <button class="btn btn-primary" onclick="openGame('decision-maker')">⚔️ Hadapi Kasus Baru</button>
                    <button class="btn btn-secondary" onclick="closeGame()">← Kembali ke Pilihan</button>
                </div>
            </div>
        </div>
    `;

    const opts       = container.querySelectorAll('.dm-opt');
    const resultBox  = container.querySelector('#dmResult');
    const resultBadge = container.querySelector('#dmResultBadge');
    const resultTitle = container.querySelector('#dmResultTitle');
    const resultExp   = container.querySelector('#dmResultExp');

    opts.forEach(opt => {
        opt.addEventListener('click', async () => {
            opts.forEach(o => o.classList.add('disabled'));
            opt.classList.add('selected');

            const outcome = opt.dataset.outcome; // 'positive' | 'neutral' | 'negative'

            resultBox.style.display = 'block';
            resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

            if (outcome === 'positive') {
                resultBox.className   = 'dm-result success';
                resultBadge.className = 'dm-badge badge-positive';
                resultBadge.textContent = 'MINDSET EKSEKUTIF';
                resultTitle.innerHTML   = '✅ Luar Biasa! Solusi yang Menyeluruh';
                resultTitle.style.color = '#10b981';
            } else if (outcome === 'neutral') {
                resultBox.className   = 'dm-result fail';
                resultBadge.className = 'dm-badge badge-neutral';
                resultBadge.textContent = 'MINDSET IDEALIS KAKU';
                resultTitle.innerHTML   = '⚠️ Hati-hati! Perlu Pertimbangan Lebih';
                resultTitle.style.color = '#f59e0b';
            } else {
                resultBox.className   = 'dm-result fail';
                resultBadge.className = 'dm-badge badge-negative';
                resultBadge.textContent = 'MINDSET POLITIKUS';
                resultTitle.innerHTML   = '❌ Sekadar Basa-Basi';
                resultTitle.style.color = '#ef4444';
            }

            resultExp.innerHTML = `<strong>Refleksi:</strong><br/><br/>${vm.reflection}`;

            // Log pilihan user ke Firestore (UI concern — bukan AI concern)
            const user = getCurrentUser();
            if (user && db) {
                try {
                    const { doc, setDoc } = await import(
                        'https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js'
                    );
                    await setDoc(doc(db, 'decision_logs', `${Date.now()}_${user.uid}`), {
                        userId:     user.uid,
                        fatwaId:    fatwa.id,
                        outcome,
                        isPositive: outcome === 'positive',
                        timestamp:  new Date().toISOString(),
                    });
                } catch (_) { /* silent fail — logging bersifat best-effort */ }
            }
        });
    });
}

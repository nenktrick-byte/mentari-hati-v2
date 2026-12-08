import { getAllData } from '../data.js?v=16.0';
import { getCurrentUserJob } from '../auth.js?v=16.0';
import { generateWisdomMatch } from '../game-generator.js?v=16.0';

export async function initWisdomMatch(container) {
    container.innerHTML = `
        <div style="padding: 40px 20px; text-align: center;">
            <div class="skeleton-badge" style="margin: 0 auto 20px; width: 50px; height: 50px; animation: pulse 1s infinite;"></div>
            <h3 style="margin-bottom: 12px;">Mencari Pasangan Hikmah...</h3>
            <p class="text-muted" style="max-width: 400px; margin: 0 auto;">AI sedang membedah fatwa dan meracik kartu masalah & solusi khusus untuk Anda.</p>
        </div>
    `;

    try {
        const allData = await getAllData();
        if(!allData || allData.length === 0) throw new Error("Data fatwa masih kosong. Harap lakukan migrasi.");
        
        const randomFatwa = allData[Math.floor(Math.random() * allData.length)];
        const rawText = randomFatwa.fatwa || randomFatwa.text || '';
        if (!rawText.trim()) throw new Error("Fatwa terpilih ternyata kosong, silakan coba lagi.");
        
        const userJob = getCurrentUserJob();
        const aiJson = await generateWisdomMatch(randomFatwa.id, rawText, userJob);
        const pairs = aiJson.pairs;
        if(!Array.isArray(pairs) || pairs.length < 6) throw new Error("Format AI tidak valid.");

        renderMatchGame(container, pairs.slice(0, 6), randomFatwa);

    } catch(err) {
        container.innerHTML = `
            <div class="empty-state" style="text-align: center; padding: 40px;">
                <div class="empty-icon" style="font-size: 3rem;">⚠️</div>
                <h3 style="margin: 16px 0;">Gagal Memuat Kartu</h3>
                <p style="color: var(--text-muted); margin-bottom: 24px;">${err.message}</p>
                <button class="btn btn-primary" onclick="openGame('wisdom-match')">Coba Lagi</button>
            </div>
        `;
    }
}

function renderMatchGame(container, pairs, fatwa) {
    let cards = [];
    pairs.forEach((p, idx) => {
        cards.push({ id: `q_${idx}`, text: p.q, pairId: idx, type: 'q' });
        cards.push({ id: `a_${idx}`, text: p.a, pairId: idx, type: 'a' });
    });

    // Acak letak kartu
    cards.sort(() => Math.random() - 0.5);

    container.innerHTML = `
        <style>
            .wm-header { text-align: center; margin-bottom: 28px; }
            .wm-context-bar { display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 20px; flex-wrap: wrap; }
            .wm-context-tag { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; background: rgba(16,185,129,0.1); color: var(--emerald-400); border-radius: 20px; font-size: 0.75rem; font-weight: 600; }
            
            .wm-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 16px; perspective: 1000px; max-width: 800px; margin: 0 auto; }
            .wm-card { background: transparent; height: 180px; cursor: pointer; position: relative; border-radius: var(--radius-md); transition: transform 0.6s; transform-style: preserve-3d; }
            .wm-card-inner { position: relative; width: 100%; height: 100%; transition: transform 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.275); transform-style: preserve-3d; }
            .wm-card.flipped .wm-card-inner { transform: rotateY(180deg); }
            
            .wm-front, .wm-back { position: absolute; width: 100%; height: 100%; backface-visibility: hidden; border-radius: var(--radius-md); padding: 16px; box-sizing: border-box; }
            
            .wm-front { display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, var(--emerald-600), var(--emerald-800)); color: white; font-size: 2.5rem; border: 2px solid var(--emerald-500); box-shadow: 0 4px 6px rgba(0,0,0,0.1); transition: transform 0.2s, box-shadow 0.2s; }
            .wm-card:not(.flipped):hover .wm-front { transform: translateY(-3px); box-shadow: 0 6px 12px rgba(16,185,129,0.3); }
            
            .wm-back { display: flex; flex-direction: column; align-items: center; justify-content: flex-start; background: var(--bg-card); border: 2px solid var(--border-subtle); transform: rotateY(180deg); font-size: 0.85rem; line-height: 1.5; color: var(--text-primary); text-align: center; box-shadow: var(--shadow-md); overflow-y:auto;}
            
            /* Scrollbar style for .wm-back */
            .wm-back::-webkit-scrollbar { width: 6px; }
            .wm-back::-webkit-scrollbar-track { background: transparent; }
            .wm-back::-webkit-scrollbar-thumb { background: var(--border-subtle); border-radius: 4px; }
            
            .wm-card.matched .wm-back { border-color: #34d399; background: rgba(52, 211, 153, 0.05); color: var(--emerald-400); font-weight: bold; box-shadow: 0 0 15px rgba(52, 211, 153, 0.2); }
            .wm-card.wrong-flash .wm-back { border-color: #ef4444; background: rgba(239, 68, 68, 0.1); transition: all 0.3s; }
            
            .wm-badge { display: inline-block; background: rgba(16,185,129,0.1); color: var(--emerald-500); padding: 8px 16px; border-radius: 20px; font-weight: 800; font-size: 0.9rem; margin-bottom: 12px; letter-spacing: 0.5px; text-transform: uppercase; }
            .wm-stats { display: flex; justify-content: center; gap: 16px; font-size: 1rem; color: var(--text-secondary); margin-bottom: 20px; font-weight: 600; flex-wrap: wrap; }
            .wm-stat-box { background: var(--bg-input); padding: 8px 16px; border-radius: 8px; font-size: 0.9rem; }
            
            .wm-label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px; font-weight: bold; display: block; }
            .wm-label-q { color: #f87171; }
            .wm-label-a { color: #34d399; }
            
            .wm-victory-actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; margin-top: 24px; }
        </style>
        
        <div class="wm-header">
            <div class="wm-badge">🧩 Pencocok Hikmah</div>
            <div class="wm-context-bar">
                <span class="wm-context-tag">📖 Materi #${fatwa.id}</span>
                <span class="wm-context-tag">6 Pasang Hikmah</span>
            </div>
            <p style="margin-bottom: 16px; color: var(--text-muted); font-size: 1rem; max-width: 600px; margin-left: auto; margin-right: auto;">Balik kartu <strong>Masalah Realita</strong> dan pasangkan dengan <strong>Solusi Akhlak</strong> yang membumi. Tidak ada batasan waktu, resapi maknanya.</p>
            <div class="wm-stats">
                <div class="wm-stat-box">🟢 Hikmah Cocok: <span id="wmMatched" style="color: var(--emerald-400); font-weight: 800;">0</span> / 6</div>
                <div class="wm-stat-box">🔄 Upaya: <span id="wmLangkah" style="font-weight: 800;">0</span></div>
            </div>
        </div>
        
        <div class="wm-grid" id="wmGrid">
            ${cards.map(c => `
                <div class="wm-card" data-pair="${c.pairId}" data-id="${c.id}">
                    <div class="wm-card-inner">
                        <div class="wm-front">❓</div>
                        <div class="wm-back">
                            <div>
                                <span class="wm-label ${c.type === 'q' ? 'wm-label-q' : 'wm-label-a'}">
                                    ${c.type === 'q' ? '🔴 Studi Kasus' : '🟢 Solusi Bijak'}
                                </span>
                                ${c.text}
                            </div>
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div id="wmVictory" style="display:none; text-align: center; margin-top: 40px; padding: 40px; background: var(--bg-card); border-radius: var(--radius-xl); border: 1px solid var(--emerald-500); animation: tabFadeIn 0.8s ease;">
            <div style="font-size: 4rem; margin-bottom: 16px;">🌱</div>
            <h2 style="color: var(--emerald-400); margin-bottom: 16px; font-size: 2rem;">Subhanallah, Anda Telah Memahami Maknanya!</h2>
            <p style="color: var(--text-secondary); margin-bottom: 24px; font-size: 1.1rem; line-height: 1.6; max-width: 600px; margin-left: auto; margin-right: auto;">
                Anda berhasil menghubungkan semua masalah realita dengan solusi akhlak yang membumi dalam <strong id="wmFinalSteps"></strong> upaya.
                Semoga simulasi kecil ini mempertajam kebijaksanaan (wisdom) Anda saat menghadapi masalah sesungguhnya di lapangan.
            </p>
            <div class="wm-victory-actions">
                <button class="btn btn-primary" style="font-size: 1.1rem; padding: 12px 30px;" onclick="openGame('wisdom-match')">🧩 Mulai Simulasi Baru</button>
                <button class="btn btn-secondary" onclick="closeGame()">← Kembali ke Pilihan</button>
            </div>
        </div>
    `;

    const grid = container.querySelector('#wmGrid');
    const allCards = container.querySelectorAll('.wm-card');
    const matchedEl = container.querySelector('#wmMatched');
    const langkahEl = container.querySelector('#wmLangkah');
    const victoryEl = container.querySelector('#wmVictory');
    const finalStepsEl = container.querySelector('#wmFinalSteps');

    let flippedCards = [];
    let matchedCount = 0;
    let langkahCount = 0;
    let lockBoard = false;

    allCards.forEach(card => {
        card.addEventListener('click', () => {
            if (lockBoard) return;
            if (card.classList.contains('flipped')) return;
            if (card.classList.contains('matched')) return;

            card.classList.add('flipped');
            flippedCards.push(card);

            if (flippedCards.length === 2) {
                langkahCount++;
                langkahEl.textContent = langkahCount;
                checkForMatch();
            }
        });
    });

    function checkForMatch() {
        const c1 = flippedCards[0];
        const c2 = flippedCards[1];

        if (c1.dataset.pair === c2.dataset.pair) {
            c1.classList.add('matched');
            c2.classList.add('matched');
            matchedCount++;
            matchedEl.textContent = matchedCount;
            flippedCards = [];
            
            if (matchedCount === 6) {
                setTimeout(() => {
                    grid.style.display = 'none';
                    finalStepsEl.textContent = langkahCount;
                    victoryEl.style.display = 'block';
                    victoryEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }, 800); 
            }
        } else {
            lockBoard = true;
            // Flash wrong
            c1.classList.add('wrong-flash');
            c2.classList.add('wrong-flash');
            setTimeout(() => {
                c1.classList.remove('flipped', 'wrong-flash');
                c2.classList.remove('flipped', 'wrong-flash');
                flippedCards = [];
                lockBoard = false;
            }, 2000); 
        }
    }
}

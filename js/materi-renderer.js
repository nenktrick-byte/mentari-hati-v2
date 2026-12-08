import { formatFatwaText, getGDriveEmbedUrl } from './data.js?v=16.0';
import { logger } from './logger.js?v=16.0';
import { initAudioPlayer } from './audio-player.js?v=16.0';
import { initQuiz } from './quiz.js?v=16.0';
import { initDiscussion } from './discussion.js?v=16.0';
import { saveProgress, CONCEPTS } from './learning-platform.js?v=16.0';
import { store, AuthState, DataState } from './store.js?v=16.0';
import { saveRecentMaterial, markMaterialCompleted, markMaterialReadLocal, getReadMaterialIdsLocal } from './search/history.js?v=16.0';
import { isAdmin, getCurrentUser } from './auth.js?v=16.0';
import {
    estimateReadingMinutes,
    clampFontScale,
    getAdjacentLessons,
    FONT_SCALE_STEP,
    DEFAULT_FONT_SCALE
} from './reading-utils.js?v=16.0';

const FONT_SCALE_STORAGE_KEY = 'mh_reading_font_scale';
const FOCUS_WIDTH_STORAGE_KEY = 'mh_reading_focus_width';
let scrollProgressBound = false;

function getSavedFontScale() {
    try {
        return clampFontScale(localStorage.getItem(FONT_SCALE_STORAGE_KEY));
    } catch {
        return DEFAULT_FONT_SCALE;
    }
}

function getSavedFocusWidth() {
    try {
        return localStorage.getItem(FOCUS_WIDTH_STORAGE_KEY) === 'true';
    } catch {
        return false;
    }
}

function applyReadingPreferences(scale, focusWidth) {
    const safeScale = clampFontScale(scale);
    document.documentElement.style.setProperty('--reading-font-scale', String(safeScale));
    const display = document.querySelector('#tab-materi .fatwa-text-display');
    if (display) {
        display.classList.toggle('focus-reading', Boolean(focusWidth));
    }
    const focusBtn = document.getElementById('readingFocusBtn');
    if (focusBtn) {
        focusBtn.classList.toggle('active', Boolean(focusWidth));
        focusBtn.setAttribute('aria-pressed', focusWidth ? 'true' : 'false');
    }
    const scaleLabel = document.getElementById('readingScaleLabel');
    if (scaleLabel) {
        scaleLabel.textContent = `${Math.round(safeScale * 100)}%`;
    }
    try {
        localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(safeScale));
        localStorage.setItem(FOCUS_WIDTH_STORAGE_KEY, focusWidth ? 'true' : 'false');
    } catch {
        // Ignore storage quota issues in restricted browsers
    }
}

function bindReadingToolbar() {
    const decBtn = document.getElementById('readingDecBtn');
    const resetBtn = document.getElementById('readingResetBtn');
    const incBtn = document.getElementById('readingIncBtn');
    const focusBtn = document.getElementById('readingFocusBtn');
    if (!decBtn || decBtn.dataset.bound === 'true') return;

    decBtn.dataset.bound = 'true';
    applyReadingPreferences(getSavedFontScale(), getSavedFocusWidth());

    decBtn.addEventListener('click', () => {
        applyReadingPreferences(getSavedFontScale() - FONT_SCALE_STEP, getSavedFocusWidth());
    });
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            applyReadingPreferences(DEFAULT_FONT_SCALE, getSavedFocusWidth());
        });
    }
    if (incBtn) {
        incBtn.addEventListener('click', () => {
            applyReadingPreferences(getSavedFontScale() + FONT_SCALE_STEP, getSavedFocusWidth());
        });
    }
    if (focusBtn) {
        focusBtn.addEventListener('click', () => {
            applyReadingPreferences(getSavedFontScale(), !getSavedFocusWidth());
        });
    }
}

function bindReadingProgressBar() {
    const fill = document.getElementById('readingProgressFill');
    if (!fill) return;
    let ticking = false;
    const update = () => {
        ticking = false;
        const docEl = document.documentElement;
        const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
        const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
        fill.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };
    update();
    if (!scrollProgressBound) {
        scrollProgressBound = true;
        window.addEventListener('scroll', () => {
            if (!ticking) {
                ticking = true;
                requestAnimationFrame(update);
            }
        }, { passive: true });
    }
}

function buildLessonNavHtml(fatwa, activeTopic) {
    const allFatwas = store.getFatwas();
    const { prev, next } = getAdjacentLessons(allFatwas, fatwa.id);
    if (!prev && !next) return '';
    const topicQuery = activeTopic ? `&topic=${encodeURIComponent(activeTopic)}` : '';
    return `
      <nav class="lesson-nav-grid" aria-label="Navigasi materi berurutan">
        ${prev ? `
          <a href="materi.html?id=${prev.id}${topicQuery}" class="lesson-nav-card prev">
            <span class="lesson-nav-label">← Materi Sebelumnya (#${prev.id})</span>
            <span class="lesson-nav-title">${prev.title}</span>
          </a>
        ` : '<div></div>'}
        ${next ? `
          <a href="materi.html?id=${next.id}${topicQuery}" class="lesson-nav-card next">
            <span class="lesson-nav-label">Materi Berikutnya (#${next.id}) →</span>
            <span class="lesson-nav-title">${next.title}</span>
          </a>
        ` : '<div></div>'}
      </nav>
    `;
}

export function safeRender(name, renderFn, state) {
    try {
        renderFn(state);
    } catch (err) {
        logger.error(`[UI Error] Render ${name} gagal:`, err);
        const container = document.getElementById(`${name}Container`) || document.getElementById(`tab-${name}`);
        if (container) {
            container.innerHTML = `
              <div class="render-error" style="padding: 20px; text-align: center; color: var(--red-500); border: 1px dashed var(--red-400); border-radius: 8px; margin: 10px 0;">
                ⚠️ Gagal menampilkan ${name}.
              </div>
            `;
        }
    }
}

function bindMarkReadListener(loggedIn, fatwa) {
    const markReadBtn = document.getElementById('markReadBtn');
    if (!markReadBtn) return;

    const alreadyRead = getReadMaterialIdsLocal().map(String).includes(String(fatwa.id));
    if (alreadyRead) {
        markReadBtn.textContent = "✓ Sudah Dibaca";
        markReadBtn.style.background = 'var(--emerald-600)';
        markReadBtn.style.borderColor = 'var(--emerald-500)';
        markReadBtn.disabled = true;
        return;
    }

    if (markReadBtn.dataset.listenerBound === 'true') {
        return;
    }
    
    markReadBtn.dataset.listenerBound = 'true';
    markReadBtn.addEventListener('click', async () => {
        markReadBtn.disabled = true;
        markReadBtn.textContent = "Menyimpan...";
        try {
            // Local offline storage first
            markMaterialCompleted(fatwa.id);
            markMaterialReadLocal(fatwa.id);
            
            const user = store.getAuth().user;
            if (user) {
                await saveProgress(user.email.toLowerCase(), fatwa.id, true, false);
            }
            
            markReadBtn.textContent = "✓ Sudah Dibaca";
            markReadBtn.style.background = 'var(--emerald-600)';
            markReadBtn.style.borderColor = 'var(--emerald-500)';
            if (window.showToast) window.showToast("✓ Materi ditandai sudah dibaca.");
        } catch(e) {
            logger.error("Failed to save progress:", e);
            markReadBtn.disabled = false;
            markReadBtn.textContent = "📖 Tandai Sudah Dibaca";
            if (window.showToast) window.showToast("⚠️ Gagal menyimpan progres.");
            markReadBtn.removeAttribute('data-listener-bound');
        }
    });
}

export function renderPage(state) {
    const mount = document.getElementById('contentMount');
    if (!mount) return;
    
    // 1. Error state handling
    if (state.data.state === DataState.ERROR && !state.fatwa) {
        mount.innerHTML = `
          <div class="empty-state" style="margin-top: 40px; text-align: center;">
            <div style="font-size: 3rem; margin-bottom: 16px;">⚠️</div>
            <h3>Gagal memuat materi</h3>
            <p style="color: var(--text-muted); margin-bottom: 20px;">Silakan periksa koneksi internet Anda atau coba muat kembali halaman.</p>
            <button class="btn btn-primary" onclick="window.location.reload()">Muat Ulang Halaman</button>
          </div>
        `;
        return;
    }
    
    // 2. Loading state (Skeleton) if fatwa not loaded yet
    if (!state.fatwa) {
        mount.innerHTML = `
          <div class="skeleton-grid" style="padding: 20px;">
            <div class="skeleton-card" style="height: 100px; margin-bottom: 20px; border-radius: 12px; background: var(--bg-card); opacity: 0.7;"></div>
            <div class="skeleton-card" style="height: 40px; margin-bottom: 20px; border-radius: 12px; background: var(--bg-card); opacity: 0.7;"></div>
            <div class="skeleton-card" style="height: 350px; border-radius: 12px; background: var(--bg-card); opacity: 0.7;"></div>
          </div>
        `;
        return;
    }
    
    const fatwa = state.fatwa;
    
    // Determine title text
    let titleText = `Materi ${fatwa.id}`;
    if (fatwa.fatwa) {
        const firstLine = fatwa.fatwa.trim().split('\n')[0];
        titleText = firstLine.replace(/[\*\_~#`]/g, '').trim();
    }
    
    // Check Focus Mode Topic
    const urlParams = new URLSearchParams(window.location.search);
    const activeTopic = urlParams.get('topic');
    
    // Extract concepts
    const concepts = [];
    if (fatwa.category) concepts.push(fatwa.category.trim());
    if (Array.isArray(fatwa.secondaryCategories)) {
        fatwa.secondaryCategories.forEach(c => {
           if (c && !concepts.includes(c.trim())) concepts.push(c.trim());
        });
    }

    let chipsHtml = '';
    if (concepts.length > 0) {
        chipsHtml += `<div style="display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap;">`;
        const displayConcepts = concepts.slice(0, 3);
        displayConcepts.forEach(c => {
            const cTitle = CONCEPTS[c] ? CONCEPTS[c].title.split(' / ')[0] : c;
            const isActive = activeTopic && cTitle.toLowerCase() === activeTopic.toLowerCase();
            const icon = isActive ? '🟢' : '🧠';
            const bg = isActive ? 'rgba(16,185,129,0.15)' : 'var(--bg-hover)';
            const border = isActive ? 'var(--emerald-400)' : 'var(--border-subtle)';
            const color = isActive ? 'var(--emerald-400)' : 'var(--text-secondary)';
            chipsHtml += `<a href="index.html?topic=${encodeURIComponent(cTitle)}" style="text-decoration: none; font-size: 0.75rem; padding: 4px 10px; border-radius: 12px; background: ${bg}; border: 1px solid ${border}; color: ${color}; font-weight: 700;">${icon} ${cTitle}</a>`;
        });
        if (concepts.length > 3) {
            chipsHtml += `<span style="font-size: 0.75rem; padding: 4px 10px; color: var(--text-muted); font-weight: 600;">+${concepts.length - 3} lainnya</span>`;
        }
        chipsHtml += `</div>`;
    }
    
    // Save last read history via HistoryService
    try {
        saveRecentMaterial({ id: fatwa.id, title: titleText });
    } catch (e) {
        logger.error("Failed to save recent material via HistoryService:", e);
    }
    
    // Determine lock labels based on Auth & Premium
    const loggedIn = state.auth.state === AuthState.LOGIN || localStorage.getItem('userLoggedIn') === 'true' || !!getCurrentUser();
    const isAuthLoading = state.auth.state === AuthState.LOADING && !localStorage.getItem('userLoggedIn');
    const likelyLoggedIn = localStorage.getItem('userLoggedIn') === 'true' || !!getCurrentUser();
    const showCfmTab = isAdmin();
    
    let lockIconHtml = (loggedIn || likelyLoggedIn) ? '' : '🔒';
    
    // Incremental DOM update if base layout is already rendered (keeps Audio playing and prevents jumping)
    const tabsContainer = document.getElementById('fatwaTabs');
    if (tabsContainer) {
        logger.info("renderPage: Page is already rendered. Performing incremental DOM updates.");
        
        // A. Update offline/sync badge in meta
        const metaEl = document.querySelector('.fatwa-meta');
        if (metaEl) {
            metaEl.innerHTML = `
              ${fatwa.formattedDate ? `<span class="badge badge-muted">📅 ${fatwa.formattedDate}</span>` : ''}
              ${!state.network.online ? `<span class="badge badge-danger" style="background: var(--red-600); border-color: var(--red-500); color: white; margin-left: 8px;">⚠️ Offline (Cache)</span>` : ''}
              ${state.network.online && state.data.state === DataState.CACHE ? `<span class="badge badge-warning" style="background: var(--amber-600); border-color: var(--amber-500); color: white; margin-left: 8px;">⏳ Menyinkronkan...</span>` : ''}
            `;
        }
        
        // B. Update locks in tabs dynamically
        const tabBtns = tabsContainer.querySelectorAll('.tab-btn');
        tabBtns.forEach(btn => {
            const target = btn.getAttribute('data-target');
            if (target !== 'tab-materi' && target !== 'tab-cfm') {
                const label = target.replace('tab-', '');
                const icons = { audio: '🎧 Audio', nlm: '🧠 NotebookLM', kuis: '✍️ Kuis', diskusi: '💬 Diskusi' };
                const icon = icons[label] || label;
                btn.innerHTML = `${icon} ${lockIconHtml ? `<span class="lock-icon">${lockIconHtml}</span>` : ''}`;
            }
        });
        
        // C. Update truncated/full text
        const textDisplay = document.querySelector('#tab-materi .fatwa-text-display');
        const loginPrompt = document.querySelector('#tab-materi .login-prompt');
        if (textDisplay) {
            let textToRender = fatwa.fatwa;
            let isTruncated = false;
            if (!loggedIn && (!isAuthLoading || !likelyLoggedIn) && textToRender) {
                const paragraphs = textToRender.split('\n');
                const pLimit = Math.max(1, Math.floor(paragraphs.length * 0.7));
                textToRender = paragraphs.slice(0, pLimit).join('\n') + '\n\n...';
                isTruncated = true;
            }
            
            textDisplay.innerHTML = formatFatwaText(textToRender);
            applyReadingPreferences(getSavedFontScale(), getSavedFocusWidth());
            
            if (!isTruncated && loginPrompt) {
                loginPrompt.remove();
                
                // Add the mark read button and media links if not present
                const tabMateri = document.getElementById('tab-materi');
                if (tabMateri && !document.getElementById('markReadBtn')) {
                    let mediaHtml = '';
                    if(fatwa.videoUrl) mediaHtml += `<a href="${fatwa.videoUrl}" target="_blank" class="media-link video">🎬 Tonton Video</a>`;
                    if(fatwa.dokumenUrl) mediaHtml += `<a href="${fatwa.dokumenUrl}" target="_blank" class="media-link dokumen">📄 Unduh Dokumen</a>`;
                    if(fatwa.gambarUrl) mediaHtml += `<a href="${fatwa.gambarUrl}" target="_blank" class="media-link gambar">🖼️ Lihat Gambar</a>`;
                    if(fatwa.halamanUrl) mediaHtml += `<a href="${fatwa.halamanUrl}" target="_blank" class="media-link halaman">🔗 Buka Halaman Asli</a>`;
                    
                    const footerDiv = document.createElement('div');
                    footerDiv.style.cssText = "margin-top: 30px; padding-top: 20px; border-top: 1px solid var(--border-subtle); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px;";
                    footerDiv.innerHTML = `
                      <button class="btn btn-secondary" id="markReadBtn">📖 Tandai Sudah Dibaca</button>
                      ${mediaHtml ? `<div class="media-links" style="margin-top:0;">${mediaHtml}</div>` : ''}
                    `;
                    tabMateri.appendChild(footerDiv);
                    
                    // Bind markReadBtn
                    bindMarkReadListener(loggedIn, fatwa);
                }
            }
            bindMarkReadListener(loggedIn, fatwa);
        }
        
        // D. Update AI Floating Button
        const aiBtn = document.querySelector('.ai-floating-btn');
        if (aiBtn) {
            if (loggedIn) {
                aiBtn.setAttribute('href', `ai.html?materiId=${fatwa.id}`);
                aiBtn.removeAttribute('onclick');
                aiBtn.innerHTML = `<span style="font-size: 1.2rem;">💬</span> Tanya tentang materi ini`;
            } else {
                aiBtn.setAttribute('href', 'javascript:void(0)');
                aiBtn.setAttribute('onclick', 'if(window.triggerLoginModal) window.triggerLoginModal(); else window.__doLogin();');
                aiBtn.innerHTML = `<span style="font-size: 1.2rem;">💬</span> Tanya tentang materi ini 🔒`;
            }
        }
        
        // E. Inject or remove CFM tab dynamically based on admin status
        const cfmTabBtn = tabsContainer.querySelector('[data-target="tab-cfm"]');
        if (isAdmin()) {
            if (!cfmTabBtn) {
                // Add tab button right after tab-materi
                const cfmBtn = document.createElement('button');
                cfmBtn.className = 'tab-btn';
                cfmBtn.dataset.target = 'tab-cfm';
                cfmBtn.style.color = 'var(--text-gold)';
                cfmBtn.innerHTML = '☕ CFM';
                
                const materiBtn = tabsContainer.querySelector('[data-target="tab-materi"]');
                if (materiBtn && materiBtn.nextSibling) {
                    tabsContainer.insertBefore(cfmBtn, materiBtn.nextSibling);
                } else {
                    tabsContainer.appendChild(cfmBtn);
                }
            }
            
            // Always guarantee tab-cfm div container exists in DOM
            if (!document.getElementById('tab-cfm')) {
                const cfmDiv = document.createElement('div');
                cfmDiv.id = 'tab-cfm';
                cfmDiv.className = 'tab-content';
                const materiTab = document.getElementById('tab-materi');
                if (materiTab && materiTab.parentNode) {
                    materiTab.parentNode.insertBefore(cfmDiv, materiTab.nextSibling);
                }
            }
        }
        
        const lessonNavMount = document.getElementById('lessonNavMount');
        if (lessonNavMount && !lessonNavMount.innerHTML.trim()) {
            lessonNavMount.innerHTML = buildLessonNavHtml(fatwa, activeTopic);
        }
        bindReadingProgressBar();
        
        return;

    }
    
    // Header section
    const headerHtml = `
      <div class="fatwa-detail-header">
        <div style="display: flex; align-items: center; gap: 16px; margin-bottom: 16px;">
          <div class="fatwa-number-large" style="margin-bottom: 0;">${fatwa.id}</div>
          <h2 style="margin: 0; font-size: 1.5rem; color: var(--text-primary); font-weight: 700; line-height: 1.3;">${titleText}</h2>
        </div>
        <div class="fatwa-meta">
          ${fatwa.formattedDate ? `<span class="badge badge-muted">📅 ${fatwa.formattedDate}</span>` : ''}
          ${!state.network.online ? `<span class="badge badge-danger" style="background: var(--red-600); border-color: var(--red-500); color: white; margin-left: 8px;">⚠️ Offline (Cache)</span>` : ''}
          ${state.network.online && state.data.state === DataState.CACHE ? `<span class="badge badge-warning" style="background: var(--amber-600); border-color: var(--amber-500); color: white; margin-left: 8px;">⏳ Menyinkronkan...</span>` : ''}
        </div>
        ${chipsHtml}
      </div>
    `;
    
    // Tabs navigation
    const tabsHtml = `
      <div class="tabs" id="fatwaTabs">
        <button class="tab-btn active" data-target="tab-materi">📖 Materi</button>
        ${showCfmTab ? `<button class="tab-btn" data-target="tab-cfm" style="color:var(--text-gold);">☕ CFM</button>` : ''}
        <button class="tab-btn" data-target="tab-audio">🎧 Audio ${lockIconHtml ? `<span class="lock-icon">${lockIconHtml}</span>` : ''}</button>
        <button class="tab-btn" data-target="tab-nlm">🧠 NotebookLM ${lockIconHtml ? `<span class="lock-icon">${lockIconHtml}</span>` : ''}</button>
        <button class="tab-btn" data-target="tab-kuis">✍️ Kuis ${lockIconHtml ? `<span class="lock-icon">${lockIconHtml}</span>` : ''}</button>
        <button class="tab-btn" data-target="tab-diskusi">💬 Diskusi ${lockIconHtml ? `<span class="lock-icon">${lockIconHtml}</span>` : ''}</button>
      </div>
    `;
    
    // Content body (Materi)
    let textToRender = fatwa.fatwa;
    let isTruncated = false;
    
    // Truncate only if user is guest and not loading authentications
    if (!loggedIn && (!isAuthLoading || !likelyLoggedIn) && textToRender) {
        const paragraphs = textToRender.split('\n');
        const pLimit = Math.max(1, Math.floor(paragraphs.length * 0.7));
        textToRender = paragraphs.slice(0, pLimit).join('\n') + '\n\n...';
        isTruncated = true;
    }
    
    const formattedText = formatFatwaText(textToRender);
    
    const loginPromptHtml = isTruncated ? `
      <div class="login-prompt" style="text-align: center; padding: 40px 20px; background: rgba(16, 185, 129, 0.05); border: 1px dashed var(--emerald-500); border-radius: 12px; margin-top: 20px;">
        <div style="font-size: 2rem; margin-bottom: 10px;">🔒</div>
        <h3 style="margin-bottom: 10px; color: var(--text-primary);">Akses Terbatas</h3>
        <p style="color: var(--text-muted); margin-bottom: 20px;">Anda hanya dapat membaca sebagian dari materi ini. Silakan login untuk membaca artikel selengkapnya serta mengakses fitur Audio, Kuis, dan Diskusi.</p>
        <button class="btn btn-primary" onclick="window.triggerLoginModal()">Login dengan Google</button>
      </div>
    ` : '';
    
    let mediaHtml = '';
    if(fatwa.videoUrl) mediaHtml += `<a href="${fatwa.videoUrl}" target="_blank" class="media-link video">🎬 Tonton Video</a>`;
    if(fatwa.dokumenUrl) mediaHtml += `<a href="${fatwa.dokumenUrl}" target="_blank" class="media-link dokumen">📄 Unduh Dokumen</a>`;
    if(fatwa.gambarUrl) mediaHtml += `<a href="${fatwa.gambarUrl}" target="_blank" class="media-link gambar">🖼️ Lihat Gambar</a>`;
    if(fatwa.halamanUrl) mediaHtml += `<a href="${fatwa.halamanUrl}" target="_blank" class="media-link halaman">🔗 Buka Halaman Asli</a>`;
    
    const nlmVideoHtml = fatwa.nlmVideo ? `<iframe src="${getGDriveEmbedUrl(fatwa.nlmVideo)}" width="100%" height="400" style="border:none; border-radius:12px; margin-bottom:16px;"></iframe>` : '';
    
    const readingMinutes = estimateReadingMinutes(fatwa.fatwa);
    const savedFocusWidth = getSavedFocusWidth();
    const savedScalePct = Math.round(getSavedFontScale() * 100);
    const lessonNavHtml = buildLessonNavHtml(fatwa, activeTopic);

    const contentHtml = `
      <div id="tab-materi" class="tab-content active">
        <div class="reading-toolbar" role="region" aria-label="Pengaturan kenyamanan baca">
          <div class="reading-toolbar-meta">
            <span>⏱ Estimasi baca ~${readingMinutes || 1} menit</span>
          </div>
          <div class="reading-toolbar-controls">
            <button type="button" class="reading-ctrl-btn" id="readingDecBtn" aria-label="Perkecil ukuran teks">A-</button>
            <button type="button" class="reading-ctrl-btn" id="readingResetBtn" aria-label="Ukuran teks normal"><span id="readingScaleLabel">${savedScalePct}%</span></button>
            <button type="button" class="reading-ctrl-btn" id="readingIncBtn" aria-label="Perbesar ukuran teks">A+</button>
            <button type="button" class="reading-ctrl-btn${savedFocusWidth ? ' active' : ''}" id="readingFocusBtn" aria-pressed="${savedFocusWidth ? 'true' : 'false'}">Fokus Baca</button>
          </div>
        </div>
        <div class="fatwa-text-display${savedFocusWidth ? ' focus-reading' : ''}">${formattedText}</div>
        ${loginPromptHtml}
        ${!isTruncated ? `
          <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid var(--border-subtle); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px;">
            <button class="btn btn-secondary" id="markReadBtn">📖 Tandai Sudah Dibaca</button>
            ${mediaHtml ? `<div class="media-links" style="margin-top:0;">${mediaHtml}</div>` : ''}
          </div>
        ` : ''}
        
        ${activeTopic && !isTruncated ? `
          <div style="margin-top: 40px; padding: 24px; background: rgba(16,185,129,0.05); border: 1px solid var(--emerald-600); border-radius: 12px; text-align: center;">
             <h4 style="color: var(--text-muted); font-size: 0.8rem; text-transform: uppercase; margin-bottom: 12px; font-weight: 800; letter-spacing: 1px;">Lanjutkan Belajar</h4>
             <a href="index.html?topic=${encodeURIComponent(activeTopic)}" class="btn btn-primary" style="display: inline-block;">Materi berikutnya dalam topik ini &rarr;</a>
          </div>
        ` : ''}

        <div id="lessonNavMount">${lessonNavHtml}</div>
      </div>
      
      <div id="tab-cfm" class="tab-content"></div>
      
      <div id="tab-audio" class="tab-content">
        <div id="audioContainer" class="card card-body overflow-visible"></div>
      </div>
      
      <div id="tab-nlm" class="tab-content">
        <div class="card card-body overflow-visible">
          <h3 class="section-title" style="margin-bottom:16px;">🤖 Ringkasan AI (NotebookLM)</h3>
          ${nlmVideoHtml}
          <div id="nlmAudioContainer" style="margin-bottom:16px;"></div>
          ${fatwa.nlmText ? `<div class="fatwa-text-display" style="border-left-color: var(--gold-400);">${formatFatwaText(fatwa.nlmText)}</div>` : (!fatwa.nlmVideo && !fatwa.nlmAudio ? '<p style="color:var(--text-muted)">Pembahasan NotebookLM belum tersedia untuk materi ini.</p>' : '')}
        </div>
      </div>
      
      <div id="tab-kuis" class="tab-content">
        <div id="quizContainer" class="card card-body"></div>
      </div>
      
      <div id="tab-diskusi" class="tab-content">
        <div id="discussionContainer" class="card card-body"></div>
      </div>
      
      <!-- AI Context Button (Level 3) -->
      <a ${loggedIn ? `href="ai.html?materiId=${fatwa.id}"` : `href="javascript:void(0)" onclick="if(window.triggerLoginModal) window.triggerLoginModal(); else window.__doLogin();"`} class="ai-floating-btn" style="position: fixed; bottom: 30px; right: 30px; background: linear-gradient(135deg, var(--emerald-600), var(--emerald-700)); color: white; padding: 14px 24px; border-radius: 30px; font-weight: 700; font-size: 0.95rem; box-shadow: 0 8px 20px rgba(16,185,129,0.3); z-index: 100; display: flex; align-items: center; gap: 8px; text-decoration: none; transition: transform 0.2s;">
         <span style="font-size: 1.2rem;">💬</span> Tanya tentang materi ini ${!loggedIn ? '🔒' : ''}
      </a>
    `;
    
    mount.innerHTML = headerHtml + tabsHtml + contentHtml;
    
    // Register Mark Read, Reading Comfort Toolbar & Reading Progress Bar
    bindMarkReadListener(loggedIn, fatwa);
    bindReadingToolbar();
    bindReadingProgressBar();
    
    // Tab switching controls — using event delegation so dynamically injected buttons (e.g. CFM) also work
    const tabContainer = document.getElementById('fatwaTabs');
    if (tabContainer && !tabContainer.dataset.delegated) {
        tabContainer.dataset.delegated = 'true';
        tabContainer.addEventListener('click', async (e) => {
            const btn = e.target.closest('.tab-btn');
            if (!btn) return;
            const target = btn.getAttribute('data-target');
            
            // Get current auth state dynamically from store to avoid stale closure variables
            const currentAuth = store.getAuth();
            const loggedInNow = currentAuth.state === AuthState.LOGIN || localStorage.getItem('userLoggedIn') === 'true' || isAdmin();
            const isAuthLoadingNow = currentAuth.state === AuthState.LOADING && !localStorage.getItem('userLoggedIn');
            
            // Premium auth check gate
            if (target !== 'tab-materi' && target !== 'tab-cfm') {
                if (!loggedInNow && isAuthLoadingNow) {
                    if (window.showToast) window.showToast("⏳ Memverifikasi akun...");
                    return;
                }
                if (!loggedInNow) {
                    if (window.triggerLoginModal) {
                        await window.triggerLoginModal();
                        return;
                    }
                }
            }
            
            // Toggle active classes
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            const targetEl = document.getElementById(target);
            if (targetEl) targetEl.classList.add('active');
            
            // Lazy load tab widgets
            if (target === 'tab-audio' && !btn.dataset.loaded) {
                safeRender('audio', () => {
                    initAudioPlayer(
                        document.getElementById('audioContainer'),
                        fatwa.audioUrl || fatwa.driveAudioUrl,
                        "Audio Materi " + fatwa.id,
                        fatwa.formattedDate,
                        fatwa.audioFallbackUrl || fatwa.driveAudioUrl
                    );
                    setTimeout(() => {
                        const audioEl = document.getElementById('apAudio');
                        if (audioEl) {
                            audioEl.addEventListener('play', async () => {
                                const user = store.getAuth().user;
                                if (user && !audioEl.dataset.tracked) {
                                    audioEl.dataset.tracked = 'true';
                                    try {
                                        await saveProgress(user.email.toLowerCase(), fatwa.id, false, true);
                                        logger.info("Audio listen progress tracked successfully.");
                                    } catch(e) { 
                                        logger.warn("Failed to track listen progress:", e); 
                                    }
                                }
                            });
                        }
                    }, 500);
                }, state);
                btn.dataset.loaded = 'true';
            }
            
            if (target === 'tab-nlm' && !btn.dataset.loaded) {
                safeRender('nlm', () => {
                    if (fatwa.nlmAudio) {
                        initAudioPlayer(
                            document.getElementById('nlmAudioContainer'),
                            fatwa.nlmAudio,
                            "Podcast NotebookLM Materi " + fatwa.id,
                            fatwa.formattedDate,
                            fatwa.nlmAudioFallbackUrl || ''
                        );
                    }
                }, state);
                btn.dataset.loaded = 'true';
            }
            
            if (target === 'tab-kuis' && !btn.dataset.loaded) {
                safeRender('kuis', () => {
                    initQuiz(document.getElementById('quizContainer'), fatwa.id, fatwa.fatwa);
                }, state);
                btn.dataset.loaded = 'true';
            }
            
            if (target === 'tab-diskusi' && !btn.dataset.loaded) {
                safeRender('diskusi', () => {
                    initDiscussion(document.getElementById('discussionContainer'), fatwa.id);
                }, state);
                btn.dataset.loaded = 'true';
            }
            
            if (target === 'tab-cfm' && !btn.dataset.loaded) {
                if (isAdmin()) {
                    const cfmContainer = document.getElementById('tab-cfm');
                    if (cfmContainer) {
                        safeRender('cfm', async () => {
                            const { initCfmBuilder } = await import('./cfm-builder.js?v=16.0');
                            initCfmBuilder(cfmContainer, fatwa, store.getFatwas());
                        }, state);
                        btn.dataset.loaded = 'true';
                    }
                }
            }
        });
    }
}

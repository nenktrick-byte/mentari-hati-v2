/**
 * ============================================
 * Audio Player Module
 * ============================================
 * Mendukung Dropbox, Google Drive (direct stream + fallback embed),
 * serta Spotify dengan perpindahan sumber otomatis jika sumber utama gagal.
 */
import { isSpotifyUrl, getSpotifyEmbedUrl } from './data.js?v=16.0';
import { buildAudioCandidateSources } from './audio-utils.js?v=16.0';

export function renderSpotifyPlayer(container, audioUrl, title, date) {
    if (!container) return;
    const embedUrl = getSpotifyEmbedUrl(audioUrl);
    
    container.innerHTML = `
        <div class="spotify-player-wrapper" style="width: 100%; margin-bottom: 16px;">
            <iframe 
                style="border-radius: 12px; border: 0; width: 100%; height: 152px; display: block;" 
                src="${embedUrl}" 
                width="100%" 
                height="152" 
                frameBorder="0" 
                allowfullscreen="" 
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" 
                loading="lazy">
            </iframe>
        </div>
    `;
}

function renderGoogleDriveEmbedPlayer(container, embedCandidate, title, date, onBackToNative = null) {
    container.innerHTML = `
        <div class="ap-wrapper" style="background: var(--bg-input); border-radius: var(--radius-lg); padding: 24px; text-align: center;">
            <div style="font-weight: 700; font-size: 1.15rem; margin-bottom: 4px; color: var(--text-primary);">${title}</div>
            <div style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 10px;">${date || ''}</div>
            <div style="display: inline-flex; align-items: center; gap: 6px; font-size: 0.74rem; font-weight: 700; color: var(--emerald-200); background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(52, 211, 153, 0.28); padding: 3px 10px; border-radius: var(--radius-sm); margin-bottom: 18px;">
                🎧 Sumber: Google Drive
            </div>
            <iframe
                id="apDriveIframe"
                src="${embedCandidate.url}"
                width="100%"
                height="96"
                allow="autoplay"
                style="border: 1px solid var(--border-subtle); border-radius: 12px; background: rgba(6, 15, 11, 0.75); display: block;"
                title="${title}">
            </iframe>
            <div style="margin-top: 14px; display: flex; justify-content: center; gap: 10px; flex-wrap: wrap;">
                ${onBackToNative ? `<button type="button" id="apBackNativeBtn" class="btn btn-secondary" style="padding: 6px 14px; font-size: 0.8rem;">← Pemutar Dropbox</button>` : ''}
                <a href="${embedCandidate.originalUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary" style="padding: 6px 14px; font-size: 0.8rem; text-decoration: none;">↗ Buka di Google Drive</a>
            </div>
        </div>
    `;
    if (onBackToNative) {
        const backBtn = container.querySelector('#apBackNativeBtn');
        if (backBtn) backBtn.addEventListener('click', onBackToNative);
    }
}

export function initAudioPlayer(container, audioUrl, title, date, fallbackUrl = '') {
    if (!container) return;

    const primaryClean = (audioUrl || '').trim();
    const fallbackClean = (fallbackUrl || '').trim();

    if (!primaryClean && !fallbackClean) {
        container.innerHTML = `<div class="empty-state">
            <div class="empty-icon">🎧</div>
            <h3>Audio Tidak Tersedia</h3>
            <p>Materi ini tidak memiliki rekaman audio.</p>
        </div>`;
        return;
    }

    // Jika link utama adalah Spotify, render Spotify iframe player
    if (isSpotifyUrl(primaryClean)) {
        renderSpotifyPlayer(container, primaryClean, title, date);
        return;
    }

    const candidates = buildAudioCandidateSources(primaryClean, fallbackClean);
    const audioCandidates = candidates.filter((c) => c.type === 'audio');
    const iframeFallback = candidates.find((c) => c.type === 'iframe') || null;

    if (audioCandidates.length === 0 && iframeFallback) {
        renderGoogleDriveEmbedPlayer(container, iframeFallback, title, date);
        return;
    }

    let currentIdx = 0;

    const renderNativePlayer = () => {
        const active = audioCandidates[currentIdx];
        container.innerHTML = `
            <style>
                .ap-wrapper { background: var(--bg-input); border-radius: var(--radius-lg); padding: 24px; text-align: center; }
                .ap-title { font-weight: 700; font-size: 1.2rem; margin-bottom: 4px; }
                .ap-date { font-size: 0.85rem; color: var(--text-muted); margin-bottom: 10px; }
                .ap-source-badge {
                    display: inline-flex; align-items: center; gap: 6px;
                    font-size: 0.74rem; font-weight: 700; color: var(--emerald-200);
                    background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(52, 211, 153, 0.28);
                    padding: 3px 10px; border-radius: var(--radius-sm); margin-bottom: 20px;
                }
                .ap-controls { display: flex; align-items: center; justify-content: center; gap: 20px; margin-bottom: 20px; }
                .ap-btn { 
                    background: rgba(255,255,255,0.05); border: none; color: var(--text-primary); 
                    border-radius: 50%; width: 48px; height: 48px; display: flex; align-items: center; justify-content: center;
                    cursor: pointer; transition: var(--transition);
                }
                .ap-btn:hover { background: rgba(16, 185, 129, 0.2); color: var(--emerald-400); }
                .ap-btn-play { 
                    width: 64px; height: 64px; background: linear-gradient(135deg, var(--emerald-600), var(--emerald-500)); 
                    color: white; box-shadow: var(--shadow-glow);
                }
                .ap-btn-play:hover { transform: scale(1.05); }
                .ap-progress-wrapper { display: flex; align-items: center; gap: 12px; font-size: 0.85rem; color: var(--text-muted); font-variant-numeric: tabular-nums; }
                .ap-progress-bar { 
                    flex: 1; height: 6px; background: rgba(255,255,255,0.1); border-radius: 3px; cursor: pointer; position: relative;
                }
                .ap-progress-fill { position: absolute; left: 0; top: 0; height: 100%; background: var(--emerald-400); border-radius: 3px; width: 0%; pointer-events: none;}
                
                .ap-speed-container { position: relative; display: inline-block; }
                .ap-speed-btn { background: none; border: 1px solid var(--border-subtle); color: var(--text-secondary); padding: 4px 10px; border-radius: 12px; cursor: pointer; font-size: 0.8rem; font-weight: 600; transition: var(--transition); }
                .ap-speed-btn:hover { border-color: var(--emerald-500); color: var(--text-primary); }
                .ap-speed-menu {
                    position: absolute; bottom: calc(100% + 8px); left: 50%; transform: translateX(-50%);
                    background: #1e293b; border: 1px solid var(--border-subtle); border-radius: var(--radius-md);
                    padding: 4px 0; min-width: 80px; box-shadow: 0 10px 25px rgba(0,0,0,0.5);
                    display: none; z-index: 100; flex-direction: column; gap: 0px;
                }
                .ap-speed-menu.show { display: flex; }
                .ap-speed-option {
                    display: flex; align-items: center; gap: 6px; padding: 4px 10px;
                    color: var(--text-secondary); cursor: pointer; font-size: 0.78rem; font-weight: 600;
                    transition: var(--transition); text-align: left; white-space: nowrap;
                }
                .ap-speed-option svg { opacity: 0.6; stroke: var(--text-secondary); transition: var(--transition); width: 12px; height: 12px; }
                .ap-speed-option:hover { background: rgba(16, 185, 129, 0.15); color: var(--emerald-400); }
                .ap-speed-option:hover svg { stroke: var(--emerald-400); }
                .ap-speed-option.active { color: var(--emerald-400); background: rgba(16, 185, 129, 0.08); }
                .ap-speed-option.active svg { opacity: 1; stroke: var(--emerald-400); }
                .ap-fallback-bar {
                    margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--border-subtle);
                    display: flex; justify-content: center; align-items: center; gap: 12px; flex-wrap: wrap;
                    font-size: 0.78rem; color: var(--text-muted);
                }
                .ap-fallback-link {
                    background: none; border: none; color: var(--text-gold); font-weight: 600;
                    font-size: 0.78rem; cursor: pointer; text-decoration: underline; padding: 0;
                }
            </style>
            <div class="ap-wrapper">
                <div class="ap-title">${title}</div>
                <div class="ap-date">${date || ''}</div>
                <div class="ap-source-badge" id="apSourceBadge">🎧 Sumber: ${active.label}</div>
                
                <audio id="apAudio" preload="metadata" src="${active.url}"></audio>
                
                <div class="ap-controls">
                    <button type="button" class="ap-btn" id="apSkipBack" title="-10 Detik" aria-label="Mundur 10 detik">↺</button>
                    <button type="button" class="ap-btn ap-btn-play" id="apPlayPause" aria-label="Putar atau jeda audio">▶</button>
                    <button type="button" class="ap-btn" id="apSkipFwd" title="+10 Detik" aria-label="Maju 10 detik">↻</button>
                    <div class="ap-speed-container">
                        <button type="button" class="ap-speed-btn" id="apSpeed">1,0x</button>
                        <div class="ap-speed-menu" id="apSpeedMenu">
                            <div class="ap-speed-option" data-value="2.0">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polygon points="10 8 16 12 10 16 10 8"></polygon></svg>
                                2,0x
                            </div>
                            <div class="ap-speed-option" data-value="1.8">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polygon points="10 8 16 12 10 16 10 8"></polygon></svg>
                                1,8x
                            </div>
                            <div class="ap-speed-option" data-value="1.5">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polygon points="10 8 16 12 10 16 10 8"></polygon></svg>
                                1,5x
                            </div>
                            <div class="ap-speed-option" data-value="1.2">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polygon points="10 8 16 12 10 16 10 8"></polygon></svg>
                                1,2x
                            </div>
                            <div class="ap-speed-option active" data-value="1.0">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polygon points="10 8 16 12 10 16 10 8"></polygon></svg>
                                1,0x
                            </div>
                            <div class="ap-speed-option" data-value="0.8">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polygon points="10 8 16 12 10 16 10 8"></polygon></svg>
                                0,8x
                            </div>
                            <div class="ap-speed-option" data-value="0.5">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polygon points="10 8 16 12 10 16 10 8"></polygon></svg>
                                0,5x
                            </div>
                        </div>
                    </div>
                </div>
                
                <div class="ap-progress-wrapper">
                    <span id="apTimeCurrent">0:00</span>
                    <div class="ap-progress-bar" id="apProgressBar">
                        <div class="ap-progress-fill" id="apProgressFill"></div>
                    </div>
                    <span id="apTimeTotal">0:00</span>
                </div>

                ${iframeFallback ? `
                    <div class="ap-fallback-bar">
                        <span>Audio tidak muncul?</span>
                        <button type="button" class="ap-fallback-link" id="apSwitchDriveEmbedBtn">Gunakan Pemutar Google Drive</button>
                    </div>
                ` : ''}
            </div>
        `;

        const audio = container.querySelector('#apAudio');
        const btnPlay = container.querySelector('#apPlayPause');
        const btnSkipB = container.querySelector('#apSkipBack');
        const btnSkipF = container.querySelector('#apSkipFwd');
        const btnSpeed = container.querySelector('#apSpeed');
        const speedMenu = container.querySelector('#apSpeedMenu');
        const speedOptions = container.querySelectorAll('.ap-speed-option');
        const progressFill = container.querySelector('#apProgressFill');
        const progressBar = container.querySelector('#apProgressBar');
        const timeCurr = container.querySelector('#apTimeCurrent');
        const timeTotal = container.querySelector('#apTimeTotal');
        const sourceBadge = container.querySelector('#apSourceBadge');
        const switchEmbedBtn = container.querySelector('#apSwitchDriveEmbedBtn');

        const fmtTime = (sec) => {
            if (sec === undefined || isNaN(sec) || !isFinite(sec)) return '0:00';
            const m = Math.floor(sec / 60);
            const s = Math.floor(sec % 60).toString().padStart(2, '0');
            return `${m}:${s}`;
        };

        const tryNextSource = () => {
            if (currentIdx + 1 < audioCandidates.length) {
                currentIdx += 1;
                const next = audioCandidates[currentIdx];
                if (sourceBadge) sourceBadge.textContent = `🎧 Sumber: ${next.label} (Fallback)`;
                audio.src = next.url;
                audio.load();
                return;
            }
            if (iframeFallback) {
                renderGoogleDriveEmbedPlayer(container, iframeFallback, title, date, () => {
                    currentIdx = 0;
                    renderNativePlayer();
                });
                return;
            }
            container.innerHTML = `<div class="empty-state">
                <h3>Gagal Memuat Audio</h3>
                <p>Mungkin URL Google Drive/Dropbox kadaluarsa atau belum dibagikan secara publik.</p>
            </div>`;
        };

        if (switchEmbedBtn && iframeFallback) {
            switchEmbedBtn.addEventListener('click', () => {
                audio.pause();
                renderGoogleDriveEmbedPlayer(container, iframeFallback, title, date, () => {
                    currentIdx = 0;
                    renderNativePlayer();
                });
            });
        }

        audio.addEventListener('loadedmetadata', () => {
            timeTotal.textContent = fmtTime(audio.duration);
        });
        
        audio.addEventListener('timeupdate', () => {
            timeCurr.textContent = fmtTime(audio.currentTime);
            const pct = (audio.currentTime / audio.duration) * 100 || 0;
            progressFill.style.width = pct + '%';
        });

        audio.addEventListener('ended', () => {
            btnPlay.textContent = '▶';
        });

        btnPlay.addEventListener('click', async () => {
            if (audio.paused) {
                try {
                    await audio.play();
                    btnPlay.textContent = '⏸';
                } catch (err) {
                    tryNextSource();
                }
            } else {
                audio.pause();
                btnPlay.textContent = '▶';
            }
        });

        btnSkipB.addEventListener('click', () => {
            audio.currentTime = Math.max(0, audio.currentTime - 10);
        });
        btnSkipF.addEventListener('click', () => {
            if (!isFinite(audio.duration)) return;
            audio.currentTime = Math.min(audio.duration, audio.currentTime + 10);
        });

        btnSpeed.addEventListener('click', (e) => {
            e.stopPropagation();
            speedMenu.classList.toggle('show');
        });

        document.addEventListener('click', () => {
            speedMenu.classList.remove('show');
        });

        speedOptions.forEach(opt => {
            opt.addEventListener('click', () => {
                const val = parseFloat(opt.dataset.value);
                audio.playbackRate = val;
                const labelStr = val.toFixed(1).replace('.', ',') + 'x';
                btnSpeed.textContent = labelStr;
                speedOptions.forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                speedMenu.classList.remove('show');
            });
        });

        progressBar.addEventListener('click', (e) => {
            if (!isFinite(audio.duration) || audio.duration <= 0) return;
            const rect = progressBar.getBoundingClientRect();
            const pos = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
            audio.currentTime = pos * audio.duration;
        });

        audio.addEventListener('error', () => {
            tryNextSource();
        });
    };

    renderNativePlayer();
}

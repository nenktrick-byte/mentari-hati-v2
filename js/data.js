/**
 * ============================================
 * Data Module — Mentari Hati
 * ============================================
 * Fetch dan parse data fatwa dari Google Sheets CSV
 * Migrasi dari fatwa-ym-v2.html dengan peningkatan
 */

import { APP_CONFIG, db } from './firebase-config.js?v=16.0';
import { collection, getDocs, doc, writeBatch } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";
import { cache } from './cache.js?v=16.0';
import { store, DataState } from './store.js?v=16.0';
import { logger } from './logger.js?v=16.0';
import { buildIndex, search as engineSearch, getSuggestions as engineGetSuggestions } from './search/search-engine.js?v=16.0';
import {
    resolvePrimaryAndFallbackAudio,
    extractGoogleDriveFileId,
    convertDropboxToRawUrl,
    cleanAudioUrl
} from './audio-utils.js?v=16.0';

// ============================================
// STATE
// ============================================
let allData = [];
let lastFetchTime = 0;
let currentRequestId = 0;

// ============================================
// MONTHS
// ============================================
const MONTHS_FULL = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

const MONTH_MAP = {
    'januari': 0, 'jan': 0, 'februari': 1, 'feb': 1,
    'maret': 2, 'mar': 2, 'april': 3, 'apr': 3,
    'mei': 4, 'may': 4, 'juni': 5, 'jun': 5,
    'juli': 6, 'jul': 6, 'agustus': 7, 'agu': 7, 'aug': 7,
    'september': 8, 'sep': 8, 'oktober': 9, 'okt': 9, 'oct': 9,
    'november': 10, 'nov': 10, 'desember': 11, 'des': 11, 'dec': 11
};

// ============================================
// LOAD DATA
// ============================================
export async function loadFatwaData(forceReload = false) {
    const now = Date.now();
    const reqId = ++currentRequestId;

    // Check memory cache
    if (!forceReload && allData.length > 0 && (now - lastFetchTime) < APP_CONFIG.CACHE_DURATION) {
        return allData;
    }

    // Check LocalStorage cache via cache.js wrapper (ensure schema includes driveAudioUrl fallback support)
    if (!forceReload) {
        const cached = cache.get('mh_data_cache_v3');
        const hasAudioFallbackSchema = Array.isArray(cached) && cached.length > 0 && cached.some(item => 'driveAudioUrl' in item);
        if (hasAudioFallbackSchema) {
            allData = cached;
            lastFetchTime = now;
            store.updateState('data', { state: DataState.CACHE, fatwas: allData, lastRequestId: reqId });
            return allData;
        }
    }

    // Fetch from Firestore with a 4-second timeout, fallback to CSV directly on failure or timeout
    try {
        const q = collection(db, 'fatwa');
        const querySnapshot = await Promise.race([
            getDocs(q),
            new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout koneksi Firestore")), 4000))
        ]);
        const data = [];
        querySnapshot.forEach((doc) => {
            const item = doc.data();
            // Restore Date safely using our custom parser
            if (item.date) item.parsedDate = parseDate(item.date);
            // Resolve Google Drive fallback if primary audioUrl (Dropbox) is empty
            const resolvedAudio = resolvePrimaryAndFallbackAudio([
                item.audioUrl,
                item.dropboxUrl,
                item.driveAudioUrl,
                item.url
            ]);
            item.audioUrl = resolvedAudio.primary;
            item.audioFallbackUrl = item.audioFallbackUrl || resolvedAudio.fallback;
            item.driveAudioUrl = cleanAudioUrl(item.driveAudioUrl || item.url || '');
            data.push(item);
        });
        
        if (data.length === 0) {
            throw new Error("Data di Firestore kosong.");
        }
        
        // Race condition prevention
        if (reqId < store.getState().data.lastRequestId) {
            logger.warn(`Data: Discarding late Firestore response (Req #${reqId} < current #${store.getState().data.lastRequestId})`);
            return allData;
        }
        
        allData = data;
    } catch (err) {
        logger.warn("Gagal mengambil data dari Firestore, mencoba memuat langsung dari CSV...", err);
        try {
            const csvData = await loadFatwaDataFromCSV();
            if (csvData && csvData.length > 0) {
                // Restore Date safely
                csvData.forEach(item => {
                    if (item.date) item.parsedDate = parseDate(item.date);
                });
                
                // Race condition prevention
                if (reqId < store.getState().data.lastRequestId) {
                    logger.warn(`Data: Discarding late CSV response (Req #${reqId} < current #${store.getState().data.lastRequestId})`);
                    return allData;
                }
                
                allData = csvData;
            } else {
                throw new Error("Data CSV kosong.");
            }
        } catch (csvErr) {
            logger.error("Firestore dan CSV fallback keduanya gagal:", csvErr);
            // Update store error state if we have no data
            if (allData.length === 0) {
                store.updateState('data', { state: DataState.ERROR, lastRequestId: reqId });
            }
            throw new Error("Gagal mengambil data dari server. Pastikan koneksi internet Anda stabil.");
        }
    }

    // Sort: newest first (Date descending, then ID descending)
    allData.sort((a, b) => {
        const timeA = (a.parsedDate && !isNaN(a.parsedDate)) ? a.parsedDate.getTime() : 0;
        const timeB = (b.parsedDate && !isNaN(b.parsedDate)) ? b.parsedDate.getTime() : 0;
        
        if (timeA !== timeB) return timeB - timeA;
        
        const idA = parseInt(a.id) || 0;
        const idB = parseInt(b.id) || 0;
        return idB - idA;
    });

    // Build search index for fast suggestions
    try {
        buildIndex(allData);
        logger.info('Search index built successfully.');
    } catch (e) {
        logger.warn('Failed to build search index:', e);
    }

    // Cache aggressively using cache.js (24 hours expiry)
    lastFetchTime = now;
    try {
        cache.set('mh_data_cache_v3', allData, 24 * 60 * 60 * 1000);
    } catch (e) {
        logger.warn('Cache write failed', e);
    }

    // Update store with fresh network data
    store.updateState('data', { state: DataState.NETWORK, fatwas: allData, lastRequestId: reqId });

    // Sync ke Android App Settings
    if (window.AndroidBridge && typeof window.AndroidBridge.setLastSync === 'function') {
        const syncStr = new Date().toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/\./g, ':') + ' WIB';
        window.AndroidBridge.setLastSync(syncStr);
    }

    return allData;
}

// ============================================
// MIGRATION UTILITIES
// ============================================
export async function loadUserDataFromCSV() {
    const response = await fetch(APP_CONFIG.USERS_CSV_URL + '&t=' + Date.now());
    if (!response.ok) throw new Error('Gagal memuat Users CSV');
    const csvText = await response.text();
    
    // Parse user CSV using parseCSVRows to safely handle quotes/commas
    const rows = parseCSVRows(csvText);
    if (rows.length < 2) return [];
    
    const headers = rows[0].map(h => h.trim().toLowerCase().replace(/"/g, ''));
    const emailIdx = headers.indexOf('email');
    const roleIdx = headers.indexOf('role');
    const nameIdx = headers.indexOf('nama');
    const jobIdx = headers.indexOf('pekerjaan');
    const asalMzIdx = headers.indexOf('asal mz');
    const asalBkmzIdx = headers.indexOf('asal bkmz');
    
    const users = [];
    for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length <= emailIdx) continue;
        const email = (row[emailIdx] || '').trim().replace(/"/g, '');
        if (email && email.includes('@')) {
            users.push({
                email: email,
                role: roleIdx !== -1 ? (row[roleIdx] || '').trim().replace(/"/g, '') : '',
                name: nameIdx !== -1 ? (row[nameIdx] || '').trim().replace(/"/g, '') : '',
                job: jobIdx !== -1 ? (row[jobIdx] || '').trim().replace(/"/g, '') : '',
                asalMz: asalMzIdx !== -1 ? (row[asalMzIdx] || '').trim().replace(/"/g, '') : '',
                asalBkmz: asalBkmzIdx !== -1 ? (row[asalBkmzIdx] || '').trim().replace(/"/g, '') : '',
            });
        }
    }
    return users;
}

export async function loadFatwaDataFromCSV() {
    const response = await fetch(APP_CONFIG.CSV_URL + '&t=' + Date.now());
    if (!response.ok) throw new Error('Gagal memuat CSV: ' + response.status);
    const csvText = await response.text();
    return parseCSV(csvText);
}

export async function runMigration(logCallback) {
    try {
        logCallback("Memulai sinkronisasi data User dari Sheet...");
        const users = await loadUserDataFromCSV();
        logCallback(`Mendapat ${users.length} akun dari CSV. Menyimpan ke Firestore...`);
        
        let userBatch = writeBatch(db);
        for (const u of users) {
            const uRef = doc(db, 'users', u.email.toLowerCase());
            userBatch.set(uRef, u);
        }
        await userBatch.commit();
        logCallback("✅ Sinkronisasi User selesai.");

        logCallback("Mengambil data Materi dari Google Sheets...");
        const data = await loadFatwaDataFromCSV();
        logCallback(`Berhasil mendapat ${data.length} baris data dari CSV.`);
        
        logCallback("Memulai upload ke Firestore (Batch Write)...");
        
        // --- ADDED: Delete documents that no longer exist in CSV ---
        logCallback("Mengecek data yang dihapus...");
        const oldDocsSnap = await getDocs(collection(db, 'fatwa'));
        const newIds = new Set(data.map(item => String(item.id)));
        
        let deleteBatch = writeBatch(db);
        let deletedCount = 0;
        oldDocsSnap.forEach(docSnap => {
            if (!newIds.has(docSnap.id)) {
                deleteBatch.delete(docSnap.ref);
                deletedCount++;
            }
        });
        
        if (deletedCount > 0) {
            logCallback(`Menghapus ${deletedCount} materi lama yang sudah tidak ada di Sheet...`);
            await deleteBatch.commit();
        }
        // -------------------------------------------------------------

        let batch = writeBatch(db);
        let count = 0;
        let totalWritten = 0;
        
        for (const item of data) {
            // Firestore can't store pure JS Date objects directly without timestamp conv,
            // we'll just omit it and re-parse it dynamically later to keep it simple.
            const { parsedDate, ...firestoreData } = item;
            
            const docRef = doc(db, 'fatwa', String(item.id));
            batch.set(docRef, firestoreData);
            count++;
            totalWritten++;
            
            if (count === 400) {
                logCallback(`[Proses] Mengunggah batch pertama (${totalWritten} dokumen)...`);
                await batch.commit();
                batch = writeBatch(db);
                count = 0;
            }
        }
        
        if (count > 0) {
            logCallback(`[Proses] Mengunggah batch terakhir (${count} dokumen)...`);
            await batch.commit();
        }
        
        // Clear old caches so it fetches from Firestore next time
        // Clear local cache so UI re-fetches
        sessionStorage.removeItem('mh_data_cache');
        localStorage.removeItem('mh_data_cache_v3');
        localStorage.removeItem('mh_data_time_v3');
        logCallback(`✅ MIGRASI SELESAI! ${totalWritten} fatwa berhasil masuk ke Firestore.`);
    } catch (e) {
        logCallback(`❌ ERROR: ${e.message}`);
        console.error(e);
    }
}

// ============================================
// GET DATA
// ============================================
export async function getAllData() {
    if (allData.length === 0) {
        await loadFatwaData(false);
    }
    return allData;
}

export function getFatwaById(id) {
    return allData.find(item => String(item.id) === String(id));
}

export function getCachedFatwaById(id) {
    const cached = cache.get('mh_data_cache_v3');
    if (cached && Array.isArray(cached)) {
        return cached.find(item => String(item.id) === String(id)) || null;
    }
    return null;
}

/**
 * Cari dan filter materi menggunakan Knowledge Search Engine.
 * Mengembalikan array item (bukan SearchResult) untuk kompatibilitas backward.
 * Jika perlu SearchResult lengkap, gunakan searchFatwaRanked().
 * @param {string} query
 * @returns {Object[]}
 */
export function searchFatwa(query) {
    if (!query || !query.trim()) return allData;
    return engineSearch(allData, query).map(r => r.item);
}

/**
 * Cari materi dan kembalikan SearchResult lengkap (skor, confidence, reasons).
 * Digunakan untuk UI suggestions, AI integration, dll.
 * @param {string} query
 * @returns {import('./search/search-engine.js?v=16.0').SearchResult[]}
 */
export function searchFatwaRanked(query) {
    return engineSearch(allData, query);
}

/**
 * Menghasilkan saran Spotlight-style berdasarkan query.
 * @param {string} query
 * @returns {{ categories: Object[], behaviors: Object[], materials: Object[] }}
 */
export function getSearchSuggestions(query) {
    const topResults = engineSearch(allData, query).slice(0, 10);
    return engineGetSuggestions(query, topResults);
}

export function getAudioCount() {
    return allData.filter(item => item.audioUrl).length;
}

export function getLastFetchTime() {
    return lastFetchTime;
}

// ============================================
// CSV PARSER
// ============================================
function parseCSV(csvText) {
    const data = [];
    const rows = parseCSVRows(csvText);
    if (rows.length === 0) return data;

    const headers = rows[0].map(h => h.toLowerCase().trim());
    const idIdx = headers.indexOf('id');
    const dateIdx = headers.indexOf('date');
    const fatwaIdx = headers.indexOf('fatwa');

    function findCol(names) {
        for (const name of names) {
            const i = headers.indexOf(name);
            if (i !== -1) return i;
        }
        return -1;
    }

    const driveUrlIdx = findCol(['url', 'audio_url', 'audiourl', 'gdrive', 'google_drive', 'drive_url']);
    const dropboxIdx = findCol(['dropbox']);
    const videoUrlIdx = findCol(['videourl', 'video_url', 'video']);
    const dokumenUrlIdx = findCol(['dokumenurl', 'dokumen_url', 'dokumen']);
    const gambarUrlIdx = findCol(['gambarurl', 'gambar_url', 'gambar']);
    const halamanUrlIdx = findCol(['halamanurl', 'halaman_url', 'halaman']);
    const nlmTextIdx = findCol(['notebooklm_text', 'nlm_text', 'notebooklm']);
    const nlmAudioDropboxIdx = findCol(['notebooklm_audio_drobox', 'notebooklm_audio_dropbox']);
    const nlmAudioM4aIdx = findCol(['notebooklm_audio_m4a']);
    const nlmAudioDriveIdx = findCol(['notebooklm_audio', 'nlm_audio']);
    const nlmVideoIdx = findCol(['notebooklm_video', 'nlm_video']);

    for (let i = 1; i < rows.length; i++) {
        const v = rows[i];
        if (v.length === 0) continue;

        const hasId = idIdx !== -1 && v[idIdx] && v[idIdx].trim();
        const hasDate = dateIdx !== -1 && v[dateIdx] && v[dateIdx].trim();

        if (hasId || hasDate) {
            const dateStr = dateIdx !== -1 ? (v[dateIdx] || '') : '';
            const parsedDate = parseDate(dateStr);
            const fatwaText = (fatwaIdx !== -1 && v[fatwaIdx] && v[fatwaIdx].trim())
                ? v[fatwaIdx] : '(Fatwa sedang diupdate...)';

            // Find primary and secondary concept index
            const primaryIdx = findCol(['katergori', 'kategori', 'primary_concept', 'primaryconcept', 'primary']);
            const secondaryIdx = primaryIdx !== -1 ? primaryIdx + 1 : -1;
            const behaviorGapIdx = primaryIdx !== -1 ? primaryIdx + 2 : -1;
            const ownershipStageIdx = primaryIdx !== -1 ? primaryIdx + 3 : -1;
            const confidenceIdx = primaryIdx !== -1 ? primaryIdx + 4 : -1;
            
            const primaryConcept = primaryIdx !== -1 ? (v[primaryIdx] || '').trim() : '';
            const secondaryConceptsStr = secondaryIdx !== -1 && v.length > secondaryIdx ? (v[secondaryIdx] || '').trim() : '';
            const secondaryConcepts = secondaryConceptsStr ? secondaryConceptsStr.split(',').map(s => s.trim()).filter(s => s) : [];
            const behaviorGap = behaviorGapIdx !== -1 && v.length > behaviorGapIdx ? (v[behaviorGapIdx] || '').trim() : '';
            const ownershipStage = ownershipStageIdx !== -1 && v.length > ownershipStageIdx ? (v[ownershipStageIdx] || '').trim() : '';
            const confidence = confidenceIdx !== -1 && v.length > confidenceIdx ? parseFloat(v[confidenceIdx] || '0') || 0 : 0;

            const dropboxUrl = dropboxIdx !== -1 ? cleanUrl(v[dropboxIdx]) : '';
            const driveAudioUrl = driveUrlIdx !== -1 ? cleanUrl(v[driveUrlIdx]) : '';
            const resolvedAudio = resolvePrimaryAndFallbackAudio([dropboxUrl, driveAudioUrl]);

            const resolvedNlmAudio = resolvePrimaryAndFallbackAudio([
                nlmAudioDropboxIdx !== -1 ? cleanUrl(v[nlmAudioDropboxIdx]) : '',
                nlmAudioM4aIdx !== -1 ? cleanUrl(v[nlmAudioM4aIdx]) : '',
                nlmAudioDriveIdx !== -1 ? cleanUrl(v[nlmAudioDriveIdx]) : '',
            ]);

            data.push({
                id: idIdx !== -1 ? (v[idIdx] || i) : i,
                date: dateStr,
                parsedDate: parsedDate,
                formattedDate: formatDate(parsedDate, dateStr),
                fatwa: fatwaText,
                audioUrl: resolvedAudio.primary,
                audioFallbackUrl: resolvedAudio.fallback,
                driveAudioUrl: driveAudioUrl,
                videoUrl: videoUrlIdx !== -1 ? cleanUrl(v[videoUrlIdx]) : '',
                dokumenUrl: dokumenUrlIdx !== -1 ? cleanUrl(v[dokumenUrlIdx]) : '',
                gambarUrl: gambarUrlIdx !== -1 ? cleanUrl(v[gambarUrlIdx]) : '',
                halamanUrl: halamanUrlIdx !== -1 ? cleanUrl(v[halamanUrlIdx]) : '',
                nlmText: nlmTextIdx !== -1 ? (v[nlmTextIdx] || '') : '',
                nlmAudio: resolvedNlmAudio.primary,
                nlmAudioFallbackUrl: resolvedNlmAudio.fallback,
                nlmVideo: nlmVideoIdx !== -1 ? cleanUrl(v[nlmVideoIdx]) : '',
                category: primaryConcept,
                secondaryCategories: secondaryConcepts,
                behaviorGap: behaviorGap,
                ownershipStage: ownershipStage,
                confidence: confidence
            });
        }
    }

    return data;
}

function parseCSVRows(csvText) {
    const rows = [];
    let currentRow = [];
    let currentField = '';
    let inQuotes = false;

    for (let i = 0; i < csvText.length; i++) {
        const char = csvText[i];
        const nextChar = csvText[i + 1];

        if (inQuotes) {
            if (char === '"') {
                if (nextChar === '"') { currentField += '"'; i++; }
                else { inQuotes = false; }
            } else {
                currentField += char;
            }
        } else {
            if (char === '"') { inQuotes = true; }
            else if (char === ',') { currentRow.push(currentField.trim()); currentField = ''; }
            else if (char === '\r') { continue; }
            else if (char === '\n') {
                currentRow.push(currentField.trim());
                if (currentRow.some(f => f !== '')) rows.push(currentRow);
                currentRow = []; currentField = '';
            } else {
                currentField += char;
            }
        }
    }

    if (currentField || currentRow.length > 0) {
        currentRow.push(currentField.trim());
        if (currentRow.some(f => f !== '')) rows.push(currentRow);
    }

    return rows;
}

function cleanUrl(url) {
    if (!url) return '';
    url = url.trim();
    if (url.toLowerCase() === 'n/a' || url === '-' || url === '') return '';
    return url;
}

// ============================================
// DATE PARSING
// ============================================
function parseDate(dateStr) {
    if (!dateStr) return null;
    dateStr = dateStr.toString().trim();

    let match = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\s+(\d{1,2})[\.:](\d{2})(?:[\.:](\d{2}))?/);
    if (match) {
        const [, day, month, year, h, m, s] = match;
        if (isValidDate(+year, +month - 1, +day))
            return new Date(+year, +month - 1, +day, +h || 0, +m || 0, +s || 0);
    }

    match = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (match) {
        const [, day, month, year] = match;
        if (isValidDate(+year, +month - 1, +day))
            return new Date(+year, +month - 1, +day);
    }

    match = dateStr.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})(?:\s+(\d{1,2})[\.:](\d{2})(?:[\.:](\d{2}))?)?/);
    if (match) {
        const [, year, month, day, h, m, s] = match;
        if (isValidDate(+year, +month - 1, +day))
            return new Date(+year, +month - 1, +day, +h || 0, +m || 0, +s || 0);
    }

    match = dateStr.match(/^(\d{1,2})\s+(\w+)\s+(\d{4})/);
    if (match) {
        const [, day, monthName, year] = match;
        const month = MONTH_MAP[monthName.toLowerCase()];
        if (month !== undefined && isValidDate(+year, month, +day))
            return new Date(+year, month, +day);
    }

    try {
        const d = new Date(dateStr);
        if (!isNaN(d.getTime()) && d.getFullYear() > 1900 && d.getFullYear() < 2100) return d;
    } catch(e) {}

    return null;
}

function isValidDate(y, m, d) {
    return y > 1900 && y < 2100 && m >= 0 && m <= 11 && d >= 1 && d <= 31;
}

function formatDate(parsedDate, originalStr) {
    if (parsedDate && !isNaN(parsedDate.getTime())) {
        return `${parsedDate.getDate()} ${MONTHS_FULL[parsedDate.getMonth()]} ${parsedDate.getFullYear()}`;
    }
    if (originalStr && originalStr.trim()) return originalStr.trim();
    return null;
}

// ============================================
// TEXT FORMATTING UTILITIES
// ============================================
export function createPreview(text, maxLen = 150) {
    if (!text) return '';
    let preview = text.split('\n')[0] || text;
    if (preview.length > maxLen) preview = preview.substring(0, maxLen) + '...';

    preview = preview.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    preview = preview
        .replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>')
        .replace(/_([^_\n]+)_/g, '<em>$1</em>')
        .replace(/~([^~\n]+)~/g, '<s>$1</s>')
        .replace(/`([^`\n]+)`/g, '<code>$1</code>');

    return preview;
}

export function formatFatwaText(text) {
    if (!text) return '';
    let f = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    f = f.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    f = f.replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>');
    f = f.replace(/_([^_\n]+)_/g, '<em>$1</em>');
    f = f.replace(/~([^~\n]+)~/g, '<s>$1</s>');
    f = f.replace(/\n/g, '<br>');
    return f;
}

// ============================================
// AUDIO URL CONVERTER
// ============================================
export function getDirectAudioUrl(url) {
    if (!url) return '';
    url = url.trim();

    // Google Drive (use direct usercontent download stream for lower latency)
    const driveId = extractGoogleDriveFileId(url);
    if (driveId) {
        return `https://drive.usercontent.google.com/download?id=${driveId}&export=download`;
    }

    // Dropbox
    if (url.includes('dropbox.com')) {
        return convertDropboxToRawUrl(url);
    }

    return url;
}

// ============================================
// GOOGLE DRIVE EMBED URL
// ============================================
export function getGDriveEmbedUrl(url) {
    if (!url) return '';
    if (url.includes('drive.google.com')) {
        const match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
        if (match) return `https://drive.google.com/file/d/${match[1]}/preview`;
    }
    if (url.includes('youtube.com') || url.includes('youtu.be')) {
        let videoId = '';
        const ym = url.match(/[?&]v=([a-zA-Z0-9_-]+)/);
        if (ym) videoId = ym[1];
        else {
            const ys = url.match(/youtu\.be\/([a-zA-Z0-9_-]+)/);
            if (ys) videoId = ys[1];
        }
        if (videoId) return `https://www.youtube.com/embed/${videoId}`;
    }
    return url;
}

// ============================================
// SPOTIFY HELPERS
// ============================================
export function isSpotifyUrl(url) {
    if (!url || typeof url !== 'string') return false;
    const trimmed = url.trim().toLowerCase();
    return trimmed.includes('spotify.com') || trimmed.startsWith('spotify:');
}

export function getSpotifyEmbedUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();

    // Already an embed URL
    if (trimmed.includes('open.spotify.com/embed/')) {
        return trimmed;
    }

    // Handle spotify:type:id URI format
    const uriMatch = trimmed.match(/^spotify:(episode|track|show|playlist):([a-zA-Z0-9]+)/i);
    if (uriMatch) {
        return `https://open.spotify.com/embed/${uriMatch[1]}/${uriMatch[2]}?utm_source=generator`;
    }

    // Handle open.spotify.com/(intl-[a-z0-9_-]+/)?(episode|track|show|playlist)/{id}
    const webMatch = trimmed.match(/open\.spotify\.com\/(?:intl-[a-z0-9_-]+\/)?(episode|track|show|playlist)\/([a-zA-Z0-9]+)/i);
    if (webMatch) {
        return `https://open.spotify.com/embed/${webMatch[1]}/${webMatch[2]}?utm_source=generator`;
    }

    // Fallback: if it has open.spotify.com/ but no standard type match, try inserting /embed/
    if (trimmed.includes('open.spotify.com/')) {
        return trimmed.replace('open.spotify.com/', 'open.spotify.com/embed/');
    }

    return trimmed;
}

// ============================================
// COUNTER ANIMATION UTILITY
// ============================================
export function animateCounter(element, target, duration = 600) {
    if (!element) return;
    const current = parseInt(element.textContent) || 0;
    if (current === target) return;

    const start = performance.now();
    function update(now) {
        const elapsed = now - start;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        element.textContent = Math.round(current + (target - current) * eased);
        if (progress < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
}

// ============================================
// RELATIVE TIME
// ============================================
export function timeAgo(date) {
    const now = new Date();
    const diff = now - date;
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (seconds < 60) return 'baru saja';
    if (minutes < 60) return `${minutes} menit lalu`;
    if (hours < 24) return `${hours} jam lalu`;
    if (days < 7) return `${days} hari lalu`;
    if (days < 30) return `${Math.floor(days / 7)} minggu lalu`;
    if (days < 365) return `${Math.floor(days / 30)} bulan lalu`;
    return `${Math.floor(days / 365)} tahun lalu`;
}

// ============================================
// SEEDING MASTER DATA ORGANISASI
// ============================================
export async function seedMasterData(logCallback) {
    try {
        logCallback("Memulai seeding Master Data ke Firestore...");

        const batch = writeBatch(db);

        // 1. master_region
        const regions = [
            { id: "indonesia", name: "Indonesia", status: "active" },
            { id: "malaysia", name: "Malaysia", status: "active" }
        ];
        logCallback(`Menyiapkan ${regions.length} data wilayah (Region)...`);
        regions.forEach(r => {
            const rRef = doc(db, 'master_region', r.id);
            batch.set(rRef, { name: r.name, status: r.status });
        });

        // 2. master_role
        const roles = [
            { id: "super_admin", name: "Super Admin", level: 6 },
            { id: "admin_pusat", name: "Admin Pusat", level: 5 },
            { id: "admin_bkmz", name: "Admin BKMZ", level: 4 },
            { id: "mentor", name: "Mentor / Pembina", level: 3 },
            { id: "pengurus", name: "Pengurus", level: 2 },
            { id: "peserta", name: "Peserta", level: 1 }
        ];
        logCallback(`Menyiapkan ${roles.length} data peranan (Role)...`);
        roles.forEach(role => {
            const roleRef = doc(db, 'master_role', role.id);
            batch.set(roleRef, { name: role.name, level: role.level });
        });

        // 3. master_job
        const jobs = [
            { id: "pelajar", name: "Pelajar / Santri" },
            { id: "mahasiswa", name: "Mahasiswa" },
            { id: "guru", name: "Guru / Tenaga Pengajar" },
            { id: "dosen", name: "Dosen" },
            { id: "ustaz_dai", name: "Ustaz / Da'i / Mubaligh" },
            { id: "pns", name: "PNS / ASN" },
            { id: "tni", name: "TNI" },
            { id: "polri", name: "POLRI" },
            { id: "dokter", name: "Dokter / Tenaga Medis" },
            { id: "karyawan_swasta", name: "Karyawan Swasta" },
            { id: "wiraswasta", name: "Wiraswasta" },
            { id: "pengusaha", name: "Pengusaha / Pemilik Usaha" },
            { id: "konsultan", name: "Konsultan / Profesional" },
            { id: "properti", name: "Properti (Developer/Agen)" },
            { id: "it_teknologi", name: "Teknologi & IT" },
            { id: "kreator_digital", name: "Kreator Digital / Edupreneur" },
            { id: "driver_ojol", name: "Driver Transportasi Online" },
            { id: "ibu_rumah_tangga", name: "Ibu Rumah Tangga" },
            { id: "pensiunan", name: "Pensiunan" },
            { id: "staff_organisasi", name: "Staf / Pengurus Organisasi" },
            { id: "petani_nelayan", name: "Petani / Nelayan" },
            { id: "lainnya", name: "Lainnya" }
        ];
        logCallback(`Menyiapkan ${jobs.length} data pekerjaan (Job)...`);
        jobs.forEach(job => {
            const jobRef = doc(db, 'master_job', job.id);
            batch.set(jobRef, { name: job.name });
        });

        // 4. master_bkmz
        const bkmzs = [
            // Sumatera
            { id: "bkmz_aceh", name: "BKMZ Aceh", regionId: "indonesia", status: "active" },
            { id: "bkmz_sumut_1", name: "BKMZ Sumut 1", regionId: "indonesia", status: "active" },
            { id: "bkmz_sumut_2", name: "BKMZ Sumut 2", regionId: "indonesia", status: "active" },
            { id: "bkmz_sumut_3", name: "BKMZ Sumut 3", regionId: "indonesia", status: "active" },
            { id: "bkmz_sumut_4", name: "BKMZ Sumut 4", regionId: "indonesia", status: "active" },
            { id: "bkmz_sumbar", name: "BKMZ Sumbar", regionId: "indonesia", status: "active" },
            { id: "bkmz_riau_1", name: "BKMZ Riau 1", regionId: "indonesia", status: "active" },
            { id: "bkmz_riau_2", name: "BKMZ Riau 2", regionId: "indonesia", status: "active" },
            { id: "bkmz_riau_3", name: "BKMZ Riau 3", regionId: "indonesia", status: "active" },
            { id: "bkmz_kepri", name: "BKMZ Kepri", regionId: "indonesia", status: "active" },
            { id: "bkmz_jambi", name: "BKMZ Jambi", regionId: "indonesia", status: "active" },
            // Jawa
            { id: "bkmz_jakarta", name: "BKMZ Jakarta", regionId: "indonesia", status: "active" },
            { id: "bkmz_jabar_1", name: "BKMZ Jabar 1", regionId: "indonesia", status: "active" },
            { id: "bkmz_jabar_2", name: "BKMZ Jabar 2", regionId: "indonesia", status: "active" },
            { id: "bkmz_diy", name: "BKMZ DIY Yogyakarta", regionId: "indonesia", status: "active" },
            { id: "bkmz_jatim_1", name: "BKMZ Jatim 1", regionId: "indonesia", status: "active" },
            { id: "bkmz_jatim_2", name: "BKMZ Jatim 2", regionId: "indonesia", status: "active" },
            { id: "bkmz_jatim_3", name: "BKMZ Jatim 3", regionId: "indonesia", status: "active" },
            { id: "bkmz_jatim_4", name: "BKMZ Jatim 4", regionId: "indonesia", status: "active" },
            // Bali Nusra
            { id: "bkmz_bali", name: "BKMZ Bali", regionId: "indonesia", status: "active" },
            { id: "bkmz_ntb_1", name: "BKMZ NTB 1", regionId: "indonesia", status: "active" },
            { id: "bkmz_ntb_2", name: "BKMZ NTB 2", regionId: "indonesia", status: "active" },
            { id: "bkmz_ntt", name: "BKMZ NTT", regionId: "indonesia", status: "active" },
            // Sulawesi
            { id: "bkmz_sulsel", name: "BKMZ Sulsel", regionId: "indonesia", status: "active" },
            { id: "bkmz_gorontalo", name: "BKMZ Gorontalo", regionId: "indonesia", status: "active" },
            // Malaysia
            { id: "bkmz_malaysia", name: "BKMZ Malaysia", regionId: "malaysia", status: "active" }
        ];
        logCallback(`Menyiapkan ${bkmzs.length} data BKMZ...`);
        bkmzs.forEach(b => {
            const bRef = doc(db, 'master_bkmz', b.id);
            batch.set(bRef, { name: b.name, regionId: b.regionId, status: b.status });
        });

        // 5. master_mz
        const mzs = [
            // BKMZ Jakarta (15 MZ)
            { id: "mz_bakauheni", name: "MZ Bakauheni", bkmzId: "bkmz_jakarta", city: "Bakauheni", status: "active" },
            { id: "mz_bandar_lampung", name: "MZ Bandar Lampung", bkmzId: "bkmz_jakarta", city: "Bandar Lampung", status: "active" },
            { id: "mz_bekasi", name: "MZ Bekasi", bkmzId: "bkmz_jakarta", city: "Bekasi", status: "active" },
            { id: "mz_bogor", name: "MZ Bogor", bkmzId: "bkmz_jakarta", city: "Bogor", status: "active" },
            { id: "mz_fadlul_khaliq", name: "MZ Fadlul Khaliq", bkmzId: "bkmz_jakarta", city: "Depok", status: "active" },
            { id: "mz_karawang", name: "MZ Karawang", bkmzId: "bkmz_jakarta", city: "Karawang", status: "active" },
            { id: "mz_kelapa_gading", name: "MZ Kelapa Gading", bkmzId: "bkmz_jakarta", city: "Jakarta Utara", status: "active" },
            { id: "mz_palmerah", name: "MZ Palmerah", bkmzId: "bkmz_jakarta", city: "Jakarta Barat", status: "active" },
            { id: "mz_pasar_minggu", name: "MZ Pasar Minggu", bkmzId: "bkmz_jakarta", city: "Jakarta Selatan", status: "active" },
            { id: "mz_penjaringan", name: "MZ Penjaringan", bkmzId: "bkmz_jakarta", city: "Jakarta Utara", status: "active" },
            { id: "mz_rumpin", name: "MZ Rumpin", bkmzId: "bkmz_jakarta", city: "Bogor", status: "active" },
            { id: "mz_serang", name: "MZ Serang", bkmzId: "bkmz_jakarta", city: "Serang", status: "active" },
            { id: "mz_sidqul_khaliq", name: "MZ Sidqul Khaliq", bkmzId: "bkmz_jakarta", city: "Jakarta", status: "active" },
            { id: "mz_solear", name: "MZ Solear", bkmzId: "bkmz_jakarta", city: "Tangerang", status: "active" },
            { id: "mz_suka_banjar", name: "MZ Suka Banjar", bkmzId: "bkmz_jakarta", city: "Tanggamus", status: "active" },
            // Jadwal Suluk (8 MZ)
            { id: "mz_uswatul_khaliq", name: "MZ Uswatul Khaliq Bandung", bkmzId: "bkmz_jabar_1", city: "Bandung", status: "active" },
            { id: "mz_darul_khaliq", name: "MZ Darul Khaliq Medan", bkmzId: "bkmz_sumut_1", city: "Medan", status: "active" },
            { id: "mz_atifatul_khaliq", name: "MZ Atifatul Khaliq Yogyakarta", bkmzId: "bkmz_diy", city: "Yogyakarta", status: "active" },
            { id: "mz_haniful_khaliq", name: "MZ Haniful Khaliq Sei Galuh", bkmzId: "bkmz_riau_1", city: "Kampar", status: "active" },
            { id: "mz_badrul_khaliq", name: "MZ Badrul Khaliq Kuala Lumpur", bkmzId: "bkmz_malaysia", city: "Kuala Lumpur", status: "active" },
            { id: "mz_iftikharul_khaliq", name: "MZ Iftikharul Khaliq Makassar", bkmzId: "bkmz_sulsel", city: "Makassar", status: "active" },
            { id: "mz_nurul_khaliq", name: "MZ Nurul Khaliq Muara Bungo", bkmzId: "bkmz_jambi", city: "Bungo", status: "active" },
            { id: "mz_mukasyafatul_khaliq", name: "MZ Mukasyafatul Khaliq Sempu", bkmzId: "bkmz_jatim_3", city: "Banyuwangi", status: "active" }
        ];
        logCallback(`Menyiapkan ${mzs.length} data Majelis Zikir (MZ)...`);
        mzs.forEach(m => {
            const mRef = doc(db, 'master_mz', m.id);
            batch.set(mRef, { name: m.name, bkmzId: m.bkmzId, city: m.city, status: m.status });
        });

        logCallback("Mengirim batch write ke Firestore...");
        await batch.commit();
        logCallback("✅ SEEDING MASTER DATA SELESAI DENGAN SUKSES!");
    } catch (e) {
        logCallback(`❌ SEEDING MASTER DATA GAGAL: ${e.message}`);
        throw e;
    }
}

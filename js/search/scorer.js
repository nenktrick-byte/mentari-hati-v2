/**
 * ============================================
 * Search Engine v1 — scorer.js
 * ============================================
 * Menghitung skor relevansi untuk satu item materi berdasarkan query.
 *
 * Sistem Bobot:
 *   Exact Judul             → +120
 *   Awal Judul              → +110
 *   Judul Mengandung        → +100
 *   Exact Behavior Gap      → +90
 *   Behavior Gap Mengandung → +85
 *   Exact Kategori          → +75
 *   Kategori Mengandung     → +70
 *   Exact Kategori 2        → +60
 *   Kategori 2 Mengandung   → +55
 *   Tag (masa depan)        → +45
 *   Isi Artikel             → +20 per token match
 */

import { normalizeText } from './preprocess.js?v=16.0';

const WEIGHTS = {
    TITLE_EXACT:     120,
    TITLE_START:     110,
    TITLE_CONTAINS:  100,
    BEHAVIOR_EXACT:   90,
    BEHAVIOR_CONTAINS:85,
    CAT_EXACT:        75,
    CAT_CONTAINS:     70,
    CAT2_EXACT:       60,
    CAT2_CONTAINS:    55,
    BODY:             20,
};

/**
 * Menentukan confidence level berdasarkan total skor.
 * @param {number} score
 * @returns {'high'|'medium'|'low'}
 */
function getConfidence(score) {
    if (score >= 100) return 'high';
    if (score >= 50)  return 'medium';
    return 'low';
}

/**
 * Menghitung skor relevansi satu item fatwa terhadap query.
 *
 * @param {Object} item - Data materi (dari allData)
 * @param {string} processedQuery - Query yang sudah dipreprocess (joined string)
 * @param {string[]} tokens - Array token dari query (sudah dipreprocess)
 * @returns {{ score: number, confidence: 'high'|'medium'|'low', matchType: string, matchedField: string, reasons: string[] } | null}
 *   Null jika tidak ada pencocokan sama sekali.
 */
export function scoreItem(item, processedQuery, tokens) {
    if (!processedQuery || tokens.length === 0) return null;

    let totalScore = 0;
    const reasons = [];
    let primaryMatchType = '';
    let primaryMatchedField = '';

    // --- Ekstrak dan normalize field ---
    const rawLines = item.fatwa ? item.fatwa.trim().split('\n') : [];
    let titleRaw = '';
    if (rawLines.length > 1 || (rawLines.length === 1 && rawLines[0].length <= 100)) {
        titleRaw = rawLines[0].replace(/[\*\_~#`]/g, '').trim();
    }
    const title = normalizeText(titleRaw);
    const category = normalizeText(item.category || '');
    const category2arr = (item.secondaryCategories || []).map(c => normalizeText(c));
    const behaviorGap = normalizeText(item.behaviorGap || '');
    const bodyText = normalizeText(item.fatwa || '');

    // --- Judul matching ---
    if (title) {
        if (title === processedQuery) {
            totalScore += WEIGHTS.TITLE_EXACT;
            if (!primaryMatchType) { primaryMatchType = 'title_exact'; primaryMatchedField = 'title'; }
            reasons.push('title_exact');
        } else if (title.startsWith(processedQuery)) {
            totalScore += WEIGHTS.TITLE_START;
            if (!primaryMatchType) { primaryMatchType = 'title_start'; primaryMatchedField = 'title'; }
            reasons.push('title_start');
        } else if (tokens.every(t => title.includes(t))) {
            totalScore += WEIGHTS.TITLE_CONTAINS;
            if (!primaryMatchType) { primaryMatchType = 'title_contains'; primaryMatchedField = 'title'; }
            reasons.push('title_contains');
        } else if (tokens.some(t => title.includes(t))) {
            totalScore += Math.round(WEIGHTS.TITLE_CONTAINS * 0.5);
            if (!primaryMatchType) { primaryMatchType = 'title_partial'; primaryMatchedField = 'title'; }
            reasons.push('title_partial');
        }
    }

    // --- Behavior Gap matching ---
    if (behaviorGap) {
        if (behaviorGap === processedQuery || tokens.every(t => behaviorGap === t)) {
            totalScore += WEIGHTS.BEHAVIOR_EXACT;
            if (!primaryMatchType) { primaryMatchType = 'behavior_exact'; primaryMatchedField = 'behaviorGap'; }
            reasons.push('behavior_exact');
        } else if (tokens.some(t => behaviorGap.includes(t))) {
            totalScore += WEIGHTS.BEHAVIOR_CONTAINS;
            if (!primaryMatchType) { primaryMatchType = 'behavior_contains'; primaryMatchedField = 'behaviorGap'; }
            reasons.push('behavior_contains');
        }
    }

    // --- Kategori matching ---
    if (category) {
        if (category === processedQuery || tokens.every(t => category === t)) {
            totalScore += WEIGHTS.CAT_EXACT;
            if (!primaryMatchType) { primaryMatchType = 'category_exact'; primaryMatchedField = 'category'; }
            reasons.push('category_exact');
        } else if (tokens.some(t => category.includes(t))) {
            totalScore += WEIGHTS.CAT_CONTAINS;
            if (!primaryMatchType) { primaryMatchType = 'category_contains'; primaryMatchedField = 'category'; }
            reasons.push('category_contains');
        }
    }

    // --- Kategori 2 matching ---
    for (const cat2 of category2arr) {
        if (!cat2) continue;
        if (cat2 === processedQuery || tokens.every(t => cat2 === t)) {
            totalScore += WEIGHTS.CAT2_EXACT;
            if (!primaryMatchType) { primaryMatchType = 'category2_exact'; primaryMatchedField = 'category2'; }
            reasons.push('category2_exact');
            break;
        } else if (tokens.some(t => cat2.includes(t))) {
            totalScore += WEIGHTS.CAT2_CONTAINS;
            if (!primaryMatchType) { primaryMatchType = 'category2_contains'; primaryMatchedField = 'category2'; }
            reasons.push('category2_contains');
            break;
        }
    }

    // --- Isi artikel matching (additive per token) ---
    let bodyMatches = 0;
    for (const token of tokens) {
        if (bodyText.includes(token)) bodyMatches++;
    }
    if (bodyMatches > 0) {
        const bodyScore = Math.min(bodyMatches * WEIGHTS.BODY, 60); // Capped di 60
        totalScore += bodyScore;
        if (!primaryMatchType) { primaryMatchType = 'body'; primaryMatchedField = 'fatwa'; }
        reasons.push('body');
    }

    if (totalScore === 0) return null;

    return {
        item,
        score:      totalScore,
        confidence: getConfidence(totalScore),
        matchType:  primaryMatchType,
        matchedField: primaryMatchedField,
        reasons,
        // Properti convenience untuk UI
        hasAudio:        !!(item.audioUrl || item.nlmAudio),
        hasVideo:        !!(item.videoUrl),
        hasVideoOverview:!!(item.nlmVideo),
        notebookReady:   !!(item.nlmText || item.nlmAudio || item.nlmVideo),
    };
}

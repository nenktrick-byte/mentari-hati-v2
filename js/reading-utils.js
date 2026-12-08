/**
 * Mentari Hati — Pure Reading & Filtering Utilities
 * Decoupled from DOM so it can be unit-tested cleanly in Node and imported in browser ESM.
 */

export const MIN_FONT_SCALE = 0.85;
export const MAX_FONT_SCALE = 1.35;
export const DEFAULT_FONT_SCALE = 1.0;
export const FONT_SCALE_STEP = 0.1;

/**
 * Estimates calm reading duration in minutes from plain or markdown text.
 * @param {string} text
 * @param {number} [wpm=180]
 * @returns {number} At least 1 minute for non-empty text, 0 for empty.
 */
export function estimateReadingMinutes(text, wpm = 180) {
  if (!text || typeof text !== 'string') return 0;
  const cleaned = text
    .replace(/[*_~`#>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 0;
  const words = cleaned.split(' ').filter(Boolean).length;
  const safeWpm = Number.isFinite(wpm) && wpm > 0 ? wpm : 180;
  return Math.max(1, Math.ceil(words / safeWpm));
}

/**
 * Clamps and normalizes font scale to safe, readable bounds.
 * @param {number|string} scale
 * @returns {number}
 */
export function clampFontScale(scale) {
  const numeric = typeof scale === 'number' ? scale : Number.parseFloat(scale);
  if (!Number.isFinite(numeric)) return DEFAULT_FONT_SCALE;
  const clamped = Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, numeric));
  return Math.round(clamped * 100) / 100;
}

/**
 * Extracts a clean display title from the first non-empty line of a fatwa text.
 * @param {string} fatwaText
 * @param {string|number} fallbackId
 * @returns {string}
 */
export function extractLessonTitle(fatwaText, fallbackId = '') {
  if (typeof fatwaText === 'string' && fatwaText.trim().length > 0) {
    const firstLine = fatwaText
      .trim()
      .split('\n')
      .map((line) => line.trim())
      .find(Boolean);
    if (firstLine) {
      const cleaned = firstLine.replace(/[*_~#`]/g, '').trim();
      if (cleaned) return cleaned;
    }
  }
  return fallbackId ? `Materi ${fallbackId}` : 'Materi';
}

/**
 * Extracts a calm body excerpt (excluding the first title line) with markdown stripped.
 * @param {string} fatwaText
 * @param {number} [maxLen=150]
 * @returns {string}
 */
export function extractLessonExcerpt(fatwaText, maxLen = 150) {
  if (typeof fatwaText !== 'string' || !fatwaText.trim()) return '';
  const lines = fatwaText
    .trim()
    .split('\n')
    .map((line) => line.replace(/[*_~#`]/g, '').trim())
    .filter(Boolean);
  if (lines.length <= 1) return '';
  const body = lines.slice(1).join(' ').replace(/\s+/g, ' ').trim();
  if (!body) return '';
  if (body.length <= maxLen) return body;
  return `${body.slice(0, maxLen).trimEnd()}…`;
}

/**
 * Finds the previous and next lessons adjacent to `currentId` in `allFatwas`.
 * Supports both raw fatwa arrays and search result objects (`{ item }`).
 * @param {Array<object>} allFatwas
 * @param {string|number} currentId
 * @returns {{ prev: object|null, next: object|null }}
 */
export function getAdjacentLessons(allFatwas, currentId) {
  if (!Array.isArray(allFatwas) || allFatwas.length === 0 || currentId == null) {
    return { prev: null, next: null };
  }
  const normalizedList = allFatwas.map((entry) => (entry && entry.item ? entry.item : entry));
  const target = String(currentId).trim();
  const idx = normalizedList.findIndex((item) => item && String(item.id).trim() === target);
  if (idx === -1) return { prev: null, next: null };

  const prevItem = idx > 0 ? normalizedList[idx - 1] : null;
  const nextItem = idx < normalizedList.length - 1 ? normalizedList[idx + 1] : null;

  return {
    prev: prevItem
      ? { id: prevItem.id, title: extractLessonTitle(prevItem.fatwa, prevItem.id) }
      : null,
    next: nextItem
      ? { id: nextItem.id, title: extractLessonTitle(nextItem.fatwa, nextItem.id) }
      : null,
  };
}

/**
 * Applies a quick-filter pill selection to ranked search results (`{ item, ... }`).
 * @param {Array<{item: object}>} results
 * @param {'all'|'unread'|'audio'|'nlm'} filterKey
 * @param {Set<string>|Array<string>} readIds
 * @returns {Array<{item: object}>}
 */
export function applyQuickFilter(results, filterKey = 'all', readIds = []) {
  if (!Array.isArray(results)) return [];
  if (!filterKey || filterKey === 'all') return results;

  const readSet =
    readIds instanceof Set
      ? readIds
      : new Set(Array.isArray(readIds) ? readIds.map((id) => String(id)) : []);

  if (filterKey === 'unread') {
    return results.filter((res) => res?.item && !readSet.has(String(res.item.id)));
  }
  if (filterKey === 'audio') {
    return results.filter(
      (res) => res?.item && Boolean(res.item.audioUrl || res.item.nlmAudio)
    );
  }
  if (filterKey === 'nlm') {
    return results.filter(
      (res) => res?.item && Boolean(res.item.nlmText || res.item.nlmAudio || res.item.nlmVideo)
    );
  }
  return results;
}

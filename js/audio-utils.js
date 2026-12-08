/**
 * Mentari Hati — Pure Audio Source & Google Drive Fallback Utilities
 * Decoupled from DOM for deterministic unit testing and browser ESM reuse.
 */

export function cleanAudioUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed === '-' || trimmed.toLowerCase() === 'n/a') return '';
  return trimmed;
}

export function extractGoogleDriveFileId(url) {
  const cleaned = cleanAudioUrl(url);
  if (!cleaned) return '';
  const lower = cleaned.toLowerCase();
  if (
    !lower.includes('drive.google.com') &&
    !lower.includes('docs.google.com') &&
    !lower.includes('drive.usercontent.google.com')
  ) {
    return '';
  }

  const fileMatch = cleaned.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (fileMatch) return fileMatch[1];

  const paramMatch = cleaned.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (paramMatch) return paramMatch[1];

  return '';
}

export function isGoogleDriveUrl(url) {
  return Boolean(extractGoogleDriveFileId(url));
}

export function getGoogleDrivePreviewUrl(url) {
  const fileId = extractGoogleDriveFileId(url);
  if (!fileId) return '';
  return `https://drive.google.com/file/d/${fileId}/preview`;
}

export function getGoogleDriveDirectUrl(url) {
  const fileId = extractGoogleDriveFileId(url);
  if (!fileId) return '';
  return `https://drive.usercontent.google.com/download?id=${fileId}&export=download`;
}

export function getGoogleDriveLegacyUcUrl(url) {
  const fileId = extractGoogleDriveFileId(url);
  if (!fileId) return '';
  return `https://docs.google.com/uc?export=download&id=${fileId}`;
}

export function convertDropboxToRawUrl(url) {
  const cleaned = cleanAudioUrl(url);
  if (!cleaned || !cleaned.toLowerCase().includes('dropbox.com')) return cleaned;
  if (cleaned.includes('?dl=0')) return cleaned.replace('?dl=0', '?raw=1');
  if (cleaned.includes('&dl=0')) return cleaned.replace('&dl=0', '&raw=1');
  if (cleaned.includes('?dl=1')) return cleaned.replace('?dl=1', '?raw=1');
  if (cleaned.includes('&dl=1')) return cleaned.replace('&dl=1', '&raw=1');
  if (!cleaned.includes('?raw=1') && !cleaned.includes('&raw=1')) {
    return cleaned + (cleaned.includes('?') ? '&raw=1' : '?raw=1');
  }
  return cleaned;
}

/**
 * Picks primary and distinct fallback URLs from an ordered priority list.
 * Example: resolvePrimaryAndFallbackAudio([dropboxUrl, driveUrl])
 * @param {Array<string>} rawCandidates
 * @returns {{ primary: string, fallback: string }}
 */
export function resolvePrimaryAndFallbackAudio(rawCandidates = []) {
  const unique = [];
  for (const raw of rawCandidates) {
    const cleaned = cleanAudioUrl(raw);
    if (cleaned && !unique.includes(cleaned)) {
      unique.push(cleaned);
    }
  }
  return {
    primary: unique[0] || '',
    fallback: unique[1] || '',
  };
}

/**
 * Builds an ordered list of playable audio candidates with automatic fallback.
 * Dropbox is tried first (when present), then Google Drive direct streams,
 * and finally Google Drive preview iframe as a guaranteed browser fallback.
 *
 * @param {string} primaryUrl
 * @param {string} [fallbackUrl='']
 * @returns {Array<{ type: 'audio'|'iframe', url: string, source: string, label: string, originalUrl: string }>}
 */
export function buildAudioCandidateSources(primaryUrl, fallbackUrl = '') {
  const rawInputs = [cleanAudioUrl(primaryUrl), cleanAudioUrl(fallbackUrl)].filter(Boolean);
  const candidates = [];
  const embedCandidates = [];
  const seenUrls = new Set();

  const pushUnique = (list, entry) => {
    if (!entry.url || seenUrls.has(entry.url)) return;
    seenUrls.add(entry.url);
    list.push(entry);
  };

  for (const raw of rawInputs) {
    const driveId = extractGoogleDriveFileId(raw);
    if (driveId) {
      pushUnique(embedCandidates, {
        type: 'iframe',
        url: `https://drive.google.com/file/d/${driveId}/preview`,
        source: 'gdrive-embed',
        label: 'Google Drive',
        originalUrl: raw,
      });
    } else if (raw.toLowerCase().includes('dropbox.com')) {
      pushUnique(candidates, {
        type: 'audio',
        url: convertDropboxToRawUrl(raw),
        source: 'dropbox',
        label: 'Dropbox',
        originalUrl: raw,
      });
    } else {
      pushUnique(candidates, {
        type: 'audio',
        url: raw,
        source: 'direct',
        label: 'Audio Langsung',
        originalUrl: raw,
      });
    }
  }

  return [...candidates, ...embedCandidates];
}

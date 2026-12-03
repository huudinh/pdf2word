import { FontOverride } from '../types/converter';

export interface ResolvedFontInfo {
  family: string;
  bold: boolean;
  italic: boolean;
  isMonospace: boolean;
  rawName: string;
}

const LIGATURE_MAP: Record<string, string> = {
  '\uFB00': 'ff',
  '\uFB01': 'fi',
  '\uFB02': 'fl',
  '\uFB03': 'ffi',
  '\uFB04': 'ffl',
  '\uFB05': 'ft',
  '\uFB06': 'st',
};

const VIETNAMESE_CHAR_REGEX =
  /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]/g;

/**
 * Normalizes Vietnamese text extracted from PDFs into clean Unicode NFC,
 * repairing ligatures, zero-width artifacts, and split combining marks.
 */
export function normalizeVietnameseText(
  input: string,
  enableVietnameseNormalization: boolean
): { text: string; normalizedCount: number } {
  if (!input) {
    return { text: '', normalizedCount: 0 };
  }

  let text = input
    .replace(/[\uFB00-\uFB06]/g, (m) => LIGATURE_MAP[m] ?? m)
    .replace(/\u00A0/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '');

  let normalizedCount = 0;

  if (enableVietnameseNormalization) {
    // Repair stray spaces accidentally inserted before combining diacritic marks
    const repaired = text.replace(/([A-Za-zÀ-ỹ])\s+([\u0300-\u036f]+)/g, '$1$2');
    const nfc = repaired.normalize('NFC');

    if (nfc !== text) {
      normalizedCount += Math.max(1, Math.abs(text.length - nfc.length));
    }

    const vnMatches = nfc.match(VIETNAMESE_CHAR_REGEX);
    if (vnMatches && vnMatches.length > 0) {
      normalizedCount += vnMatches.length;
    }

    text = nfc;
  }

  return { text, normalizedCount };
}

/**
 * Strips PDF embedded subset prefixes (e.g., "ABCDEF+TimesNewRomanPS-BoldMT")
 * and maps internal PDF font identifiers to clean, Vietnamese-compatible Word fonts.
 */
export function resolvePdfFont(
  rawFontName: string,
  styleFontFamily: string | undefined,
  fontOverride: FontOverride
): ResolvedFontInfo {
  const cleaned = (rawFontName || '')
    .replace(/^[A-Z]{6}\+/, '')
    .replace(/^g_d\d+_f\d+$/i, '')
    .trim();

  const probe = `${cleaned} ${styleFontFamily || ''}`.toLowerCase();

  const bold =
    /\b(bold|black|heavy|semibold|demibold|extrabold|demi)\b|bold|bd\b|-b\b|_b\b|700|800|900/.test(
      probe
    );
  const italic =
    /\b(italic|oblique|slanted|inclined)\b|italic|oblique|-it\b|-i\b/.test(probe);
  const isMonospace =
    /mono|courier|consolas|menlo|fira\s*code|jetbrains|source\s*code/.test(probe);

  if (fontOverride !== 'original') {
    return {
      family: fontOverride,
      bold,
      italic,
      isMonospace,
      rawName: cleaned || rawFontName || fontOverride,
    };
  }

  let family = 'Times New Roman';

  if (/times|vnitime|vni-times|nimbusrom|tnr/.test(probe)) {
    family = 'Times New Roman';
  } else if (/calibri|carlito/.test(probe)) {
    family = 'Calibri';
  } else if (/cambria|caladea/.test(probe)) {
    family = 'Cambria';
  } else if (/be\s*vietnam/.test(probe)) {
    family = 'Be Vietnam Pro';
  } else if (/jakarta/.test(probe)) {
    family = 'Plus Jakarta Sans';
  } else if (/arial|helvetica|liberationsans|nimbus\s*sans|arimo/.test(probe)) {
    family = 'Arial';
  } else if (/tahoma/.test(probe)) {
    family = 'Tahoma';
  } else if (/verdana/.test(probe)) {
    family = 'Verdana';
  } else if (/georgia/.test(probe)) {
    family = 'Georgia';
  } else if (/segoe/.test(probe)) {
    family = 'Segoe UI';
  } else if (/roboto/.test(probe)) {
    family = 'Roboto';
  } else if (/open\s*sans/.test(probe)) {
    family = 'Open Sans';
  } else if (/noto\s*serif/.test(probe)) {
    family = 'Noto Serif';
  } else if (/noto\s*sans/.test(probe)) {
    family = 'Noto Sans';
  } else if (/dejavu\s*serif/.test(probe)) {
    family = 'Times New Roman';
  } else if (/dejavu\s*sans/.test(probe)) {
    family = 'Arial';
  } else if (/garamond|palatino|book\s*antiqua|serif/.test(probe)) {
    family = 'Times New Roman';
  } else if (isMonospace) {
    family = 'Courier New';
  } else if (/sans/.test(probe)) {
    family = 'Arial';
  } else {
    family = 'Times New Roman';
  }

  return {
    family,
    bold,
    italic,
    isMonospace,
    rawName: cleaned || styleFontFamily || family,
  };
}

/**
 * Sanitizes output filenames for safe cross-platform saving & ZIP creation.
 */
export function sanitizeOutputFilename(
  originalPdfName: string,
  sanitize: boolean
): string {
  const withoutExt = originalPdfName.replace(/\.pdf$/i, '').trim() || 'tai-lieu';

  if (!sanitize) {
    return `${withoutExt}.docx`;
  }

  // Remove path traversal, control chars, and OS-reserved filename characters while preserving Vietnamese
  const cleaned = withoutExt
    .replace(/\.\./g, '')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s-]+|[.\s-]+$/g, '')
    .slice(0, 120);

  return `${cleaned || 'tai-lieu'}.docx`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} giây`;
}

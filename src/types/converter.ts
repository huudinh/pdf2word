export type ConversionMode = 'smart' | 'exact' | 'clean';

export type FontOverride =
  | 'original'
  | 'Times New Roman'
  | 'Arial'
  | 'Calibri'
  | 'Cambria'
  | 'Be Vietnam Pro';

export interface ConversionOptions {
  mode: ConversionMode;
  fontOverride: FontOverride;
  normalizeVietnamese: boolean;
  preserveTables: boolean;
  extractImages: boolean;
  preservePageBreaks: boolean;
  sanitizeFilenames: boolean;
  includeChecksumsInZip: boolean;
}

export const DEFAULT_CONVERSION_OPTIONS: ConversionOptions = {
  mode: 'smart',
  fontOverride: 'original',
  normalizeVietnamese: true,
  preserveTables: true,
  extractImages: true,
  preservePageBreaks: true,
  sanitizeFilenames: true,
  includeChecksumsInZip: true,
};

export interface ExtractedSpan {
  text: string;
  fontFamily: string;
  originalFontName: string;
  fontSizePt: number;
  bold: boolean;
  italic: boolean;
  colorHex: string; // 6-char hex without '#', e.g. '0F172A'
  x: number;
  y: number;
  width: number;
}

export type BlockAlignment = 'left' | 'center' | 'right' | 'justify';

export interface ParagraphBlock {
  type: 'paragraph';
  headingLevel?: 1 | 2 | 3;
  alignment: BlockAlignment;
  indentLeftPt?: number;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
  isListItem?: boolean;
  spans: ExtractedSpan[];
}

export interface TableCellData {
  spans: ExtractedSpan[];
  alignment: BlockAlignment;
}

export interface TableBlock {
  type: 'table';
  columnWidthsPct: number[];
  rows: TableCellData[][];
}

export interface ImageBlock {
  type: 'image';
  dataUrl: string;
  bytes: Uint8Array;
  widthPx: number;
  heightPx: number;
  displayWidthPt: number;
  displayHeightPt: number;
  isFullPage?: boolean;
}

export type ExtractedBlock = ParagraphBlock | TableBlock | ImageBlock;

export interface ExtractedPage {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  isLandscape: boolean;
  isScannedFallback: boolean;
  marginLeftPt: number;
  marginRightPt: number;
  marginTopPt: number;
  marginBottomPt: number;
  blocks: ExtractedBlock[];
}

export interface ConversionStats {
  pageCount: number;
  wordCount: number;
  paragraphCount: number;
  tableCount: number;
  imageCount: number;
  detectedFonts: string[];
  vietnameseNormalizedCount: number;
  scannedPagesCount: number;
  durationMs: number;
  outputSizeBytes: number;
  sha256: string;
}

export interface ConversionResult {
  docxBlob: Blob;
  outputFilename: string;
  pages: ExtractedPage[];
  stats: ConversionStats;
}

export type QueueStatus = 'queued' | 'converting' | 'completed' | 'error';

export interface FileQueueItem {
  id: string;
  file: File;
  bytes: ArrayBuffer | null;
  originalName: string;
  sizeBytes: number;
  pageCount: number | null;
  status: QueueStatus;
  progress: number; // 0 to 100
  statusDetail: string;
  selected: boolean;
  result: ConversionResult | null;
  errorMessage: string | null;
  addedAt: number;
}

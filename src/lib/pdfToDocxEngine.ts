import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  BlockAlignment,
  ConversionOptions,
  ConversionResult,
  ExtractedBlock,
  ExtractedPage,
  ExtractedSpan,
  ImageBlock,
  ParagraphBlock,
  TableBlock,
  TableCellData,
} from '../types/converter';
import {
  normalizeVietnameseText,
  resolvePdfFont,
  sanitizeOutputFilename,
} from './vietnameseFontUtils';

// Configure PDF.js worker once via Vite bundled URL
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface RawTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontName: string;
  realFontName: string;
  styleFontFamily?: string;
  colorHex: string;
}

interface VisualLine {
  y: number;
  minX: number;
  maxX: number;
  avgFontSize: number;
  items: RawTextItem[];
}

function rgbToHex(r: number, g: number, b: number): string {
  const norm = (v: number) => {
    const scaled = v <= 1 ? Math.round(v * 255) : Math.round(v);
    return Math.max(0, Math.min(255, scaled)).toString(16).padStart(2, '0');
  };
  return `${norm(r)}${norm(g)}${norm(b)}`.toUpperCase();
}

function cmykToHex(c: number, m: number, y: number, k: number): string {
  const r = 1 - Math.min(1, c * (1 - k) + k);
  const g = 1 - Math.min(1, m * (1 - k) + k);
  const b = 1 - Math.min(1, y * (1 - k) + k);
  return rgbToHex(r, g, b);
}

/**
 * Inspects PDF page operator list to extract text fill colors in drawing order
 * and discover embedded raster image object names.
 */
async function inspectPageOperators(page: pdfjsLib.PDFPageProxy): Promise<{
  textColors: string[];
  imageObjNames: string[];
}> {
  const textColors: string[] = [];
  const imageObjNames: string[] = [];
  const seenImageObjs = new Set<string>();

  try {
    const opList = await page.getOperatorList();
    const OPS = pdfjsLib.OPS;
    const colorStack: string[] = ['0F172A'];
    let currentColor = '0F172A';

    for (let i = 0; i < opList.fnArray.length; i++) {
      const fn = opList.fnArray[i];
      const args = opList.argsArray[i];

      if (fn === OPS.save) {
        colorStack.push(currentColor);
      } else if (fn === OPS.restore) {
        if (colorStack.length > 1) {
          currentColor = colorStack.pop() || '0F172A';
        }
      } else if (fn === OPS.setFillRGBColor && args && args.length >= 3) {
        const hex = rgbToHex(args[0], args[1], args[2]);
        currentColor = hex === 'FFFFFF' ? '0F172A' : hex;
      } else if (fn === OPS.setFillGray && args && args.length >= 1) {
        const g = args[0];
        const hex = rgbToHex(g, g, g);
        currentColor = hex === 'FFFFFF' ? '0F172A' : hex;
      } else if (fn === OPS.setFillCMYKColor && args && args.length >= 4) {
        const hex = cmykToHex(args[0], args[1], args[2], args[3]);
        currentColor = hex === 'FFFFFF' ? '0F172A' : hex;
      } else if (fn === OPS.showText || fn === OPS.showSpacedText) {
        textColors.push(currentColor);
      } else if (
        (fn === OPS.paintImageXObject || fn === OPS.paintImageXObjectRepeat) &&
        args &&
        typeof args[0] === 'string'
      ) {
        const objName = args[0];
        if (!seenImageObjs.has(objName)) {
          seenImageObjs.add(objName);
          imageObjNames.push(objName);
        }
      }
    }
  } catch {
    // Non-fatal: fallback to default ink color
  }

  return { textColors, imageObjNames };
}

/**
 * Resolves internal PDF font name via page.commonObjs when available
 * so subset names like "ABCDEF+TimesNewRomanPS-BoldMT" are preserved accurately.
 */
function lookupRealFontName(
  page: pdfjsLib.PDFPageProxy,
  fontKey: string
): string {
  try {
    const commonObjs = page.commonObjs as unknown as {
      has?: (name: string) => boolean;
      get?: (name: string) => { name?: string } | undefined;
    };
    if (commonObjs?.has?.(fontKey)) {
      const fontObj = commonObjs.get?.(fontKey);
      if (fontObj && typeof fontObj.name === 'string' && fontObj.name.trim()) {
        return fontObj.name;
      }
    }
  } catch {
    // Ignore unresolved font object
  }
  return fontKey;
}

/**
 * Extracts an embedded raster image object from a PDF page into PNG bytes + data URL.
 */
async function extractEmbeddedImage(
  page: pdfjsLib.PDFPageProxy,
  objName: string,
  maxWidthPt: number
): Promise<ImageBlock | null> {
  try {
    const imgObj = await new Promise<{
      width?: number;
      height?: number;
      data?: Uint8ClampedArray | Uint8Array;
      bitmap?: ImageBitmap;
      kind?: number;
    } | null>((resolve) => {
      const timeout = setTimeout(() => resolve(null), 600);
      try {
        page.objs.get(objName, (obj: unknown) => {
          clearTimeout(timeout);
          resolve((obj as Record<string, unknown>) || null);
        });
      } catch {
        clearTimeout(timeout);
        resolve(null);
      }
    });

    if (!imgObj || !imgObj.width || !imgObj.height) return null;
    // Skip tiny 1px spacers, decorative hairline masks, or invalid sprites
    if (imgObj.width < 48 || imgObj.height < 48) return null;

    const canvas = document.createElement('canvas');
    canvas.width = imgObj.width;
    canvas.height = imgObj.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (imgObj.bitmap) {
      ctx.drawImage(imgObj.bitmap, 0, 0);
    } else if (imgObj.data) {
      const imageData = ctx.createImageData(imgObj.width, imgObj.height);
      const src = imgObj.data;
      const dst = imageData.data;
      const pixelCount = imgObj.width * imgObj.height;

      if (src.length === pixelCount * 4) {
        dst.set(src);
      } else if (src.length === pixelCount * 3) {
        for (let p = 0, s = 0, d = 0; p < pixelCount; p++, s += 3, d += 4) {
          dst[d] = src[s];
          dst[d + 1] = src[s + 1];
          dst[d + 2] = src[s + 2];
          dst[d + 3] = 255;
        }
      } else if (src.length === pixelCount) {
        for (let p = 0, d = 0; p < pixelCount; p++, d += 4) {
          const v = src[p];
          dst[d] = v;
          dst[d + 1] = v;
          dst[d + 2] = v;
          dst[d + 3] = 255;
        }
      } else {
        return null;
      }
      ctx.putImageData(imageData, 0, 0);
    } else {
      return null;
    }

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png')
    );
    if (!blob) return null;

    const bytes = new Uint8Array(await blob.arrayBuffer());
    const dataUrl = canvas.toDataURL('image/png');
    const ratio = imgObj.height / imgObj.width;
    const displayWidthPt = Math.min(maxWidthPt, imgObj.width * 0.72);
    const displayHeightPt = displayWidthPt * ratio;

    return {
      type: 'image',
      dataUrl,
      bytes,
      widthPx: imgObj.width,
      heightPx: imgObj.height,
      displayWidthPt,
      displayHeightPt,
      isFullPage: false,
    };
  } catch {
    return null;
  }
}

/**
 * Renders an entire PDF page to a crisp high-DPI PNG for Exact Visual Layout mode
 * or automatic scanned-PDF preservation.
 */
async function renderPageToImageBlock(
  page: pdfjsLib.PDFPageProxy,
  widthPt: number,
  heightPt: number,
  scale = 2.0
): Promise<ImageBlock> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png')
  );
  const bytes = blob ? new Uint8Array(await blob.arrayBuffer()) : new Uint8Array();
  const dataUrl = canvas.toDataURL('image/png');

  return {
    type: 'image',
    dataUrl,
    bytes,
    widthPx: canvas.width,
    heightPx: canvas.height,
    displayWidthPt: widthPt,
    displayHeightPt: heightPt,
    isFullPage: true,
  };
}

/**
 * Groups raw PDF text items into sorted horizontal visual lines.
 */
function groupIntoVisualLines(items: RawTextItem[]): VisualLine[] {
  if (items.length === 0) return [];

  const sorted = [...items].sort((a, b) => {
    const tol = Math.max(a.fontSize, b.fontSize) * 0.42;
    if (Math.abs(a.y - b.y) > tol) {
      return b.y - a.y; // Top-to-bottom in PDF coordinate space
    }
    return a.x - b.x; // Left-to-right
  });

  const lines: VisualLine[] = [];

  for (const item of sorted) {
    const lastLine = lines[lines.length - 1];
    const yTolerance = Math.max(3, item.fontSize * 0.45);

    if (lastLine && Math.abs(lastLine.y - item.y) <= yTolerance) {
      lastLine.items.push(item);
      lastLine.minX = Math.min(lastLine.minX, item.x);
      lastLine.maxX = Math.max(lastLine.maxX, item.x + item.width);
      lastLine.avgFontSize =
        lastLine.items.reduce((acc, it) => acc + it.fontSize, 0) /
        lastLine.items.length;
    } else {
      lines.push({
        y: item.y,
        minX: item.x,
        maxX: item.x + item.width,
        avgFontSize: item.fontSize,
        items: [item],
      });
    }
  }

  for (const line of lines) {
    line.items.sort((a, b) => a.x - b.x);
  }

  return lines;
}

/**
 * Converts a sequence of RawTextItems on a line into merged ExtractedSpans,
 * inserting smart spaces where horizontal PDF gaps indicate word boundaries.
 */
function buildLineSpans(
  items: RawTextItem[],
  options: ConversionOptions,
  detectedFontsSet: Set<string>,
  counter: { normalizedCount: number }
): ExtractedSpan[] {
  const spans: ExtractedSpan[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const prev = i > 0 ? items[i - 1] : null;

    const fontInfo = resolvePdfFont(
      item.realFontName || item.fontName,
      item.styleFontFamily,
      options.fontOverride
    );
    detectedFontsSet.add(fontInfo.family);

    const { text: normText, normalizedCount } = normalizeVietnameseText(
      item.str,
      options.normalizeVietnamese
    );
    counter.normalizedCount += normalizedCount;

    if (!normText) continue;

    let prefixSpace = '';
    if (prev) {
      const gap = item.x - (prev.x + prev.width);
      const prevEndsSpace = /\s$/.test(spans[spans.length - 1]?.text || '');
      const currStartsSpace = /^\s/.test(normText);
      if (gap > item.fontSize * 0.17 && !prevEndsSpace && !currStartsSpace) {
        prefixSpace = ' ';
      }
    }

    const finalText = prefixSpace + normText;
    const roundedSize = Math.max(7, Math.min(48, Math.round(item.fontSize * 2) / 2));

    const lastSpan = spans[spans.length - 1];
    if (
      lastSpan &&
      lastSpan.fontFamily === fontInfo.family &&
      lastSpan.bold === fontInfo.bold &&
      lastSpan.italic === fontInfo.italic &&
      lastSpan.colorHex === item.colorHex &&
      Math.abs(lastSpan.fontSizePt - roundedSize) <= 0.5
    ) {
      lastSpan.text += finalText;
      lastSpan.width = item.x + item.width - lastSpan.x;
    } else {
      spans.push({
        text: finalText,
        fontFamily: fontInfo.family,
        originalFontName: fontInfo.rawName,
        fontSizePt: roundedSize,
        bold: fontInfo.bold,
        italic: fontInfo.italic,
        colorHex: item.colorHex,
        x: item.x,
        y: item.y,
        width: item.width,
      });
    }
  }

  return spans;
}

/**
 * Splits a visual line into horizontal cell segments whenever large column gaps exist.
 */
function splitLineIntoSegments(line: VisualLine): { x: number; items: RawTextItem[] }[] {
  const segments: { x: number; items: RawTextItem[] }[] = [];
  const colGapThreshold = Math.max(18, line.avgFontSize * 1.75);

  for (const item of line.items) {
    const trimmed = item.str.trim();
    if (!trimmed) continue;

    const current = segments[segments.length - 1];
    if (!current) {
      segments.push({ x: item.x, items: [item] });
      continue;
    }

    const lastItem = current.items[current.items.length - 1];
    const gap = item.x - (lastItem.x + lastItem.width);

    if (gap >= colGapThreshold) {
      segments.push({ x: item.x, items: [item] });
    } else {
      current.items.push(item);
    }
  }

  return segments;
}

function detectLineAlignment(
  line: VisualLine,
  contentLeft: number,
  contentRight: number
): BlockAlignment {
  const contentWidth = Math.max(100, contentRight - contentLeft);
  const leftOffset = line.minX - contentLeft;
  const rightOffset = contentRight - line.maxX;
  const lineWidth = line.maxX - line.minX;

  // Center aligned: symmetric left & right margins and not full width
  if (
    lineWidth < contentWidth * 0.85 &&
    leftOffset > 20 &&
    rightOffset > 20 &&
    Math.abs(leftOffset - rightOffset) < Math.max(24, contentWidth * 0.08)
  ) {
    return 'center';
  }

  // Right aligned: flush right with significant left whitespace
  if (
    lineWidth < contentWidth * 0.65 &&
    leftOffset > contentWidth * 0.28 &&
    rightOffset < 22
  ) {
    return 'right';
  }

  // Justified: stretches across almost full content width
  if (lineWidth >= contentWidth * 0.91 && leftOffset < 18 && rightOffset < 18) {
    return 'justify';
  }

  return 'left';
}

function isBulletOrNumberedLine(text: string): boolean {
  const trimmed = text.trim();
  return /^(?:[•●▪■◦\-–—]|\d+[.)]|[a-zA-Z][.)]|[IVXLCDM]+\.)\s+/.test(trimmed);
}

/**
 * Reconstructs structured blocks (headings, paragraphs, tables) from visual lines.
 */
function buildStructuredBlocks(
  lines: VisualLine[],
  pageWidthPt: number,
  contentLeft: number,
  contentRight: number,
  medianBodyFontSize: number,
  options: ConversionOptions,
  detectedFontsSet: Set<string>,
  counter: { normalizedCount: number }
): ExtractedBlock[] {
  const blocks: ExtractedBlock[] = [];
  const lineSegments = lines.map((l) => splitLineIntoSegments(l));

  let i = 0;
  while (i < lines.length) {
    // 1. Attempt Table Detection (2+ consecutive multi-column lines with consistent column bands)
    if (options.preserveTables && lineSegments[i].length >= 2) {
      let tableEnd = i;
      const columnAnchors: number[] = lineSegments[i].map((s) => s.x);

      while (tableEnd + 1 < lines.length) {
        const nextLine = lines[tableEnd + 1];
        const prevLine = lines[tableEnd];
        const nextSegs = lineSegments[tableEnd + 1];
        const yGap = prevLine.y - nextLine.y;

        if (
          nextSegs.length >= 2 &&
          nextSegs.length <= columnAnchors.length + 2 &&
          yGap > 0 &&
          yGap < Math.max(44, prevLine.avgFontSize * 3.4)
        ) {
          // Check that at least 2 segment X coordinates align near established columns
          let matchedCols = 0;
          for (const seg of nextSegs) {
            if (columnAnchors.some((anchor) => Math.abs(anchor - seg.x) < 42)) {
              matchedCols++;
            }
          }
          if (matchedCols >= 2 || nextSegs.length === columnAnchors.length) {
            tableEnd++;
            // Expand anchors if a row introduces a consistent column
            for (const seg of nextSegs) {
              if (!columnAnchors.some((a) => Math.abs(a - seg.x) < 36)) {
                columnAnchors.push(seg.x);
              }
            }
            columnAnchors.sort((a, b) => a - b);
            continue;
          }
        }
        break;
      }

      if (tableEnd > i) {
        const numCols = Math.max(2, Math.min(8, columnAnchors.length));
        const colBounds = columnAnchors.slice(0, numCols);
        const rows: TableCellData[][] = [];

        for (let r = i; r <= tableEnd; r++) {
          const rowCells: TableCellData[] = Array.from({ length: numCols }, () => ({
            spans: [],
            alignment: 'left' as BlockAlignment,
          }));

          for (const seg of lineSegments[r]) {
            let bestCol = 0;
            let bestDist = Infinity;
            for (let c = 0; c < numCols; c++) {
              const dist = Math.abs(seg.x - colBounds[c]);
              if (dist < bestDist) {
                bestDist = dist;
                bestCol = c;
              }
            }
            const segSpans = buildLineSpans(
              seg.items,
              options,
              detectedFontsSet,
              counter
            );
            if (rowCells[bestCol].spans.length > 0 && segSpans.length > 0) {
              rowCells[bestCol].spans.push({
                ...segSpans[0],
                text: ' ' + segSpans[0].text,
              });
              rowCells[bestCol].spans.push(...segSpans.slice(1));
            } else {
              rowCells[bestCol].spans.push(...segSpans);
            }
          }

          rows.push(rowCells);
        }

        // Calculate proportional column widths
        const contentSpan = Math.max(120, contentRight - contentLeft);
        const rawWidths: number[] = [];
        for (let c = 0; c < numCols; c++) {
          const start = colBounds[c];
          const end = c + 1 < numCols ? colBounds[c + 1] : contentRight;
          rawWidths.push(Math.max(45, end - start));
        }
        const totalRaw = rawWidths.reduce((a, b) => a + b, 0) || contentSpan;
        const columnWidthsPct = rawWidths.map((w) =>
          Math.max(10, Math.round((w / totalRaw) * 100))
        );

        const tableBlock: TableBlock = {
          type: 'table',
          columnWidthsPct,
          rows,
        };
        blocks.push(tableBlock);
        i = tableEnd + 1;
        continue;
      }
    }

    // 2. Paragraph & Heading Reconstruction
    const line = lines[i];
    const lineSpans = buildLineSpans(
      line.items,
      options,
      detectedFontsSet,
      counter
    );
    const plainText = lineSpans.map((s) => s.text).join('').trim();

    if (!plainText) {
      i++;
      continue;
    }

    const alignment = detectLineAlignment(line, contentLeft, contentRight);
    const isAllBold =
      lineSpans.length > 0 && lineSpans.every((s) => s.bold || !s.text.trim());
    const sizeRatio = line.avgFontSize / Math.max(8, medianBodyFontSize);
    const isList = isBulletOrNumberedLine(plainText);

    let headingLevel: 1 | 2 | 3 | undefined;
    if (!isList && plainText.length <= 140) {
      if (sizeRatio >= 1.42) {
        headingLevel = 1;
      } else if (sizeRatio >= 1.2) {
        headingLevel = 2;
      } else if (sizeRatio >= 1.08 && isAllBold && plainText.length <= 95) {
        headingLevel = 3;
      }
    }

    const indentLeftPt =
      alignment === 'left'
        ? Math.max(0, Math.min(72, Math.round(line.minX - contentLeft)))
        : 0;

    // Decide whether to merge with the previous paragraph block
    const prevBlock = blocks[blocks.length - 1];
    const prevLine = i > 0 ? lines[i - 1] : null;
    const verticalGap = prevLine ? prevLine.y - line.y : 999;
    const normalLineStep = Math.max(12, line.avgFontSize * 1.52);

    const canMergeWithPrev =
      prevBlock &&
      prevBlock.type === 'paragraph' &&
      !prevBlock.headingLevel &&
      !headingLevel &&
      !isList &&
      prevBlock.alignment !== 'center' &&
      prevBlock.alignment !== 'right' &&
      alignment !== 'center' &&
      alignment !== 'right' &&
      prevLine &&
      verticalGap > 0 &&
      verticalGap <= normalLineStep * 1.25 &&
      Math.abs(prevLine.avgFontSize - line.avgFontSize) <= 1.2 &&
      // Don't merge if previous line ended significantly short (explicit paragraph break)
      prevLine.maxX >= contentLeft + (contentRight - contentLeft) * 0.72 &&
      // Don't merge if this line has a noticeable new first-line indent
      !(line.minX - prevLine.minX > 14);

    if (canMergeWithPrev && prevBlock.type === 'paragraph') {
      const lastPrevSpan = prevBlock.spans[prevBlock.spans.length - 1];
      const firstCurrSpan = lineSpans[0];

      if (lastPrevSpan && firstCurrSpan) {
        // Handle hyphenation at end of line if applicable, else join with space
        if (lastPrevSpan.text.endsWith('-') && !lastPrevSpan.text.endsWith(' -')) {
          lastPrevSpan.text = lastPrevSpan.text.slice(0, -1);
        } else if (!/\s$/.test(lastPrevSpan.text) && !/^\s/.test(firstCurrSpan.text)) {
          firstCurrSpan.text = ' ' + firstCurrSpan.text;
        }
      }
      prevBlock.spans.push(...lineSpans);
    } else {
      const spaceBeforePt =
        prevLine && verticalGap > normalLineStep * 1.45
          ? Math.min(24, Math.round((verticalGap - line.avgFontSize) * 0.55))
          : headingLevel
          ? 10
          : 2;

      const paragraphBlock: ParagraphBlock = {
        type: 'paragraph',
        headingLevel,
        alignment: options.mode === 'clean' && alignment === 'left' ? 'justify' : alignment,
        indentLeftPt: indentLeftPt >= 10 ? indentLeftPt : 0,
        spaceBeforePt,
        spaceAfterPt: headingLevel ? 6 : 5,
        isListItem: isList,
        spans: lineSpans,
      };
      blocks.push(paragraphBlock);
    }

    i++;
  }

  return blocks;
}

function mapAlignment(alignment: BlockAlignment) {
  switch (alignment) {
    case 'center':
      return AlignmentType.CENTER;
    case 'right':
      return AlignmentType.RIGHT;
    case 'justify':
      return AlignmentType.JUSTIFIED;
    default:
      return AlignmentType.LEFT;
  }
}

function mapHeading(level?: 1 | 2 | 3) {
  if (level === 1) return HeadingLevel.HEADING_1;
  if (level === 2) return HeadingLevel.HEADING_2;
  if (level === 3) return HeadingLevel.HEADING_3;
  return undefined;
}

function ptToTwips(pt: number): number {
  return Math.max(0, Math.round(pt * 20));
}

function ptToHalfPoints(pt: number): number {
  return Math.max(12, Math.round(pt * 2));
}

function ptToPixels(pt: number): number {
  // docx ImageRun transformation uses pixels at 96 DPI (1pt = 96/72 px)
  return Math.max(16, Math.round(pt * (96 / 72)));
}

/**
 * Computes SHA-256 hex digest using the browser's Web Crypto API for integrity verification.
 */
async function computeSha256(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Quick metadata probe to get PDF page count on upload without blocking UI.
 */
export async function probePdfPageCount(bytes: ArrayBuffer): Promise<number> {
  const copy = bytes.slice(0);
  const loadingTask = pdfjsLib.getDocument({ data: copy });
  const pdf = await loadingTask.promise;
  const count = pdf.numPages;
  await loadingTask.destroy();
  return count;
}

/**
 * Renders a specific page of a PDF file to an HTMLCanvasElement for the live comparison preview.
 */
export async function renderPdfPageToCanvas(
  bytes: ArrayBuffer,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale = 1.35
): Promise<{ width: number; height: number }> {
  const copy = bytes.slice(0);
  const loadingTask = pdfjsLib.getDocument({ data: copy });
  const pdf = await loadingTask.promise;

  try {
    const safePage = Math.max(1, Math.min(pdf.numPages, pageNumber));
    const page = await pdf.getPage(safePage);
    const viewport = page.getViewport({ scale });
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    }
    return { width: viewport.width, height: viewport.height };
  } finally {
    await loadingTask.destroy();
  }
}

/**
 * Main client-side PDF -> Word (.docx) conversion pipeline.
 * Preserves Vietnamese Unicode NFC text, fonts, sizes, colors, alignments,
 * headings, tables, embedded images, and exact page dimensions.
 */
export async function convertPdfToDocx(
  fileBytes: ArrayBuffer,
  originalFilename: string,
  options: ConversionOptions,
  onProgress?: (percent: number, detail: string) => void
): Promise<ConversionResult> {
  const startTime = performance.now();
  const dataCopy = fileBytes.slice(0);

  onProgress?.(5, 'Đang mở cấu trúc PDF...');
  const loadingTask = pdfjsLib.getDocument({ data: dataCopy });
  const pdfDoc = await loadingTask.promise;

  const numPages = pdfDoc.numPages;
  const extractedPages: ExtractedPage[] = [];
  const detectedFontsSet = new Set<string>();
  const counter = { normalizedCount: 0 };
  let totalWords = 0;
  let totalParagraphs = 0;
  let totalTables = 0;
  let totalImages = 0;
  let scannedPagesCount = 0;

  try {
    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      const basePct = 10 + Math.round(((pageNum - 1) / numPages) * 70);
      onProgress?.(basePct, `Đang phân tích trang ${pageNum}/${numPages}...`);

      const page = await pdfDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.0 });
      const widthPt = viewport.width;
      const heightPt = viewport.height;
      const isLandscape = widthPt > heightPt;

      // Exact Visual Layout Mode: render crisp high-DPI page preserving 100% visual layout
      if (options.mode === 'exact') {
        const pageImg = await renderPageToImageBlock(page, widthPt, heightPt, 2.0);
        totalImages++;
        extractedPages.push({
          pageNumber: pageNum,
          widthPt,
          heightPt,
          isLandscape,
          isScannedFallback: false,
          marginLeftPt: 0,
          marginRightPt: 0,
          marginTopPt: 0,
          marginBottomPt: 0,
          blocks: [pageImg],
        });
        continue;
      }

      const [{ textColors, imageObjNames }, textContent] = await Promise.all([
        inspectPageOperators(page),
        page.getTextContent(),
      ]);

      const rawItems: RawTextItem[] = [];
      let colorCursor = 0;

      for (const raw of textContent.items) {
        if (!('str' in raw)) continue;
        const item = raw as {
          str: string;
          transform: number[];
          width: number;
          height: number;
          fontName: string;
        };

        if (!item.str) continue;

        const transform = item.transform || [12, 0, 0, 12, 0, 0];
        const fontSize = Math.max(
          6,
          Math.hypot(transform[0], transform[1]) ||
            Math.hypot(transform[2], transform[3]) ||
            item.height ||
            11
        );
        const x = transform[4];
        const y = transform[5];
        const styleEntry = textContent.styles?.[item.fontName];
        const realFontName = lookupRealFontName(page, item.fontName);

        const assignedColor =
          textColors[Math.min(colorCursor, Math.max(0, textColors.length - 1))] ||
          '0F172A';
        if (item.str.trim().length > 0) {
          colorCursor++;
        }

        rawItems.push({
          str: item.str,
          x,
          y,
          width: Math.max(0, item.width || 0),
          height: Math.max(fontSize, item.height || fontSize),
          fontSize,
          fontName: item.fontName,
          realFontName,
          styleFontFamily: styleEntry?.fontFamily,
          colorHex: options.mode === 'clean' ? '0F172A' : assignedColor,
        });
      }

      const visibleCharCount = rawItems.reduce(
        (acc, it) => acc + it.str.replace(/\s+/g, '').length,
        0
      );

      // Automatic Scanned PDF fallback so image-only PDFs never turn into empty Word files
      if (visibleCharCount < 10) {
        scannedPagesCount++;
        const scannedImg = await renderPageToImageBlock(page, widthPt, heightPt, 1.85);
        totalImages++;
        extractedPages.push({
          pageNumber: pageNum,
          widthPt,
          heightPt,
          isLandscape,
          isScannedFallback: true,
          marginLeftPt: 0,
          marginRightPt: 0,
          marginTopPt: 0,
          marginBottomPt: 0,
          blocks: [scannedImg],
        });
        continue;
      }

      // Compute median body font size for accurate Heading 1/2/3 detection
      const sizes = rawItems
        .filter((it) => it.str.trim().length > 2)
        .map((it) => it.fontSize)
        .sort((a, b) => a - b);
      const medianBodyFontSize =
        sizes.length > 0 ? sizes[Math.floor(sizes.length * 0.5)] : 11;

      const lines = groupIntoVisualLines(rawItems);

      // Estimate page margins from text bounding box
      const minX = Math.min(...lines.map((l) => l.minX));
      const maxX = Math.max(...lines.map((l) => l.maxX));
      const marginLeftPt =
        options.mode === 'clean'
          ? 72 // ~2.54cm standard Vietnamese office margin
          : Math.max(28, Math.min(96, Math.round(minX)));
      const marginRightPt =
        options.mode === 'clean'
          ? 56
          : Math.max(28, Math.min(96, Math.round(widthPt - maxX)));
      const marginTopPt = 54;
      const marginBottomPt = 54;

      const contentLeft = minX;
      const contentRight = Math.max(minX + 180, maxX);

      const blocks = buildStructuredBlocks(
        lines,
        widthPt,
        contentLeft,
        contentRight,
        medianBodyFontSize,
        options,
        detectedFontsSet,
        counter
      );

      // Extract embedded images in smart mode
      if (options.mode === 'smart' && options.extractImages && imageObjNames.length > 0) {
        const maxImgWidthPt = Math.max(200, widthPt - marginLeftPt - marginRightPt);
        for (const objName of imageObjNames.slice(0, 6)) {
          const imgBlock = await extractEmbeddedImage(page, objName, maxImgWidthPt);
          if (imgBlock) {
            blocks.push(imgBlock);
            totalImages++;
          }
        }
      }

      for (const b of blocks) {
        if (b.type === 'paragraph') {
          totalParagraphs++;
          const txt = b.spans.map((s) => s.text).join(' ').trim();
          if (txt) totalWords += txt.split(/\s+/).length;
        } else if (b.type === 'table') {
          totalTables++;
          for (const row of b.rows) {
            for (const cell of row) {
              const txt = cell.spans.map((s) => s.text).join(' ').trim();
              if (txt) totalWords += txt.split(/\s+/).length;
            }
          }
        }
      }

      extractedPages.push({
        pageNumber: pageNum,
        widthPt,
        heightPt,
        isLandscape,
        isScannedFallback: false,
        marginLeftPt,
        marginRightPt,
        marginTopPt,
        marginBottomPt,
        blocks,
      });
    }
  } finally {
    await loadingTask.destroy();
  }

  onProgress?.(85, 'Đang đóng gói tệp Word (.docx)...');

  const defaultFont =
    options.fontOverride !== 'original'
      ? options.fontOverride
      : Array.from(detectedFontsSet)[0] || 'Times New Roman';

  const makeTextRun = (span: ExtractedSpan): TextRun => {
    const targetFont =
      options.mode === 'clean' && options.fontOverride === 'original'
        ? 'Times New Roman'
        : span.fontFamily;
    const targetSize =
      options.mode === 'clean'
        ? Math.max(11, Math.min(20, span.fontSizePt))
        : span.fontSizePt;

    return new TextRun({
      text: span.text,
      bold: span.bold,
      italics: span.italic,
      size: ptToHalfPoints(targetSize),
      color: options.mode === 'clean' ? '0F172A' : span.colorHex,
      font: {
        name: targetFont,
        ascii: targetFont,
        hAnsi: targetFont,
        cs: targetFont,
        eastAsia: targetFont,
      },
    });
  };

  const buildPageChildren = (
    pageData: ExtractedPage,
    appendPageBreak: boolean
  ): (Paragraph | Table)[] => {
    const children: (Paragraph | Table)[] = [];

    for (const block of pageData.blocks) {
      if (block.type === 'paragraph') {
        const runs = block.spans.map(makeTextRun);
        children.push(
          new Paragraph({
            heading: mapHeading(block.headingLevel),
            alignment: mapAlignment(block.alignment),
            indent: block.indentLeftPt
              ? { left: ptToTwips(block.indentLeftPt) }
              : undefined,
            spacing: {
              before: ptToTwips(block.spaceBeforePt ?? 2),
              after: ptToTwips(block.spaceAfterPt ?? 5),
              line: options.mode === 'clean' ? 276 : 256, // ~1.15x / 1.07x
            },
            children: runs,
          })
        );
      } else if (block.type === 'table') {
        const tableRows = block.rows.map(
          (row, rowIdx) =>
            new TableRow({
              tableHeader: rowIdx === 0,
              children: row.map(
                (cell, colIdx) =>
                  new TableCell({
                    width: {
                      size: block.columnWidthsPct[colIdx] || 20,
                      type: WidthType.PERCENTAGE,
                    },
                    shading:
                      rowIdx === 0 ? { fill: 'F1F5F9' } : undefined,
                    margins: {
                      top: 80,
                      bottom: 80,
                      left: 110,
                      right: 110,
                    },
                    children: [
                      new Paragraph({
                        alignment: mapAlignment(cell.alignment),
                        spacing: { before: 20, after: 20 },
                        children:
                          cell.spans.length > 0
                            ? cell.spans.map(makeTextRun)
                            : [new TextRun({ text: '' })],
                      }),
                    ],
                  })
              ),
            })
        );

        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
              left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
              right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
              insideHorizontal: {
                style: BorderStyle.SINGLE,
                size: 4,
                color: 'E2E8F0',
              },
              insideVertical: {
                style: BorderStyle.SINGLE,
                size: 4,
                color: 'E2E8F0',
              },
            },
            rows: tableRows,
          })
        );

        children.push(
          new Paragraph({
            spacing: { before: 60, after: 60 },
            children: [],
          })
        );
      } else if (block.type === 'image' && block.bytes.length > 0) {
        const maxDisplayW = block.isFullPage
          ? pageData.widthPt - 8
          : Math.min(
              block.displayWidthPt,
              pageData.widthPt - pageData.marginLeftPt - pageData.marginRightPt
            );
        const scale =
          block.displayWidthPt > 0 ? maxDisplayW / block.displayWidthPt : 1;
        const finalW = Math.max(48, block.displayWidthPt * scale);
        const finalH = Math.max(
          48,
          Math.min(
            block.isFullPage ? pageData.heightPt - 8 : pageData.heightPt * 0.78,
            block.displayHeightPt * scale
          )
        );

        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: block.isFullPage ? 0 : 120, after: block.isFullPage ? 0 : 120 },
            children: [
              new ImageRun({
                type: 'png',
                data: block.bytes,
                transformation: {
                  width: ptToPixels(finalW),
                  height: ptToPixels(finalH),
                },
              }),
            ],
          })
        );
      }
    }

    if (appendPageBreak) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }

    return children;
  };

  // Build Word sections preserving each page's exact dimensions & orientation
  const sections = options.preservePageBreaks
    ? extractedPages.map((p) => ({
        properties: {
          page: {
            size: {
              width: ptToTwips(p.widthPt),
              height: ptToTwips(p.heightPt),
              orientation: p.isLandscape
                ? PageOrientation.LANDSCAPE
                : PageOrientation.PORTRAIT,
            },
            margin: {
              top: ptToTwips(p.marginTopPt),
              bottom: ptToTwips(p.marginBottomPt),
              left: ptToTwips(p.marginLeftPt),
              right: ptToTwips(p.marginRightPt),
            },
          },
        },
        children: buildPageChildren(p, false),
      }))
    : [
        {
          properties: {
            page: {
              size: {
                width: ptToTwips(extractedPages[0]?.widthPt || 595),
                height: ptToTwips(extractedPages[0]?.heightPt || 842),
                orientation: extractedPages[0]?.isLandscape
                  ? PageOrientation.LANDSCAPE
                  : PageOrientation.PORTRAIT,
              },
              margin: {
                top: ptToTwips(extractedPages[0]?.marginTopPt ?? 54),
                bottom: ptToTwips(extractedPages[0]?.marginBottomPt ?? 54),
                left: ptToTwips(extractedPages[0]?.marginLeftPt ?? 64),
                right: ptToTwips(extractedPages[0]?.marginRightPt ?? 64),
              },
            },
          },
          children: extractedPages.flatMap((p) => buildPageChildren(p, false)),
        },
      ];

  const wordDoc = new Document({
    creator: 'VietDocx',
    title: originalFilename.replace(/\.pdf$/i, ''),
    description: 'Chuyển đổi từ PDF sang Word (.docx) với bảo toàn định dạng và tiếng Việt Unicode',
    styles: {
      default: {
        document: {
          run: {
            font: {
              name: defaultFont,
              ascii: defaultFont,
              hAnsi: defaultFont,
              cs: defaultFont,
              eastAsia: defaultFont,
            },
            size: 24, // 12pt
            color: '0F172A',
          },
        },
      },
    },
    sections,
  });

  const docxBlob = await Packer.toBlob(wordDoc);
  onProgress?.(95, 'Đang tạo mã kiểm tra an toàn SHA-256...');
  const sha256 = await computeSha256(docxBlob);

  const outputFilename = sanitizeOutputFilename(
    originalFilename,
    options.sanitizeFilenames
  );
  const durationMs = performance.now() - startTime;

  onProgress?.(100, 'Hoàn tất');

  return {
    docxBlob,
    outputFilename,
    pages: extractedPages,
    stats: {
      pageCount: numPages,
      wordCount: totalWords,
      paragraphCount: totalParagraphs,
      tableCount: totalTables,
      imageCount: totalImages,
      detectedFonts: Array.from(detectedFontsSet),
      vietnameseNormalizedCount: counter.normalizedCount,
      scannedPagesCount,
      durationMs,
      outputSizeBytes: docxBlob.size,
      sha256,
    },
  };
}

import JSZip from 'jszip';
import { FileQueueItem } from '../types/converter';

/**
 * Deduplicates filenames safely so batch archives or downloads never overwrite collisions.
 */
function deduplicateFilename(filename: string, used: Set<string>): string {
  const lower = filename.toLowerCase();
  if (!used.has(lower)) {
    used.add(lower);
    return filename;
  }

  const dotIdx = filename.lastIndexOf('.');
  const base = dotIdx > 0 ? filename.slice(0, dotIdx) : filename;
  const ext = dotIdx > 0 ? filename.slice(dotIdx) : '';

  let counter = 2;
  while (counter < 1000) {
    const candidate = `${base} (${counter})${ext}`;
    if (!used.has(candidate.toLowerCase())) {
      used.add(candidate.toLowerCase());
      return candidate;
    }
    counter++;
  }

  const fallback = `${base}-${Date.now()}${ext}`;
  used.add(fallback.toLowerCase());
  return fallback;
}

/**
 * Triggers a safe browser file download via Blob URL and revokes memory cleanly.
 */
export function triggerSafeBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 5000);
}

/**
 * Safely bundles multiple converted .docx files into a single .zip archive
 * with filename deduplication and an optional SHA-256 verification manifest.
 */
export async function downloadBatchAsZip(
  items: FileQueueItem[],
  includeChecksums: boolean,
  onProgress?: (percent: number) => void
): Promise<{ zipFilename: string; fileCount: number; totalBytes: number }> {
  const validItems = items.filter(
    (item) => item.status === 'completed' && item.result !== null
  );

  if (validItems.length === 0) {
    throw new Error('Không có tệp Word nào đã hoàn tất để đóng gói.');
  }

  const zip = new JSZip();
  const usedNames = new Set<string>();
  const checksumLines: string[] = [
    'VietDocx — Bảng kiểm tra toàn vẹn tệp (SHA-256)',
    `Thời gian đóng gói: ${new Date().toLocaleString('vi-VN')}`,
    `Tổng số tệp Word (.docx): ${validItems.length}`,
    '------------------------------------------------------------------------',
    '',
  ];

  for (const item of validItems) {
    if (!item.result) continue;
    const safeName = deduplicateFilename(item.result.outputFilename, usedNames);
    zip.file(safeName, item.result.docxBlob);

    checksumLines.push(
      `${item.result.stats.sha256}  ${safeName} (${item.result.stats.pageCount} trang)`
    );
  }

  if (includeChecksums) {
    zip.file('SHA256-CHECKSUMS.txt', checksumLines.join('\n'));
  }

  const zipBlob = await zip.generateAsync(
    {
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    },
    (metadata) => {
      onProgress?.(Math.round(metadata.percent));
    }
  );

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
    now.getDate()
  )}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  const zipFilename = `VietDocx-${validItems.length}-tep-${stamp}.zip`;

  triggerSafeBlobDownload(zipBlob, zipFilename);

  return {
    zipFilename,
    fileCount: validItems.length,
    totalBytes: zipBlob.size,
  };
}

/**
 * Safely downloads multiple individual .docx files sequentially with a controlled
 * interval so browsers do not throttle or drop concurrent downloads.
 */
export async function downloadBatchSequentially(
  items: FileQueueItem[],
  onProgress?: (current: number, total: number, filename: string) => void
): Promise<number> {
  const validItems = items.filter(
    (item) => item.status === 'completed' && item.result !== null
  );
  const usedNames = new Set<string>();

  for (let i = 0; i < validItems.length; i++) {
    const result = validItems[i].result;
    if (!result) continue;

    const safeName = deduplicateFilename(result.outputFilename, usedNames);
    onProgress?.(i + 1, validItems.length, safeName);
    triggerSafeBlobDownload(result.docxBlob, safeName);

    if (i < validItems.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 480));
    }
  }

  return validItems.length;
}

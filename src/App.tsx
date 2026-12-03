import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Info,
  X,
} from 'lucide-react';
import {
  ConversionOptions,
  DEFAULT_CONVERSION_OPTIONS,
  FileQueueItem,
} from './types/converter';
import {
  convertPdfToDocx,
  probePdfPageCount,
} from './lib/pdfToDocxEngine';
import {
  downloadBatchAsZip,
  downloadBatchSequentially,
  triggerSafeBlobDownload,
} from './lib/safeDownloader';
import { createVietnameseSamplePdfs } from './lib/sampleVietnamesePdf';
import { formatFileSize } from './lib/vietnameseFontUtils';
import { ConversionSidebar } from './components/ConversionSidebar';
import { UploadDropzone } from './components/UploadDropzone';
import { FileQueueTable } from './components/FileQueueTable';
import { DocumentPreviewModal } from './components/DocumentPreviewModal';
import { GuideSection } from './components/GuideSection';

interface BannerNotice {
  type: 'info' | 'success' | 'error';
  message: string;
}

const MAX_FILE_SIZE_BYTES = 80 * 1024 * 1024; // 80 MB safety limit per file

export default function App() {
  const headerFileInputRef = useRef<HTMLInputElement | null>(null);
  const [options, setOptions] = useState<ConversionOptions>(
    DEFAULT_CONVERSION_OPTIONS
  );
  const [queue, setQueue] = useState<FileQueueItem[]>([]);
  const [isConverting, setIsConverting] = useState(false);
  const [isLoadingSamples, setIsLoadingSamples] = useState(false);
  const [zipProgress, setZipProgress] = useState<number | null>(null);
  const [sequentialStatus, setSequentialStatus] = useState<string | null>(null);
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);
  const [notice, setNotice] = useState<BannerNotice | null>(null);

  const previewItem = useMemo(
    () => queue.find((item) => item.id === previewItemId) || null,
    [queue, previewItemId]
  );

  const completedCount = useMemo(
    () => queue.filter((i) => i.status === 'completed').length,
    [queue]
  );

  const totalPagesCount = useMemo(
    () => queue.reduce((sum, i) => sum + (i.pageCount || 0), 0),
    [queue]
  );

  const updateItem = useCallback(
    (id: string, updater: (item: FileQueueItem) => FileQueueItem) => {
      setQueue((prev) =>
        prev.map((item) => (item.id === id ? updater(item) : item))
      );
    },
    []
  );

  const runConversionForItems = useCallback(
    async (targetItems: FileQueueItem[], activeOptions: ConversionOptions) => {
      if (targetItems.length === 0) return;
      setIsConverting(true);
      setNotice(null);

      let successCount = 0;
      let failCount = 0;

      for (const item of targetItems) {
        updateItem(item.id, (curr) => ({
          ...curr,
          status: 'converting',
          progress: 5,
          statusDetail: 'Đang đọc tệp...',
          errorMessage: null,
        }));

        try {
          const bytes = item.bytes || (await item.file.arrayBuffer());
          const result = await convertPdfToDocx(
            bytes,
            item.originalName,
            activeOptions,
            (percent, detail) => {
              updateItem(item.id, (curr) => ({
                ...curr,
                progress: percent,
                statusDetail: detail,
              }));
            }
          );

          successCount++;
          updateItem(item.id, (curr) => ({
            ...curr,
            bytes,
            pageCount: result.stats.pageCount,
            status: 'completed',
            progress: 100,
            statusDetail: 'Hoàn tất',
            result,
            errorMessage: null,
          }));
        } catch (err) {
          failCount++;
          const msg =
            err instanceof Error
              ? err.message
              : 'Không thể đọc cấu trúc PDF (tệp có thể bị lỗi hoặc đặt mật khẩu).';
          updateItem(item.id, (curr) => ({
            ...curr,
            status: 'error',
            progress: 0,
            statusDetail: 'Lỗi',
            errorMessage: msg,
          }));
        }
      }

      setIsConverting(false);

      if (failCount === 0 && successCount > 0) {
        setNotice({
          type: 'success',
          message: `Đã chuyển đổi xong ${successCount} tệp PDF sang Word (.docx). Bạn có thể xem trước hoặc tải xuống ngay.`,
        });
      } else if (failCount > 0) {
        setNotice({
          type: 'error',
          message: `Hoàn tất ${successCount} tệp, có ${failCount} tệp gặp lỗi khi đọc cấu trúc PDF.`,
        });
      }
    },
    [updateItem]
  );

  const handleFilesAdded = useCallback(
    async (incomingFiles: File[], autoConvert = false) => {
      const validPdfs: File[] = [];
      let skippedInvalid = 0;
      let skippedOversize = 0;

      for (const file of incomingFiles) {
        const isPdf =
          file.type === 'application/pdf' ||
          file.name.toLowerCase().endsWith('.pdf');
        if (!isPdf) {
          skippedInvalid++;
          continue;
        }
        if (file.size > MAX_FILE_SIZE_BYTES) {
          skippedOversize++;
          continue;
        }
        validPdfs.push(file);
      }

      if (skippedInvalid > 0 || skippedOversize > 0) {
        const parts: string[] = [];
        if (skippedInvalid > 0) {
          parts.push(`bỏ qua ${skippedInvalid} tệp không phải định dạng PDF`);
        }
        if (skippedOversize > 0) {
          parts.push(`bỏ qua ${skippedOversize} tệp vượt quá 80 MB`);
        }
        setNotice({
          type: 'info',
          message: `Đã ${parts.join(' và ')}.`,
        });
      } else {
        setNotice(null);
      }

      if (validPdfs.length === 0) return;

      const preparedItems: FileQueueItem[] = await Promise.all(
        validPdfs.map(async (file, idx) => {
          const id = `${Date.now()}-${idx}-${Math.random()
            .toString(36)
            .slice(2, 8)}`;
          let bytes: ArrayBuffer | null = null;
          let pageCount: number | null = null;
          try {
            bytes = await file.arrayBuffer();
            pageCount = await probePdfPageCount(bytes);
          } catch {
            // Will report exact error during conversion if encrypted/corrupted
          }
          return {
            id,
            file,
            bytes,
            originalName: file.name,
            sizeBytes: file.size,
            pageCount,
            status: 'queued' as const,
            progress: 0,
            statusDetail: 'Sẵn sàng',
            selected: true,
            result: null,
            errorMessage: null,
            addedAt: Date.now(),
          };
        })
      );

      setQueue((prev) => [...prev, ...preparedItems]);

      if (autoConvert) {
        await runConversionForItems(preparedItems, options);
      }
    },
    [options, runConversionForItems]
  );

  const handleLoadSamples = useCallback(async () => {
    setIsLoadingSamples(true);
    setNotice(null);
    try {
      const sampleFiles = await createVietnameseSamplePdfs();
      await handleFilesAdded(sampleFiles, true);
    } catch {
      setNotice({
        type: 'error',
        message: 'Không thể khởi tạo tệp PDF tiếng Việt mẫu. Vui lòng chọn tệp từ máy tính.',
      });
    } finally {
      setIsLoadingSamples(false);
    }
  }, [handleFilesAdded]);

  const handleConvertAll = useCallback(async () => {
    const selectedQueued = queue.filter(
      (i) => i.selected && (i.status === 'queued' || i.status === 'error')
    );
    const targets =
      selectedQueued.length > 0
        ? selectedQueued
        : queue.filter((i) => i.status === 'queued' || i.status === 'error');
    await runConversionForItems(targets, options);
  }, [queue, options, runConversionForItems]);

  const handleReconvertAll = useCallback(async () => {
    if (queue.length === 0) return;
    await runConversionForItems(queue, options);
  }, [queue, options, runConversionForItems]);

  const handleConvertSingle = useCallback(
    async (id: string) => {
      const item = queue.find((i) => i.id === id);
      if (item) {
        await runConversionForItems([item], options);
      }
    },
    [queue, options, runConversionForItems]
  );

  const handleDownloadSingle = useCallback(
    (id: string) => {
      const item = queue.find((i) => i.id === id);
      if (!item?.result) return;
      triggerSafeBlobDownload(
        item.result.docxBlob,
        item.result.outputFilename
      );
      setNotice({
        type: 'success',
        message: `Đã bắt đầu tải xuống ${item.result.outputFilename}.`,
      });
    },
    [queue]
  );

  const getBatchDownloadTargets = useCallback(() => {
    const selectedCompleted = queue.filter(
      (i) => i.selected && i.status === 'completed' && i.result !== null
    );
    if (selectedCompleted.length > 0) return selectedCompleted;
    return queue.filter((i) => i.status === 'completed' && i.result !== null);
  }, [queue]);

  const handleDownloadZip = useCallback(async () => {
    const targets = getBatchDownloadTargets();
    if (targets.length === 0) return;

    setZipProgress(0);
    try {
      const { zipFilename, fileCount, totalBytes } = await downloadBatchAsZip(
        targets,
        options.includeChecksumsInZip,
        (pct) => setZipProgress(pct)
      );
      setNotice({
        type: 'success',
        message: `Đã đóng gói an toàn ${fileCount} tệp Word (${formatFileSize(
          totalBytes
        )}) vào ${zipFilename}${
          options.includeChecksumsInZip ? ' kèm bảng kiểm tra SHA-256' : ''
        }.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Không thể tạo gói nén ZIP cho các tệp đã chọn.',
      });
    } finally {
      setZipProgress(null);
    }
  }, [getBatchDownloadTargets, options.includeChecksumsInZip]);

  const handleDownloadSequential = useCallback(async () => {
    const targets = getBatchDownloadTargets();
    if (targets.length === 0) return;

    try {
      const count = await downloadBatchSequentially(
        targets,
        (curr, total) => {
          setSequentialStatus(`Đang tải ${curr}/${total}...`);
        }
      );
      setNotice({
        type: 'success',
        message: `Đã hoàn tất tải tuần tự an toàn ${count} tệp Word (.docx).`,
      });
    } finally {
      setSequentialStatus(null);
    }
  }, [getBatchDownloadTargets]);

  const handleToggleSelect = useCallback((id: string) => {
    setQueue((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item
      )
    );
  }, []);

  const handleToggleSelectAll = useCallback((checked: boolean) => {
    setQueue((prev) => prev.map((item) => ({ ...item, selected: checked })));
  }, []);

  const handleRemoveItem = useCallback(
    (id: string) => {
      if (previewItemId === id) setPreviewItemId(null);
      setQueue((prev) => prev.filter((item) => item.id !== id));
    },
    [previewItemId]
  );

  const handleClearAll = useCallback(() => {
    setPreviewItemId(null);
    setQueue([]);
    setNotice(null);
  }, []);

  const handleOpenPreviewFromNav = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const firstDone = queue.find(
      (i) => i.status === 'completed' && i.result !== null
    );
    if (firstDone) {
      setPreviewItemId(firstDone.id);
    } else {
      setNotice({
        type: 'info',
        message:
          'Vui lòng chọn hoặc chuyển đổi ít nhất một tệp PDF để mở chế độ xem trước đối chiếu.',
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Hidden multi-file picker for top bar CTA */}
      <input
        ref={headerFileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        onChange={(e) => {
          const picked = Array.from(e.target.files || []);
          if (picked.length > 0) handleFilesAdded(picked, false);
          e.target.value = '';
        }}
        className="hidden"
        aria-label="Chọn tệp PDF từ thanh điều hướng"
      />

      {/* Top Navigation Bar — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <a
            href="#chuyen-doi"
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            VietDocx
          </a>

          {/* Zone 2: 4 clean single-line navigation links */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#chuyen-doi"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Chuyển đổi
            </a>
            <a
              href="#xem-truoc"
              onClick={handleOpenPreviewFromNav}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Xem trước
            </a>
            <a
              href="#tuy-chon"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Tùy chọn
            </a>
            <a
              href="#huong-dan"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Hướng dẫn
            </a>
          </nav>

          {/* Zone 3: Single primary CTA button */}
          <div className="shrink-0">
            <button
              type="button"
              disabled={isConverting}
              onClick={() => headerFileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50"
            >
              <FileUp className="w-3.5 h-3.5 shrink-0" />
              Chọn tệp PDF
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Canvas */}
      <main
        id="chuyen-doi"
        className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9"
      >
        {/* Page Header + Clean Unboxed Metadata */}
        <div className="pb-6 border-b border-slate-200 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Chuyển đổi PDF sang Word (.docx)
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-600">
              <span>Giữ nguyên định dạng & font chữ</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>Tiếng Việt chuẩn Unicode NFC</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>Xử lý 100% trên trình duyệt</span>
            </div>
          </div>

          {queue.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-mono tabular-nums shrink-0">
              <span>{queue.length} tệp</span>
              <span aria-hidden="true" className="text-slate-300">
                /
              </span>
              <span>{totalPagesCount} trang</span>
              <span aria-hidden="true" className="text-slate-300">
                /
              </span>
              <span className="text-emerald-700 font-medium">
                {completedCount} hoàn tất
              </span>
            </div>
          )}
        </div>

        {/* Dismissible Inline Status Banner */}
        {notice && (
          <div
            role="status"
            className={`mt-5 px-4 py-3 rounded-lg border text-xs sm:text-sm flex items-center justify-between gap-3 ${
              notice.type === 'success'
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                : notice.type === 'error'
                ? 'bg-red-50/70 border-red-200 text-red-900'
                : 'bg-blue-50/70 border-blue-200 text-blue-900'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {notice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              ) : notice.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
              ) : (
                <Info className="w-4 h-4 text-blue-700 shrink-0" />
              )}
              <span className="leading-snug">{notice.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Đóng thông báo"
              className="p-1 rounded hover:bg-black/5 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Two-Column SaaS Workspace Layout */}
        <div className="mt-6 flex flex-col lg:flex-row items-start gap-6">
          {/* Left Settings Sidebar */}
          <ConversionSidebar
            options={options}
            onChange={setOptions}
            hasCompletedFiles={completedCount > 0}
            isConverting={isConverting}
            onReconvertAll={handleReconvertAll}
          />

          {/* Right Main Content Viewport */}
          <div className="flex-1 min-w-0 w-full flex flex-col gap-5">
            <UploadDropzone
              compact={queue.length > 0}
              onFilesSelected={(files) => handleFilesAdded(files, false)}
              onLoadSamples={handleLoadSamples}
              isLoadingSamples={isLoadingSamples}
              disabled={isConverting}
            />

            {queue.length > 0 && (
              <FileQueueTable
                items={queue}
                isConverting={isConverting}
                zipProgress={zipProgress}
                sequentialStatus={sequentialStatus}
                onToggleSelect={handleToggleSelect}
                onToggleSelectAll={handleToggleSelectAll}
                onConvertAll={handleConvertAll}
                onConvertSingle={handleConvertSingle}
                onPreview={(id) => setPreviewItemId(id)}
                onDownloadSingle={handleDownloadSingle}
                onDownloadZip={handleDownloadZip}
                onDownloadSequential={handleDownloadSequential}
                onRemoveItem={handleRemoveItem}
                onClearAll={handleClearAll}
              />
            )}
          </div>
        </div>

        {/* Guide & Mechanism Section */}
        <GuideSection />
      </main>

      {/* Clean Minimal Footer */}
      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>VietDocx — Công cụ chuyển đổi PDF sang Word tiếng Việt</span>
          <span>
            Toàn bộ tài liệu được xử lý cục bộ trên trình duyệt của bạn.
          </span>
        </div>
      </footer>

      {/* Side-by-Side Live Preview Modal */}
      <DocumentPreviewModal
        item={previewItem}
        onClose={() => setPreviewItemId(null)}
        onDownload={handleDownloadSingle}
      />
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Loader2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ExtractedBlock, FileQueueItem } from '../types/converter';
import { renderPdfPageToCanvas } from '../lib/pdfToDocxEngine';
import { formatDuration, formatFileSize } from '../lib/vietnameseFontUtils';

interface DocumentPreviewModalProps {
  item: FileQueueItem | null;
  onClose: () => void;
  onDownload: (id: string) => void;
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  item,
  onClose,
  onDownload,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(1.15);
  const [isRenderingPdf, setIsRenderingPdf] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);
  const [mobilePane, setMobilePane] = useState<'both' | 'pdf' | 'word'>('both');

  const totalPages = item?.result?.pages.length || item?.pageCount || 1;
  const activePageData = item?.result?.pages[pageNumber - 1] || null;

  useEffect(() => {
    setPageNumber(1);
    setZoom(1.15);
    setCopiedHash(false);
  }, [item?.id]);

  useEffect(() => {
    if (!item?.bytes || !canvasRef.current) return;
    let cancelled = false;
    setIsRenderingPdf(true);

    renderPdfPageToCanvas(item.bytes, pageNumber, canvasRef.current, zoom)
      .catch(() => {
        // Non-fatal render issue
      })
      .finally(() => {
        if (!cancelled) setIsRenderingPdf(false);
      });

    return () => {
      cancelled = true;
    };
  }, [item?.bytes, pageNumber, zoom]);

  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  if (!item || !item.result) return null;

  const { stats, outputFilename } = item.result;

  const handleCopySha = async () => {
    try {
      await navigator.clipboard.writeText(stats.sha256);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const renderBlock = (block: ExtractedBlock, index: number) => {
    if (block.type === 'paragraph') {
      const alignClass =
        block.alignment === 'center'
          ? 'text-center'
          : block.alignment === 'right'
          ? 'text-right'
          : block.alignment === 'justify'
          ? 'text-justify'
          : 'text-left';

      return (
        <p
          key={index}
          className={`${alignClass} leading-relaxed`}
          style={{
            marginTop: `${Math.max(4, block.spaceBeforePt ?? 4)}px`,
            marginBottom: `${Math.max(4, block.spaceAfterPt ?? 6)}px`,
            paddingLeft: block.indentLeftPt
              ? `${Math.min(48, block.indentLeftPt)}px`
              : undefined,
          }}
        >
          {block.spans.map((span, sIdx) => (
            <span
              key={sIdx}
              style={{
                fontFamily: `"${span.fontFamily}", "Be Vietnam Pro", serif`,
                fontSize: `${Math.max(11, Math.min(26, span.fontSizePt * 1.15))}px`,
                fontWeight: span.bold ? 700 : 400,
                fontStyle: span.italic ? 'italic' : 'normal',
                color: `#${span.colorHex}`,
              }}
            >
              {span.text}
            </span>
          ))}
        </p>
      );
    }

    if (block.type === 'table') {
      return (
        <div key={index} className="my-4 overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-left">
            <tbody>
              {block.rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className={rIdx === 0 ? 'bg-slate-100/90' : 'bg-white'}
                >
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="border border-slate-300 px-2.5 py-1.5 align-top"
                      style={{
                        width: `${block.columnWidthsPct[cIdx] || 20}%`,
                      }}
                    >
                      {cell.spans.map((span, sIdx) => (
                        <span
                          key={sIdx}
                          style={{
                            fontFamily: `"${span.fontFamily}", "Be Vietnam Pro", serif`,
                            fontSize: `${Math.max(10.5, Math.min(18, span.fontSizePt * 1.12))}px`,
                            fontWeight: span.bold ? 700 : 400,
                            fontStyle: span.italic ? 'italic' : 'normal',
                            color: `#${span.colorHex}`,
                          }}
                        >
                          {span.text}
                        </span>
                      ))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    if (block.type === 'image') {
      return (
        <div key={index} className="my-3 flex justify-center">
          <img
            src={block.dataUrl}
            alt={`Nội dung hình ảnh trang ${pageNumber}`}
            referrerPolicy="no-referrer"
            className="max-w-full h-auto border border-slate-200"
          />
        </div>
      );
    }

    return null;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-dialog-title"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden shadow-xl">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="preview-dialog-title"
              className="font-display text-base font-bold text-slate-900 truncate"
            >
              So sánh trực quan: {outputFilename}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="tabular-nums">{stats.pageCount} trang</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatFileSize(stats.outputSizeBytes)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatDuration(stats.durationMs)}
              </span>
              {stats.detectedFonts.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Font: {stats.detectedFonts.join(', ')}</span>
                </>
              )}
              {stats.vietnameseNormalizedCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    Chuẩn hóa {stats.vietnameseNormalizedCount} ký tự tiếng Việt
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDownload(item.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              Tải tệp .docx
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ xem trước"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Page & Zoom Controls Bar */}
        <div className="px-5 py-2.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              aria-label="Trang trước"
              className="p-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-medium text-slate-700 font-mono tabular-nums px-1">
              Trang {pageNumber} / {totalPages}
            </span>
            <button
              type="button"
              disabled={pageNumber >= totalPages}
              onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
              aria-label="Trang sau"
              className="p-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex lg:hidden items-center p-0.5 bg-slate-200/70 rounded-lg">
              {(['both', 'pdf', 'word'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setMobilePane(mode)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    mobilePane === mode
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {mode === 'both'
                    ? 'Song song'
                    : mode === 'pdf'
                    ? 'PDF gốc'
                    : 'Word (.docx)'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
                aria-label="Thu nhỏ trang PDF"
                className="p-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-mono tabular-nums text-slate-600 w-11 text-center">
                {Math.round((zoom / 1.15) * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.85, +(z + 0.15).toFixed(2)))}
                aria-label="Phóng to trang PDF"
                className="p-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Split Comparison Canvas */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-slate-100/70">
          {/* Left Pane: Original PDF */}
          <div
            className={`flex flex-col min-h-0 ${
              mobilePane === 'word' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="px-4 py-2 bg-white border-b border-slate-200 text-xs font-semibold text-slate-700 flex items-center justify-between">
              <span>PDF gốc</span>
              <span className="font-normal text-slate-500 font-mono tabular-nums">
                {activePageData
                  ? `${Math.round(activePageData.widthPt)} × ${Math.round(
                      activePageData.heightPt
                    )} pt`
                  : ''}
              </span>
            </div>
            <div className="flex-1 overflow-auto p-5 flex items-start justify-center relative">
              {isRenderingPdf && (
                <div className="absolute inset-0 bg-white/60 flex items-center justify-center z-10">
                  <Loader2 className="w-5 h-5 animate-spin text-blue-700" />
                </div>
              )}
              <canvas
                ref={canvasRef}
                className="bg-white shadow-sm border border-slate-200 max-w-full h-auto"
              />
            </div>
          </div>

          {/* Right Pane: Reconstructed Word Document */}
          <div
            className={`flex flex-col min-h-0 ${
              mobilePane === 'pdf' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="px-4 py-2 bg-white border-b border-slate-200 text-xs font-semibold text-blue-800 flex items-center justify-between">
              <span>Nội dung Word (.docx) đã tái tạo</span>
              <span className="font-normal text-slate-500">
                {activePageData?.isScannedFallback
                  ? 'Tự động giữ ảnh trang scan'
                  : `${activePageData?.blocks.length || 0} khối định dạng`}
              </span>
            </div>
            <div className="flex-1 overflow-auto p-5">
              <div className="mx-auto max-w-[680px] bg-white border border-slate-200 shadow-sm px-8 py-9 min-h-[540px]">
                {activePageData && activePageData.blocks.length > 0 ? (
                  activePageData.blocks.map((block, idx) =>
                    renderBlock(block, idx)
                  )
                ) : (
                  <p className="text-sm text-slate-500 text-center py-12">
                    Trang này không có nội dung văn bản.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom SHA-256 Integrity Verification Strip */}
        <div className="px-5 py-2.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-slate-700 shrink-0">
              Mã toàn vẹn SHA-256:
            </span>
            <code className="font-mono text-[11px] text-slate-600 truncate max-w-[260px] sm:max-w-[480px]">
              {stats.sha256}
            </code>
          </div>
          <button
            type="button"
            onClick={handleCopySha}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            {copiedHash ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                <span className="text-emerald-700">Đã sao chép</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Sao chép mã</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

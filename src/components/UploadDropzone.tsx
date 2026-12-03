import React, { useRef, useState } from 'react';
import { FileUp, FolderPlus, FileText, Loader2 } from 'lucide-react';

interface UploadDropzoneProps {
  compact: boolean;
  onFilesSelected: (files: File[]) => void;
  onLoadSamples: () => Promise<void>;
  isLoadingSamples: boolean;
  disabled?: boolean;
}

export const UploadDropzone: React.FC<UploadDropzoneProps> = ({
  compact,
  onFilesSelected,
  onLoadSamples,
  isLoadingSamples,
  disabled = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const dropped = Array.from(e.dataTransfer.files || []);
    if (dropped.length > 0) {
      onFilesSelected(dropped);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length > 0) {
      onFilesSelected(selected);
    }
    // Reset input value so re-selecting the same file works cleanly
    e.target.value = '';
  };

  const openPicker = () => {
    if (!disabled) {
      inputRef.current?.click();
    }
  };

  if (compact) {
    return (
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed px-5 py-4 transition-colors flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
          isDragging
            ? 'border-blue-600 bg-blue-50/70'
            : 'border-slate-300 bg-white hover:border-slate-400'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          multiple
          onChange={handleFileChange}
          className="hidden"
          aria-label="Thêm tệp PDF"
        />
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <FolderPlus className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              Kéo thả thêm tệp PDF để chuyển đổi hàng loạt
            </p>
            <p className="text-xs text-slate-500">
              Hỗ trợ nhiều tệp cùng lúc · Xử lý cục bộ ngay trên trình duyệt
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={openPicker}
          className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50"
        >
          Thêm tệp PDF
        </button>
      </div>
    );
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`rounded-xl border-2 border-dashed px-6 py-12 sm:py-16 text-center transition-colors ${
        isDragging
          ? 'border-blue-600 bg-blue-50/60'
          : 'border-slate-300 bg-white hover:border-blue-400'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        onChange={handleFileChange}
        className="hidden"
        aria-label="Chọn nhiều tệp PDF để chuyển đổi sang Word"
      />

      <div className="mx-auto w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
        <FileUp className="w-6 h-6" />
      </div>

      <h2 className="mt-5 font-display text-xl sm:text-2xl font-bold text-slate-900 tracking-tight text-balance">
        Kéo thả nhiều tệp PDF vào đây để chuyển sang Word
      </h2>
      <p className="mt-2 text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
        Tệp của bạn được phân tích và đóng gói sang định dạng{' '}
        <span className="font-mono text-slate-800">.docx</span> trực tiếp trên
        trình duyệt, giữ nguyên font chữ tiếng Việt, cấu trúc bảng biểu và bảo
        mật tuyệt đối.
      </p>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          disabled={disabled}
          onClick={openPicker}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50"
        >
          <FileUp className="w-4 h-4 shrink-0" />
          Chọn tệp PDF từ máy tính
        </button>

        <button
          type="button"
          disabled={disabled || isLoadingSamples}
          onClick={onLoadSamples}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50"
        >
          {isLoadingSamples ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <FileText className="w-4 h-4 shrink-0 text-slate-500" />
          )}
          Dùng 2 tệp PDF tiếng Việt mẫu
        </button>
      </div>

      <p className="mt-5 text-xs text-slate-500">
        Định dạng đầu vào: PDF (nhiều trang, bảng biểu hoặc bản scan) · Đầu ra:
        Microsoft Word (.docx) hoặc gói nén ZIP an toàn
      </p>
    </div>
  );
};

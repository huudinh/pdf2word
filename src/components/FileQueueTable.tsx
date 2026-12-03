import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileWarning,
  Files,
  Loader2,
  Play,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { FileQueueItem, QueueStatus } from '../types/converter';
import { formatDuration, formatFileSize } from '../lib/vietnameseFontUtils';

interface FileQueueTableProps {
  items: FileQueueItem[];
  isConverting: boolean;
  zipProgress: number | null;
  sequentialStatus: string | null;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: (checked: boolean) => void;
  onConvertAll: () => void;
  onConvertSingle: (id: string) => void;
  onPreview: (id: string) => void;
  onDownloadSingle: (id: string) => void;
  onDownloadZip: () => void;
  onDownloadSequential: () => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
}

type StatusFilter = 'all' | QueueStatus;

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'queued', label: 'Sẵn sàng' },
  { value: 'completed', label: 'Hoàn tất' },
  { value: 'error', label: 'Lỗi' },
];

export const FileQueueTable: React.FC<FileQueueTableProps> = ({
  items,
  isConverting,
  zipProgress,
  sequentialStatus,
  onToggleSelect,
  onToggleSelectAll,
  onConvertAll,
  onConvertSingle,
  onPreview,
  onDownloadSingle,
  onDownloadZip,
  onDownloadSequential,
  onRemoveItem,
  onClearAll,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (q && !item.originalName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, searchQuery, statusFilter]);

  const counts = useMemo(() => {
    let queued = 0;
    let completed = 0;
    let error = 0;
    let selectedCompleted = 0;
    let selectedQueued = 0;

    for (const item of items) {
      if (item.status === 'queued') {
        queued++;
        if (item.selected) selectedQueued++;
      } else if (item.status === 'completed') {
        completed++;
        if (item.selected) selectedCompleted++;
      } else if (item.status === 'error') {
        error++;
      }
    }

    return {
      total: items.length,
      queued,
      completed,
      error,
      selectedCount: items.filter((i) => i.selected).length,
      selectedCompleted,
      selectedQueued,
    };
  }, [items]);

  const allSelected =
    items.length > 0 && counts.selectedCount === items.length;
  const targetZipCount =
    counts.selectedCompleted > 0 ? counts.selectedCompleted : counts.completed;
  const targetConvertCount =
    counts.selectedQueued > 0 ? counts.selectedQueued : counts.queued;

  return (
    <section
      aria-label="Danh sách tệp chuyển đổi"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Top Batch Action Bar */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] sm:w-56 sm:flex-none">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên tệp..."
              aria-label="Tìm theo tên tệp"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div
            className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg"
            role="tablist"
            aria-label="Lọc trạng thái tệp"
          >
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.value;
              const tabCount =
                tab.value === 'all'
                  ? counts.total
                  : tab.value === 'queued'
                  ? counts.queued
                  : tab.value === 'completed'
                  ? counts.completed
                  : counts.error;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.value)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label} ({tabCount})
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {counts.queued > 0 && (
            <button
              type="button"
              disabled={isConverting}
              onClick={onConvertAll}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50"
            >
              {isConverting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Play className="w-3.5 h-3.5 shrink-0" />
              )}
              {isConverting
                ? 'Đang chuyển đổi...'
                : `Chuyển đổi (${targetConvertCount} tệp)`}
            </button>
          )}

          {counts.completed > 0 && (
            <>
              <button
                type="button"
                disabled={isConverting || zipProgress !== null}
                onClick={onDownloadZip}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50 ${
                  counts.queued === 0
                    ? 'bg-blue-700 hover:bg-blue-800 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                {zipProgress !== null ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <Archive className="w-3.5 h-3.5 shrink-0" />
                )}
                {zipProgress !== null
                  ? `Đang nén ZIP (${zipProgress}%)`
                  : `Tải gói ZIP an toàn (${targetZipCount})`}
              </button>

              {targetZipCount > 1 && (
                <button
                  type="button"
                  disabled={isConverting || sequentialStatus !== null}
                  onClick={onDownloadSequential}
                  title="Tải tuần tự từng tệp .docx với khoảng trễ an toàn để trình duyệt không chặn"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Files className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                  {sequentialStatus || 'Tải từng tệp'}
                </button>
              )}
            </>
          )}

          <button
            type="button"
            disabled={isConverting}
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            Xóa tất cả
          </button>
        </div>
      </div>

      {/* Data Grid Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
              <th className="py-3 pl-5 pr-2 w-10">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={(e) => onToggleSelectAll(e.target.checked)}
                  aria-label="Chọn tất cả tệp"
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
              </th>
              <th className="py-3 px-3">Tệp PDF & Thông tin định dạng</th>
              <th className="py-3 px-3 w-48">Trạng thái</th>
              <th className="py-3 px-3 w-36 text-right">Đầu ra (.docx)</th>
              <th className="py-3 pl-3 pr-5 w-44 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filteredItems.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="py-10 px-5 text-center text-sm text-slate-500"
                >
                  Không tìm thấy tệp nào khớp với bộ lọc hiện tại.
                </td>
              </tr>
            ) : (
              filteredItems.map((item) => {
                const fonts = item.result?.stats.detectedFonts || [];
                const fontSummary =
                  fonts.length > 0
                    ? fonts.slice(0, 2).join(', ') +
                      (fonts.length > 2 ? ` +${fonts.length - 2}` : '')
                    : null;

                return (
                  <tr
                    key={item.id}
                    className={`transition-colors ${
                      item.selected
                        ? 'bg-blue-50/30 hover:bg-blue-50/50'
                        : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-3.5 pl-5 pr-2 align-middle">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={() => onToggleSelect(item.id)}
                        aria-label={`Chọn tệp ${item.originalName}`}
                        className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                      />
                    </td>

                    <td className="py-3.5 px-3 align-middle max-w-[340px]">
                      <div className="font-medium text-sm text-slate-900 truncate">
                        {item.originalName}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                        <span className="font-mono tabular-nums">
                          {formatFileSize(item.sizeBytes)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {item.pageCount !== null
                            ? `${item.pageCount} trang`
                            : 'Đang đọc trang...'}
                        </span>
                        {fontSummary && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[180px]">
                              Font: {fontSummary}
                            </span>
                          </>
                        )}
                        {item.result && item.result.stats.tableCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {item.result.stats.tableCount} bảng
                            </span>
                          </>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-3 align-middle">
                      {item.status === 'queued' && (
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>Sẵn sàng</span>
                        </div>
                      )}

                      {item.status === 'converting' && (
                        <div className="w-full max-w-[176px]">
                          <div className="flex items-center justify-between gap-2 text-xs font-medium text-blue-700">
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                              <span className="truncate">
                                {item.statusDetail || 'Đang xử lý...'}
                              </span>
                            </span>
                            <span className="font-mono tabular-nums shrink-0">
                              {item.progress}%
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-blue-700 transition-all duration-150"
                              style={{ width: `${item.progress}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {item.status === 'completed' && (
                        <div>
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Hoàn tất</span>
                          </div>
                          {item.result && (
                            <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                              {formatDuration(item.result.stats.durationMs)}
                            </div>
                          )}
                        </div>
                      )}

                      {item.status === 'error' && (
                        <div>
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                            <FileWarning className="w-3.5 h-3.5 shrink-0" />
                            <span>Lỗi chuyển đổi</span>
                          </div>
                          {item.errorMessage && (
                            <p className="mt-0.5 text-[11px] text-red-600 line-clamp-1">
                              {item.errorMessage}
                            </p>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 align-middle text-right">
                      {item.result ? (
                        <div>
                          <div className="font-mono text-xs font-medium text-slate-900 tabular-nums">
                            {formatFileSize(item.result.stats.outputSizeBytes)}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                            {item.result.stats.wordCount > 0
                              ? `${item.result.stats.wordCount.toLocaleString('vi-VN')} từ`
                              : 'Bố cục trang'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 font-mono">
                          —
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 pl-3 pr-5 align-middle text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        {item.status === 'completed' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onPreview(item.id)}
                              title="Xem trước PDF và Word"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5 shrink-0" />
                              Xem
                            </button>
                            <button
                              type="button"
                              onClick={() => onDownloadSingle(item.id)}
                              title="Tải tệp Word (.docx)"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors whitespace-nowrap"
                            >
                              <Download className="w-3.5 h-3.5 shrink-0" />
                              Tải
                            </button>
                          </>
                        )}

                        {(item.status === 'queued' ||
                          item.status === 'error') && (
                          <button
                            type="button"
                            disabled={isConverting}
                            onClick={() => onConvertSingle(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors whitespace-nowrap disabled:opacity-50"
                          >
                            {item.status === 'error' ? (
                              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Play className="w-3.5 h-3.5 shrink-0" />
                            )}
                            {item.status === 'error' ? 'Thử lại' : 'Chuyển'}
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={item.status === 'converting'}
                          onClick={() => onRemoveItem(item.id)}
                          aria-label={`Xóa tệp ${item.originalName}`}
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Summary Footer Bar */}
      <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <span>
            Đã chọn <strong className="text-slate-900">{counts.selectedCount}</strong> /{' '}
            {counts.total} tệp
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Hoàn tất <strong className="text-emerald-700">{counts.completed}</strong>
          </span>
          {counts.queued > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>Chờ xử lý {counts.queued}</span>
            </>
          )}
        </div>
        <div className="text-slate-500">
          Gói ZIP tự động chống ghi đè tên tệp và kèm mã kiểm tra SHA-256
        </div>
      </div>
    </section>
  );
};

import React from 'react';
import { RotateCcw } from 'lucide-react';
import {
  ConversionMode,
  ConversionOptions,
  FontOverride,
} from '../types/converter';

interface ConversionSidebarProps {
  options: ConversionOptions;
  onChange: (next: ConversionOptions) => void;
  hasCompletedFiles: boolean;
  isConverting: boolean;
  onReconvertAll: () => void;
}

const MODE_ITEMS: {
  value: ConversionMode;
  label: string;
  description: string;
}[] = [
  {
    value: 'smart',
    label: 'Giữ định dạng & chỉnh sửa',
    description:
      'Bảo toàn font chữ, cỡ chữ, màu sắc, tiêu đề, bảng biểu và hình ảnh để chỉnh sửa tự do trong Word.',
  },
  {
    value: 'exact',
    label: 'Bố cục trang chính xác',
    description:
      'Giữ nguyên 100% bố cục đồ họa từng trang (phù hợp PDF scan, bản vẽ hoặc thiết kế phức tạp).',
  },
  {
    value: 'clean',
    label: 'Văn bản chuẩn hành chính',
    description:
      'Tái cấu trúc đoạn văn mạch lạc, căn đều hai bên, tối ưu cho công văn và hợp đồng tiếng Việt.',
  },
];

const FONT_OPTIONS: { value: FontOverride; label: string }[] = [
  { value: 'original', label: 'Giữ nguyên font gốc từ PDF' },
  { value: 'Times New Roman', label: 'Times New Roman (Chuẩn NĐ 30)' },
  { value: 'Arial', label: 'Arial (Không chân)' },
  { value: 'Calibri', label: 'Calibri (Mặc định Office)' },
  { value: 'Cambria', label: 'Cambria (Có chân)' },
  { value: 'Be Vietnam Pro', label: 'Be Vietnam Pro (Hiện đại)' },
];

export const ConversionSidebar: React.FC<ConversionSidebarProps> = ({
  options,
  onChange,
  hasCompletedFiles,
  isConverting,
  onReconvertAll,
}) => {
  const update = <K extends keyof ConversionOptions>(
    key: K,
    value: ConversionOptions[K]
  ) => {
    onChange({ ...options, [key]: value });
  };

  return (
    <aside
      id="tuy-chon"
      aria-label="Cấu hình chuyển đổi"
      className="w-full lg:w-[296px] shrink-0 bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-6 h-fit"
    >
      <div>
        <h2 className="font-display text-sm font-bold text-slate-900">
          Chế độ chuyển đổi
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Áp dụng cho tất cả tệp PDF trong danh sách.
        </p>

        <div className="mt-3 flex flex-col gap-2" role="radiogroup" aria-label="Chế độ chuyển đổi">
          {MODE_ITEMS.map((item) => {
            const active = options.mode === item.value;
            return (
              <button
                key={item.value}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={isConverting}
                onClick={() => update('mode', item.value)}
                className={`text-left p-3 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 ${
                  active
                    ? 'border-blue-600 bg-blue-50/60'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      active ? 'text-blue-800' : 'text-slate-900'
                    }`}
                  >
                    {item.label}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                      active ? 'border-blue-700' : 'border-slate-300'
                    }`}
                  >
                    {active && (
                      <span className="w-2 h-2 rounded-full bg-blue-700" />
                    )}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-600 mt-1">
                  {item.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <hr className="border-slate-200" />

      <div>
        <label
          htmlFor="font-override-select"
          className="block font-display text-sm font-bold text-slate-900"
        >
          Font chữ tiếng Việt
        </label>
        <p className="text-xs text-slate-500 mt-1">
          Tự động ánh xạ font nhúng trong PDF sang font Unicode chuẩn của Word.
        </p>
        <select
          id="font-override-select"
          value={options.fontOverride}
          disabled={isConverting || options.mode === 'exact'}
          onChange={(e) =>
            update('fontOverride', e.target.value as FontOverride)
          }
          className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-100 disabled:text-slate-500"
        >
          {FONT_OPTIONS.map((font) => (
            <option key={font.value} value={font.value}>
              {font.label}
            </option>
          ))}
        </select>
      </div>

      <hr className="border-slate-200" />

      <div>
        <h2 className="font-display text-sm font-bold text-slate-900">
          Bảo toàn cấu trúc & Tiếng Việt
        </h2>
        <div className="mt-3 flex flex-col gap-3">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={options.normalizeVietnamese}
              disabled={isConverting || options.mode === 'exact'}
              onChange={(e) => update('normalizeVietnamese', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span className="text-xs text-slate-700 leading-snug">
              <strong className="font-medium text-slate-900 block">
                Chuẩn hóa dấu tiếng Việt (Unicode NFC)
              </strong>
              Sửa lỗi tách dấu thanh khi trích xuất từ PDF macOS hoặc LaTeX.
            </span>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={options.preserveTables}
              disabled={isConverting || options.mode === 'exact'}
              onChange={(e) => update('preserveTables', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span className="text-xs text-slate-700 leading-snug">
              <strong className="font-medium text-slate-900 block">
                Nhận diện bảng biểu & cột
              </strong>
              Tái tạo bảng Word gốc thay vì tách rời từng dòng văn bản.
            </span>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={options.extractImages}
              disabled={isConverting || options.mode !== 'smart'}
              onChange={(e) => update('extractImages', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span className="text-xs text-slate-700 leading-snug">
              <strong className="font-medium text-slate-900 block">
                Trích xuất hình ảnh nhúng
              </strong>
              Giữ lại biểu đồ và hình ảnh raster từ tài liệu gốc.
            </span>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={options.preservePageBreaks}
              disabled={isConverting}
              onChange={(e) => update('preservePageBreaks', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span className="text-xs text-slate-700 leading-snug">
              <strong className="font-medium text-slate-900 block">
                Giữ nguyên ngắt trang & khổ giấy
              </strong>
              Bảo toàn khổ giấy A4/Letter và hướng ngang/dọc theo từng trang.
            </span>
          </label>
        </div>
      </div>

      <hr className="border-slate-200" />

      <div>
        <h2 className="font-display text-sm font-bold text-slate-900">
          An toàn khi tải hàng loạt
        </h2>
        <div className="mt-3 flex flex-col gap-3">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={options.sanitizeFilenames}
              disabled={isConverting}
              onChange={(e) => update('sanitizeFilenames', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span className="text-xs text-slate-700 leading-snug">
              <strong className="font-medium text-slate-900 block">
                Làm sạch tên tệp & chống trùng
              </strong>
              Loại bỏ ký tự hệ thống nguy hiểm và tự đánh số tệp trùng tên.
            </span>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={options.includeChecksumsInZip}
              disabled={isConverting}
              onChange={(e) =>
                update('includeChecksumsInZip', e.target.checked)
              }
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span className="text-xs text-slate-700 leading-snug">
              <strong className="font-medium text-slate-900 block">
                Kèm mã kiểm tra SHA-256 trong ZIP
              </strong>
              Đính kèm danh sách hàm băm để xác minh tính toàn vẹn tệp Word.
            </span>
          </label>
        </div>
      </div>

      {hasCompletedFiles && (
        <button
          type="button"
          disabled={isConverting}
          onClick={onReconvertAll}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 transition-colors whitespace-nowrap disabled:opacity-50"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          Chuyển đổi lại theo cấu hình này
        </button>
      )}
    </aside>
  );
};

import React from 'react';
import { FileUp } from 'lucide-react';

interface HeaderProps {
  isConverting: boolean;
  onPickFiles: () => void;
  onOpenPreview: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}

export const Header: React.FC<HeaderProps> = ({
  isConverting,
  onPickFiles,
  onOpenPreview,
}) => {
  return (
    <header className="border-b border-slate-200 bg-white/90 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Brand & Logo */}
        <a href="#chuyen-doi" className="flex items-center space-x-3 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-center p-1.5 overflow-hidden">
            {/* Logo để sẵn trong app để vẫn hiện khi offline */}
            <img
              src={`${import.meta.env.BASE_URL}logo-hci.png`}
              alt="HCI Logo"
              width={96}
              height={96}
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-display text-lg font-bold tracking-tight text-slate-900">
                VietDocx
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/60">
                HCI Group
              </span>
            </div>
            <p className="text-xs text-slate-500 hidden sm:block">
              Chuyển đổi PDF sang Word (.docx) chuẩn tiếng Việt
            </p>
          </div>
        </a>

        {/* Navigation Links */}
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
            onClick={onOpenPreview}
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

        {/* Right Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            disabled={isConverting}
            onClick={onPickFiles}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50 cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5 shrink-0" />
            <span>Chọn tệp PDF</span>
          </button>
        </div>
      </div>
    </header>
  );
};

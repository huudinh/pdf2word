import React, { useEffect, useState } from 'react';
import { Download, X, Share, Plus, RefreshCw, Smartphone } from 'lucide-react';
import {
  BeforeInstallPromptEvent,
  isIOS,
  isStandalone,
  applyUpdate,
} from '../pwa';

const DISMISS_KEY = 'pwa-install-dismissed-at';
const DISMISS_DAYS = 7;

interface InstallPromptProps {
  /** Service worker đã tải xong bản mới và đang chờ áp dụng */
  updateReady: boolean;
}

export const InstallPrompt: React.FC<InstallPromptProps> = ({ updateReady }) => {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;

    try {
      const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
      if (at && Date.now() - at < DISMISS_DAYS * 86400_000) return;
    } catch {
      // localStorage bị chặn
    }

    setDismissed(false);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    setShowIOSGuide(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // bỏ qua
    }
  };

  const handleInstall = async () => {
    if (deferred) {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      setDeferred(null);
      if (outcome === 'dismissed') handleDismiss();
      return;
    }
    if (isIOS()) setShowIOSGuide(true);
  };

  if (updateReady) {
    return (
      <>
        <div className="h-24" aria-hidden="true" />
        <div className="fixed inset-x-0 bottom-0 z-50 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none">
          <div className="mx-auto max-w-md pointer-events-auto bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 p-3.5 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center shrink-0 border border-blue-500/30">
              <RefreshCw className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">Đã có phiên bản mới</p>
              <p className="text-xs text-slate-400">Tải lại để dùng bản mới nhất</p>
            </div>
            <button
              type="button"
              id="btn-apply-update"
              onClick={() => applyUpdate()}
              className="shrink-0 px-3.5 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-500 transition-colors cursor-pointer"
            >
              Tải lại
            </button>
          </div>
        </div>
      </>
    );
  }

  const canOfferInstall = !!deferred || isIOS();
  if (dismissed || installed || !canOfferInstall) return null;

  return (
    <>
      <div className="h-24" aria-hidden="true" />

      <div className="fixed inset-x-0 bottom-0 z-40 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none">
        <div className="mx-auto max-w-md pointer-events-auto bg-white rounded-2xl shadow-2xl border border-slate-200 p-3.5 flex items-center space-x-3">
          <img
            src={`${import.meta.env.BASE_URL}icons/icon-192.png`}
            alt=""
            className="w-11 h-11 rounded-xl shrink-0 shadow-sm"
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-slate-900">Cài về máy dùng như app</p>
            <p className="text-xs text-slate-600 leading-snug">
              Mở nhanh từ màn hình chính, chuyển đổi PDF kể cả khi mất mạng
            </p>
          </div>
          <button
            type="button"
            id="btn-install-pwa"
            onClick={handleInstall}
            className="shrink-0 inline-flex items-center space-x-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white transition-all shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Cài đặt</span>
          </button>
          <button
            type="button"
            id="btn-dismiss-install"
            onClick={handleDismiss}
            aria-label="Đóng lời mời cài đặt"
            className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center space-x-2.5 mb-4">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                <Smartphone className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Thêm vào màn hình chính
              </h3>
            </div>

            <ol className="space-y-3 text-sm text-slate-700">
              <li className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">1</span>
                <span className="flex-1">
                  Nhấn nút <strong>Chia sẻ</strong>
                  <Share className="w-4 h-4 inline-block mx-1 text-blue-600 align-text-bottom" />
                  ở thanh dưới cùng của Safari
                </span>
              </li>
              <li className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">2</span>
                <span className="flex-1">
                  Kéo xuống chọn <strong>Thêm vào MH chính</strong>
                  <Plus className="w-4 h-4 inline-block mx-1 text-slate-600 align-text-bottom" />
                </span>
              </li>
              <li className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">3</span>
                <span className="flex-1">
                  Nhấn <strong>Thêm</strong> ở góc trên bên phải
                </span>
              </li>
            </ol>

            <p className="mt-4 text-xs text-slate-500 leading-relaxed">
              * Chỉ làm được trong <strong>Safari</strong>. Chrome hay Firefox trên iPhone
              đều không thêm được vào màn hình chính.
            </p>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </>
  );
};

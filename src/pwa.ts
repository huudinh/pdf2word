/**
 * Đăng ký Service Worker + tiện ích cho phần "cài app" (PWA).
 *
 * Đường dẫn sw.js lấy theo import.meta.env.BASE_URL nên tự khớp thư mục deploy
 * (vd /app/tools/pdf2word/). Phạm vi (scope) của SW cũng chính là thư mục đó.
 */

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function isIOS(): boolean {
  const ua = window.navigator.userAgent;
  const iOSDevice = /iPad|iPhone|iPod/.test(ua);
  const iPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return iOSDevice || iPadOS;
}

export function registerServiceWorker(onUpdateReady?: () => void): void {
  if (!('serviceWorker' in navigator)) return;

  const secure = window.isSecureContext;
  if (!secure) return;

  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL;

    navigator.serviceWorker
      .register(`${base}sw.js`, { scope: base })
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) {
          onUpdateReady?.();
        }

        reg.addEventListener('updatefound', () => {
          const sw = reg.installing;
          if (!sw) return;
          sw.addEventListener('statechange', () => {
            if (sw.state === 'installed' && navigator.serviceWorker.controller) {
              onUpdateReady?.();
            }
          });
        });
      })
      .catch((err) => {
        console.warn('Không đăng ký được Service Worker:', err);
      });

    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });
  });
}

export async function applyUpdate(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.getRegistration();
  if (reg?.waiting) {
    reg.waiting.postMessage('SKIP_WAITING');
  } else {
    window.location.reload();
  }
}

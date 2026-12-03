/**
 * Service Worker — cho phép cài app ra màn hình chính và mở được khi mất mạng.
 *
 * Mọi đường dẫn ở đây đều TƯƠNG ĐỐI so với vị trí file sw.js, nên tự khớp với
 * thư mục deploy (vd /app/tools/pdf2word/) mà không phải sửa gì.
 *
 * App xử lý PDF -> Word hoàn toàn cục bộ trên trình duyệt nên dùng được
 * ngay cả khi ngoại tuyến (kể cả font mẫu tiếng Việt).
 *
 * ĐỔI SỐ PHIÊN BẢN dưới đây mỗi lần muốn ép làm mới toàn bộ cache.
 */
const VERSION = 'v2';
const CACHE = `vietdocx-${VERSION}`;

// Những file cần có sẵn để mở và dùng app khi mất mạng
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './logo-hci.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './fonts/DejaVuSans.ttf',
  './fonts/DejaVuSans-Bold.ttf',
  './fonts/DejaVuSerif.ttf',
  './fonts/DejaVuSerif-Bold.ttf',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        PRECACHE.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((n) => n.startsWith('vietdocx-') && n !== CACHE)
          .map((n) => caches.delete(n))
      );
      await self.clients.claim();
    })()
  );
});

// Cho phép trang bấm "Tải lại" để áp bản mới ngay, không phải đóng hết tab
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Điều hướng trang: ưu tiên mạng để luôn lấy được bản mới nhất
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          return (
            (await cache.match('./index.html')) ||
            (await cache.match('./')) ||
            new Response('Chưa có bản offline. Hãy mở app một lần khi có mạng.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  // Tài nguyên còn lại: ưu tiên cache, chưa có thì tải và lưu lại
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});

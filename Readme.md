<div align="center">

<img width="88" alt="HCI Group Logo" src="public/logo-hci.png" />

# 📄 VietDocx — Chuyển Đổi PDF Sang Word (.docx)

**Chọn hoặc kéo-thả PDF → Tùy chỉnh chế độ & font tiếng Việt → Xem trước đối chiếu → Tải `.docx` hoặc gói `.zip` an toàn**
Xử lý 100% trên trình duyệt · Tiếng Việt chuẩn Unicode NFC · Bảng biểu & Hình ảnh · Cài được như app (PWA) & Dùng ngoại tuyến

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-CSS_4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![PDF.js](https://img.shields.io/badge/PDF.js-6.5-EC1C24?logo=adobeacrobatreader&logoColor=white)](https://mozilla.github.io/pdf.js/)
[![PWA](https://img.shields.io/badge/PWA-C%C3%A0i_%C4%91%C6%B0%E1%BB%A3c_&_Ch%E1%BA%A1y_Offline-5A0FC8?logo=pwa&logoColor=white)](#-cài-đặt-như-ứng-dụng-pwa)

</div>

---

## 📖 Giới Thiệu

**VietDocx** là công cụ chuyển đổi tài liệu **PDF sang Word (`.docx`)** của **HCI Group**, tối ưu riêng cho văn bản tiếng Việt.

Toàn bộ quá trình đọc cấu trúc PDF, trích xuất chữ/bảng biểu/hình ảnh và dựng file `.docx` đều **chạy hoàn toàn cục bộ trên trình duyệt** bằng `pdfjs-dist` và `docx` — **không upload tài liệu lên bất kỳ máy chủ nào**, đảm bảo an toàn cho hợp đồng, báo cáo tài chính và hồ sơ nội bộ.

### Luồng Vận Hành Chính

```
Chọn / Kéo-thả nhiều tệp PDF (hoặc nạp 2 tệp PDF tiếng Việt mẫu)
        ↓
Chọn chế độ: Giữ định dạng · Bố cục chính xác · Chuẩn hành chính
Chọn font đầu ra & tùy chọn chuẩn hóa tiếng Việt (Unicode NFC)
        ↓
Xử lý cục bộ trên trình duyệt (pdfjs-dist → phân tích khối → docx)
        ↓
Xem trước đối chiếu từng trang · Kiểm tra thống kê (từ, bảng, ảnh, SHA-256)
        ↓
Tải từng tệp .docx · Tải tuần tự · Hoặc nén ZIP kèm bảng kiểm tra SHA-256
```

---

## ✨ Tính Năng Chính

### 1. Ba Chế Độ Chuyển Đổi Linh Hoạt
| Chế độ | Khi nào dùng |
|---|---|
| **Giữ định dạng & chỉnh sửa** (`smart`) | Mặc định — bảo toàn font chữ, cỡ chữ, màu sắc, tiêu đề, bảng biểu và hình ảnh để chỉnh sửa tự do trong Word |
| **Bố cục trang chính xác** (`exact`) | Giữ nguyên bố cục đồ họa từng trang (phù hợp PDF scan, bản vẽ hoặc tài liệu dàn trang phức tạp) |
| **Văn bản chuẩn hành chính** (`clean`) | Tái cấu trúc đoạn văn mạch lạc, căn đều hai bên, tối ưu cho công văn và hợp đồng tiếng Việt |

### 2. Tối Ưu Tiếng Việt & Font Chữ
- **Chuẩn hóa Unicode NFC**: Tự động gom dấu tổ hợp (NFD) về dạng dựng sẵn (NFC) để không bị lỗi nhảy dấu, mất dấu khi mở trên Microsoft Word hoặc Google Docs.
- **Tùy chọn ánh xạ Font**: Giữ nguyên font gốc từ PDF hoặc chuyển nhanh sang **Times New Roman (Chuẩn NĐ 30)**, **Arial**, **Calibri**, **Cambria**, **Be Vietnam Pro**.
- **Nhận diện cấu trúc thông minh**: Tự phát hiện tiêu đề (Heading 1–3), danh sách gạch đầu dòng, bảng biểu theo cột, hình ảnh nhúng và ngắt trang.

### 3. Xử Lý Hàng Loạt & Tải Xuống An Toàn
- Hỗ trợ hàng đợi nhiều tệp PDF cùng lúc (giới hạn an toàn 80 MB/tệp), có thanh tiến trình chi tiết cho từng tệp.
- **Xem trước trực quan**: Mở cửa sổ đối chiếu nội dung đã trích xuất kèm thống kê số trang, số từ, số bảng, số ảnh, font phát hiện và mã băm **SHA-256**.
- **Tải xuống đa dạng**:
  - Tải từng tệp `.docx`.
  - **Tải tuần tự** nhiều tệp tránh bị trình duyệt chặn pop-up.
  - **Đóng gói `.zip`** toàn bộ tệp đã chọn, tùy chọn đính kèm file kiểm tra toàn vẹn **SHA-256**.
- **Tạo PDF mẫu 1-click**: Tích hợp sẵn nút tạo 2 tệp PDF tiếng Việt đa font (có bảng biểu, chữ màu, tiêu đề) để kiểm thử ngay.

### 4. Cài Đặt Như Ứng Dụng (PWA) & Dùng Ngoại Tuyến
- Hỗ trợ cài đặt ra màn hình chính trên máy tính (Chrome/Edge) và điện thoại (Android/iOS).
- **Service Worker** precache sẵn giao diện, icon và bộ font mẫu `DejaVu`, giúp app hoạt động bình thường ngay cả khi **mất kết nối mạng**.
- Tự động thông báo **"Đã có phiên bản mới / Tải lại"** khi có bản cập nhật.

---

## 📁 Cấu Trúc Dự Án

```
pdf2word/
├── public/
│   ├── .htaccess                 # Cấu hình MIME PWA & quy tắc cache cho cPanel/Apache
│   ├── manifest.webmanifest      # Khai báo PWA (tên, icon, theme, standalone)
│   ├── sw.js                     # Service Worker hỗ trợ offline & cập nhật bản mới
│   ├── logo-hci.png              # Logo HCI Group
│   ├── icons/                    # Bộ icon PWA (32, 192, 512, maskable, apple-touch)
│   └── fonts/                    # Bộ font DejaVu (Sans/Serif) tạo PDF tiếng Việt mẫu
├── src/
│   ├── components/
│   │   ├── Header.tsx            # Thanh điều hướng thương hiệu HCI Group
│   │   ├── ConversionSidebar.tsx # Cột cấu hình chế độ, font và tùy chọn nâng cao
│   │   ├── UploadDropzone.tsx    # Vùng kéo-thả PDF & nút nạp PDF mẫu
│   │   ├── FileQueueTable.tsx    # Bảng hàng đợi, tiến trình & nút tải lẻ/ZIP/tuần tự
│   │   ├── DocumentPreviewModal.tsx # Cửa sổ xem trước nội dung & thống kê SHA-256
│   │   ├── GuideSection.tsx      # Hướng dẫn sử dụng & cơ chế xử lý
│   │   └── InstallPrompt.tsx     # Thanh mời cài app PWA & thông báo có bản mới
│   ├── lib/
│   │   ├── pdfToDocxEngine.ts    # Lõi đọc PDF (pdfjs-dist) & dựng file Word (docx)
│   │   ├── vietnameseFontUtils.ts# Chuẩn hóa Unicode NFC, ánh xạ font, chuẩn hóa tên file
│   │   ├── sampleVietnamesePdf.ts# Tạo 2 tệp PDF tiếng Việt mẫu bằng pdf-lib
│   │   └── safeDownloader.ts     # Tải blob an toàn, tải tuần tự & nén ZIP (JSZip)
│   ├── types/
│   │   └── converter.ts          # Định nghĩa kiểu dữ liệu hàng đợi, trang, khối, thống kê
│   ├── pwa.ts                    # Đăng ký Service Worker & kiểm tra môi trường iOS/standalone
│   ├── App.tsx                   # Giao diện chính & điều phối hàng đợi chuyển đổi
│   ├── main.tsx                  # Điểm khởi chạy React & đăng ký PWA
│   └── index.css                 # Tailwind CSS 4 & font chữ tiếng Việt
├── index.html                    # Meta SEO, PWA & iOS Safari
├── package.json
├── tsconfig.json
└── vite.config.ts                # Cấu hình Vite & DEPLOY_BASE
```

---

## 🚀 Cài Đặt & Chạy Phát Triển

### Yêu cầu
- **Node.js** `>= 18` (khuyên dùng v20/v22) và `npm`.

### Chạy môi trường Dev
```bash
cd pdf2word
npm install
npm run dev
```
Mở trình duyệt tại `http://localhost:3000`.

### Các lệnh hữu ích
```bash
npm run dev      # Chạy Vite dev server (cổng 3000)
npm run lint     # Kiểm tra kiểu TypeScript (tsc --noEmit)
npm run build    # Build bản production vào thư mục dist/ theo DEPLOY_BASE
npm run preview  # Xem thử bản build cục bộ
```

---

## 📦 Deploy Lên Hosting cPanel

App xử lý hoàn toàn phía trình duyệt (không cần Node.js hay PHP backend trên server).

1. Kiểm tra đường dẫn thư mục con trong `vite.config.ts`:
   ```ts
   const DEPLOY_BASE = '/app/tools/pdf2word/';
   ```
   *(Nếu đổi thư mục deploy, sửa đồng thời `DEPLOY_BASE` trong `vite.config.ts` và `Service-Worker-Allowed` trong `public/.htaccess`, sau đó chạy lại `npm run build`.)*
2. Chạy `npm run build` để tạo thư mục `dist/`.
3. Upload **toàn bộ nội dung bên trong `dist/`** lên thư mục `public_html/app/tools/pdf2word/` trên hosting:
   ```
   public_html/app/tools/pdf2word/
   ├── .htaccess
   ├── index.html
   ├── manifest.webmanifest
   ├── sw.js
   ├── logo-hci.png
   ├── assets/
   ├── fonts/
   └── icons/
   ```

> **Lưu ý khi deploy:**
> - Bật *Show Hidden Files* trong File Manager của cPanel để chắc chắn file `.htaccess` được upload.
> - **Không truyền `--base` ngoài dòng lệnh** khi build trên Git Bash Windows (tránh bị tự động chuyển thành đường dẫn `C:/Program Files/Git/...`).
> - Để ép trình duyệt người dùng làm mới cache khi phát hành bản mới, tăng biến `VERSION` trong `public/sw.js`.

---

## 📱 Cài Đặt Như Ứng Dụng (PWA)

| Thiết bị | Cách cài |
|---|---|
| **Android** (Chrome / Edge / Samsung Internet) | Mở trang → bấm **Cài đặt** trên thanh mời phía dưới (hoặc menu `⋮` → *Thêm vào màn hình chính*) |
| **iPhone / iPad** | Mở bằng **Safari** → bấm **Chia sẻ** → chọn **Thêm vào MH chính** → **Thêm** |
| **Máy tính** (Chrome / Edge) | Bấm biểu tượng cài đặt ở cuối thanh địa chỉ hoặc bấm **Cài đặt** trên thanh mời |

---

## 🛠️ Xử Lý Sự Cố Nhanh

| Tình huống | Cách xử lý |
|---|---|
| **Trang trắng sau khi deploy** | Kiểm tra `DEPLOY_BASE` trong `vite.config.ts` có khớp với thư mục thực tế trên hosting hay không, rồi build lại (`npm run build`). |
| **Nút nạp PDF mẫu báo lỗi tải font** | Kiểm tra thư mục `dist/fonts/` đã được upload đầy đủ 4 file `DejaVu*.ttf` lên hosting chưa. |
| **File PDF scan toàn ảnh không chọn được chữ** | Chuyển sang chế độ **Bố cục trang chính xác** (`exact`) để xuất từng trang dưới dạng ảnh độ nét cao vào Word. |
| **Cập nhật code nhưng trình duyệt vẫn giữ bản cũ** | Kiểm tra `.htaccess` đã chặn cache cho `sw.js` và `index.html` chưa; hoặc tăng `VERSION` trong `public/sw.js` rồi build lại. |

---

<div align="center">

**Phát triển cho HCI Group**

*VietDocx — Chuyển đổi PDF sang Word (.docx) chuẩn tiếng Việt · Powered by React + Vite + PDF.js + docx*

</div>

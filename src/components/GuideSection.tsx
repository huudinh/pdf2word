import React from 'react';

const CAPABILITIES = [
  {
    index: '01. Bảo toàn định dạng & font chữ',
    body: 'Bộ phân tích đọc trực tiếp ma trận tọa độ, cỡ chữ, màu sắc, kiểu đậm/nghiêng và tên font nhúng trong PDF, sau đó ánh xạ sang cấu trúc OOXML (.docx) tương thích hoàn toàn với Microsoft Word và Google Docs.',
    detail: 'Hỗ trợ nhận diện bảng biểu nhiều cột, căn lề, khổ giấy A4/Letter và tự động giữ ảnh trang đối với tệp PDF scan.',
  },
  {
    index: '02. Tiếng Việt chuẩn Unicode NFC',
    body: 'Tự động chuẩn hóa toàn bộ dấu thanh tiếng Việt bị tách rời (NFD) về chuẩn Unicode dựng sẵn (NFC), sửa lỗi ký tự ghép và thiết lập đủ 4 thuộc tính font trong Word để không vỡ dấu khi biên tập lại.',
    detail: 'Cho phép giữ nguyên font gốc từ PDF hoặc chuyển nhanh sang Times New Roman theo chuẩn văn bản hành chính.',
  },
  {
    index: '03. Xử lý cục bộ & tải nhiều tệp an toàn',
    body: '100% quá trình đọc PDF và tạo tệp Word diễn ra ngay trong bộ nhớ trình duyệt. Tài liệu mật của bạn không bao giờ bị tải lên máy chủ bên thứ ba.',
    detail: 'Hỗ trợ nén hàng loạt vào một gói ZIP duy nhất có chống trùng tên, làm sạch ký tự nguy hiểm và kèm mã kiểm tra SHA-256.',
  },
];

export const GuideSection: React.FC = () => {
  return (
    <section
      id="huong-dan"
      aria-labelledby="guide-heading"
      className="pt-10 mt-10 border-t border-slate-200"
    >
      <div className="max-w-2xl">
        <h2
          id="guide-heading"
          className="font-display text-xl font-bold text-slate-900 tracking-tight text-balance"
        >
          Cơ chế chuyển đổi chính xác và an toàn cho tài liệu tiếng Việt
        </h2>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          Thiết kế cho nhu cầu xử lý hợp đồng, báo cáo tài chính và văn bản hành
          chính ngay trên trình duyệt với tốc độ tức thì.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
        {CAPABILITIES.map((item) => (
          <div key={item.index} className="pt-4 border-t border-slate-200">
            <h3 className="font-display text-sm font-bold text-slate-900">
              {item.index}
            </h3>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
              {item.body}
            </p>
            <p className="mt-2.5 text-xs text-slate-500 leading-relaxed">
              {item.detail}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};

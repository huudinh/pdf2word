import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

async function loadFontBytes(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Không thể tải font mẫu: ${url}`);
  }
  return res.arrayBuffer();
}

/**
 * Generates two genuine multi-font Vietnamese PDF files with selectable Unicode text,
 * headings, colors, bullet points, and columnar tables for 1-click testing.
 */
export async function createVietnameseSamplePdfs(): Promise<File[]> {
  const base = import.meta.env.BASE_URL;
  const [serifRegularBytes, serifBoldBytes, sansRegularBytes, sansBoldBytes] =
    await Promise.all([
      loadFontBytes(`${base}fonts/DejaVuSerif.ttf`),
      loadFontBytes(`${base}fonts/DejaVuSerif-Bold.ttf`),
      loadFontBytes(`${base}fonts/DejaVuSans.ttf`),
      loadFontBytes(`${base}fonts/DejaVuSans-Bold.ttf`),
    ]);

  // --- Sample 1: Báo cáo Tài chính & Vận hành (2 trang, Serif + Bảng biểu) ---
  const doc1 = await PDFDocument.create();
  doc1.registerFontkit(fontkit);
  const serif = await doc1.embedFont(serifRegularBytes);
  const serifBold = await doc1.embedFont(serifBoldBytes);

  const page1 = doc1.addPage([595.28, 841.89]); // A4 Portrait
  const ink = rgb(0.06, 0.09, 0.16);
  const accent = rgb(0.11, 0.31, 0.85);
  const muted = rgb(0.35, 0.42, 0.52);

  // Centered official Vietnamese header
  const header1 = 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM';
  const header2 = 'Độc lập - Tự do - Hạnh phúc';
  const wH1 = serifBold.widthOfTextAtSize(header1, 11.5);
  const wH2 = serifBold.widthOfTextAtSize(header2, 11);
  page1.drawText(header1, {
    x: (595.28 - wH1) / 2,
    y: 788,
    size: 11.5,
    font: serifBold,
    color: ink,
  });
  page1.drawText(header2, {
    x: (595.28 - wH2) / 2,
    y: 770,
    size: 11,
    font: serifBold,
    color: ink,
  });

  const title1 = 'BÁO CÁO TỔNG KẾT HOẠT ĐỘNG QUÝ IV NĂM 2026';
  const wT1 = serifBold.widthOfTextAtSize(title1, 15.5);
  page1.drawText(title1, {
    x: (595.28 - wT1) / 2,
    y: 726,
    size: 15.5,
    font: serifBold,
    color: accent,
  });

  const subtitle1 = 'Đơn vị thực hiện: Khối Chuyển đổi Số & Vận hành Tài liệu Doanh nghiệp';
  const wSub1 = serif.widthOfTextAtSize(subtitle1, 10.5);
  page1.drawText(subtitle1, {
    x: (595.28 - wSub1) / 2,
    y: 704,
    size: 10.5,
    font: serif,
    color: muted,
  });

  page1.drawText('1. Tổng quan kết quả thực hiện', {
    x: 62,
    y: 662,
    size: 13,
    font: serifBold,
    color: accent,
  });

  const p1Lines = [
    'Trong quý IV năm 2026, hệ thống xử lý văn bản điện tử đã đạt tốc độ tăng trưởng ổn định,',
    'đảm bảo tiêu chuẩn bảo mật dữ liệu nội bộ và giữ nguyên định dạng tài liệu tiếng Việt trên',
    'toàn bộ quy trình phê duyệt hợp đồng, báo cáo kế toán và hồ sơ nhân sự.',
  ];
  p1Lines.forEach((line, idx) => {
    page1.drawText(line, {
      x: 62,
      y: 636 - idx * 18,
      size: 10.8,
      font: serif,
      color: ink,
    });
  });

  page1.drawText('2. Bảng tổng hợp chỉ tiêu tài chính theo khu vực', {
    x: 62,
    y: 562,
    size: 13,
    font: serifBold,
    color: accent,
  });

  // Table rows with crisp column alignment
  const tableRows = [
    ['Khu vực', 'Doanh thu (tỷ VNĐ)', 'Tăng trưởng', 'Đánh giá'],
    ['Miền Bắc (Hà Nội)', '142,80', '+18,4%', 'Vượt kế hoạch'],
    ['Miền Trung (Đà Nẵng)', '68,50', '+12,1%', 'Đạt chỉ tiêu'],
    ['Miền Nam (TP. HCM)', '215,40', '+24,6%', 'Xuất sắc'],
    ['Tổng cộng toàn quốc', '426,70', '+19,8%', 'Hoàn thành tốt'],
  ];
  const colXs = [64, 224, 358, 448];

  tableRows.forEach((row, rIdx) => {
    const y = 528 - rIdx * 24;
    const isHeader = rIdx === 0 || rIdx === tableRows.length - 1;
    const f = isHeader ? serifBold : serif;
    row.forEach((cell, cIdx) => {
      page1.drawText(cell, {
        x: colXs[cIdx],
        y,
        size: 10.2,
        font: f,
        color: rIdx === 0 ? accent : ink,
      });
    });
  });

  page1.drawText('3. Các hạng mục trọng tâm đã hoàn thành', {
    x: 62,
    y: 382,
    size: 13,
    font: serifBold,
    color: accent,
  });

  const bullets = [
    '• Chuẩn hóa 100% kho lưu trữ biểu mẫu hành chính sang font chữ tiếng Việt Unicode NFC.',
    '• Rút ngắn thời gian chuyển đổi và biên tập hồ sơ đấu thầu từ 45 phút xuống dưới 2 phút.',
    '• Triển khai đóng gói hồ sơ hàng loạt qua tệp nén ZIP kèm mã kiểm tra toàn vẹn SHA-256.',
  ];
  bullets.forEach((b, idx) => {
    page1.drawText(b, {
      x: 72,
      y: 356 - idx * 20,
      size: 10.5,
      font: serif,
      color: ink,
    });
  });

  // Page 2
  const page2 = doc1.addPage([595.28, 841.89]);
  page2.drawText('4. Kế hoạch triển khai Quý I năm 2027', {
    x: 62,
    y: 774,
    size: 13.5,
    font: serifBold,
    color: accent,
  });

  const p2Lines = [
    'Bước sang năm 2027, đơn vị tiếp tục mở rộng khả năng xử lý đồng thời nhiều bộ chứng từ',
    'dung lượng lớn ngay trên nền tảng trình duyệt, giúp nhân sự văn phòng thao tác nhanh chóng',
    'mà không cần tải tài liệu mật lên máy chủ bên thứ ba.',
  ];
  p2Lines.forEach((line, idx) => {
    page2.drawText(line, {
      x: 62,
      y: 746 - idx * 18,
      size: 10.8,
      font: serif,
      color: ink,
    });
  });

  page2.drawText('Hà Nội, ngày 02 tháng 12 năm 2026', {
    x: 342,
    y: 650,
    size: 10.5,
    font: serif,
    color: muted,
  });
  page2.drawText('GIÁM ĐỐC ĐIỀU HÀNH', {
    x: 368,
    y: 628,
    size: 11,
    font: serifBold,
    color: ink,
  });
  page2.drawText('Nguyễn Minh Quân', {
    x: 382,
    y: 564,
    size: 11,
    font: serifBold,
    color: ink,
  });

  const pdf1Bytes = await doc1.save();

  // --- Sample 2: Hợp đồng Dịch vụ Phần mềm (1 trang, Sans-serif) ---
  const doc2 = await PDFDocument.create();
  doc2.registerFontkit(fontkit);
  const sans = await doc2.embedFont(sansRegularBytes);
  const sansBold = await doc2.embedFont(sansBoldBytes);

  const sPage = doc2.addPage([595.28, 841.89]);
  const sTitle = 'HỢP ĐỒNG CUNG CẤP DỊCH VỤ PHẦN MỀM';
  const wST = sansBold.widthOfTextAtSize(sTitle, 16);
  sPage.drawText(sTitle, {
    x: (595.28 - wST) / 2,
    y: 772,
    size: 16,
    font: sansBold,
    color: accent,
  });

  const sNum = 'Số: 2026/HĐDV-CNTT';
  const wSN = sans.widthOfTextAtSize(sNum, 10.5);
  sPage.drawText(sNum, {
    x: (595.28 - wSN) / 2,
    y: 750,
    size: 10.5,
    font: sans,
    color: muted,
  });

  sPage.drawText('Điều 1. Thông tin các bên tham gia giao kết', {
    x: 60,
    y: 704,
    size: 12.5,
    font: sansBold,
    color: ink,
  });

  const partyRows = [
    ['Hạng mục', 'Bên sử dụng dịch vụ (Bên A)', 'Bên cung cấp (Bên B)'],
    ['Tên đơn vị', 'Công ty CP Thương mại Hồng Hà', 'Công ty TNHH Giải pháp Việt'],
    ['Mã số thuế', '0108923411', '0316542980'],
    ['Đại diện pháp luật', 'Bà Trần Thu Hương', 'Ông Lê Hoàng Nam'],
  ];
  const pColXs = [62, 178, 378];
  partyRows.forEach((row, rIdx) => {
    const y = 674 - rIdx * 24;
    row.forEach((cell, cIdx) => {
      sPage.drawText(cell, {
        x: pColXs[cIdx],
        y,
        size: 9.8,
        font: rIdx === 0 ? sansBold : sans,
        color: rIdx === 0 ? accent : ink,
      });
    });
  });

  sPage.drawText('Điều 2. Phạm vi công việc và tiêu chuẩn bàn giao', {
    x: 60,
    y: 552,
    size: 12.5,
    font: sansBold,
    color: ink,
  });

  const clauses = [
    '1. Bên B bàn giao hệ thống chuyển đổi văn bản bảo đảm giữ nguyên cấu trúc bảng biểu và font chữ.',
    '2. Toàn bộ tài liệu tiếng Việt sau khi chuyển sang định dạng Word (.docx) phải hiển thị chuẩn dấu.',
    '3. Dữ liệu của Bên A được xử lý cục bộ hoàn toàn, không lưu trữ trên hạ tầng trung gian.',
  ];
  clauses.forEach((c, idx) => {
    sPage.drawText(c, {
      x: 60,
      y: 524 - idx * 20,
      size: 10.2,
      font: sans,
      color: ink,
    });
  });

  // Two-column signature block
  sPage.drawText('ĐẠI DIỆN BÊN A', {
    x: 112,
    y: 410,
    size: 11,
    font: sansBold,
    color: ink,
  });
  sPage.drawText('ĐẠI DIỆN BÊN B', {
    x: 386,
    y: 410,
    size: 11,
    font: sansBold,
    color: ink,
  });
  sPage.drawText('(Ký và ghi rõ họ tên)', {
    x: 102,
    y: 392,
    size: 9.5,
    font: sans,
    color: muted,
  });
  sPage.drawText('(Ký và ghi rõ họ tên)', {
    x: 376,
    y: 392,
    size: 9.5,
    font: sans,
    color: muted,
  });

  const pdf2Bytes = await doc2.save();

  const file1 = new File(
    [new Uint8Array(pdf1Bytes)],
    'Bao-cao-Tai-chinh-Quy-4-2026.pdf',
    { type: 'application/pdf' }
  );
  const file2 = new File(
    [new Uint8Array(pdf2Bytes)],
    'Hop-dong-Dich-vu-Phan-mem.pdf',
    { type: 'application/pdf' }
  );

  return [file1, file2];
}

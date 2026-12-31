# Kế hoạch hoàn thiện `@underverse-ui/document-preview`

Làm lần lượt từ trên xuống. Mục nào xong (có kiểm chứng) thì đánh dấu `[x]`.
Không push lên `main` khi chưa sẵn sàng phát hành: CI tự publish npm sau mỗi lần push.

## Giai đoạn 0: Thư viện

- [x] Nâng 8 gói minor/patch lên bản mới nhất, `npm run check` pass
- [x] Thử TypeScript 7: `tsup` 9 chưa build được `.d.ts`, giữ 6.0.3

## Giai đoạn 1: Sửa lỗi

- [x] 1.1 Bảo mật: chặn `java<tab>script:` và ký tự điều khiển trong URL; lọc link trong DOCX và slide PPTX; Markdown không được chèn `<style>` ra trang chủ
- [x] 1.2 Dialog không cướp focus khi component cha render lại
- [x] 1.3 Tải file đi qua `fetcher`, không tự gắn `download=true` vào URL đã ký
- [x] 1.4 Nhận diện loại file: đuôi đã biết được ưu tiên, đuôi lạ thì dùng MIME
- [x] 1.5 Nhận `.xls` theo nội dung file thay vì theo tên
- [x] 1.6 Báo lỗi khi không giải nén được một file trong ZIP

## Giai đoạn 2: UX

- [x] 2.1 Màn hình lỗi có nút Thử lại và Tải về
- [x] 2.2 Trạng thái chờ cho Word và PDF, phần trăm tải, hủy tải khi đóng
- [x] 2.3 Dialog giữ Tab bên trong; phím mũi tên PowerPoint chạy ngay khi mở
- [x] 2.4 Ảnh: phần trăm đúng cỡ thật, cuộn được mọi phía, kéo, Ctrl + lăn chuột, chụm hai ngón
- [x] 2.5 CSV và code lớn không treo trình duyệt
- [x] 2.6 Đọc đúng UTF-16 và bảng mã cũ (Windows-1258, Shift_JIS, EUC-KR, Windows-1252)
- [x] 2.7 Thanh công cụ PDF theo `locale`

## Giai đoạn 3: Giao diện

- [x] 3.1 Word: bỏ khung xám lọt giữa, sửa dấu đầu dòng hiện thành ô vuông
- [x] 3.2 Excel: tiêu đề hàng/cột sáng đúng ô đang chọn, số căn phải
- [x] 3.3 Prop `theme` dùng chung cho code và PDF
- [x] 3.4 Skeleton khi chờ, hiệu ứng mở/đóng dialog, tôn trọng `prefers-reduced-motion`

## Giai đoạn 4: Làm sạch

- [x] 4.1 Gộp khối thông báo và nút Rendered/Source bị lặp
- [x] 4.2 Tách `UniversalDocumentViewer` thành hook tải file, header, Word, CSV
- [x] 4.3 `lazy()` có tác dụng thật: entry chính không kéo theo viewer
- [x] 4.4 Chỉ giải mã text cho loại file cần text
- [x] 4.5 Khai báo kiểu riêng cho CJS (`.d.cts`)
- [x] 4.6 ESLint và test cho component, chạy trong `npm run check`

## Giai đoạn 5: Tính năng

- [x] 5.1 `styles.css` dựng sẵn cho dự án không dùng Tailwind v4
- [x] 5.2 Chuyển file trước/sau trong dialog
- [x] 5.3 API mở rộng: `onLoad`, `onError`, `onDownload`, nút thêm ở header, trình xem tự đăng ký
- [x] 5.4 Tìm kiếm, zoom và in cho Word, code, text, Markdown; lọc dòng cho CSV
- [x] 5.5 Cây thư mục cho ZIP
- [x] 5.6 Trang demo và workflow GitHub Pages
- [x] 5.7 `CONTRIBUTING`, `SECURITY`, mẫu issue và pull request
- [x] 5.8 Cập nhật README

## Để sau

- Cảnh báo bảo mật từ `pptx-preview` (`echarts`, `uuid`): chờ bản mới của thư viện gốc
- TypeScript 7: chờ `tsup` hỗ trợ

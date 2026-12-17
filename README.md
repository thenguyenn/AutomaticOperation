# AutoClick Pro (Rust + Tauri v2)

Ứng dụng tự động hóa thao tác chuột (**AutoClick**) và **dán mã vận đơn** được xây dựng lại hoàn toàn từ đầu bằng công nghệ **Rust** (Win32 API thuần cho độ trễ cực thấp) kết hợp giao diện theo chuẩn thiết kế **UI/UX Pro Max**.

## Tính năng chính

- **Hai chế độ hoạt động rõ ràng**:
  - **Chỉ Click**: Phát lại chuỗi thao tác chuột đã ghi theo số lần lặp tùy chỉnh (hoặc lặp vô hạn `0` đến khi nhấn phím dừng).
  - **Dán mã**: Tự động mở **Bảng nhập mã vận đơn** + **Bảng đã thực hiện** và hiển thị nút **Dán mã** để thực hiện dán tuần tự từng mã từ bảng sang cửa sổ đích.
- **Bảng nhập mã vận đơn tự động xuống dòng (Ẩn / Hiện)**:
  - Dán danh sách mã (hoặc dán từng mã liên tiếp) vào ô nhập sẽ tự động tách từng mã xuống một dòng riêng.
  - Có nút **Ẩn / Hiện bảng mã** trên thanh công cụ bất cứ lúc nào.
- **Bảng đã thực hiện & nút Reverse**:
  - Đặt ngay cạnh bảng nhập mã; mỗi mã sau khi dán thành công sẽ tự động chuyển sang bảng đã thực hiện kèm thời gian.
  - Nút **Reverse** đẩy ngược toàn bộ mã đã thực hiện quay về bảng nhập (hỗ trợ cả nút đẩy ngược từng mã riêng lẻ).
- **Ghi & Dừng ghi thao tác chuột**:
  - Sử dụng Win32 Hook cấp hệ thống (`WH_MOUSE_LL`) để ghi tọa độ click trái/phải và độ trễ thực tế.
  - Tự động bỏ qua thao tác click bên trong cửa sổ AutoClick Pro để không ghi nhầm khi nhấn **Dừng ghi** hoặc **Dán mã**.
  - Cho phép chỉnh sửa loại thao tác, độ trễ (ms), thứ tự bước, hoặc đánh dấu bước nào thực hiện dán mã.
- **Cài đặt phím tắt tùy chỉnh**:
  - Tùy chỉnh phím tắt toàn hệ thống cho **Thực hiện** (mặc định `F6`), **Dừng chương trình** (mặc định `F7`), và **Ghi / Dừng ghi** (mặc định `F8`).
  - Tùy chọn xóa nội dung cũ (`Ctrl+A → Delete → Ctrl+V`), tự động nhấn `Enter` sau khi dán, đếm ngược, luôn nổi trên cùng (**Always on Top**), và giao diện **Tối / Sáng**.
- **Skill UI/UX Pro Max**:
  - Đã tích hợp tại `.agent/skills/ui-ux-pro-max/` và lưu hệ thống thiết kế tại `design-system/autoclick-pro/MASTER.md`.

## Yêu cầu môi trường phát triển

- [Rust](https://www.rust-lang.org/) (`cargo`, `rustc`)
- [Node.js](https://nodejs.org/) (v18+)
- Windows 10/11 (Edge WebView2 được tích hợp sẵn)

## Hướng dẫn chạy & Build

```bash
# Cài đặt dependencies frontend
npm install

# Chạy chế độ phát triển (Dev)
npm run tauri dev

# Build ứng dụng phát hành (.exe)
npm run tauri build
```

File thực thi sau khi build nằm tại: `src-tauri/target/release/autoclick-pro.exe`.

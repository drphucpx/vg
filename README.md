# 3D Scenic Lounge Pro (Bản Nâng Cao)

Ứng dụng web **không gian ngắm cảnh 3D thời gian thực đa người dùng** xây dựng bằng **Next.js (App Router) + TypeScript + Tailwind CSS + React Three Fiber (`@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`)**.

---

## Tính năng nổi bật

- **Đồ họa 3D 60 FPS & Đa định dạng cảnh**:
  - **Màn hình cong Panoramic** cho ảnh thường (tự động proxy WebP 2K cho ảnh lớn > 5MB).
  - **Vòm cầu 360° Equirectangular** tự nhận diện qua tên file (`360` / `pano` / `equi`) hoặc tỷ lệ 2:1.
  - Sàn kính/mặt nước phản chiếu (`MeshReflectorMaterial`), hiệu ứng ánh sáng (Bình minh / Ban ngày / Hoàng hôn vàng / Đêm đầy sao), hạt thời tiết 3D (Đom đóm / Tuyết rơi / Mưa nhẹ / Hoa anh đào), hiệu ứng Bloom và **Audio Visualizer 3D**.
- **Quét 2 chiều Google Drive chung 1 thư mục (`3D_Scenic_Lounge_Images`)**:
  - Tự động nhận diện `Anh1` làm **cảnh mặc định (`⭐ Mặc định`)**, ghim đầu danh sách và bảo vệ khỏi xóa nhầm.
  - Chuyển cảnh đồng bộ cả phòng với đếm ngược **3–2–1** & tự tải trước (preload) texture.
  - Tự động quét nhạc `.mp3/.wav/.m4a/.ogg/.aac/.flac`, sắp xếp chuẩn theo số đầu tên file (`01 → 02 → 03 → … → 10`), tự phát tuần tự và hỗ trợ **Sync Party Mode**.
- **Nhân vật 3D cá nhân hóa (Avatar Studio) & Tương tác trực tiếp**:
  - Hồ sơ gắn cố định theo Gmail: 8 kiểu tóc, 6 trang phục, màu da/áo/quần, 6 phụ kiện 3D (kính râm, mũ, tai nghe, vương miện, ba lô, cánh thiên thần) và hoạt ảnh (`idle`, `walk`, `sit`, `wave`, `dance`).
  - Di chuyển bằng nhấp sàn (point-and-click), bàn phím `WASD` / mũi tên hoặc Joystick ảo trên điện thoại; nhấp ghế để ngồi ngắm cảnh.
  - Tương tác giữa 2 nhân vật 3D: **Vẫy tay chào**, **Bắn tim 3D bay vòng cung**, **Mời cà phê**, **Đập tay High-five**, **Đi tới đứng cạnh**, và **Chat phòng chung / DM theo Gmail** có bong bóng thoại 3D.
- **Giao diện tối giản & Chụp ảnh kỷ niệm 3D (Photo Mode)**:
  - Bảng điều khiển bên phải **tự động thu gọn khi vừa vào phòng** để ưu tiên trọn vẹn không gian 3D.
  - Nút **Chụp ảnh** ẩn toàn bộ UI trong 1 giây, xuất ảnh PNG độ phân giải cao kèm dấu thời gian GMT+7.
- **Nhật ký truy cập `LoginLogs` & Admin Dashboard**:
  - Ghi nhận chính xác múi giờ `Asia/Ho_Chi_Minh` (`dd/MM/yyyy HH:mm:ss`) bằng Heartbeat + `navigator.sendBeacon` khi đóng tab.
  - Thống kê biểu đồ thời gian online từng thành viên, cảnh xem nhiều nhất, lọc theo ngày/Gmail, xuất CSV và đồng bộ 2 chiều Google Sheets.
- **Chế độ Demo Fallback cục bộ**:
  - Chạy ngay không cần khóa API (đã tích hợp sẵn ảnh `Anh1`, ảnh 360°, 4 bản nhạc `01→10`, và 3 Bot AI tương tác).

---

## 1. Khởi chạy nhanh (Chế độ Demo cục bộ)

```bash
npm install --legacy-peer-deps
npm run generate:demo
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`. Bạn có thể chọn tài khoản **`admin@scenic-lounge.demo`** để trải nghiệm đầy đủ cả phòng 3D lẫn bảng quản trị **Admin (`LoginLogs`)**.

---

## 2. Cấu hình Google OAuth, Google Drive & Google Sheets

Sao chép `.env.example` thành `.env.local` và điền các giá trị sau:

### Bước A — Tạo Google OAuth 2.0 (Đăng nhập Gmail riêng)
1. Truy cập [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Bật **Google Drive API** và **Google Sheets API** trong *APIs & Services → Library*.
3. Tạo **OAuth 2.0 Client ID** (loại *Web application*):
   - Authorized JavaScript origins: `http://localhost:3000` (và domain production).
   - Authorized redirect URIs: `http://localhost:3000/api/auth/google/callback` (và `https://your-domain/api/auth/google/callback`).
4. Điền `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXT_PUBLIC_APP_URL`, `AUTH_SECRET` vào `.env.local`.

### Bước B — Tạo Service Account (Quét Drive 2 chiều & Đồng bộ Google Sheets)
1. Trong *Credentials → Create Credentials → Service Account*, tạo tài khoản dịch vụ và tạo khóa JSON.
2. Lấy `client_email` điền vào `GOOGLE_SERVICE_ACCOUNT_EMAIL`, lấy `private_key` (giữ nguyên `\n`) điền vào `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`.
3. **Chia sẻ quyền Editor** cho email Service Account trên:
   - Thư mục Google Drive `3D_Scenic_Lounge_Images` (mặc định `GOOGLE_DRIVE_FOLDER_ID=1NP5Csh5z1jTIheNFhNU3IH9plYYsb2tJ`).
   - Bảng tính Google Sheet (mặc định `GOOGLE_SHEETS_ID=1Y4V_y1_9yR5XiOFDCLxB0-0tcubZp09CVg_hbBy5m64`) gồm 3 tab: `Scenes`, `UserProfiles`, `LoginLogs`.
4. Điền danh sách Gmail quản trị (phân cách bằng dấu phẩy) vào `ADMIN_EMAILS`.

---

## 3. Triển khai (Deploy)

### Deploy lên Vercel
1. Đẩy mã nguồn lên GitHub và import dự án vào [Vercel](https://vercel.com).
2. Trong *Project Settings → Environment Variables*, khai báo các biến từ `.env.example` (nhớ cập nhật `NEXT_PUBLIC_APP_URL=https://your-app.vercel.app` và thêm callback URL tương ứng vào Google OAuth).
3. Nếu cần cài đặt với `--legacy-peer-deps`, thiết lập Install Command: `npm install --legacy-peer-deps`.
4. Bấm **Deploy**.

### Deploy lên Google Cloud Run
```bash
gcloud run deploy scenic-lounge-pro \
  --source . \
  --region asia-southeast1 \
  --allow-unauthenticated \
  --set-env-vars NEXT_PUBLIC_APP_URL=https://YOUR_CLOUD_RUN_URL
```
(Với Cloud Run / môi trường multi-instance, khuyến nghị điền thêm `NEXT_PUBLIC_FIREBASE_*` để đồng bộ realtime xuyên instance.)

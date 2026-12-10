import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "3D Scenic Lounge Pro — Không gian ngắm cảnh 3D trực tuyến",
  description:
    "Không gian ngắm cảnh 3D thời gian thực đa người dùng với React Three Fiber, Google Drive 360°/Panoramic, nhạc tự động 01→N, nhân vật 3D cá nhân hóa và bảng thống kê LoginLogs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className="dark">
      <body className="antialiased selection:bg-sky-500/30 selection:text-sky-100">
        {children}
      </body>
    </html>
  );
}

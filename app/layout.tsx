import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthContext";

export const metadata: Metadata = {
  title: "하드웨어 매칭 실험실",
  description: "CPU & GPU 스펙 비교 및 병목 시뮬레이터",
};

export default function RootLayout({
  children,
  }: Readonly<{
    children: React.ReactNode;
  }>) {
  return (
    <html lang="ko" className="h-full">
      <body className="min-h-full flex flex-col bg-ivory-canvas text-ink-black antialiased">
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}

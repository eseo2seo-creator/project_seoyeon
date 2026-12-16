import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "엔지니어 메이커",
  description: "신입 SW 연구원의 1년을 키워 진급에 도전하는 육성 게임",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

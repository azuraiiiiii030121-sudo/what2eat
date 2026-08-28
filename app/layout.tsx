import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "What2Eat",
  description: "AI 智能找餐厅：自然语言 + 高德真实 POI"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

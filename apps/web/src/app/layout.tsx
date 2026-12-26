import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CO-PO Attainment",
  description: "CO-PO attainment and slow/fast learner analysis for faculty",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

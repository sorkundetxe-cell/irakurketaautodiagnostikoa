import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Irakurketa Autodiagnostikoa",
  description: "Irakurketa-prozesua eta ulermen-estrategiak ebaluatzeko tresna",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="eu">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}

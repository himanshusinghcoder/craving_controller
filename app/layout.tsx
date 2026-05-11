import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Craving Controller",
  description:
    "Tell us what you're craving and get healthy alternatives or smart portion guidance powered by Gemini AI.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}

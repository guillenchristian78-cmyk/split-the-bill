import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Split the Bill",
  description: "Split a bill evenly or by item, with tax and tip.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

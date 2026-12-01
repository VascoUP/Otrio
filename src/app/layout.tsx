import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Otrio Online — Play with a Friend",
  description:
    "Play the concentric strategy board game Otrio online with a friend. Create a room, share a link, and play in real time.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased selection:bg-rose-500/30">
        {children}
      </body>
    </html>
  );
}

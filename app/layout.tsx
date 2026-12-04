import type { Metadata } from "next";
import "@fontsource/barlow-condensed/500.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "./globals.css";
export const metadata: Metadata = {
  title: {
    default: "TRIVORA — Build Intelligent. Scale Limitless.",
    template: "%s | TRIVORA",
  },
  description:
    "TRIVORA 2026. A national-level 24-hour innovation hackathon. Generative AI × Cloud. 5–6 December 2026. Presented by HackHere.",
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}

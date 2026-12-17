import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import StageOneNotice from "./stage-one-notice";
import { staticPath } from "../src/ui/static-path";
import { themeBootstrap } from "../src/ui/appearance";
import { earlyScheduleBootstrap } from "../src/ui/early-schedule";

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
  display: "swap",
});

const shortDescription =
  "Сайт с расписанием замен колледжа: пары, кабинеты и преподаватели.";
export const metadata: Metadata = {
  title: "zameny",
  description: shortDescription,
  openGraph: {
    title: "zameny - расписание замен",
    description: shortDescription,
    type: "website",
  },
  manifest: staticPath("/manifest.webmanifest"),
  appleWebApp: { capable: true, title: "zameny", statusBarStyle: "black" },
  icons: {
    icon: staticPath("/icons/favicon-32.png?v=black-1"),
    apple: staticPath("/icons/apple-touch-icon.png?v=black-1"),
  },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light",
  themeColor: "#faf9f7",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru" className={inter.variable} suppressHydrationWarning>
      <head><script id="zameny-early-bootstrap" dangerouslySetInnerHTML={{ __html: themeBootstrap + ";" + earlyScheduleBootstrap }} /></head>
      <body>
        <StageOneNotice />
        {children}
      </body>
    </html>
  );
}

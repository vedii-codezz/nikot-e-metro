import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Noto_Sans, Noto_Sans_Bengali } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import { LanguageProvider } from "@/components/language-provider";
import { LANG_COOKIE, parseLang } from "@/lib/i18n";
import "./globals.css";

const notoSans = Noto_Sans({ subsets: ["latin"], display: "swap", variable: "--font-noto-sans" });
const notoSansBengali = Noto_Sans_Bengali({ subsets: ["bengali"], display: "swap", variable: "--font-noto-sans-bengali" });

// The language comes from a cookie, read before <html> is written so `lang` is right from the first byte (screen readers, font
// shaping). That makes this layout render per request; the pages themselves fetch on the client, so little is lost.
export const instant = false;

export const metadata: Metadata = {
  title: "Nikot-e-Metro",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const lang = parseLang((await cookies()).get(LANG_COOKIE)?.value);
  return (
    <html lang={lang} className={`${notoSans.variable} ${notoSansBengali.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <LanguageProvider initialLang={lang}><AppShell>{children}</AppShell></LanguageProvider>
      </body>
    </html>
  );
}

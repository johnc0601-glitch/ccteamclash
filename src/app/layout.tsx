import type { Metadata, Viewport } from "next";
import { ThemeController } from "@/components/Clash86Theme";
import { PwaLifecycle } from "@/components/PwaLifecycle";
import { AppBottomNav } from "@/components/AppBottomNav";
import { AppConnectivityBanner } from "@/components/AppConnectivityBanner";
import { Analytics } from "@vercel/analytics/next";
import { HeaderAccessProvider } from "@/components/HeaderAccessProvider";
import { MatchdayIntroProvider } from "@/components/matchday-intro/MatchdayIntroProvider";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/shared/constants";
import "./globals.css";
import "./theme.css";
import "./header.css";
import "./canonical-theme.css";
import "./matchday-theme.css";
import "./responsive-header-fix.css";
import "./clash-cast-player.css";
import "./appearance-tokens.css";
import "./clash86-theme.css";
import "./clash86-team-logos.css";
import "./clash86-arcade.css";
import "./christmas-theme.css";
import pilotStyles from "./PilotPreview.module.css";

const IS_APP_SURFACE = process.env.NEXT_PUBLIC_APP_SURFACE === "true";
const IS_PREVIEW = process.env.VERCEL_ENV === "preview";
const IS_PILOT_PREVIEW = IS_APP_SURFACE && IS_PREVIEW;
const APP_NAME = IS_PILOT_PREVIEW ? "Team Clash Test" : "Team Clash";
const APP_ORIGIN = IS_PREVIEW && process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://app.ccteamclash.com");

export const viewport: Viewport = {width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#090b0c"};

export const metadata: Metadata = {
  metadataBase: new URL(IS_APP_SURFACE ? APP_ORIGIN : "https://ccteamclash.com"),
  ...(IS_APP_SURFACE ? {applicationName: APP_NAME, appleWebApp: {capable: true, title: APP_NAME, statusBarStyle: "black" as const}, icons: {icon: "/pwa/team-clash-app-icon.svg", apple: "/pwa/team-clash-app-icon-192.png"}, robots: {index: false, follow: false}} : {}),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-app-surface={IS_APP_SURFACE ? "true" : undefined} data-app-preview={IS_APP_SURFACE ? "true" : undefined}>
      <body>
        <ThemeController />
        {IS_PILOT_PREVIEW ? <aside className={pilotStyles.banner} aria-label="Test environment"><strong>TEST PREVIEW</strong><span>Staging data · Not official league results</span></aside> : null}
        {IS_APP_SURFACE ? <PwaLifecycle /> : null}
        <HeaderAccessProvider>
          <MatchdayIntroProvider>{children}</MatchdayIntroProvider>
          {IS_APP_SURFACE ? <><AppConnectivityBanner /><AppBottomNav /></> : null}
        </HeaderAccessProvider>
        {!IS_PREVIEW ? <Analytics /> : null}
      </body>
    </html>
  );
}

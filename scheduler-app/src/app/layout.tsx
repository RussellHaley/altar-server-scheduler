import { AccordionDiagnostics } from "@/components/accordion-diagnostics";
import { PageLoadingProvider } from "@/components/page-loading-provider";
import { MassWithdrawalDialog } from "@/components/mass-withdrawal-dialog";
import { VolunteerDialog } from "@/components/volunteer-dialog";
import { ButtonRipples } from "@/components/button-ripples";
import { InteractionTooltips } from "@/components/interaction-tooltips";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { GuildHeader } from "@/components/guild-header";
import { AccountWorkspace } from "@/components/account-workspace";
import { auth } from "@/auth";
import { countActiveBatches } from "@/lib/mcp/active-batches";
import { mcpConfiguration } from "@/lib/mcp/auth";
import { schedulerChatEnabled } from "@/lib/scheduler-chat/inference";
import { SchedulerInstallProvider } from "@/components/scheduler-install";
import { schedulerAppIcon, schedulerAppName, schedulerAppShortName, schedulerAppTheme, schedulerHomeScreenIconSize } from "@/lib/scheduler-app-metadata";

export const metadata: Metadata = {
  title: schedulerAppName,
  description: "Altar server rota management",
  appleWebApp: { capable: true, title: schedulerAppShortName },
  icons: {
    icon: { url: "/favicon.ico?v=guild-medal", type: "image/x-icon", sizes: "16x16 32x32 48x48" },
    apple: { url: schedulerAppIcon(schedulerHomeScreenIconSize), sizes: `${schedulerHomeScreenIconSize}x${schedulerHomeScreenIconSize}`, type: "image/png" },
  },
};

export const viewport: Viewport = { themeColor: schedulerAppTheme };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  const configuration = session?.user?.isAdministrator ? mcpConfiguration() : null;
  const appVersion = process.env.APP_VERSION || "Development";
  const pendingBatchCount = session?.user?.isAdministrator && configuration ? await countActiveBatches(session.user.id, configuration.environment) : 0;
  return <html lang="en"><body><PageLoadingProvider><SchedulerInstallProvider><GuildHeader homeHref={session?.user?.id ? "/account" : "/signin"} /><div className="site-page-layout">{session?.user?.id ? <AccountWorkspace key={session.user.id} isAdministrator={Boolean(session.user.isAdministrator)} approvalsEnabled={Boolean(configuration)} initialCount={pendingBatchCount} schedulingAssistantEnabled={schedulerChatEnabled()} appVersion={appVersion}>{children}</AccountWorkspace> : children}</div>{session?.user?.id && <VolunteerDialog />}<MassWithdrawalDialog /><InteractionTooltips /><ButtonRipples />{process.env.NODE_ENV === "development" && <AccordionDiagnostics />}</SchedulerInstallProvider></PageLoadingProvider></body></html>;
}

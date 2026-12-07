import { AccordionDiagnostics } from "@/components/accordion-diagnostics";
import { PageLoadingProvider } from "@/components/page-loading-provider";
import { MassWithdrawalDialog } from "@/components/mass-withdrawal-dialog";
import { VolunteerDialog } from "@/components/volunteer-dialog";
import { ButtonRipples } from "@/components/button-ripples";
import { InteractionTooltips } from "@/components/interaction-tooltips";
import type { Metadata } from "next";
import "./globals.css";
import { GuildHeader } from "@/components/guild-header";
import { AccountWorkspace } from "@/components/account-workspace";
import { auth } from "@/auth";
import { countActiveBatches } from "@/lib/mcp/active-batches";
import { mcpConfiguration } from "@/lib/mcp/auth";
import { schedulerChatEnabled } from "@/lib/scheduler-chat/inference";

export const metadata: Metadata = {
  title: "Guild of Saint Stephen · Altar Server Scheduler",
  description: "Altar server rota management",
  icons: { icon: { url: "/favicon.ico?v=guild-medal", type: "image/x-icon", sizes: "16x16 32x32 48x48" } },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  const configuration = session?.user?.isAdministrator ? mcpConfiguration() : null;
  const appVersion = process.env.APP_VERSION || "Development";
  const pendingBatchCount = session?.user?.isAdministrator && configuration ? await countActiveBatches(session.user.id, configuration.environment) : 0;
  return <html lang="en"><body><PageLoadingProvider><GuildHeader homeHref={session?.user?.id ? "/account" : "/signin"} /><div className="site-page-layout">{session?.user?.id ? <AccountWorkspace key={session.user.id} isAdministrator={Boolean(session.user.isAdministrator)} approvalsEnabled={Boolean(configuration)} initialCount={pendingBatchCount} schedulingAssistantEnabled={schedulerChatEnabled()} appVersion={appVersion}>{children}</AccountWorkspace> : children}</div>{session?.user?.id && <VolunteerDialog />}<MassWithdrawalDialog /><InteractionTooltips /><ButtonRipples />{process.env.NODE_ENV === "development" && <AccordionDiagnostics />}</PageLoadingProvider></body></html>;
}

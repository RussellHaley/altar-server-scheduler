import { AccordionDiagnostics } from "@/components/accordion-diagnostics";
import { PageLoadingProvider } from "@/components/page-loading-provider";
import { MassWithdrawalDialog } from "@/components/mass-withdrawal-dialog";
import { VolunteerDialog } from "@/components/volunteer-dialog";
import { ButtonRipples } from "@/components/button-ripples";
import { InteractionTooltips } from "@/components/interaction-tooltips";
import type { Metadata } from "next";
import "./globals.css";
import { GuildHeader } from "@/components/guild-header";
import { AccountSidebar } from "@/components/account-sidebar";
import { auth } from "@/auth";

export const metadata: Metadata = {
  title: "Guild of Saint Stephen · Altar Server Scheduler",
  description: "Altar server rota management",
  icons: { icon: { url: "/favicon.ico?v=guild-medal", type: "image/x-icon", sizes: "16x16 32x32 48x48" } },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  return <html lang="en"><body><PageLoadingProvider><GuildHeader homeHref={session?.user?.id ? "/account" : "/signin"} /><div className="site-page-layout">{session?.user?.id ? <div className="workspace"><AccountSidebar isAdministrator={Boolean(session.user.isAdministrator)} /><div className="workspace-content">{children}</div></div> : children}</div>{session?.user?.id && <VolunteerDialog />}<MassWithdrawalDialog /><InteractionTooltips /><ButtonRipples />{process.env.NODE_ENV === "development" && <AccordionDiagnostics />}</PageLoadingProvider></body></html>;
}

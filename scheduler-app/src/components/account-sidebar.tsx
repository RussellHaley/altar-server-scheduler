"use client";

import { ButtonSpinner } from "@/components/button-spinner";

import { AccordionIndicator } from "./accordion-indicator";
import { NavigationLoadingFeedback } from "./navigation-loading-feedback";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState, type ComponentProps, type MouseEvent } from "react";
import { logout } from "@/app/auth-actions";
import { NavigationIcon } from "@/components/navigation-icon";

type IconName = ComponentProps<typeof NavigationIcon>["name"];
function SidebarItemContent({ icon, label, notificationCount }: { icon: IconName; label: string; notificationCount?: number }) {
  return <><NavigationIcon name={icon} /><span className="sidebar-link-label">
    {label}
    {notificationCount ? <span className="sidebar-notification-count" aria-hidden="true">{notificationCount}</span> : null}
  </span></>;
}
function SidebarLinkContent({ icon, label, notificationCount }: { icon: IconName; label: string; notificationCount?: number }) {
  const { pending } = useLinkStatus();
  return <><SidebarItemContent icon={icon} label={label} notificationCount={notificationCount} />{pending && <><NavigationLoadingFeedback label={`Loading ${label}…`} /><ButtonSpinner className="sidebar-loading-spinner" /><span className="visually-hidden" role="status">Loading {label}…</span></>}</>;
}
function SidebarLink({ href, current, icon, label, notificationCount }: { href: string; current?: boolean; icon: IconName; label: string; notificationCount?: number }) {
  const detail = notificationCount ? `${notificationCount} to check` : undefined;
  return <Link className="sidebar-item sidebar-action" href={href} data-tooltip={detail ? `${label} · ${detail}` : label} aria-label={detail ? `${label}, ${detail}` : undefined} aria-current={current ? "page" : undefined}>
    <SidebarLinkContent icon={icon} label={label} notificationCount={notificationCount} />
  </Link>;
}

export function AccountSidebar({ isAdministrator, pendingApprovalCount = 0, schedulingAssistantEnabled = false }: { isAdministrator: boolean; pendingApprovalCount?: number; schedulingAssistantEnabled?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const id = useId();
  useEffect(() => setOpen(false), [pathname]);
  function closeCurrentLink(event: MouseEvent<HTMLElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = (event.target as Element).closest("a");
    if (target && new URL(target.href).pathname === pathname) setOpen(false);
  }
  return <aside className="account-sidebar" data-open={open} data-collapsed={collapsed}>
    <button className="mobile-menu-toggle sidebar-action" type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}><AccordionIndicator /><span>Menu</span></button>
    <button className="sidebar-desktop-toggle sidebar-action" type="button" aria-expanded={!collapsed} aria-controls={id} aria-label={collapsed ? "Expand navigation" : "Collapse navigation"} data-tooltip={collapsed ? "Expand navigation" : "Collapse navigation"} onClick={() => setCollapsed(!collapsed)}><AccordionIndicator /></button>
    <div className="sidebar-body">
      <div id={id}>
        <nav className="sidebar-links" aria-label="Main navigation" onClick={closeCurrentLink}>
          <SidebarLink href="/account" current={pathname === "/account"} icon="home" label="My schedule" />
          <SidebarLink href="/?calendar=1" current={pathname === "/"} icon="calendar" label="Parish rota" />
          <SidebarLink href="/account/settings" current={pathname.startsWith("/account/settings")} icon="people" label="My household" />
          <SidebarLink href="/help" current={pathname === "/help"} icon="help" label="Help" />
        </nav>
        {isAdministrator && <nav className="sidebar-links sidebar-admin-links" aria-label="Administration" onClick={closeCurrentLink}>
          <h2 className="sidebar-group-heading" aria-label="Administration" data-tooltip="Administration">Admin</h2>
          <SidebarLink href="/admin/rota" current={pathname.startsWith("/admin/rota") || pathname.startsWith("/admin/services")} icon="list" label="Rotas & Masses" />
          {schedulingAssistantEnabled && <SidebarLink href="/admin/scheduling-assistant" current={pathname === "/admin/scheduling-assistant"} icon="chat" label="Scheduling Assistant" />}
          <SidebarLink href="/admin/scheduling-batches" current={pathname.startsWith("/admin/scheduling-batches")} icon="availability" label="Approvals" notificationCount={pendingApprovalCount} />
          <SidebarLink href="/admin/notices" current={pathname.startsWith("/admin/notices")} icon="calendar" label="Schedule Notices" />
          <SidebarLink href="/admin/calendar" current={pathname.startsWith("/admin/calendar")} icon="calendar" label="Calendar" />
          <SidebarLink href="/admin/servers" current={pathname.startsWith("/admin/servers")} icon="people" label="Servers" />
          <SidebarLink href="/admin/accounts" current={pathname.startsWith("/admin/accounts")} icon="user" label="Accounts" />
        </nav>}
        <div className="sidebar-footer"><form action={logout}><button type="submit" data-tooltip="Sign out" className="sidebar-item sidebar-action"><SidebarItemContent icon="signout" label="Sign out" /></button></form>
        </div>
      </div>
    </div>
  </aside>;
}

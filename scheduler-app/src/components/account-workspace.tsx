"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { AccountSidebar } from "./account-sidebar";
import { AdminApprovalNotice } from "./admin-approval-notice";

const approvalRefreshMs = 15_000;

type Props = Omit<ComponentProps<typeof AccountSidebar>, "pendingApprovalCount"> & {
  initialCount: number;
  approvalsEnabled: boolean;
  children: ReactNode;
};

export function AccountWorkspace({ initialCount, approvalsEnabled, children, ...sidebar }: Props) {
  const router = useRouter();
  const [count, setCount] = useState(initialCount);
  const currentCount = useRef(initialCount);

  useEffect(() => {
    currentCount.current = initialCount;
    setCount(initialCount);
    if (!approvalsEnabled) return;
    const controller = new AbortController();
    let checking = false;

    async function refreshCount() {
      if (checking || controller.signal.aborted || document.visibilityState !== "visible") return;
      checking = true;
      try {
        const response = await fetch("/api/admin/approval-count", { cache: "no-store", signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 403 || response.status === 404) {
          currentCount.current = 0;
          setCount(0);
          return;
        }
        if (!response.ok) return;
        const { count: nextCount } = await response.json();
        if (controller.signal.aborted || !Number.isSafeInteger(nextCount) || nextCount < 0 || nextCount === currentCount.current) return;
        currentCount.current = nextCount;
        setCount(nextCount);
        // Refresh the list when a batch is added or closed, without disturbing an open review form.
        if (window.location.pathname === "/admin/scheduling-batches") router.refresh();
      } catch {
        // Keep the last successful count and retry when the next check runs.
      } finally {
        checking = false;
      }
    }

    void refreshCount();
    const timer = window.setInterval(refreshCount, approvalRefreshMs);
    window.addEventListener("focus", refreshCount);
    document.addEventListener("visibilitychange", refreshCount);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshCount);
      document.removeEventListener("visibilitychange", refreshCount);
    };
  }, [approvalsEnabled, initialCount, router]);

  return <div className="workspace">
    <AccountSidebar {...sidebar} pendingApprovalCount={count} />
    <div className="workspace-content">
      {count > 0 && <AdminApprovalNotice count={count} />}
      {children}
    </div>
  </div>;
}

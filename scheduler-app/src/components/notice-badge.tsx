"use client";
import { useEffect } from "react";
export function NoticeBadge({ count }: { count: number }) {
  useEffect(() => { navigator.serviceWorker?.controller?.postMessage({ type: "refresh-notice-count" }); }, [count]);
  return null;
}

"use client";

import { useLayoutEffect } from "react";
import { usePageLoading } from "./page-loading-provider";

// Link transitions and streamed route fallbacks share one persistent overlay in the root layout.
export function NavigationLoadingFeedback({ label, href }: { label: string; href?: string }) {
  const begin = usePageLoading();
  useLayoutEffect(() => begin(label, href), [begin, label, href]);
  return null;
}

"use client";

import { useLayoutEffect } from "react";
import { usePageLoading } from "./page-loading-provider";

// Link transitions and streamed route fallbacks share one persistent overlay in the root layout.
export function NavigationLoadingFeedback({ label }: { label: string }) {
  const begin = usePageLoading();
  useLayoutEffect(() => begin(label), [begin, label]);
  return null;
}

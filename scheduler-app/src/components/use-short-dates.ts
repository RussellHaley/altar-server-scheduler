"use client";

import { useSyncExternalStore } from "react";

const phoneDateQuery = "(max-width: 600px)";
const phoneDateSnapshot = () => window.matchMedia(phoneDateQuery).matches;
const serverDateSnapshot = () => false;
function subscribePhoneDate(onChange: () => void) {
  const query = window.matchMedia(phoneDateQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function useShortDates() {
  return useSyncExternalStore(subscribePhoneDate, phoneDateSnapshot, serverDateSnapshot);
}

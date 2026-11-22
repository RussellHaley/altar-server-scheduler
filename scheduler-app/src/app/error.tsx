"use client";

import { ReloadPageButton } from "@/components/reload-page-button";

export default function PageError() {
  return <main className="shell"><section className="card page-error" role="alert">
    <h1>Unable to Load This Page</h1>
    <p>The page couldn’t be loaded. Reload to try again.</p>
    <div className="page-error-actions"><a href="/account">My Schedule</a><ReloadPageButton /></div>
  </section></main>;
}

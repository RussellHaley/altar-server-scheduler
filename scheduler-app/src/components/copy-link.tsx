"use client";

import { useEffect, useRef, useState } from "react";
import { NavigationIcon } from "./navigation-icon";
import { TextField } from "./text-field";

export function CopyLink({ path, label }: { path: string; label: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(path);
  const [status, setStatus] = useState<"idle" | "copying" | "copied" | "failed">("idle");
  useEffect(() => { setUrl(new URL(path, window.location.origin).href); setStatus("idle"); }, [path]);
  async function copy() {
    setStatus("copying");
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      setStatus("copied");
    } catch {
      input.current?.focus();
      input.current?.select();
      setStatus("failed");
    }
  }
  return <div className="copy-link">
    <div className="copy-link-controls">
      <TextField hideLabel label={label} ref={input} readOnly value={url} onFocus={(event) => event.currentTarget.select()} />
      <button type="button" disabled={status === "copying"} aria-busy={status === "copying"} data-tooltip="Copy the complete link to paste into a message" onClick={copy}><NavigationIcon name="copy" />{status === "copying" ? "Copying…" : status === "copied" ? "Copied" : "Copy Link"}</button>
    </div>
    <p className="copy-link-status field-help" role="status" aria-live="polite">{status === "copied" ? "Link copied. Paste it into your message." : status === "failed" ? "Copy wasn’t available. The link is selected; use your browser’s Copy command." : ""}</p>
  </div>;
}

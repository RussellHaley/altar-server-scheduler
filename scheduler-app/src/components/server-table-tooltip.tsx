import type { ServerTableHelp } from "@/lib/server-table-help";

export function ServerTableTooltip({ value, fallback }: { value: string; fallback: string }) {
  let help: ServerTableHelp;
  try {
    help = JSON.parse(value);
    if (!help || typeof help.heading !== "string" || help.details && (!Array.isArray(help.details) || help.details.some((detail) => typeof detail !== "string"))) return <>{fallback}</>;
  } catch { return <>{fallback}</>; }
  return <div className="server-table-help"><strong className="server-table-help-heading">{help.heading}</strong>{help.context && <p className="server-table-help-context">{help.context}</p>}{help.details?.map((detail) => <p key={detail}>{detail}</p>)}{help.status && <p className="server-table-help-status">{help.status}</p>}{help.action && <p className="server-table-help-action">{help.action}</p>}{help.note && <p className="server-table-help-note">{help.note}</p>}</div>;
}

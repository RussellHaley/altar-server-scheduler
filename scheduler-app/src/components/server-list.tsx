"use client";

import { ButtonSpinner } from "@/components/button-spinner";

import { animateSaveFeedback } from "./save-feedback";

import { AdminTable, AnimatedTableBody, SortableTableHeading } from "./admin-table";
import { nextSortDirection, type TableSortDirection } from "@/lib/table-sort";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { toggleServerQualification } from "@/app/actions";
import { LoadingLink } from "./loading-link";
import { ListSearchHeader } from "./list-search-header";
import { NavigationIcon } from "./navigation-icon";
import { qualificationHelpText } from "@/lib/qualification-help";
import { serverHelpAttributes, type ServerTableHelp } from "@/lib/server-table-help";
import { filterList } from "@/lib/list-search";

type ServerItem = { id: string; name: string; kind: string; status: string; qualificationIds: string[]; lastServed: string | null; lastServedLabel: string; href: string };
type QualificationRole = { id: string; name: string; columnLabel: string; active: boolean };
type Sort = { column: string; direction: TableSortDirection };
const nameOrder = new Intl.Collator("en-CA", { numeric: true, sensitivity: "base" });

export function ServerList({ profiles, title, roles, highlightedRoleId }: { profiles: ServerItem[]; title: string; roles: QualificationRole[]; highlightedRoleId?: string }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [records, setRecords] = useState(profiles);
  const [sort, setSort] = useState<Sort | null>(null);
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const inFlight = useRef(new Set<string>());
  const [notice, setNotice] = useState({ error: false, message: "" });
  const [, startTransition] = useTransition();
  useEffect(() => setRecords(profiles), [profiles]);
  const matches = filterList(records, query, (profile) => `${profile.name} ${profile.kind} ${profile.status} ${roles.filter((role) => profile.qualificationIds.includes(role.id)).map((role) => role.name).join(" ")}`);
  const sorted = [...matches].sort((a, b) => {
    if (!sort) return 0;
    if (sort.column === "lastServed" && (!a.lastServed || !b.lastServed)) return Number(!a.lastServed) - Number(!b.lastServed) || nameOrder.compare(a.name, b.name);
    const compare = sort.column === "lastServed" ? a.lastServed!.localeCompare(b.lastServed!)
      : sort.column.startsWith("role:") ? Number(a.qualificationIds.includes(sort.column.slice(5))) - Number(b.qualificationIds.includes(sort.column.slice(5)))
      : nameOrder.compare(a[sort.column as "name"], b[sort.column as "name"]);
    return compare * (sort.direction === "ascending" ? 1 : -1) || nameOrder.compare(a.name, b.name) || a.id.localeCompare(b.id);
  });
  function heading(column: string, label: string, accessibleLabel = label) {
    const active = sort?.column === column;
    const next = nextSortDirection(active ? sort.direction : undefined, column.startsWith("role:") || column === "lastServed" ? "descending" : "ascending");
    const help: ServerTableHelp = column === "name" ? {
      heading: "Server", details: ["Select a name to open the server’s profile."],
      status: active ? sort.direction === "ascending" ? "Sorted A–Z" : "Sorted Z–A" : undefined,
      action: next === "ascending" ? "Sort names A–Z." : "Sort names Z–A.",
    } : column === "lastServed" ? {
      heading: "Last served", details: ["Most recent past Mass with a recorded assignment."],
      status: active ? sort.direction === "descending" ? "Newest first" : "Oldest first" : undefined,
      action: next === "descending" ? "Sort newest first." : "Sort oldest first.",
      note: "Published or archived rotas only. Cancelled and unavailable assignments are excluded. Attendance is not recorded.",
    } : {
      heading: accessibleLabel, details: ["A checked box means the server is approved for this role."],
      status: active ? sort.direction === "descending" ? "Qualified servers first" : "Unqualified servers first" : undefined,
      action: next === "descending" ? "Show qualified servers first." : "Show unqualified servers first.",
    };
    return <SortableTableHeading key={column} label={label} direction={active ? sort.direction : undefined} nextDirection={next} onSort={() => setSort({ column, direction: next })} buttonClassName="server-sort-button" sortLabel={`${accessibleLabel}: sort ${next}${column.startsWith("role:") ? next === "descending" ? ", qualified first" : ", unqualified first" : ""}`} cellProps={{ className: column.startsWith("role:") ? "qualification-column" : undefined, "data-role-id": column.startsWith("role:") ? column.slice(5) : undefined, "data-context-role": column === `role:${highlightedRoleId}` || undefined }} buttonProps={serverHelpAttributes(help)} />;
  }
  function toggle(profile: ServerItem, role: QualificationRole, cell: HTMLElement | null) {
    const key = `${profile.id}:${role.id}`;
    if (inFlight.current.has(key)) return;
    const expected = profile.qualificationIds.includes(role.id), enabled = !expected;
    inFlight.current.add(key);
    setSaving((current) => ({ ...current, [key]: enabled }));
    setNotice({ error: false, message: `Saving ${role.name} for ${profile.name}…` });
    startTransition(async () => {
      try {
        const result = await toggleServerQualification({ profileId: profile.id, roleId: role.id, enabled, expected });
        if (result.success) {
          animateSaveFeedback(cell);
          setRecords((current) => current.map((item) => item.id === profile.id ? { ...item, qualificationIds: enabled ? [...new Set([...item.qualificationIds, role.id])] : item.qualificationIds.filter((value) => value !== role.id) } : item));
          setNotice({ error: false, message: `${profile.name}: ${role.name} ${enabled ? "granted" : "revoked"}.` });
        } else setNotice({ error: true, message: `${profile.name}: ${result.message}` });
      } catch {
        setNotice({ error: true, message: `${profile.name}: Could not save or confirm ${role.name}. Refresh the page before trying again.` });
      } finally {
        inFlight.current.delete(key);
        setSaving((current) => { const updated = { ...current }; delete updated[key]; return updated; });
      }
    });
  }
  return <section className="card" id="all-servers" aria-labelledby={`${id}-title`}>
    <ListSearchHeader id={id} title={title} titleAction={<button type="button" className="information-button" aria-label="About server qualifications" data-tooltip={qualificationHelpText} data-qualification-help="true" data-tooltip-click="true"><NavigationIcon name="info" /></button>} countPlacement="beside" noun="servers" query={query} onQueryChange={setQuery} matched={matches.length} total={records.length} placeholder="Name or serving role" />
    <p className={`qualification-save-notice${notice.error ? " form-error" : ""}`} role="status" aria-live="polite" aria-atomic="true">{notice.message}</p>
    <div id={`${id}-results`}>
      <AdminTable label={title} caption={`${title}. Select a name to view their profile. Qualification checkboxes save immediately. Select a heading to sort.`} className="server-table server-qualification-table">
          <thead><tr>{heading("name", "Server")}{heading("lastServed", "Last served")}{roles.map((role) => heading(`role:${role.id}`, role.columnLabel, role.name))}</tr></thead>
          <AnimatedTableBody>{sorted.map((profile) => <tr key={profile.id} data-profile-id={profile.id}>
            <th scope="row" className="admin-table-name server-table-name"><LoadingLink href={profile.href} className="admin-table-name-link server-profile-link" {...serverHelpAttributes({ heading: profile.name, details: ["Server profile"], action: "View contact details, serving history and qualifications." })} pendingLabel="Opening Server…">{profile.name}</LoadingLink></th>
            <td className="server-last-served">{profile.lastServed ? <time dateTime={profile.lastServed}>{profile.lastServedLabel}</time> : <span className="field-help">None recorded</span>}</td>
            {roles.map((role) => {
              const key = `${profile.id}:${role.id}`, busy = key in saving;
              const enabled = busy ? saving[key] : profile.qualificationIds.includes(role.id);
              const help = serverHelpAttributes({
                heading: role.name, context: profile.name,
                status: busy ? "Saving…" : enabled ? "Qualified" : "Not qualified",
                action: busy ? undefined : enabled ? "Uncheck to revoke this qualification." : role.active ? "Check to grant this qualification." : "This qualification is inactive.",
                note: busy ? "Please wait for the save to finish." : "Changes save immediately. Existing Mass assignments are kept.",
              });
              return <td key={role.id} className="qualification-cell" data-role-id={role.id} data-context-role={role.id === highlightedRoleId || undefined}><label className="qualification-checkbox" {...help}><input type="checkbox" {...help} checked={enabled} aria-label={`${role.name} qualification for ${profile.name}`} aria-busy={busy} disabled={busy || !role.active && !enabled} onChange={(event) => toggle(profile, role, event.currentTarget.closest("td"))} />{busy && <ButtonSpinner />}</label></td>;
            })}
          </tr>)}{!matches.length && <tr><td colSpan={roles.length + 2} className="list-search-empty">{records.length ? <>No servers match “{query.trim()}”. Try a name or serving role.</> : "No server profiles yet. Use Add Server to create one."}</td></tr>}</AnimatedTableBody>
      </AdminTable>
    </div>
  </section>;
}


"use client";

import { AdminTable, AnimatedTableBody } from "./admin-table";
import { useId, useState } from "react";
import { ListSearchHeader } from "./list-search-header";
import { LoadingLink } from "./loading-link";
import { filterList } from "@/lib/list-search";

type AccountListItem = { id: string; name: string; email: string; isAdministrator: boolean; serverName: string | null; serverId: string | null; minorCount: number };

export function AccountList({ accounts }: { accounts: AccountListItem[] }) {
  const [query, setQuery] = useState("");
  const id = useId();
  const matches = filterList(accounts, query, (account) => [account.name, account.email, account.serverName ?? "", account.isAdministrator ? "administrator" : "parish user"].join(" "));

  return <section className="card existing-accounts" aria-labelledby={`${id}-title`}>
    <ListSearchHeader id={id} title="Existing accounts" countPlacement="beside" noun="accounts" query={query} onQueryChange={setQuery} matched={matches.length} total={accounts.length} placeholder="Name, email or linked server" />
    <div id={`${id}-results`}>
      <AdminTable label="Existing accounts" caption="Account contact details, access, linked serving profile and children managed. Select a name to manage the account." className="account-directory-table">
          <thead><tr><th scope="col">Account</th><th scope="col">Email</th><th scope="col">Access</th><th scope="col">Serving Profile</th><th scope="col" className="admin-table-number">Children Managed</th></tr></thead>
          <AnimatedTableBody>{matches.map((account) => <tr key={account.id} data-account-id={account.id}>
            <th scope="row" className="admin-table-name"><LoadingLink className="admin-table-name-link" href={`/admin/accounts/${account.id}`} pendingLabel="Opening Account…">{account.name}</LoadingLink></th>
            <td className="admin-table-email">{account.email}</td>
            <td><span className="admin-table-status">{account.isAdministrator ? "Administrator" : "Parish User"}</span></td>
            <td className="account-serving-profile">{account.serverId && account.serverName ? <LoadingLink className="admin-table-name-link" href={`/admin/servers/${account.serverId}`} pendingLabel="Opening Server…">{account.serverName}</LoadingLink> : <span className="admin-table-muted">Not linked</span>}</td>
            <td className="admin-table-number">{account.minorCount}</td>
          </tr>)}{!matches.length && <tr><td colSpan={5} className="list-search-empty">{accounts.length ? <>No accounts match “{query.trim()}”. Try a name, email address or linked server.</> : "No accounts have been added yet."}</td></tr>}</AnimatedTableBody>
      </AdminTable>
    </div>
  </section>;
}

"use client";

import { useId, useState } from "react";
import { ListSearchHeader } from "./list-search-header";
import { LoadingLink } from "./loading-link";
import { filterList } from "@/lib/list-search";

type AccountListItem = { id: string; name: string; email: string; isAdministrator: boolean; serverName: string | null };

export function AccountList({ accounts }: { accounts: AccountListItem[] }) {
  const [query, setQuery] = useState("");
  const id = useId();
  const matches = filterList(accounts, query, (account) => [account.name, account.email, account.serverName ?? "", account.isAdministrator ? "administrator" : "parish user"].join(" "));

  return <section className="card existing-accounts" aria-labelledby={`${id}-title`}>
    <ListSearchHeader id={id} title="Existing accounts" countPlacement="beside" noun="accounts" query={query} onQueryChange={setQuery} matched={matches.length} total={accounts.length} placeholder="Name, email or linked server" />
    <div id={`${id}-results`}>
      {matches.length ? <ul className="account-directory" role="list">
        {matches.map(account => <li key={account.id} data-account-id={account.id}>
          <LoadingLink className="account-directory-link" href={`/admin/accounts/${account.id}`} pendingLabel="Opening Account…">
            <span className="account-directory-person"><strong>{account.name}</strong>
              {account.name !== account.email && <small>{account.email}</small>}</span>
            {account.isAdministrator && <span className="admin-table-status">Administrator</span>}
            <span className="account-directory-arrow" aria-hidden="true">→</span>
          </LoadingLink>
        </li>)}
      </ul> : <p>{accounts.length ? <>No accounts match “{query.trim()}”. Try a name, email address or linked server.</> : "No accounts have been added yet."}</p>}
    </div>
  </section>;
}

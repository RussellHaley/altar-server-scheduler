"use client";

import { useState } from "react";
import { TextField } from "./text-field";

export function UnlinkedServerProfile({ accountId, email, administrator, embedded = false }: { accountId: string; email: string; administrator: boolean; embedded?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const request = `Please link my scheduler account (${email}) to my server profile, or add the children whose schedules I manage.`;
  async function copyRequest() {
    try { await navigator.clipboard.writeText(request); setCopied(true); setCopyFailed(false); }
    catch { setCopyFailed(true); }
  }
  const Container = embedded ? "div" : "section";
  const Heading = embedded ? "h3" : "h2";
  return <Container className={embedded ? "profile-setup" : "card profile-setup"} aria-labelledby="profile-setup-title">
    <Heading id="profile-setup-title">Connect your serving schedule</Heading>
    <p>Your account is ready. A server profile is needed to show your assignments and availability.</p>
    {administrator ? <>
      <p>Choose your existing server profile on your account page. If you don’t have one, add a server and select your account.</p>
      <div className="profile-setup-actions"><a className="serving-button" href={`/admin/accounts/${accountId}#adult-server-profile`} data-tooltip="Choose the server profile to link to your signed-in account">Link My Server Profile</a><a className="serving-button quiet-button" href="/admin/servers" data-tooltip="Add a server profile and select your existing adult account">Add A Server</a></div>
    </> : <>
      <p>Your scheduler can connect your profile or add the children you manage. Copy this request and send it to them.</p>
      <button type="button" onClick={copyRequest} data-tooltip="Copy a request containing your sign-in email to send to your scheduler">{copied ? "Copy Again" : "Copy Request"}</button>
      {copied && <p role="status">Request copied. Send it to your scheduler.</p>}
      {copyFailed && <><p role="alert">Copy isn’t available. Select and copy the request below.</p><TextField multiline label="Request to your scheduler" readOnly value={request} rows={4} /></>}
    </>}
  </Container>;
}

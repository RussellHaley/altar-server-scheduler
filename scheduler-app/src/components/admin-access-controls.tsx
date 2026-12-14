"use client";
import { useActionState } from "react";
import { manageAccess } from "@/app/access/admin-actions";
export function AdminAccessControls({ id, self, admin, disabled }: { id: string; self: boolean; admin: boolean; disabled: boolean }) {
  const [result, action, busy] = useActionState(manageAccess, { message: "" });
  return <section className="card"><h2>Account recovery</h2><form className="form" action={action}>
    <input type="hidden" name="accountId" value={id} />
    <label>Administrator password<input type="password" name="password" autoComplete="current-password" /></label>
    <button name="operation" value="revoke" disabled={busy}>Sign Out User on All Devices</button>
    {disabled && <label><input type="checkbox" name="verified" />I verified the owner through an independent parish contact and confirmed the recovery address is safe.</label>}
    <button name="operation" value={disabled ? "enable" : "disable"} disabled={busy}>{disabled ? "Re-enable" : "Disable"} Account</button>
    <label>Replacement recovery email<input type="email" name="email" /></label>
    <button name="operation" value="contact" disabled={busy}>Replace Recovery Contact</button>
    {admin && (self ? <><label>New personal password<input type="password" name="newPassword" autoComplete="new-password" /></label>
      <button name="operation" value="set-password" disabled={busy}>Set Approved Password</button></> :
      <button name="operation" value="approve-password" disabled={busy}>Approve Password Setup or Reset</button>)}
    <p role="status">{result.message}</p></form></section>;
}

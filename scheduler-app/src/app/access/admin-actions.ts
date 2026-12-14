"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/auth";
import { hashEnrollmentToken } from "@/lib/enrollment";
import { checkAdminPassword, makeAdminHash } from "@/lib/admin-password";
import { lockAccount, revokeDevices } from "@/lib/device-access";
import { prisma } from "@/lib/prisma";

export async function manageAccess(_: { message: string }, form: FormData) {
  const actor = (await auth())?.user;
  if (!actor?.id || !actor.isAdministrator) return { message: "Administrator access required." };
  const target = String(form.get("accountId"));
  const op = String(form.get("operation"));
  if (!["approve-password", "set-password", "disable", "enable", "revoke", "contact"].includes(op)) return { message: "Unknown action." };
  if (op === "enable" && form.get("verified") !== "on") return { message: "Verify the owner independently and confirm a safe recovery address first." };
  if (op === "approve-password" && actor.id === target) return { message: "A second administrator must approve." };
  if (op === "set-password" && actor.id !== target) return { message: "Set your own password privately." };
  if (!["approve-password", "set-password"].includes(op) && !await checkAdminPassword(actor.id, form.get("password"))) return { message: "Administrator password required or temporarily locked." };
  try {
    await prisma.$transaction(async tx => {
      await lockAccount(tx, target);
      const account = await tx.userAccount.findUniqueOrThrow({ where: { id: target } });
      const where = { id: target };
      if (op === "approve-password") {
        if (!account.isAdministrator || account.disabledAt) throw new Error("An active administrator account is required.");
        await tx.userAccount.update({ where, data: { passwordApprovedBy: actor.id, passwordApprovalExpiresAt: new Date(Date.now() + 900000) } });
      } else if (op === "set-password") {
        if (!account.passwordApprovedBy || !account.passwordApprovalExpiresAt || account.passwordApprovalExpiresAt <= new Date() ||
          !await tx.userAccount.count({ where: { id: account.passwordApprovedBy, isAdministrator: true, disabledAt: null } })) throw new Error("Request approval from a second administrator first.");
        await tx.userAccount.update({ where, data: { adminPasswordHash: await makeAdminHash(String(form.get("newPassword") ?? "")), passwordApprovedBy: null,
          passwordApprovalExpiresAt: null, passwordAttempts: 0, passwordWindow: null } });
      } else {
        await revokeDevices(tx, target);
        const reset = { passwordApprovedBy: null, passwordApprovalExpiresAt: null };
        if (op === "disable") await tx.userAccount.update({ where, data: { ...reset, disabledAt: new Date() } });
        if (op === "enable") await tx.userAccount.update({ where, data: { ...reset, disabledAt: null } });
        if (op === "contact") {
          const email = z.email().max(254).safeParse(String(form.get("email") ?? "").trim().toLowerCase());
          if (!email.success) throw new Error("Enter a valid email address.");
          await tx.userAccount.update({ where, data: { ...reset, email: email.data, authUserId: null, verifiedEmail: null } });
        }
      }
      await tx.auditEvent.create({ data: { actorId: actor.id, entityType: "UserAccount", entityId: target, action: op, summary: "Administrator account access control", ...(op === "contact" ? { metadata: { retiredEmailHash: hashEnrollmentToken(account.email) } } : {}) } });
    });
  } catch (error) { return { message: error instanceof Error && !("code" in error) ? error.message : "Account update could not be saved." }; }
  revalidatePath("/admin/accounts/" + target);
  return { message: "Account access updated." };
}

export async function createParishAccount(_: { message: string }, form: FormData) {
  const user = (await auth())?.user;
  if (!user?.isAdministrator) return { message: "Administrator access required." };
  const data = z.object({ email: z.email().max(254), name: z.string().trim().min(1).max(120), phone: z.string().trim().max(40), profile: z.string().max(128) })
    .safeParse(Object.fromEntries(form));
  if (!data.success) return { message: "Enter the name and email, and check the optional phone and profile." };
  let id: string;
  try {
    id = await prisma.$transaction(async tx => {
      const account = await tx.userAccount.create({ data: { email: data.data.email.toLowerCase(), displayName: data.data.name, phonePrimary: data.data.phone || null } });
      if (data.data.profile && !(await tx.serverProfile.updateMany({ where: { id: data.data.profile, kind: "ADULT", accountId: null },
        data: { accountId: account.id } })).count) throw new Error();
      await tx.auditEvent.create({ data: { actorId: user.id, entityType: "UserAccount", entityId: account.id, action: "create", summary: "Created parish sign-in account" } });
      return account.id;
    });
  } catch { return { message: "Check whether the account or profile is already linked." }; }
  redirect("/admin/accounts/" + id);
}

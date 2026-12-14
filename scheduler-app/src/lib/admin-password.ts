import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

import { lockAccount } from "./device-access";
import { prisma } from "./prisma";

const derive = (password: string, salt: string) => new Promise<Buffer>((resolve, reject) => {
  scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }, (error, key) => error ? reject(error) : resolve(key));
});
export async function makeAdminHash(password: string) {
  if (password.length < 15 || password.length > 256) throw new Error("Use a password between 15 and 256 characters.");
  const salt = randomBytes(16).toString("hex");
  return salt + "." + (await derive(password, salt)).toString("hex");
}

export async function checkAdminPassword(id: string, password: FormDataEntryValue | null) {
  if (typeof password !== "string" || !password || password.length > 256) return false;
  return prisma.$transaction(async tx => {
    await lockAccount(tx, id);
    const user = await tx.userAccount.findFirst({ where: { id, isAdministrator: true, disabledAt: null } });
    if (!user?.adminPasswordHash) return false;
    const recent = user.passwordWindow && +user.passwordWindow > Date.now() - 15 * 60_000;
    if (recent && user.passwordAttempts >= 5) return false;
    const [salt, hash] = user.adminPasswordHash.split(".");
    const ok = timingSafeEqual(Buffer.from(hash, "hex"), await derive(password, salt));
    await tx.userAccount.update({ where: { id }, data: { passwordAttempts: ok ? 0 : recent ? user.passwordAttempts + 1 : 1,
      passwordWindow: ok ? null : recent ? user.passwordWindow : new Date() } });
    return ok;
  });
}

import "next-auth";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: { id: string; isAdministrator: boolean; localSignIn: boolean } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    domainAccountId?: string;
    localSignIn?: boolean;
    isAdministrator?: boolean;
  }
}

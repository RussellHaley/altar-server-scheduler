import "next-auth";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User { deviceSessionId?: string }
  interface Session {
    user: { deviceSessionId?: string; childProfileId?: string; id: string; isAdministrator: boolean; localSignIn: boolean } & DefaultSession["user"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    deviceSessionId?: string;
    childProfileId?: string;
    pendingEnrollment?: boolean;
    domainAccountId?: string;
    localSignIn?: boolean;
    isAdministrator?: boolean;
  }
}

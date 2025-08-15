// types/next-auth.d.ts
import NextAuth from "next-auth";

declare module "next-auth" {
  interface User {
    id: string;
    fullName?: string;
    email?: string;
    company?: string;
    accountVerified?: boolean;
  }

  interface Session {
    user: {
      id: string;
      name?: string;
      email?: string;
      company?: string;
      accountVerified?: boolean;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    email?: string;
    name?: string;
    company?: string;
    accountVerified?: boolean;
  }
}

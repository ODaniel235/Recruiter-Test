import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import db from "@/utils/db";
import bcrypt from "bcryptjs";
const providers = {
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
  },
};
export const {
  handlers: { GET, POST },
  auth,
  signIn,
  signOut,
} = NextAuth({
  providers: [
    Google({
      clientId: providers.google.clientId,
      clientSecret: providers.google.clientSecret,
    }),
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        if (!credentials?.email || !credentials.password) {
          throw new Error("Email and password are required");
        }
        const userExists = await db.user.findFirst({
          where: { email: credentials.email },
        });
        if (!userExists) {
          throw new Error("Invalid credentials");
        }
        if (!userExists.password) {
          throw new Error(
            "Account was created using oauth, please login with oauth"
          );
        }
        const passwordIsValid = await bcrypt.compare(
          credentials.password,
          userExists.password
        );
        if (!passwordIsValid) {
          throw new Error("Invalid credentials");
        }
        return {
          id: userExists.id,
          email: userExists.email,
          name: userExists.fullName,
          company: userExists.company,
          verified: userExists.accountVerified,
        };
      },
    }),
  ],
  debug: true,
  logger: {
    error(code, metadata) {
      console.error(code, metadata);
    },
  },
  cookies: {
    sessionToken: {
      name: "next-auth.session-token",
      options: {
        httpOnly: true,
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "credentials") {
        console.log("Sign in params:", {
          user,
          account,
          profile,
        });
        const email = user?.email || profile?.email || "";
        const name = user?.name || profile?.name || "";
        if (!email) return false;
        const userData = await db.user.upsert({
          where: { email },
          create: {
            email,
            fullName: name,
            company: "",
            accountVerified: true,
          },
          update: {
            fullName: name,
          },
        });
        console.log({ userData });
        if (user) {
          user.id = userData.id;
          user.name = userData.fullName;
          user.email = userData.email;
          user.accountVerified = userData.accountVerified;
        }
        return true;
      }
      return true;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.email = token.email as string;
        session.user.name = token.name as string;
        session.user.accountVerified = token.accountVerified as boolean;
      }
      return session;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name as string;
        token.accountVerified = user.accountVerified;
      }
      return token;
    },
  },
});

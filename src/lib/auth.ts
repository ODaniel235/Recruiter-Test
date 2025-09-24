import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { PrismaClient } from "@prisma/client";
import { customSession } from "better-auth/plugins";
const prisma = new PrismaClient();
export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24,
  },
  plugins: [
    customSession(async ({ user, session }) => {
      const fetchedUser = await prisma.user.findFirst({
        where: {
          id: user.id,
        },
        include: {
          appliedJobs: { include: { poster: true } },
          callInitiated: {
            include: {
              caller: true,
              interview: { include: { scheduler: true, calls: true } },
              recipient: true,
            },
          },
          callReceieved: {
            include: {
              interview: { include: { scheduler: true, calls: true } },
              caller: true,
            },
          },
          conversations: {
            include: {
              messages: {
                include: { conversation: { include: { participants: true } } },
              },
              participants: true,
            },
          },

          createdInterviews: {
            include: {
              calls: {
                include: { caller: true, interview: true, recipient: true },
              },
            },
          },
          feedbacks: true,
          messages: true,
          postedJobs: { include: { applicants: true } },
          scheduledInterviews: {
            include: {
              participant: true,
              calls: { include: { caller: true, recipient: true } },
            },
          },
          teamMemberships: {
            include: { team: { include: { members: true } } },
          },
        },
      });

      return {
        session,
        user: { ...user, ...fetchedUser },
      };
    }),
  ],
  user: {
    additionalFields: {
      company: {
        type: "string",
        required: true,
        defaultValue: null,
      },
    },
  },
  rateLimit: {
    enabled: true,
    window: 10,
    max: 100,
  },
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: {
    google: {
      enabled: true,
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      scope: ["profile", "email"],
    },
  },
});

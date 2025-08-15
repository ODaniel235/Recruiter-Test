-- AlterTable
ALTER TABLE "public"."User" ADD COLUMN     "accountVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "verificationLink" TEXT;

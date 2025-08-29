/*
  Warnings:

  - You are about to drop the column `accountVerified` on the `user` table. All the data in the column will be lost.
  - You are about to drop the column `verificationLink` on the `user` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[userId]` on the table `TeamMember` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "public"."user_verificationLink_key";

-- AlterTable
ALTER TABLE "public"."user" DROP COLUMN "accountVerified",
DROP COLUMN "verificationLink";

-- CreateIndex
CREATE UNIQUE INDEX "TeamMember_userId_key" ON "public"."TeamMember"("userId");

/*
  Warnings:

  - You are about to drop the column `answer` on the `Interview` table. All the data in the column will be lost.
  - You are about to drop the column `iceCandidates` on the `Interview` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "public"."CallStatus" AS ENUM ('PENDING', 'ACTIVE', 'REJECTED', 'ENDED');

-- AlterTable
ALTER TABLE "public"."Interview" DROP COLUMN "answer",
DROP COLUMN "iceCandidates";

-- CreateTable
CREATE TABLE "public"."Call" (
    "id" TEXT NOT NULL,
    "callerId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "offer" TEXT,
    "answer" TEXT,
    "iceCandidates" TEXT[],
    "status" "public"."CallStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Call_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "public"."Call" ADD CONSTRAINT "Call_callerId_fkey" FOREIGN KEY ("callerId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Call" ADD CONSTRAINT "Call_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

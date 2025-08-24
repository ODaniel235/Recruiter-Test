/*
  Warnings:

  - Added the required column `interviewId` to the `Call` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "public"."Call" ADD COLUMN     "interviewId" TEXT NOT NULL;

-- AddForeignKey
ALTER TABLE "public"."Call" ADD CONSTRAINT "Call_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "public"."Interview"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

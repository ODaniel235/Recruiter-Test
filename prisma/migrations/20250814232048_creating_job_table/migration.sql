/*
  Warnings:

  - A unique constraint covering the columns `[verificationLink]` on the table `User` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "public"."JobScreen" AS ENUM ('Resume Only', 'Resume + Video', 'AI-Powered');

-- CreateEnum
CREATE TYPE "public"."JobStatus" AS ENUM ('HIRING', 'CLOSED');

-- CreateTable
CREATE TABLE "public"."Job" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "salaryRange" TEXT NOT NULL,
    "requirements" TEXT[],
    "cultureFit" TEXT NOT NULL,
    "videoQuestions" TEXT NOT NULL,
    "screenMode" "public"."JobScreen" NOT NULL DEFAULT 'Resume Only',
    "autobackfill" BOOLEAN NOT NULL DEFAULT false,
    "ghostReviewer" BOOLEAN NOT NULL DEFAULT false,
    "outreachAi" BOOLEAN NOT NULL DEFAULT false,
    "messagingPreference" BOOLEAN NOT NULL DEFAULT false,
    "interviewMode" TEXT NOT NULL,
    "posterId" TEXT NOT NULL,
    "status" "public"."JobStatus" NOT NULL DEFAULT 'HIRING',

    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."_jobApplicants" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_jobApplicants_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_jobApplicants_B_index" ON "public"."_jobApplicants"("B");

-- CreateIndex
CREATE UNIQUE INDEX "User_verificationLink_key" ON "public"."User"("verificationLink");

-- AddForeignKey
ALTER TABLE "public"."Job" ADD CONSTRAINT "Job_posterId_fkey" FOREIGN KEY ("posterId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."_jobApplicants" ADD CONSTRAINT "_jobApplicants_A_fkey" FOREIGN KEY ("A") REFERENCES "public"."Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."_jobApplicants" ADD CONSTRAINT "_jobApplicants_B_fkey" FOREIGN KEY ("B") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

import { NextResponse } from "next/server";
import db from "@/utils/db";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";

export async function PATCH(
  request: Request,
  { params }: { params: { jobId: string } }
) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    console.log(session);
    if (!session) {
      return NextResponse.json(
        { error: "Please login to proceed" },
        { status: 401 }
      );
    }
    const userId = session.user.id;
    const jobId = params.jobId;
    const body = await request.json();

    const existingJob = await db.job.findFirst({
      where: {
        id: jobId,
        posterId: userId,
      },
    });

    if (!existingJob) {
      return NextResponse.json(
        { error: "Job not found or access denied" },
        { status: 404 }
      );
    }
    const updateData: Record<string, any> = {};

    const updatableFields = [
      "title",
      "description",
      "location",
      "salaryRange",
      "requirements",
      "cultureFit",
      "videoQuestions",
      "screenMode",
      "autobackfill",
      "ghostReviewer",
      "outreachAi",
      "messagingPreference",
      "interviewMode",
    ];

    updatableFields.forEach((field) => {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    });

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "No valid fields provided for update" },
        { status: 400 }
      );
    }

    const updatedJob = await db.job.update({
      where: { id: jobId },
      data: updateData,
    });

    return NextResponse.json(
      { message: "Job updated", payload: { updatedJob } },
      { status: 200 }
    );
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { jobId: string } }
) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    console.log(session);
    if (!session) {
      return NextResponse.json(
        { error: "Please login to proceed" },
        { status: 401 }
      );
    }
    const userId = session.user.id;
    if (!userId) {
      return NextResponse.json(
        { error: "Could not retrieve user id" },
        { status: 401 }
      );
    }
    const jobId = params.jobId;

    const jobToDelete = await db.job.findFirst({
      where: {
        id: jobId,
        posterId: session.user.id,
      },
      include: {
        applicants: true,
      },
    });

    if (!jobToDelete) {
      return NextResponse.json(
        { error: "Job not found or access denied" },
        { status: 404 }
      );
    }

    if (jobToDelete.applicants.length > 0) {
      return NextResponse.json(
        {
          error: "Cannot delete job with active applicants",
          applicantCount: jobToDelete.applicants.length,
        },
        { status: 400 }
      );
    }

    await db.job.delete({
      where: { id: jobId },
    });

    return NextResponse.json(
      { success: true, message: "Job deleted successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("DELETE Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

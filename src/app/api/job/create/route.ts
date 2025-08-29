import { NextRequest, NextResponse } from "next/server";

import db from "@/utils/db";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
export async function POST(req: NextRequest, res: NextResponse) {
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
    console.info("current User Id: ", userId);
    const {
      title,
      description,
      location,
      salaryRange,
      requirements,
      cultureFit,
      videoQuestions,
      screenMode,
      autobackfill,
      ghostReviewer,
      outreachAi,
      messagingPreference,
      interviewMode,
    } = await req.json();
    if (
      !title ||
      !description ||
      !location ||
      !salaryRange ||
      !requirements ||
      !cultureFit ||
      !videoQuestions ||
      !screenMode ||
      !autobackfill ||
      !ghostReviewer ||
      !outreachAi ||
      !messagingPreference ||
      !interviewMode
    ) {
      return NextResponse.json(
        { error: "Please fill all fields" },
        { status: 400 }
      );
    }
    const newJob = await db.job.create({
      data: {
        title,
        description,
        cultureFit,
        interviewMode,
        location,
        salaryRange,
        videoQuestions,
        autobackfill,
        ghostReviewer,
        messagingPreference,
        outreachAi,
        requirements,
        screenMode,
        poster: {
          connect: {
            id: userId,
          },
        },
      },
      include: { poster: true },
    });
    return NextResponse.json(
      {
        message: "New job created",
        payload: { newJob },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      {
        message:
          process.env.NODE_ENV === "production"
            ? "Internal server error"
            : error,
      },
      { status: 500 }
    );
  }
}

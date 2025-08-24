import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import db from "@/utils/db";
export default async function handler(req: NextRequest, res: NextResponse) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: "Please login to post jobs" },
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
    console.info("current User Id: ", userId);
    const { message } = await req.json();
    if (!message) {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }
    const newFeedback = await db.feedback.create({
      data: {
        user: {
          connect: {
            id: userId,
          },
        },
        message: message.trim(),
      },
      include: {
        user: true,
      },
    });
    NextResponse.json({
      success: true,
      message: "Feedback sent",
      payload: newFeedback,
    },{status:201});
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

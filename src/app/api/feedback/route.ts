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
    return NextResponse.json(
      {
        success: true,
        message: "Feedback sent",
        payload: newFeedback,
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

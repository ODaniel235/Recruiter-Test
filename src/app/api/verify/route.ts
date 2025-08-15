import { NextResponse } from "next/server";
import db from "@/utils/db";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  if (!token) {
    return NextResponse.json({ error: "Token is required" }, { status: 400 });
  }

  const user = await db.user.findUnique({
    where: { verificationLink: token },
  });

  if (!user) {
    return NextResponse.json({ error: "Invalid token" }, { status: 400 });
  }
  await db.user.update({
    where: { id: user.id },
    data: {
      accountVerified: true,
      verificationLink: null,
    },
  });

  return NextResponse.json({ success: true });  
}

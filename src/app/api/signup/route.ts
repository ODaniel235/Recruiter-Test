import db from "@/utils/db";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { generateVerificationToken } from "@/utils/verification";

export async function POST(req: NextRequest, res: NextResponse) {
  try {
    const { company, fullName, email, password } = await req.json();
    if (!company || !fullName || !email || !password)
      return NextResponse.json(
        { error: "Please fill all fields" },
        { status: 400 }
      );
    const userExists = await db.user.findFirst({ where: { email } });
    if (userExists) {
      return NextResponse.json({
        error: "Email already in use",
      });
    }
    const hashedPassword = await bcrypt.hash(password, 12);
    const newUserData = await db.user.create({
      data: {
        company: company,
        email: email.toLowerCase().trim(),
        fullName: fullName.trim(),
        password: hashedPassword,
        verificationLink: generateVerificationToken(),
      },
    });
    //Send verification email
    console.info("User created: ", newUserData);
    return NextResponse.json({
      message: "Account created ",
      payload: {
        name: newUserData.fullName,
        company: newUserData.company,
        email: newUserData.email,
      },
    });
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

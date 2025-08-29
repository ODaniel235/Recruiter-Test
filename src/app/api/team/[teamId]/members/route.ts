// app/api/teams/[teamId]/members/route.ts
import { NextResponse } from "next/server";
import db from "@/utils/db";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
export async function POST(
  request: Request,
  { params }: { params: { teamId: string } }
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
    const teamId = await params.teamId;
    const { email, role } = await request.json();

    const requesterMembership = await db.teamMember.findFirst({
      where: {
        teamId,
        userId: session.user.id,
        role: "ADMIN",
      },
    });

    if (!requesterMembership) {
      return NextResponse.json(
        { error: "Insufficient permissions" },
        { status: 403 }
      );
    }
    const userExists = await db.user.findFirst({ where: { email } });
    if (!userExists) {
      return NextResponse.json(
        { error: "Email does not belong to an active user" },
        { status: 404 }
      );
    }
    if (!userExists.emailVerified) {
      return NextResponse.json({
        error: "User with email has not verified their account",
      });
    }
    const team = await db.team.update({
      where: { id: teamId },
      data: {
        members: {
          create: {
            user: {
              connect: {
                id: userExists.id,
              },
            },
            role,
          },
        },
      },
      include: {
        members: {
          include: {
            team: true,
            user: true,
          },
        },
      },
    });

    return NextResponse.json(
      { message: "Team member added", success: true, payload: { team } },
      { status: 201 }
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
  { params }: { params: { teamId: string } }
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
    const teamId = await params.teamId;
    const { memberId } = await request.json();

    const requesterMembership = await db.teamMember.findFirst({
      where: {
        teamId,
        userId: session.user.id,
        role: "ADMIN",
      },
    });

    if (!requesterMembership) {
      return NextResponse.json(
        { error: "Admin privileges required to remove members" },
        { status: 403 }
      );
    }

    if (memberId === session.user.id) {
      return NextResponse.json(
        {
          error:
            "Admins cannot remove themselves. Transfer admin rights first.",
        },
        { status: 400 }
      );
    }

    const targetMembership = await db.teamMember.findFirst({
      where: {
        AND: [{ teamId, userId: memberId }],
      },
    });

    if (!targetMembership) {
      return NextResponse.json(
        { error: "Member not found in this team" },
        { status: 404 }
      );
    }
    if (targetMembership.role === "ADMIN") {
      const adminCount = await db.teamMember.count({
        where: {
          teamId,
          role: "ADMIN",
        },
      });

      if (adminCount <= 1) {
        return NextResponse.json(
          { error: "Team must have at least one ADMIN" },
          { status: 400 }
        );
      }
    }

    await db.team.update({
      where: { id: teamId },
      data: {
        members: {
          delete: {
            userId: memberId,
          },
        },
      },
    });
    return NextResponse.json(
      { success: true, message: "Member removed successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("DELETE Error:", error);
    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV === "production"
            ? "Internal Server Error"
            : error instanceof Error
            ? error.message
            : "An unknown error occurred",
      },
      { status: 500 }
    );
  }
}

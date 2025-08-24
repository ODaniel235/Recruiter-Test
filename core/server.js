import http from "http";
import { Server } from "socket.io";
import dotenv from "dotenv";
import logger from "#config/logger";
import db from "#lib/db";
dotenv.config();
const PORT = process.env.PORT || 3001;
const socketServer = http.createServer();
const io = new Server(socketServer, {
  cors: {
    credentials: true,
    origin: process.env.NEXT_URL || "http://localhost:3000",
  },
});
//object to map socket users to user ids
const userSocketMap = {};

//helper function to retrieve user's socket id from user id
const getSocketId = (userId) => {
  userSocketMap[userId];
};
io.on("connection", (socket) => {
  console.info("A user connected: ", socket.id);
  const userId = socket.handshake.query.userId;
  if (userId) userSocketMap[userId] = socket.id;

  //new message logic
  socket.on("sendMessage", async ({ message, recieverId, senderId }) => {
    if (!message || !recieverId || !senderId) {
      io.to(getSocketId(senderId)).emit("socketError", {
        error: "messsage. senderId and recieverId are required",
      });
      return;
    }
    let conversation = await db.conversation.findFirst({
      where: {
        participantIds: { hasEvery: [senderId, recieverId] },
      },
    });
    if (!conversation) {
      conversation = await db.conversation.create({
        data: {
          participantIds: {
            set: [senderId, recieverId],
          },
          participants: {
            connect: [{ id: senderId }, { id: recieverId }],
          },
        },
      });
    }
    const newMessage = await db.message.create({
      data: {
        content: message.trim(),
        conversationId: conversation.id,
        senderId,
      },
    });
    console.log("Message created: ", newMessage);
    conversation = await db.conversation.update({
      where: { id },
      data: { messages: { connect: { id: newMessage.id } } },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
        participants: true,
      },
    });
    io.to(getSocketId(senderId)).emit("messageSent", { conversation });
    io.to(getSocketId(recieverId)).emit("newMessage", { conversation });
  });

  //interview schedule logic
  socket.on(
    "createInterview",
    async ({
      creatorId,
      participantId,
      title,
      type,
      date,
      time,
      duration,
      description,
      instructions,
      aiInterviewer,
    }) => {
      if (
        !creatorId ||
        !participantId ||
        !title ||
        !type ||
        !date ||
        !time ||
        !duration ||
        !description
      ) {
        io.to(getSocketId(creatorId)).emit("socketError", {
          error: "Missing required fields",
        });
        return;
      }
      const newInterview = await db.interview.create({
        data: {
          date,
          description: description.trim(),
          time,
          title: title.trim(),
          type: type.trim(),
          duration,
          aiInterviewer,
          instructions,
          participantId,
          schedulerId: creatorId,
        },
        include: {
          participant: true,
          scheduler: true,
        },
      });
      io.to(getSocketId(creatorId)).emit("createdInterview", newInterview);
      io.to(getSocketId(participantId)).emit(
        "newScheduledInterview",
        newInterview
      );
    }
  );
  //read message logic
  socket.on("markAsSeen", async ({ conversationId, viewerId }) => {
    if (!conversationId) {
      return;
    }
    const updatedMessages = await db.message.updateMany({
      where: { conversationId, senderId: { not: viewerId } },
      data: {
        isRead: true,
      },
    });
    const updatedConversations = await db.conversation.findFirst({
      where: { id: conversationId },
      include: {
        messages: {
          orderBy: {
            createdAt: "asc",
          },
        },
        participants: true,
      },
    });
    const recieverId = updatedConversations.participantIds.filter(
      (id) => id !== viewerId
    );
    io.to(getSocketId(recieverId)).emit("messageSeen", updatedConversations);
  });
  //call initiation logic
  socket.on(
    "startCall",
    async ({ callerId, recipientId, interviewId, offer }) => {
      try {
        const call = await db.call.create({
          data: {
            callerId,
            recipientId,
            offer: JSON.stringify(offer),
            status: "PENDING",
            iceCandidates: [],
            interviewId,
          },
        });
        io.to(getSocketId(recipientId)).emit("incomingCall", {
          callId: call.id,
          callerId,
          offer,
        });

        socket.emit("callInitiated", { callId: call.id });
      } catch (error) {
        console.error(error);
        socket.emit("call-error", { message: "Failed to initiate call" });
      }
    }
  );
  //call answer logic
  socket.on("answerCall", async ({ callId, answer }) => {
    try {
      const call = await db.call.update({
        where: { id: callId },
        data: { answer: JSON.stringify(answer), status: "ACTIVE" },
      });
      io.to(getSocketId(call.callerId)).emit("callAnswered", { answer });
    } catch (error) {
      console.error(error);
      socket.emit("call-error", { message: "Failed to answer call" });
    }
  });
  //Ice candidate exchange process
  socket.on("iceCandidate", async ({ callId, candidate, userId }) => {
    try {
      await db.call.update({
        where: { id: callId },
        data: { iceCandidates: { push: JSON.stringify(candidate) } },
      });
      const call = await prisma.call.findUnique({ where: { id: callId } });
      const targetUserId =
        userId === call.callerId ? call.recipientId : call.callerId;

      io.to(getSocketId(targetUserId)).emit("newIceCandidate", { candidate });
    } catch (error) {
      console.error(error);
    }
  });
  //End call logic
  socket.on("endCall", async (callId) => {
    try {
      await prisma.call.update({
        where: { id: callId },
        data: { status: "ENDED" },
      });

      const call = await prisma.call.findUnique({ where: { id: callId } });
      io.to([call.callerId, call.recipientId]).emit("callEnded", { callId });
    } catch (error) {
      console.error(error);
    }
  });
  //socket disconnection logic
  socket.on("disconnect", () => {
    console.log("A user disconnected: ", socket.id);
    delete userSocketMap[userId];
    io.emit("onlineUsers", Object.keys(userSocketMap));
  });
});

logger.info("Starting Socket.IO server...", {
  port: PORT,
  nodeEnv: process.env.NODE_ENV,
  hasDatabase: !!process.env.DATABASE_URL,
  hasAuth: !!process.env.BETTER_AUTH_SECRET,
});

socketServer.listen(PORT, "0.0.0.0", () => {
  logger.info(`Socket.IO server running on port ${PORT}`);
  logger.info(`🏥 Health check available at: http://localhost:${PORT}/health`);
});

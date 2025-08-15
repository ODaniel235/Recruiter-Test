import http from "http";
import { Server } from "socket.io";
import dotenv from "dotenv";
import logger from "#config/logger";
dotenv.config();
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
const getRecieverSocketId = (userId) => {
  userSocketMap[userId];
};
io.on("connection", (socket) => {
  console.info("A user connected: ", socket.id);
  const userId = socket.handshake.query.userId;
  if (userId) userSocketMap[userId] = socket.id;

  //socket disconnection logic
  socket.on("disconnect", () => {
    console.log("A user disconnected: ", socket.id);
    delete userSocketMap[userId];
    io.emit("onlineUsers", Object.keys(userSocketMap));
  });
});
socketServer.listen(process.env.PORT || 3001, async () => {
  logger.info("Starting Socket Server");
  logger.info(`Port: [${process.env.PORT || 3001}]`);
});

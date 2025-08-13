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
socketServer.listen(process.env.PORT || 3001, async () => {
  logger.info("Starting Socket Server");
  logger.info(`Port: [${process.env.PORT || 3001}]`);
});

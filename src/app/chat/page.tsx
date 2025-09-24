"use client";
import { authClient } from "@/lib/auth-client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { io, type Socket } from "socket.io-client";
const page = () => {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [data, setData] = useState<{ message: string; recipientId: string }>({
    message: "",
    recipientId: "",
  });
  const [socket, setSocket] = useState<Socket | null>(null);
  const [user, setUser] = useState<any>(null);
  useEffect(() => {
    const getSession = async () => {
      if (user) return;
      try {
        const { data: session } = await authClient.getSession();
        console.log(session);
        if (!session?.user) {
          console.error("Failed to get session");
          router.push("/login");
          return;
        }
        setUser(session?.user);
      } catch (error) {
        console.error("Failed to get session:", error);
      } finally {
        setIsLoading(false);
      }
    };
    getSession();
  }, [user]);
  const handleDataEdit = (e: React.ChangeEvent<HTMLInputElement>) => {
    setData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };
  useEffect(() => {
    const connectSocket = async () => {
      if (socket?.connected) return;
      const socketConnection = io("http://localhost:3001", {
        transports: ["websocket", "polling"],
        withCredentials: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
        timeout: 10000,
        query: {
          userId: user.id,
        },
      });
      setSocket(socketConnection);
    };
    connectSocket();
  }, [user]);
  const handleSendMessage = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    socket?.emit("sendMessage", {
      message: data.message,
      recieverId: data.recipientId,
      senderId: user.id,
    });
  };
  if (isLoading)
    return (
      <div className=" w-screen h-screen flex justify-center items-center bg-white">
        Loading...
      </div>
    );
  return (
    <div className="bg-white h-screen w-screen flex justify-center items-center text-black">
      <form onSubmit={handleSendMessage}>
        <input
          type="text"
          name="recipientId"
          value={data.recipientId}
          placeholder="id"
          onChange={handleDataEdit}
          className="placeholder:text-black border"
        />
        <input
          type="text"
          name="message"
          placeholder="message"
          value={data.message}
          className="placeholder:text-black border"
          onChange={handleDataEdit}
        />
        <button type="submit" className="cursor-pointer border">
          Send
        </button>
      </form>
    </div>
  );
};

export default page;

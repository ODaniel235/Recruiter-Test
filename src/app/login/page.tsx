"use client";
import { authClient } from "@/lib/auth-client";

const page = () => {
  const googleSignIn = async () => {
    try {
      const data = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/chat",
        scopes: ["profile", "email"],
      });
      console.log(data);
    } catch (error) {
      console.log(error);
    }
  };
  return (
    <div className="w-screen h-screen flex justify-center items-center bg-white">
      <button
        onClick={googleSignIn}
        className="p-4 text-black cursor-pointer border"
      >
        Sign In With Google
      </button>
    </div>
  );
};

export default page;

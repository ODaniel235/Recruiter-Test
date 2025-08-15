
import { randomBytes } from "crypto";

export function generateVerificationToken() {
  return randomBytes(32).toString("hex");
}

export function getVerificationExpiry() {
  const expires = new Date();
  expires.setHours(expires.getHours() + 24); // 24 hour expiry
  return expires;
}

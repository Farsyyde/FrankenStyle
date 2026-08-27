import jwt from "jsonwebtoken";
import { config } from "../config.js";

export interface SessionPayload {
  userId: string;
  walletAddress: string;
}

export function signSession(payload: SessionPayload): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: "7d" });
}

export function verifySession(token: string): SessionPayload {
  return jwt.verify(token, config.jwtSecret) as SessionPayload;
}

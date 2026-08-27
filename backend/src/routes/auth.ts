import { Router } from "express";
import { z } from "zod";
import { issueNonce, verifySiwe } from "../services/authService.js";
import { findOrCreateUserByWallet, getUserById } from "../services/userService.js";
import { signSession } from "../utils/jwt.js";
import { config } from "../config.js";

export const authRouter = Router();

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: config.nodeEnv === "production",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

authRouter.get("/nonce", (_req, res) => {
  res.json({ nonce: issueNonce() });
});

const verifySchema = z.object({
  message: z.string(),
  signature: z.string(),
});

authRouter.post("/verify", async (req, res) => {
  const parsed = verifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  try {
    const { address } = await verifySiwe(parsed.data.message, parsed.data.signature);
    const user = await findOrCreateUserByWallet(address);
    const token = signSession({ userId: user.id, walletAddress: user.wallet_address });
    res.cookie("fudit_session", token, cookieOptions);
    res.json({ user });
  } catch (err) {
    res.status(401).json({ error: err instanceof Error ? err.message : "Verification failed" });
  }
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie("fudit_session");
  res.json({ ok: true });
});

authRouter.get("/me", async (req, res) => {
  if (!req.session) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  const user = await getUserById(req.session.userId);
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  res.json({ user });
});

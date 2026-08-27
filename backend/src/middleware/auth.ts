import type { NextFunction, Request, Response } from "express";
import { verifySession } from "../utils/jwt.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      session?: { userId: string; walletAddress: string };
    }
  }
}

export function attachSession(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.fudit_session;
  if (token) {
    try {
      const payload = verifySession(token);
      req.session = { userId: payload.userId, walletAddress: payload.walletAddress };
    } catch {
      req.session = undefined;
    }
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  next();
}

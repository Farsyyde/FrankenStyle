import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { getUserByWallet, isUsernameTaken, setUsername } from "../services/userService.js";

export const usersRouter = Router();

const usernameSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must be at most 20 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
});

usersRouter.put("/me/username", requireAuth, async (req, res) => {
  const parsed = usernameSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid username" });
    return;
  }

  const taken = await isUsernameTaken(parsed.data.username, req.session!.userId);
  if (taken) {
    res.status(409).json({ error: "Username already taken" });
    return;
  }

  const user = await setUsername(req.session!.userId, parsed.data.username);
  res.json({ user });
});

usersRouter.get("/:wallet", async (req, res) => {
  const user = await getUserByWallet(req.params.wallet);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({ user });
});

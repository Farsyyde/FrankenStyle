import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import {
  CHAINS,
  createProject,
  findByChainAndContract,
  getProjectById,
  listProjects,
} from "../services/projectService.js";

export const projectsRouter = Router();

const EVM_ADDRESS = /^0x[a-fA-F0-9]{40}$/;
const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const submitSchema = z.object({
  name: z.string().trim().min(2).max(80),
  chain: z.enum(CHAINS),
  contractAddress: z.string().trim().min(1),
  socials: z
    .object({
      website: z.string().trim().url().optional().or(z.literal("")),
      twitter: z.string().trim().url().optional().or(z.literal("")),
      telegram: z.string().trim().url().optional().or(z.literal("")),
      discord: z.string().trim().url().optional().or(z.literal("")),
    })
    .partial()
    .default({}),
});

projectsRouter.get("/", async (_req, res) => {
  const projects = await listProjects();
  res.json({ projects });
});

projectsRouter.get("/:id", async (req, res) => {
  const project = await getProjectById(req.params.id);
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }
  res.json({ project });
});

projectsRouter.post("/", requireAuth, async (req, res) => {
  const parsed = submitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
    return;
  }
  const { name, chain, socials } = parsed.data;
  const contractAddress =
    chain === "solana" ? parsed.data.contractAddress : parsed.data.contractAddress.toLowerCase();

  const addressPattern = chain === "solana" ? SOLANA_ADDRESS : EVM_ADDRESS;
  if (!addressPattern.test(contractAddress)) {
    res.status(400).json({ error: `Invalid contract address for ${chain}` });
    return;
  }

  const existing = await findByChainAndContract(chain, contractAddress);
  if (existing) {
    res.status(409).json({ error: "Project already submitted for this chain and contract" });
    return;
  }

  const cleanSocials = Object.fromEntries(
    Object.entries(socials).filter(([, value]) => value)
  );

  const project = await createProject({
    name,
    chain,
    contractAddress,
    socials: cleanSocials,
    submittedBy: req.session!.userId,
  });
  res.status(201).json({ project });
});

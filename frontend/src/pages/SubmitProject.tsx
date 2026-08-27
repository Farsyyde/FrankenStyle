import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAccount } from "wagmi";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { CHAINS } from "../types";
import type { Chain, Project } from "../types";

export function SubmitProject() {
  const { isConnected } = useAccount();
  const { user, isSigningIn, signIn } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [chain, setChain] = useState<Chain>("ethereum");
  const [contractAddress, setContractAddress] = useState("");
  const [website, setWebsite] = useState("");
  const [twitter, setTwitter] = useState("");
  const [telegram, setTelegram] = useState("");
  const [discord, setDiscord] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const { project } = await api.post<{ project: Project }>("/projects", {
        name,
        chain,
        contractAddress,
        socials: { website, twitter, telegram, discord },
      });
      navigate("/", { state: { submitted: project.id } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!isConnected) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="mb-2 text-2xl">Connect your wallet</h1>
        <p className="font-mono text-sm text-zinc-500">
          You need a wallet connected to submit a project.
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="mb-2 text-2xl">Sign in to continue</h1>
        <p className="mb-6 font-mono text-sm text-zinc-500">
          Prove wallet ownership with a free signature — no gas.
        </p>
        <button className="btn-primary" onClick={signIn} disabled={isSigningIn}>
          {isSigningIn ? "Check wallet…" : "Sign in with Ethereum"}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="mb-1 text-2xl">Submit a project</h1>
      <p className="mb-6 font-mono text-sm text-zinc-500">
        Drop the deets. The trenches will judge accordingly.
      </p>

      <form onSubmit={handleSubmit} className="card space-y-4 p-6">
        <div>
          <label className="label" htmlFor="name">
            Project name
          </label>
          <input
            id="name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Based Frog Coin"
            required
            minLength={2}
            maxLength={80}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label" htmlFor="chain">
              Chain
            </label>
            <select
              id="chain"
              className="input"
              value={chain}
              onChange={(e) => setChain(e.target.value as Chain)}
            >
              {CHAINS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="contract">
              Contract address
            </label>
            <input
              id="contract"
              className="input font-mono text-sm"
              value={contractAddress}
              onChange={(e) => setContractAddress(e.target.value)}
              placeholder={chain === "solana" ? "So1ana...address" : "0x..."}
              required
            />
          </div>
        </div>

        <div className="border-t border-void-border pt-4">
          <p className="label mb-2">Socials (optional)</p>
          <div className="space-y-3">
            <input
              className="input"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://project.xyz"
            />
            <input
              className="input"
              type="url"
              value={twitter}
              onChange={(e) => setTwitter(e.target.value)}
              placeholder="https://x.com/project"
            />
            <input
              className="input"
              type="url"
              value={telegram}
              onChange={(e) => setTelegram(e.target.value)}
              placeholder="https://t.me/project"
            />
            <input
              className="input"
              type="url"
              value={discord}
              onChange={(e) => setDiscord(e.target.value)}
              placeholder="https://discord.gg/project"
            />
          </div>
        </div>

        {error && <p className="text-sm text-fud">{error}</p>}

        <button className="btn-primary w-full" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Submitting…" : "Submit project"}
        </button>
      </form>
    </div>
  );
}

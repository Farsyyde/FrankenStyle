import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import type { Project } from "../types";
import { CHAINS } from "../types";

function chainLabel(chain: string) {
  return CHAINS.find((c) => c.value === chain)?.label ?? chain;
}

function truncateAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function Home() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ projects: Project[] }>("/projects")
      .then((data) => setProjects(data.projects))
      .catch(() => setError("Couldn't load projects. Is the backend running?"));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-8 flex flex-col gap-2">
        <h1 className="text-3xl sm:text-4xl">
          Call it before it <span className="text-glaze">moons</span> or{" "}
          <span className="text-fud">rugs</span>.
        </h1>
        <p className="font-mono text-sm text-zinc-400">
          Post your fud or glaze. Get judged by the timeline. Build your rep.
        </p>
      </div>

      {error && <p className="text-fud">{error}</p>}

      {!projects && !error && (
        <p className="font-mono text-sm text-zinc-500">Loading projects…</p>
      )}

      {projects && projects.length === 0 && (
        <div className="card p-8 text-center">
          <p className="text-zinc-400">No projects submitted yet.</p>
          <Link to="/submit" className="btn-primary mt-4 inline-flex">
            Submit the first one
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {projects?.map((project) => (
          <div key={project.id} className="card p-5">
            <div className="mb-3 flex items-start justify-between gap-2">
              <h2 className="text-lg font-semibold">{project.name}</h2>
              <span className="pill border border-degen-purple/40 bg-degen-purple/10 text-degen-purple">
                {chainLabel(project.chain)}
              </span>
            </div>
            <p className="font-mono text-xs text-zinc-500">
              {truncateAddress(project.contract_address)}
            </p>
            <div className="mt-4 flex flex-wrap gap-3 text-xs">
              {project.socials.website && (
                <a
                  href={project.socials.website}
                  target="_blank"
                  rel="noreferrer"
                  className="text-zinc-400 hover:text-degen-purple"
                >
                  Website
                </a>
              )}
              {project.socials.twitter && (
                <a
                  href={project.socials.twitter}
                  target="_blank"
                  rel="noreferrer"
                  className="text-zinc-400 hover:text-degen-purple"
                >
                  X / Twitter
                </a>
              )}
              {project.socials.telegram && (
                <a
                  href={project.socials.telegram}
                  target="_blank"
                  rel="noreferrer"
                  className="text-zinc-400 hover:text-degen-purple"
                >
                  Telegram
                </a>
              )}
              {project.socials.discord && (
                <a
                  href={project.socials.discord}
                  target="_blank"
                  rel="noreferrer"
                  className="text-zinc-400 hover:text-degen-purple"
                >
                  Discord
                </a>
              )}
            </div>
            <p className="mt-4 font-mono text-xs text-zinc-600">
              submitted by {project.submitter_username ?? truncateAddress(project.submitter_wallet)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

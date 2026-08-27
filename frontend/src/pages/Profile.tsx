import { useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { api, ApiError } from "../lib/api";
import type { User } from "../types";

export function Profile() {
  const { user, refreshUser } = useAuth();
  const [username, setUsername] = useState(user?.username ?? "");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="mb-2 text-2xl">Not signed in</h1>
        <p className="font-mono text-sm text-zinc-500">Connect and sign in to view your profile.</p>
      </div>
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    setIsSaving(true);
    try {
      await api.put<{ user: User }>("/users/me/username", { username });
      await refreshUser();
      setSuccess(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="mb-6 text-2xl">Your profile</h1>

      <div className="card mb-6 p-6">
        <p className="label">Wallet</p>
        <p className="mb-4 break-all font-mono text-sm text-zinc-300">{user.wallet_address}</p>
        <p className="label">Fud Score</p>
        <p className="text-3xl font-bold text-glaze">{user.fud_score}</p>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-4 p-6">
        <div>
          <label className="label" htmlFor="username">
            Username
          </label>
          <input
            id="username"
            className="input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="degen_ape_42"
            minLength={3}
            maxLength={20}
            required
          />
        </div>
        {error && <p className="text-sm text-fud">{error}</p>}
        {success && <p className="text-sm text-glaze">Saved.</p>}
        <button className="btn-primary w-full" type="submit" disabled={isSaving}>
          {isSaving ? "Saving…" : "Save username"}
        </button>
      </form>
    </div>
  );
}

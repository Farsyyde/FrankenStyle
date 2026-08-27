import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Link, NavLink } from "react-router-dom";
import { useAccount } from "wagmi";
import { useAuth } from "../context/AuthContext";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `font-mono text-sm uppercase tracking-wide transition ${
    isActive ? "text-degen-purple" : "text-zinc-400 hover:text-zinc-100"
  }`;

export function Navbar() {
  const { isConnected } = useAccount();
  const { user, isSigningIn, signIn, signInError } = useAuth();

  return (
    <header className="border-b border-void-border">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center justify-between gap-6">
          <Link to="/" className="text-xl font-extrabold tracking-tight">
            <span className="text-glaze">Fud</span>
            <span className="text-zinc-500">It</span>
            <span className="text-degen-purple">.fun</span>
          </Link>
          <nav className="flex items-center gap-4">
            <NavLink to="/" className={navLinkClass} end>
              Projects
            </NavLink>
            <NavLink to="/submit" className={navLinkClass}>
              Submit
            </NavLink>
            {user && (
              <NavLink to="/profile" className={navLinkClass}>
                Profile
              </NavLink>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {isConnected && !user && (
            <button className="btn-ghost" onClick={signIn} disabled={isSigningIn}>
              {isSigningIn ? "Check wallet…" : "Sign in"}
            </button>
          )}
          {user && (
            <span className="pill border border-glaze/40 bg-glaze/10 text-glaze">
              {user.fud_score} pts
            </span>
          )}
          <ConnectButton showBalance={false} chainStatus="icon" />
        </div>
      </div>
      {signInError && (
        <p className="mx-auto max-w-5xl px-4 pb-2 text-sm text-fud">{signInError}</p>
      )}
    </header>
  );
}

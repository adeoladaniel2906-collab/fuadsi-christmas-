import Link from "next/link";
import { OAuthReturnHandler } from "@/app/components/oauth-return-handler";

export default function HomePage() {
  return (
    <main className="page-shell">
      <OAuthReturnHandler />
      <header className="site-header">
        <Link className="wordmark" href="/" aria-label="Novara home">
          novara<span aria-hidden="true">.</span>
        </Link>
        <nav className="header-actions" aria-label="Account">
          <Link href="/sign-in">Sign in</Link>
          <Link href="/sign-up">Create account</Link>
        </nav>
      </header>

      <section className="intro" aria-labelledby="page-title">
        <p className="eyebrow">INTRODUCING THE NEXT CHAPTER</p>
        <h1 id="page-title">Meaningful moments.<br /><em>Made to last.</em></h1>
        <p className="intro-copy">
          Novara is being rebuilt on a safer, more reliable foundation.
          We are preparing the experience before opening it to everyone.
        </p>
        <div className="status-line">
          <span className="status-dot" />
          <span>Platform foundation in progress</span>
        </div>
      </section>

      <footer className="site-footer">
        <span>Novara</span>
        <span>Built with care. Opening soon.</span>
      </footer>
    </main>
  );
}

'use client';

import Link from 'next/link';

export default function PageError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="container section">
      <h1 className="locale-hi" lang="hi">पेज नहीं खुल सका</h1>
      <h1 className="locale-en" lang="en">This page could not load</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="button button-accent" onClick={reset}>
          <span className="locale-hi" lang="hi">फिर कोशिश करें</span><span className="locale-en" lang="en">Try again</span>
        </button>
        <Link href="/" className="button button-outline">
          <span className="locale-hi" lang="hi">होम</span><span className="locale-en" lang="en">Home</span>
        </Link>
      </div>
    </section>
  );
}

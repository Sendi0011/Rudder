"use client";

import { Button, Callout, EmptyState } from "@/ui";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="section">
      <EmptyState
        title="This view could not load"
        description="The page hit an error while reading data. You can try again, or open the recorded evidence instead."
        action={
          <div className="button-row">
            <Button onClick={reset}>Try again</Button>
            <a href="/evidence/" className="button-secondary">
              Open evidence
            </a>
          </div>
        }
      />
      {error.message ? (
        <Callout tone="warning" title="Error detail">
          <p>{error.message}</p>
        </Callout>
      ) : null}
    </section>
  );
}

import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t px-4 py-6 text-sm text-muted-foreground sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p>Agora, an open library of prompts, personas and rules</p>
        <nav aria-label="Footer" className="flex gap-4">
          <Link href="/explore" className="hover:text-foreground">
            Explore
          </Link>
          <Link href="/explore?sort=top-rated" className="hover:text-foreground">
            Top rated
          </Link>
          <Link href="/create" className="hover:text-foreground">
            Publish
          </Link>
        </nav>
      </div>
    </footer>
  );
}

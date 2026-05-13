"use client";

import { useRef } from "react";
import { X } from "lucide-react";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { SidebarNav } from "@/components/sidebar-nav";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const drawer = useRef<HTMLDialogElement>(null);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
      >
        Skip to content
      </a>
      <Navbar onOpenMenu={() => drawer.current?.showModal()} />
      <div className="flex flex-1">
        {isAuthenticated && (
          <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-60 shrink-0 overflow-y-auto border-r p-4 lg:block">
            <SidebarNav />
          </aside>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <main id="main" tabIndex={-1} className="flex-1 focus-visible:ring-0 focus-visible:ring-offset-0">
            {children}
          </main>
          <Footer />
        </div>
      </div>

      <dialog
        ref={drawer}
        aria-label="Menu"
        onClick={(e) => {
          // A click on the backdrop lands on the dialog itself; one on a link should close it too.
          if (e.target === e.currentTarget || (e.target as Element).closest("a")) drawer.current?.close();
        }}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r bg-background p-0 text-foreground backdrop:bg-black/50"
      >
        <div className="min-h-full p-4">
          <div className="mb-4 flex items-center justify-between">
            <span className="font-semibold">Menu</span>
            <Button size="icon" variant="ghost" aria-label="Close menu" onClick={() => drawer.current?.close()}>
              <X />
            </Button>
          </div>
          <SidebarNav />
        </div>
      </dialog>
    </div>
  );
}

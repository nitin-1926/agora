export function Footer() {
  return (
    <footer className="border-t bg-background">
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold">Agora</span>
            <span className="text-sm text-muted-foreground">
              The open repository for prompts, agents & personas
            </span>
          </div>
          <div className="text-sm text-muted-foreground" data-testid="text-footer-copyright">
            Built with the community in mind
          </div>
        </div>
      </div>
    </footer>
  );
}

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/display";
import { cn } from "@/lib/utils";
import type { Author } from "@shared/types";

/** Decorative: the name always stands next to it. */
export function UserAvatar({ user, className }: { user: Partial<Author> | null; className?: string }) {
  return (
    <Avatar className={cn("size-8", className)} aria-hidden>
      <AvatarImage src={user?.profileImageUrl ?? undefined} alt="" className="object-cover" />
      <AvatarFallback className="text-[0.7em] font-medium">{initials(user)}</AvatarFallback>
    </Avatar>
  );
}

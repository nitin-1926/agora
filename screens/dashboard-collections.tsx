"use client";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { refresh } from "@/lib/queryClient";

function useCollectionChange<T>(mutationFn: (input: T) => Promise<unknown>) {
  const { toast } = useToast();
  return useMutation({
    mutationFn,
    onSuccess: () => refresh("/api/collections"),
    onError: (err) => toast({ description: err.message, variant: "destructive" }),
  });
}
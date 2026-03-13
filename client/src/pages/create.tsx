import { useState, useCallback, useEffect } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  MessageSquare,
  User,
  BookMarked,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Eye,
  Save,
  Send,
  X,
  Check,
  Undo2,
  Loader2,
  Star,
  Copy,
  Download,
  Share2,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { Prompt } from "@shared/schema";
import type { User } from "@shared/models/auth";

const createFormSchema = z.object({
  type: z.enum(["prompt", "persona", "rules"]),
  title: z.string().min(1, "Title is required").max(200, "Title must be under 200 characters"),
  description: z.string().min(1, "Description is required").max(300, "Description must be under 300 characters"),
  content: z.string().min(1, "Content is required"),
  tags: z.array(z.string()).max(5, "Maximum 5 tags allowed"),
});

type CreateFormValues = z.infer<typeof createFormSchema>;

export default function CreatePage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [tagInput, setTagInput] = useState("");
  const [showTagSuggestions, setShowTagSuggestions] = useState(false);
  const [enhancedContent, setEnhancedContent] = useState<string | null>(null);
  const [originalContent, setOriginalContent] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<"draft" | "publish" | null>(null);

  const searchParams = new URLSearchParams(window.location.search);
  const editId = searchParams.get("edit");
  const isEditMode = !!editId;

  const { data: editPrompt, isLoading: editLoading } = useQuery<Prompt>({
    queryKey: ["/api/prompts", editId],
    enabled: !!editId,
  });

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      toast({
        title: "Authentication required",
        description: "Please log in to create content.",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
    }
  }, [authLoading, isAuthenticated, toast]);

  const form = useForm<CreateFormValues>({
    resolver: zodResolver(createFormSchema),
    defaultValues: {
      type: "prompt",
      title: "",
      description: "",
      content: "",
      tags: [],
    },
  });

  useEffect(() => {
    if (editPrompt) {
      form.reset({
        type: editPrompt.type as "prompt" | "persona" | "rules",
        title: editPrompt.title,
        description: editPrompt.description || "",
        content: editPrompt.content || "",
        tags: editPrompt.tags || [],
      });
    }
  }, [editPrompt, form]);

  const watchedType = form.watch("type");
  const watchedTitle = form.watch("title");
  const watchedDescription = form.watch("description");
  const watchedContent = form.watch("content");
  const watchedTags = form.watch("tags");

  const { data: allTags = [] } = useQuery<string[]>({
    queryKey: ["/api/tags"],
  });

  const filteredSuggestions = tagInput.length > 0
    ? allTags
        .filter(
          (t) =>
            t.toLowerCase().includes(tagInput.toLowerCase()) &&
            !watchedTags.includes(t)
        )
        .slice(0, 8)
    : [];

  const [isEnhancing, setIsEnhancing] = useState(false);

  const handleStreamEnhance = async (data: { content: string; type: string }) => {
    setIsEnhancing(true);
    const previousContent = form.getValues("content");
    setOriginalContent(previousContent);
    form.setValue("content", "");

    try {
      const response = await fetch("/api/enhance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to enhance");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader");
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith("data: ")) {
            try {
              const parsed = JSON.parse(trimmed.slice(6));
              if (parsed.content) {
                accumulated += parsed.content;
                form.setValue("content", accumulated);
              }
              if (parsed.done) {
                setEnhancedContent(accumulated);
                toast({ description: "Content enhanced by AI" });
              }
              if (parsed.error) {
                throw new Error(parsed.error);
              }
            } catch {}
          }
        }
      }
    } catch {
      form.setValue("content", previousContent || data.content);
      setOriginalContent(null);
      toast({ description: "Failed to enhance content", variant: "destructive" });
    }
    setIsEnhancing(false);
  };

  const createMutation = useMutation({
    mutationFn: async (data: CreateFormValues & { status: string }) => {
      if (isEditMode && editId) {
        const res = await apiRequest("PATCH", `/api/prompts/${editId}`, data);
        return res.json();
      }
      const res = await apiRequest("POST", "/api/prompts", data);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/prompts"] });
      if (isEditMode) {
        queryClient.invalidateQueries({ queryKey: ["/api/prompts", editId] });
      }
      toast({ description: data.status === "published" ? "Published successfully" : "Saved as draft" });
      setPendingAction(null);
      navigate(`/p/${data.id}`);
    },
    onError: () => {
      setPendingAction(null);
      toast({ description: "Failed to save", variant: "destructive" });
    },
  });

  const handleAddTag = useCallback(
    (tag: string) => {
      const trimmed = tag.trim().toLowerCase();
      if (trimmed && !watchedTags.includes(trimmed) && watchedTags.length < 5) {
        form.setValue("tags", [...watchedTags, trimmed]);
      }
      setTagInput("");
      setShowTagSuggestions(false);
    },
    [watchedTags, form]
  );

  const handleRemoveTag = useCallback(
    (tag: string) => {
      form.setValue(
        "tags",
        watchedTags.filter((t) => t !== tag)
      );
    },
    [watchedTags, form]
  );

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (tagInput.trim()) {
        handleAddTag(tagInput);
      }
    }
    if (e.key === "Backspace" && !tagInput && watchedTags.length > 0) {
      handleRemoveTag(watchedTags[watchedTags.length - 1]);
    }
  };

  const handleEnhance = () => {
    const content = form.getValues("content");
    if (!content.trim()) {
      toast({ description: "Add some content first", variant: "destructive" });
      return;
    }
    handleStreamEnhance({ content, type: watchedType });
  };

  const handleRevertEnhance = () => {
    if (originalContent !== null) {
      form.setValue("content", originalContent);
      setEnhancedContent(null);
      setOriginalContent(null);
      toast({ description: "Reverted to original" });
    }
  };

  const handlePublish = () => {
    setPendingAction("publish");
    form.handleSubmit((values) => {
      createMutation.mutate({ ...values, status: "published" });
    })();
  };

  const handleSaveDraft = () => {
    const values = form.getValues();
    if (!values.title.trim()) {
      toast({ description: "Title is required to save a draft", variant: "destructive" });
      return;
    }
    setPendingAction("draft");
    createMutation.mutate({
      ...values,
      description: values.description || "",
      content: values.content || "",
      status: "draft",
    });
  };

  const canProceedToStep2 = watchedType === "prompt" || watchedType === "persona" || watchedType === "rules";
  const canProceedToStep3 =
    watchedTitle.trim().length > 0 &&
    watchedDescription.trim().length > 0 &&
    watchedContent.trim().length > 0;

  if (authLoading || (isEditMode && editLoading)) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const typeLabel = watchedType === "persona" ? "Agent Persona" : watchedType === "rules" ? "Rules" : "Prompt";

  return (
    <div className="mx-auto max-w-3xl px-6 py-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold" data-testid="text-page-title">
          {isEditMode ? `Edit ${typeLabel}` : `Create New ${typeLabel}`}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {isEditMode ? "Update your content" : "Share your prompt or agent persona with the community"}
        </p>
      </div>

      <div className="flex items-center gap-2 mb-8" data-testid="stepper">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center gap-2">
            <div
              className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium transition-colors ${
                step === s
                  ? "bg-primary text-primary-foreground"
                  : step > s
                  ? "bg-primary/20 text-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
              data-testid={`step-indicator-${s}`}
            >
              {step > s ? <Check className="w-4 h-4" /> : s}
            </div>
            <span
              className={`text-sm hidden sm:inline ${
                step === s ? "font-medium" : "text-muted-foreground"
              }`}
            >
              {s === 1 ? "Type" : s === 2 ? "Details" : "Preview"}
            </span>
            {s < 3 && (
              <div className="w-8 h-px bg-border sm:w-12" />
            )}
          </div>
        ))}
      </div>

      <Form {...form}>
        <form onSubmit={(e) => e.preventDefault()}>
          {step === 1 && (
            <StepTypeSelection
              selectedType={watchedType}
              onSelectType={(type) => form.setValue("type", type)}
              onNext={() => setStep(2)}
              canProceed={canProceedToStep2}
            />
          )}

          {step === 2 && (
            <StepEditor
              form={form}
              tagInput={tagInput}
              setTagInput={setTagInput}
              showTagSuggestions={showTagSuggestions}
              setShowTagSuggestions={setShowTagSuggestions}
              filteredSuggestions={filteredSuggestions}
              watchedTags={watchedTags}
              watchedDescription={watchedDescription}
              watchedType={watchedType}
              enhancedContent={enhancedContent}
              handleAddTag={handleAddTag}
              handleRemoveTag={handleRemoveTag}
              handleTagKeyDown={handleTagKeyDown}
              handleEnhance={handleEnhance}
              handleRevertEnhance={handleRevertEnhance}
              isEnhancing={isEnhancing}
              onBack={() => setStep(1)}
              onNext={() => setStep(3)}
              canProceed={canProceedToStep3}
            />
          )}

          {step === 3 && (
            <StepPreview
              type={watchedType}
              title={watchedTitle}
              description={watchedDescription}
              content={watchedContent}
              tags={watchedTags}
              onBack={() => setStep(2)}
              onPublish={handlePublish}
              onSaveDraft={handleSaveDraft}
              isSubmitting={createMutation.isPending}
              pendingAction={pendingAction}
              user={user}
            />
          )}
        </form>
      </Form>
    </div>
  );
}

function StepTypeSelection({
  selectedType,
  onSelectType,
  onNext,
  canProceed,
}: {
  selectedType: string;
  onSelectType: (type: "prompt" | "persona" | "rules") => void;
  onNext: () => void;
  canProceed: boolean;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold mb-1">What are you creating?</h2>
        <p className="text-sm text-muted-foreground">
          Choose the type of content you want to share
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card
          className={`cursor-pointer p-6 hover-elevate active-elevate-2 transition-colors ${
            selectedType === "prompt"
              ? "ring-2 ring-primary"
              : ""
          }`}
          onClick={() => onSelectType("prompt")}
          data-testid="card-type-prompt"
        >
          <div className="flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <MessageSquare className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h3 className="font-semibold mb-1">Prompt</h3>
              <p className="text-sm text-muted-foreground">
                A reusable prompt template for AI models like ChatGPT, Claude, or others
              </p>
            </div>
            <Badge
              variant="outline"
              className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 no-default-hover-elevate no-default-active-elevate"
            >
              Prompt
            </Badge>
          </div>
        </Card>

        <Card
          className={`cursor-pointer p-6 hover-elevate active-elevate-2 transition-colors ${
            selectedType === "persona"
              ? "ring-2 ring-primary"
              : ""
          }`}
          onClick={() => onSelectType("persona")}
          data-testid="card-type-persona"
        >
          <div className="flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
              <User className="w-6 h-6 text-violet-600 dark:text-violet-400" />
            </div>
            <div>
              <h3 className="font-semibold mb-1">Agent Persona</h3>
              <p className="text-sm text-muted-foreground">
                A system prompt or persona definition for an AI agent (e.g. SOULS.md, CLAUDE.md, AGENT.md)
              </p>
            </div>
            <Badge
              variant="secondary"
              className="bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300 no-default-hover-elevate no-default-active-elevate"
            >
              Agent Persona
            </Badge>
          </div>
        </Card>

        <Card
          className={`cursor-pointer p-6 hover-elevate active-elevate-2 transition-colors ${
            selectedType === "rules"
              ? "ring-2 ring-primary"
              : ""
          }`}
          onClick={() => onSelectType("rules")}
          data-testid="card-type-rules"
        >
          <div className="flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
              <BookMarked className="w-6 h-6 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <h3 className="font-semibold mb-1">Rules</h3>
              <p className="text-sm text-muted-foreground">
                Configuration rules for AI coding agents (e.g. .cursorrules, .clinerules, RULES.md, AGENT.md)
              </p>
            </div>
            <Badge
              variant="outline"
              className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300 no-default-hover-elevate no-default-active-elevate"
            >
              Rules
            </Badge>
          </div>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button
          onClick={onNext}
          disabled={!canProceed}
          data-testid="button-next-step1"
        >
          Next
          <ArrowRight className="w-4 h-4 ml-1" />
        </Button>
      </div>
    </div>
  );
}

function StepEditor({
  form,
  tagInput,
  setTagInput,
  showTagSuggestions,
  setShowTagSuggestions,
  filteredSuggestions,
  watchedTags,
  watchedDescription,
  watchedType,
  enhancedContent,
  handleAddTag,
  handleRemoveTag,
  handleTagKeyDown,
  handleEnhance,
  handleRevertEnhance,
  isEnhancing,
  onBack,
  onNext,
  canProceed,
}: {
  form: ReturnType<typeof useForm<CreateFormValues>>;
  tagInput: string;
  setTagInput: (v: string) => void;
  showTagSuggestions: boolean;
  setShowTagSuggestions: (v: boolean) => void;
  filteredSuggestions: string[];
  watchedTags: string[];
  watchedDescription: string;
  watchedType: string;
  enhancedContent: string | null;
  handleAddTag: (tag: string) => void;
  handleRemoveTag: (tag: string) => void;
  handleTagKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  handleEnhance: () => void;
  handleRevertEnhance: () => void;
  isEnhancing: boolean;
  onBack: () => void;
  onNext: () => void;
  canProceed: boolean;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold mb-1">
          {watchedType === "persona" ? "Agent Persona" : watchedType === "rules" ? "Rules" : "Prompt"} Details
        </h2>
        <p className="text-sm text-muted-foreground">
          Fill in the details for your {watchedType === "persona" ? "agent persona" : watchedType === "rules" ? "rules" : "prompt"}
        </p>
      </div>

      <FormField
        control={form.control}
        name="title"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Title</FormLabel>
            <FormControl>
              <Input
                placeholder={
                  watchedType === "persona"
                    ? "e.g., Expert Code Reviewer"
                    : "e.g., Blog Post Generator"
                }
                {...field}
                data-testid="input-title"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <FormLabel>Description</FormLabel>
              <span
                className={`text-xs ${
                  watchedDescription.length > 300
                    ? "text-destructive"
                    : "text-muted-foreground"
                }`}
                data-testid="text-description-counter"
              >
                {watchedDescription.length}/300
              </span>
            </div>
            <FormControl>
              <Textarea
                placeholder="Briefly describe what this does and when to use it..."
                className="resize-none"
                rows={3}
                {...field}
                data-testid="input-description"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="space-y-2">
        <Label>Tags (max 5)</Label>
        <div className="flex items-center gap-1.5 flex-wrap mb-2">
          {watchedTags.map((tag) => (
            <Badge
              key={tag}
              variant="secondary"
              className="gap-1 no-default-hover-elevate no-default-active-elevate"
              data-testid={`badge-tag-${tag}`}
            >
              {tag}
              <button
                type="button"
                onClick={() => handleRemoveTag(tag)}
                className="ml-0.5"
                data-testid={`button-remove-tag-${tag}`}
              >
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
        </div>
        <div className="relative">
          <Input
            placeholder={
              watchedTags.length >= 5
                ? "Maximum tags reached"
                : "Type a tag and press Enter..."
            }
            value={tagInput}
            onChange={(e) => {
              setTagInput(e.target.value);
              setShowTagSuggestions(true);
            }}
            onKeyDown={handleTagKeyDown}
            onFocus={() => setShowTagSuggestions(true)}
            onBlur={() => setTimeout(() => setShowTagSuggestions(false), 200)}
            disabled={watchedTags.length >= 5}
            data-testid="input-tags"
          />
          {showTagSuggestions && filteredSuggestions.length > 0 && (
            <Card className="absolute z-50 top-full mt-1 left-0 right-0 p-1 max-h-48 overflow-y-auto">
              {filteredSuggestions.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="w-full text-left px-3 py-1.5 text-sm rounded-md hover-elevate active-elevate-2"
                  onClick={() => handleAddTag(tag)}
                  data-testid={`button-suggest-tag-${tag}`}
                >
                  {tag}
                </button>
              ))}
            </Card>
          )}
        </div>
      </div>

      <FormField
        control={form.control}
        name="content"
        render={({ field }) => (
          <FormItem>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <FormLabel>Content</FormLabel>
              <div className="flex items-center gap-1">
                {enhancedContent !== null && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRevertEnhance}
                    data-testid="button-revert-enhance"
                  >
                    <Undo2 className="w-3.5 h-3.5 mr-1" />
                    Revert
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleEnhance}
                  disabled={isEnhancing}
                  data-testid="button-enhance"
                >
                  {isEnhancing ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 mr-1" />
                  )}
                  AI Enhance
                </Button>
              </div>
            </div>
            <FormControl>
              <Textarea
                placeholder={
                  watchedType === "persona"
                    ? "You are an expert...\n\nYour role is to...\n\nRules:\n1. ...\n2. ..."
                    : watchedType === "rules"
                    ? "# Project Rules\n\n## Code Style\n- ...\n\n## Conventions\n- ..."
                    : "Write a [type] about [topic]...\n\nInclude:\n- ...\n- ..."
                }
                className="font-mono text-sm min-h-[280px] resize-y"
                {...field}
                data-testid="input-content"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={onBack}
          data-testid="button-back-step2"
        >
          <ArrowLeft className="w-4 h-4 mr-1" />
          Back
        </Button>
        <Button
          type="button"
          onClick={onNext}
          disabled={!canProceed}
          data-testid="button-next-step2"
        >
          Preview
          <ArrowRight className="w-4 h-4 ml-1" />
        </Button>
      </div>
    </div>
  );
}

function StepPreview({
  type,
  title,
  description,
  content,
  tags,
  onBack,
  onPublish,
  onSaveDraft,
  isSubmitting,
  pendingAction,
  user,
}: {
  type: string;
  title: string;
  description: string;
  content: string;
  tags: string[];
  onBack: () => void;
  onPublish: () => void;
  onSaveDraft: () => void;
  isSubmitting: boolean;
  pendingAction: "draft" | "publish" | null;
  user: User | null | undefined;
}) {
  const typeLabel = type === "persona" ? "Agent Persona" : type === "rules" ? "Rules" : "Prompt";
  const typeColor =
    type === "persona"
      ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300"
      : type === "rules"
      ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
      : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300";

  const authorName = user
    ? [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email || "Anonymous"
    : "Anonymous";
  const authorInitials = user
    ? ((user.firstName?.[0] || "") + (user.lastName?.[0] || "")).toUpperCase() || "A"
    : "A";

  const isDraftPending = isSubmitting && pendingAction === "draft";
  const isPublishPending = isSubmitting && pendingAction === "publish";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold mb-1">Review & Publish</h2>
        <p className="text-sm text-muted-foreground">
          Preview how your content will appear to others
        </p>
      </div>

      <Card className="p-4" data-testid="card-preview">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <Badge
                variant="outline"
                className={`text-xs ${typeColor} no-default-hover-elevate no-default-active-elevate`}
                data-testid="badge-preview-type"
              >
                {typeLabel}
              </Badge>
              <h3 className="text-sm font-semibold" data-testid="text-preview-title">
                {title || "Untitled"}
              </h3>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0 text-xs text-muted-foreground">
              <span className="hidden sm:inline">by</span>
              <Avatar className="w-4 h-4">
                <AvatarImage src={user?.profileImageUrl || undefined} alt={authorName} />
                <AvatarFallback className="text-[8px]">{authorInitials}</AvatarFallback>
              </Avatar>
              <span className="hidden sm:inline max-w-[100px] truncate" data-testid="text-preview-author">
                {authorName}
              </span>
            </div>
          </div>

          {description && (
            <p className="text-xs text-muted-foreground line-clamp-2" data-testid="text-preview-description">
              {description}
            </p>
          )}

          {tags.length > 0 && (
            <div className="flex items-center gap-1 flex-wrap">
              {tags.map((tag) => (
                <Badge
                  key={tag}
                  variant="secondary"
                  className="text-[10px] no-default-hover-elevate no-default-active-elevate"
                >
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
              <span className="flex items-center gap-1">
                <Star className="w-3 h-3" /> 0
              </span>
              <span className="flex items-center gap-1">
                <Eye className="w-3 h-3" /> 0
              </span>
            </div>
            <div className="flex items-center gap-0.5">
              <Button size="icon" variant="ghost" disabled>
                <Copy className="w-3.5 h-3.5" />
              </Button>
              <Button size="icon" variant="ghost" disabled>
                <Download className="w-3.5 h-3.5" />
              </Button>
              <Button size="icon" variant="ghost" disabled>
                <Star className="w-3.5 h-3.5" />
              </Button>
              <Button size="icon" variant="ghost" disabled>
                <Share2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <div>
        <Label className="mb-2 block text-sm font-medium">Content Preview</Label>
        <Card className="p-4" data-testid="card-content-preview">
          <pre className="font-mono text-sm whitespace-pre-wrap break-words text-foreground max-h-64 overflow-y-auto">
            {content}
          </pre>
        </Card>
      </div>

      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={onBack}
          disabled={isSubmitting}
          data-testid="button-back-step3"
        >
          <ArrowLeft className="w-4 h-4 mr-1" />
          Back
        </Button>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            variant="outline"
            onClick={onSaveDraft}
            disabled={isSubmitting}
            data-testid="button-save-draft"
          >
            {isDraftPending ? (
              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
            ) : (
              <Save className="w-4 h-4 mr-1" />
            )}
            Save as Draft
          </Button>
          <Button
            type="button"
            onClick={onPublish}
            disabled={isSubmitting}
            data-testid="button-publish"
          >
            {isPublishPending ? (
              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
            ) : (
              <Send className="w-4 h-4 mr-1" />
            )}
            Publish
          </Button>
        </div>
      </div>
    </div>
  );
}

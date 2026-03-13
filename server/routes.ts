import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { isAuthenticated } from "./replit_integrations/auth";
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY!,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

const MODEL_CONFIG: Record<string, { provider: string; model: string; credits: number }> = {
  "gpt-4o": { provider: "openai", model: "gpt-4o", credits: 3 },
  "gpt-3.5-turbo": { provider: "openai", model: "gpt-3.5-turbo", credits: 1 },
  "claude-sonnet": { provider: "anthropic", model: "claude-sonnet-4-6", credits: 3 },
  "claude-opus": { provider: "anthropic", model: "claude-opus-4-6", credits: 8 },
  "claude-haiku": { provider: "anthropic", model: "claude-haiku-4-5", credits: 1 },
};

function parseId(value: string): number | null {
  const id = parseInt(value, 10);
  return Number.isNaN(id) || id <= 0 ? null : id;
}

function sanitizeTag(tag: string): string {
  return tag.toLowerCase().replace(/<[^>]*>/g, "").trim();
}

const createPromptSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(300).default(""),
  content: z.string().default(""),
  type: z.enum(["prompt", "persona", "rules"]).default("prompt"),
  tags: z.array(z.string().max(50).transform(sanitizeTag).pipe(z.string().min(1))).max(10).default([]),
  status: z.enum(["draft", "published"]).default("draft"),
});

const updatePromptSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(300).optional(),
  content: z.string().optional(),
  type: z.enum(["prompt", "persona", "rules"]).optional(),
  tags: z.array(z.string().max(50).transform(sanitizeTag).pipe(z.string().min(1))).max(10).optional(),
  status: z.enum(["draft", "published"]).optional(),
});

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim()
    .substring(0, 200);
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Feed
  app.get("/api/feed", async (req, res) => {
    try {
      const period = (req.query.period as string) || "all";
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;
      const items = await storage.getFeed(period, limit, offset);
      res.json(items);
    } catch (error) {
      console.error("Error fetching feed:", error);
      res.status(500).json({ message: "Failed to fetch feed" });
    }
  });

  // Search
  app.get("/api/search", async (req, res) => {
    try {
      const query = (req.query.q as string) || "";
      const type = req.query.type as string;
      const sort = req.query.sort as string;
      const tag = req.query.tag as string;
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;
      const results = await storage.searchPrompts(query, type, sort, tag, limit, offset);
      res.json(results);
    } catch (error) {
      console.error("Error searching:", error);
      res.status(500).json({ message: "Failed to search" });
    }
  });

  // Tags
  app.get("/api/tags", async (_req, res) => {
    try {
      const tags = await storage.getAllTags();
      res.json(tags);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch tags" });
    }
  });

  app.get("/api/tags/trending", async (_req, res) => {
    try {
      const tags = await storage.getTrendingTags(15);
      res.json(tags);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch trending tags" });
    }
  });

  // Top creators
  app.get("/api/creators/top", async (_req, res) => {
    try {
      const creators = await storage.getTopCreators(5);
      res.json(creators);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch top creators" });
    }
  });

  // Single prompt
  app.get("/api/prompts/:id", async (req: any, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const prompt = await storage.getPromptById(id);
      if (!prompt) {
        return res.status(404).json({ message: "Not found" });
      }
      if (prompt.status === "draft") {
        const userId = req.user?.claims?.sub;
        if (!userId || prompt.userId !== userId) {
          return res.status(404).json({ message: "Not found" });
        }
      }
      res.json(prompt);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch prompt" });
    }
  });

  // Create prompt
  app.post("/api/prompts", isAuthenticated, async (req: any, res) => {
    try {
      const parsed = createPromptSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.flatten() });
      }
      const userId = req.user.claims.sub;
      const { title, description, content, type, tags, status } = parsed.data;
      const slug = slugify(title) + "-" + Date.now().toString(36);
      const prompt = await storage.createPrompt({
        userId,
        title,
        description,
        content,
        type,
        tags,
        slug,
        status,
      });
      res.status(201).json(prompt);
    } catch (error) {
      console.error("Error creating prompt:", error);
      res.status(500).json({ message: "Failed to create prompt" });
    }
  });

  // Update prompt
  app.patch("/api/prompts/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user.claims.sub;
      const prompt = await storage.getPromptById(id);
      if (!prompt || prompt.userId !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }
      const parsed = updatePromptSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.flatten() });
      }
      const updated = await storage.updatePrompt(id, parsed.data);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update prompt" });
    }
  });

  // Delete prompt
  app.delete("/api/prompts/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user.claims.sub;
      const prompt = await storage.getPromptById(id);
      if (!prompt || prompt.userId !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }
      await storage.deletePrompt(id);
      res.json({ message: "Deleted" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete prompt" });
    }
  });

  // Track engagement
  app.post("/api/prompts/:id/track", async (req, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const { event } = req.body;
      if (!["view", "copy", "download", "run", "share"].includes(event)) {
        return res.status(400).json({ message: "Invalid event" });
      }
      await storage.trackEngagement(id, event);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to track engagement" });
    }
  });

  // Toggle star (also syncs with Favourites collection)
  app.post("/api/prompts/:id/star", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user.claims.sub;
      const starred = await storage.toggleStar(userId, id);
      const favCollection = await storage.getOrCreateFavouritesCollection(userId);
      if (starred) {
        const alreadyIn = await storage.isInCollection(favCollection.id, id);
        if (!alreadyIn) {
          await storage.addToCollection(favCollection.id, id);
        }
      } else {
        await storage.removeFromCollection(favCollection.id, id);
      }
      res.json({ starred });
    } catch (error) {
      res.status(500).json({ message: "Failed to toggle star" });
    }
  });

  // Check if starred
  app.get("/api/prompts/:id/starred", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user.claims.sub;
      const starred = await storage.isStarred(userId, id);
      res.json({ starred });
    } catch (error) {
      res.status(500).json({ message: "Failed to check star" });
    }
  });

  // User starred prompt IDs
  app.get("/api/stars", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const ids = await storage.getUserStarredPromptIds(userId);
      res.json(ids);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch stars" });
    }
  });

  // Comments
  app.get("/api/prompts/:id/comments", async (req, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const commentsList = await storage.getCommentsByPromptId(id);
      res.json(commentsList);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch comments" });
    }
  });

  app.post("/api/prompts/:id/comments", isAuthenticated, async (req: any, res) => {
    try {
      const promptId = parseId(req.params.id);
      if (!promptId) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user.claims.sub;
      const { content, parentId } = req.body;
      if (!content || typeof content !== "string" || content.trim().length === 0) {
        return res.status(400).json({ message: "Content is required" });
      }
      if (content.trim().length > 2000) {
        return res.status(400).json({ message: "Comment must be 2000 characters or less" });
      }
      const comment = await storage.createComment({
        userId,
        promptId,
        content: content.trim(),
        parentId: parentId || null,
      });
      res.status(201).json(comment);
    } catch (error) {
      res.status(500).json({ message: "Failed to create comment" });
    }
  });

  app.delete("/api/comments/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user.claims.sub;
      const comment = await storage.getCommentById(id);
      if (!comment) {
        return res.status(404).json({ message: "Comment not found" });
      }
      if (comment.userId !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }
      await storage.deleteComment(id);
      res.json({ message: "Deleted" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete comment" });
    }
  });

  // Collections
  app.get("/api/collections", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const cols = await storage.getCollectionsByUserId(userId);
      res.json(cols);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch collections" });
    }
  });

  app.post("/api/collections", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { name } = req.body;
      if (!name || typeof name !== "string" || name.trim().length === 0) {
        return res.status(400).json({ message: "Name is required" });
      }
      const collection = await storage.createCollection({ userId, name: name.trim() });
      res.status(201).json(collection);
    } catch (error) {
      res.status(500).json({ message: "Failed to create collection" });
    }
  });

  app.patch("/api/collections/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user.claims.sub;
      const { name } = req.body;
      if (!name || typeof name !== "string" || !name.trim()) {
        return res.status(400).json({ message: "Name is required" });
      }
      const collection = await storage.getCollectionById(id);
      if (!collection) return res.status(404).json({ message: "Collection not found" });
      if (collection.userId !== userId) return res.status(403).json({ message: "Forbidden" });
      if (collection.isDefault) return res.status(400).json({ message: "Cannot rename the Favourites collection" });
      const updated = await storage.updateCollectionName(id, name.trim());
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to rename collection" });
    }
  });

  app.delete("/api/collections/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user.claims.sub;
      const collection = await storage.getCollectionById(id);
      if (!collection) {
        return res.status(404).json({ message: "Collection not found" });
      }
      if (collection.userId !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }
      if (collection.isDefault) {
        return res.status(400).json({ message: "Cannot delete the Favourites collection" });
      }
      await storage.deleteCollection(id);
      res.json({ message: "Deleted" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete collection" });
    }
  });

  app.get("/api/prompts/:id/collections", isAuthenticated, async (req: any, res) => {
    try {
      const promptId = parseId(req.params.id);
      if (!promptId) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user.claims.sub;
      const collectionIds = await storage.getPromptCollectionIds(userId, promptId);
      res.json(collectionIds);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch prompt collections" });
    }
  });

  app.get("/api/collections/:id/items", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user.claims.sub;
      const collection = await storage.getCollectionById(id);
      if (!collection || collection.userId !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }
      const items = await storage.getCollectionItems(id);
      res.json(items);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch collection items" });
    }
  });

  app.post("/api/collections/:id/items", isAuthenticated, async (req: any, res) => {
    try {
      const collectionId = parseId(req.params.id);
      if (!collectionId) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user.claims.sub;
      const collection = await storage.getCollectionById(collectionId);
      if (!collection || collection.userId !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }
      const { promptId } = req.body;
      if (!promptId || typeof promptId !== "number") {
        return res.status(400).json({ message: "promptId is required" });
      }
      const item = await storage.addToCollection(collectionId, promptId);
      res.status(201).json(item);
    } catch (error) {
      res.status(500).json({ message: "Failed to add to collection" });
    }
  });

  app.delete("/api/collections/:collectionId/items/:promptId", isAuthenticated, async (req: any, res) => {
    try {
      const collectionId = parseId(req.params.collectionId);
      const promptId = parseId(req.params.promptId);
      if (!collectionId || !promptId) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user.claims.sub;
      const collection = await storage.getCollectionById(collectionId);
      if (!collection || collection.userId !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }
      await storage.removeFromCollection(collectionId, promptId);
      res.json({ message: "Removed" });
    } catch (error) {
      res.status(500).json({ message: "Failed to remove from collection" });
    }
  });

  // User profile
  app.get("/api/users/:id", async (req, res) => {
    try {
      const user = await storage.getUserById(req.params.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      const stats = await storage.getUserStats(req.params.id);
      res.json({ ...user, ...stats });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.get("/api/users/:id/prompts", async (req, res) => {
    try {
      const userPrompts = await storage.getPromptsByUserId(req.params.id, false);
      res.json(userPrompts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user prompts" });
    }
  });

  // Dashboard
  app.get("/api/dashboard/stats", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const stats = await storage.getDashboardStats(userId);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  app.get("/api/dashboard/analytics", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const analytics = await storage.getDashboardAnalytics(userId);
      res.json(analytics);
    } catch (error) {
      console.error("Error fetching dashboard analytics:", error);
      res.status(500).json({ message: "Failed to fetch dashboard analytics" });
    }
  });

  app.get("/api/dashboard/prompts", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const userPrompts = await storage.getPromptsByUserId(userId, true);
      res.json(userPrompts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch dashboard prompts" });
    }
  });

  // AI Enhance (streaming)
  app.post("/api/enhance", isAuthenticated, async (req: any, res) => {
    try {
      const { content, type } = req.body;
      if (!content) {
        return res.status(400).json({ message: "Content is required" });
      }

      const systemPrompt = type === "persona"
        ? `You are an expert AI persona designer. Improve the following agent persona/system prompt to be more effective, well-structured, and clear. Maintain the original intent but enhance:
- Clarity and precision of instructions
- Logical structure and organization
- Specificity of behavioral guidelines
- Edge case handling
Return ONLY the improved persona text, nothing else.`
        : `You are an expert prompt engineer. Improve the following prompt to be more effective and well-structured. Maintain the original intent but enhance:
- Clarity and precision
- Structure and formatting
- Specificity of instructions
- Variable placeholders where appropriate
Return ONLY the improved prompt text, nothing else.`;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content },
        ],
        max_tokens: 4096,
        stream: true,
      });

      for await (const chunk of stream) {
        const text = chunk.choices[0]?.delta?.content;
        if (text) {
          res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error enhancing:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Failed to enhance" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ message: "Failed to enhance content" });
      }
    }
  });

  // Prompt Run (streaming)
  app.post("/api/run", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { promptId, collectionId, systemPrompt: rawSystemPrompt, model: modelKey, userInput } = req.body;

      if (!modelKey || !MODEL_CONFIG[modelKey]) {
        return res.status(400).json({ message: "Invalid model" });
      }
      if (!userInput || typeof userInput !== "string") {
        return res.status(400).json({ message: "userInput is required" });
      }

      const config = MODEL_CONFIG[modelKey];

      await storage.ensureUserCredits(userId);
      const balance = await storage.getCreditBalance(userId);
      if (balance < config.credits) {
        return res.status(402).json({ message: "Insufficient credits", required: config.credits, balance });
      }

      let systemPrompt = rawSystemPrompt || "";
      if (promptId) {
        const prompt = await storage.getPromptById(promptId);
        if (prompt) systemPrompt = prompt.content;
      }
      if (collectionId) {
        const items = await storage.getCollectionItems(collectionId);
        if (items.length > 0) {
          const contextParts = items.map((p, i) => `--- Context ${i + 1}: ${p.title} ---\n${p.content}`);
          systemPrompt = contextParts.join("\n\n") + (systemPrompt ? `\n\n--- Primary Prompt ---\n${systemPrompt}` : "");
        }
      }

      const deducted = await storage.deductCredits(userId, config.credits, `Run: ${modelKey}`);
      if (!deducted) {
        return res.status(402).json({ message: "Insufficient credits" });
      }

      const run = await storage.createPromptRun({
        userId,
        promptId: promptId || null,
        collectionId: collectionId || null,
        model: modelKey,
        provider: config.provider,
        userInput,
        systemPrompt,
        creditCost: config.credits,
      });

      if (promptId) {
        await storage.trackEngagement(promptId, "run");
        const prompt = await storage.getPromptById(promptId);
        if (prompt && prompt.userId !== userId) {
          const earning = Math.max(1, Math.floor(config.credits * 0.3));
          await storage.addCredits(prompt.userId, earning, "earning", `Prompt run: ${prompt.title}`);
        }
      }

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.write(`data: ${JSON.stringify({ runId: run.id, model: modelKey, creditCost: config.credits })}\n\n`);

      let fullOutput = "";
      const startTime = Date.now();

      try {
        if (config.provider === "openai") {
          const stream = await openai.chat.completions.create({
            model: config.model,
            messages: [
              ...(systemPrompt ? [{ role: "system" as const, content: systemPrompt }] : []),
              { role: "user" as const, content: userInput },
            ],
            max_tokens: 4096,
            stream: true,
          });
          for await (const chunk of stream) {
            const text = chunk.choices[0]?.delta?.content;
            if (text) {
              fullOutput += text;
              res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
            }
          }
        } else {
          const stream = anthropic.messages.stream({
            model: config.model,
            max_tokens: 8192,
            ...(systemPrompt ? { system: systemPrompt } : {}),
            messages: [{ role: "user", content: userInput }],
          });
          for await (const event of stream) {
            if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
              const text = event.delta.text;
              if (text) {
                fullOutput += text;
                res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
              }
            }
          }
        }
      } catch (streamError) {
        console.error("Stream error:", streamError);
        res.write(`data: ${JSON.stringify({ error: "Stream failed" })}\n\n`);
      }

      const latencyMs = Date.now() - startTime;
      const tokenCount = Math.ceil((systemPrompt.length + userInput.length + fullOutput.length) / 4);

      await storage.updatePromptRun(run.id, { output: fullOutput, tokenCount, latencyMs });

      let scores = null;
      try {
        const scoreResponse = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: `You are an evaluator. Score the following AI response on three dimensions from 0-100. Return ONLY valid JSON: {"relevance": <number>, "coherence": <number>, "helpfulness": <number>}` },
            { role: "user", content: `User Input: ${userInput.substring(0, 500)}\n\nAI Response: ${fullOutput.substring(0, 2000)}` },
          ],
          max_tokens: 100,
        });
        const scoreText = scoreResponse.choices[0]?.message?.content || "";
        const parsed = JSON.parse(scoreText);
        if (parsed.relevance && parsed.coherence && parsed.helpfulness) {
          scores = { relevance: Math.min(100, Math.max(0, parsed.relevance)), coherence: Math.min(100, Math.max(0, parsed.coherence)), helpfulness: Math.min(100, Math.max(0, parsed.helpfulness)) };
          await storage.updatePromptRun(run.id, { scores });
        }
      } catch {}

      res.write(`data: ${JSON.stringify({ done: true, runId: run.id, scores, latencyMs, tokenCount })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error running prompt:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Run failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ message: "Failed to run prompt" });
      }
    }
  });

  // Playground: run multiple prompts against one model
  app.post("/api/run/playground", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { promptIds, model: modelKey, userInput } = req.body;

      if (!modelKey || !MODEL_CONFIG[modelKey]) {
        return res.status(400).json({ message: "Invalid model" });
      }
      if (!userInput || typeof userInput !== "string") {
        return res.status(400).json({ message: "userInput is required" });
      }
      if (!Array.isArray(promptIds) || promptIds.length < 1 || promptIds.length > 5) {
        return res.status(400).json({ message: "Select 1-5 prompts" });
      }

      const config = MODEL_CONFIG[modelKey];
      const totalCost = config.credits * promptIds.length;

      await storage.ensureUserCredits(userId);
      const balance = await storage.getCreditBalance(userId);
      if (balance < totalCost) {
        return res.status(402).json({ message: "Insufficient credits", required: totalCost, balance });
      }

      const promptsData = await Promise.all(promptIds.map((id: number) => storage.getPromptById(id)));
      const validPrompts = promptsData.filter((p): p is NonNullable<typeof p> => p != null);
      if (validPrompts.length === 0) {
        return res.status(400).json({ message: "No valid prompts found" });
      }

      const comparison = await storage.createRunComparison(userId, `Playground: ${validPrompts.map(p => p.title).join(" vs ")}`);

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.write(`data: ${JSON.stringify({ comparisonId: comparison.id, promptCount: validPrompts.length })}\n\n`);

      const allOutputs: { promptId: number; promptTitle: string; output: string }[] = [];

      for (const prompt of validPrompts) {
        const deducted = await storage.deductCredits(userId, config.credits, `Playground run: ${prompt.title} (${modelKey})`);
        if (!deducted) {
          res.write(`data: ${JSON.stringify({ error: `Insufficient credits for ${prompt.title}` })}\n\n`);
          continue;
        }

        const run = await storage.createPromptRun({
          userId, promptId: prompt.id, collectionId: null,
          model: modelKey, provider: config.provider, userInput,
          systemPrompt: prompt.content, creditCost: config.credits,
        });
        await storage.addComparisonRun(comparison.id, run.id);

        res.write(`data: ${JSON.stringify({ promptStart: prompt.id, promptTitle: prompt.title, runId: run.id })}\n\n`);

        let fullOutput = "";
        const startTime = Date.now();

        try {
          if (config.provider === "openai") {
            const stream = await openai.chat.completions.create({
              model: config.model,
              messages: [
                { role: "system" as const, content: prompt.content },
                { role: "user" as const, content: userInput },
              ],
              max_tokens: 4096, stream: true,
            });
            for await (const chunk of stream) {
              const text = chunk.choices[0]?.delta?.content;
              if (text) {
                fullOutput += text;
                res.write(`data: ${JSON.stringify({ promptId: prompt.id, content: text })}\n\n`);
              }
            }
          } else {
            const stream = anthropic.messages.stream({
              model: config.model, max_tokens: 8192,
              system: prompt.content,
              messages: [{ role: "user", content: userInput }],
            });
            for await (const event of stream) {
              if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
                const text = event.delta.text;
                if (text) {
                  fullOutput += text;
                  res.write(`data: ${JSON.stringify({ promptId: prompt.id, content: text })}\n\n`);
                }
              }
            }
          }
        } catch (e) {
          console.error(`Stream error for prompt ${prompt.id}:`, e);
        }

        const latencyMs = Date.now() - startTime;
        await storage.updatePromptRun(run.id, { output: fullOutput, latencyMs, tokenCount: Math.ceil(fullOutput.length / 4) });

        let scores = null;
        try {
          const scoreResponse = await openai.chat.completions.create({
            model: "gpt-4o",
            messages: [
              { role: "system", content: `Score the AI response 0-100. Return ONLY JSON: {"relevance": <n>, "coherence": <n>, "helpfulness": <n>}` },
              { role: "user", content: `User Input: ${userInput.substring(0, 500)}\n\nSystem Prompt: ${prompt.content.substring(0, 500)}\n\nResponse: ${fullOutput.substring(0, 2000)}` },
            ],
            max_tokens: 100,
          });
          const parsed = JSON.parse(scoreResponse.choices[0]?.message?.content || "");
          if (parsed.relevance) {
            scores = { relevance: parsed.relevance, coherence: parsed.coherence, helpfulness: parsed.helpfulness };
            await storage.updatePromptRun(run.id, { scores });
          }
        } catch {}

        await storage.trackEngagement(prompt.id, "run");
        if (prompt.userId !== userId) {
          const earning = Math.max(1, Math.floor(config.credits * 0.3));
          await storage.addCredits(prompt.userId, earning, "earning", `Prompt run: ${prompt.title}`);
        }

        allOutputs.push({ promptId: prompt.id, promptTitle: prompt.title, output: fullOutput });
        res.write(`data: ${JSON.stringify({ promptDone: prompt.id, runId: run.id, scores, latencyMs })}\n\n`);
      }

      // LLM Council: comparative scoring across all outputs
      let councilScores = null;
      if (allOutputs.length >= 2) {
        try {
          const councilPrompt = allOutputs.map((o, i) => `--- Output ${i + 1} (promptId=${o.promptId}): "${o.promptTitle}" ---\n${o.output.substring(0, 1500)}`).join("\n\n");
          const councilResponse = await openai.chat.completions.create({
            model: "gpt-4o",
            messages: [
              { role: "system", content: `You are an expert evaluator. Compare the following AI outputs generated from different system prompts for the same user query. Rank them and score each output. Use the exact promptId values provided. Return ONLY valid JSON array: [{"promptId": <exactPromptId>, "rank": <1-N>, "overall": <0-100>, "reasoning": "<1 sentence>"}]` },
              { role: "user", content: `User Query: ${userInput.substring(0, 500)}\n\n${councilPrompt}` },
            ],
            max_tokens: 500,
          });
          councilScores = JSON.parse(councilResponse.choices[0]?.message?.content || "[]");
        } catch {}
      }

      res.write(`data: ${JSON.stringify({ done: true, comparisonId: comparison.id, councilScores })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error in playground:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Playground run failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ message: "Failed to run playground" });
      }
    }
  });

  // Compare models
  app.post("/api/run/compare", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { promptId, systemPrompt: rawSystemPrompt, models, userInput } = req.body;

      if (!Array.isArray(models) || models.length < 2 || models.length > 4) {
        return res.status(400).json({ message: "Select 2-4 models to compare" });
      }
      for (const m of models) {
        if (!MODEL_CONFIG[m]) return res.status(400).json({ message: `Invalid model: ${m}` });
      }

      const totalCost = models.reduce((sum: number, m: string) => sum + MODEL_CONFIG[m].credits, 0);
      await storage.ensureUserCredits(userId);
      const balance = await storage.getCreditBalance(userId);
      if (balance < totalCost) {
        return res.status(402).json({ message: "Insufficient credits", required: totalCost, balance });
      }

      let systemPrompt = rawSystemPrompt || "";
      if (promptId) {
        const prompt = await storage.getPromptById(promptId);
        if (prompt) systemPrompt = prompt.content;
      }

      const comparison = await storage.createRunComparison(userId, `Compare: ${models.join(" vs ")}`);

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.write(`data: ${JSON.stringify({ comparisonId: comparison.id, models })}\n\n`);

      for (const modelKey of models) {
        const config = MODEL_CONFIG[modelKey];
        await storage.deductCredits(userId, config.credits, `Compare run: ${modelKey}`);

        const run = await storage.createPromptRun({
          userId, promptId: promptId || null, collectionId: null,
          model: modelKey, provider: config.provider, userInput, systemPrompt, creditCost: config.credits,
        });
        await storage.addComparisonRun(comparison.id, run.id);

        res.write(`data: ${JSON.stringify({ modelStart: modelKey, runId: run.id })}\n\n`);

        let fullOutput = "";
        const startTime = Date.now();

        try {
          if (config.provider === "openai") {
            const stream = await openai.chat.completions.create({
              model: config.model,
              messages: [
                ...(systemPrompt ? [{ role: "system" as const, content: systemPrompt }] : []),
                { role: "user" as const, content: userInput },
              ],
              max_tokens: 4096, stream: true,
            });
            for await (const chunk of stream) {
              const text = chunk.choices[0]?.delta?.content;
              if (text) {
                fullOutput += text;
                res.write(`data: ${JSON.stringify({ model: modelKey, content: text })}\n\n`);
              }
            }
          } else {
            const stream = anthropic.messages.stream({
              model: config.model, max_tokens: 8192,
              ...(systemPrompt ? { system: systemPrompt } : {}),
              messages: [{ role: "user", content: userInput }],
            });
            for await (const event of stream) {
              if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
                const text = event.delta.text;
                if (text) {
                  fullOutput += text;
                  res.write(`data: ${JSON.stringify({ model: modelKey, content: text })}\n\n`);
                }
              }
            }
          }
        } catch (e) {
          console.error(`Stream error for ${modelKey}:`, e);
        }

        const latencyMs = Date.now() - startTime;
        await storage.updatePromptRun(run.id, { output: fullOutput, latencyMs, tokenCount: Math.ceil((fullOutput.length) / 4) });

        let scores = null;
        try {
          const scoreResponse = await openai.chat.completions.create({
            model: "gpt-4o",
            messages: [
              { role: "system", content: `Score the AI response 0-100. Return ONLY JSON: {"relevance": <n>, "coherence": <n>, "helpfulness": <n>}` },
              { role: "user", content: `Input: ${userInput.substring(0, 500)}\n\nResponse: ${fullOutput.substring(0, 2000)}` },
            ],
            max_tokens: 100,
          });
          const parsed = JSON.parse(scoreResponse.choices[0]?.message?.content || "");
          if (parsed.relevance) {
            scores = { relevance: parsed.relevance, coherence: parsed.coherence, helpfulness: parsed.helpfulness };
            await storage.updatePromptRun(run.id, { scores });
          }
        } catch {}

        res.write(`data: ${JSON.stringify({ modelDone: modelKey, runId: run.id, scores, latencyMs })}\n\n`);
      }

      if (promptId) await storage.trackEngagement(promptId, "run");
      res.write(`data: ${JSON.stringify({ done: true, comparisonId: comparison.id })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error comparing:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Comparison failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ message: "Failed to compare" });
      }
    }
  });

  // Run history
  app.get("/api/runs", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;
      const runs = await storage.getRunsByUserId(userId, limit, offset);
      res.json(runs);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch runs" });
    }
  });

  app.get("/api/runs/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const run = await storage.getPromptRunById(id);
      if (!run) return res.status(404).json({ message: "Not found" });
      res.json(run);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch run" });
    }
  });

  // Comparisons
  app.get("/api/comparisons", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const comparisons = await storage.getComparisonsByUserId(userId);
      res.json(comparisons);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch comparisons" });
    }
  });

  app.get("/api/comparisons/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const comparison = await storage.getComparisonById(id);
      if (!comparison) return res.status(404).json({ message: "Not found" });
      const runs = await storage.getComparisonRuns(id);
      res.json({ ...comparison, runs });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch comparison" });
    }
  });

  // Model config
  app.get("/api/models", (_req, res) => {
    const models = Object.entries(MODEL_CONFIG).map(([key, config]) => ({
      key,
      provider: config.provider,
      model: config.model,
      credits: config.credits,
    }));
    res.json(models);
  });

  // Credits
  app.get("/api/credits/balance", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      await storage.ensureUserCredits(userId);
      const balance = await storage.getCreditBalance(userId);
      res.json({ balance });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch balance" });
    }
  });

  app.get("/api/credits/history", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const history = await storage.getCreditHistory(userId);
      res.json(history);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch credit history" });
    }
  });

  app.post("/api/credits/add", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { amount, tier } = req.body;
      const tiers: Record<string, number> = { starter: 100, pro: 500, power: 1000 };
      const creditsToAdd = tiers[tier] || amount;
      if (!creditsToAdd || creditsToAdd <= 0) {
        return res.status(400).json({ message: "Invalid amount" });
      }
      const tx = await storage.addCredits(userId, creditsToAdd, "purchase", `Purchased ${creditsToAdd} credits (${tier || "custom"})`);
      const balance = await storage.getCreditBalance(userId);
      res.json({ transaction: tx, balance });
    } catch (error) {
      res.status(500).json({ message: "Failed to add credits" });
    }
  });

  // Payouts
  app.get("/api/payouts/eligibility", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const eligibility = await storage.getPayoutEligibility(userId);
      res.json(eligibility);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch eligibility" });
    }
  });

  app.get("/api/payouts", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const payoutList = await storage.getPayoutsByUserId(userId);
      res.json(payoutList);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch payouts" });
    }
  });

  app.post("/api/payouts/request", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { amount } = req.body;
      if (!amount || amount < 50) {
        return res.status(400).json({ message: "Minimum payout is 50 credits" });
      }
      const eligibility = await storage.getPayoutEligibility(userId);
      if (!eligibility.isEligible) {
        return res.status(403).json({ message: "You do not meet the payout eligibility criteria" });
      }
      const balance = await storage.getCreditBalance(userId);
      if (balance < amount) {
        return res.status(402).json({ message: "Insufficient balance" });
      }
      const payout = await storage.createPayout(userId, amount);
      res.json(payout);
    } catch (error) {
      res.status(500).json({ message: "Failed to request payout" });
    }
  });

  // Creator earnings
  app.get("/api/earnings", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const total = await storage.getCreatorEarnings(userId);
      res.json({ totalEarnings: total });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch earnings" });
    }
  });

  return httpServer;
}

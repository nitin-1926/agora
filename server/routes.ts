import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { isAuthenticated } from "./replit_integrations/auth";
import OpenAI from "openai";
import { z } from "zod";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

function parseId(value: string): number | null {
  const id = parseInt(value, 10);
  return Number.isNaN(id) || id <= 0 ? null : id;
}

const createPromptSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(300).default(""),
  content: z.string().default(""),
  type: z.enum(["prompt", "persona"]).default("prompt"),
  tags: z.array(z.string()).max(10).default([]),
  status: z.enum(["draft", "published"]).default("draft"),
});

const updatePromptSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(300).optional(),
  content: z.string().optional(),
  type: z.enum(["prompt", "persona"]).optional(),
  tags: z.array(z.string()).max(10).optional(),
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
  app.get("/api/prompts/:id", async (req, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const prompt = await storage.getPromptById(id);
      if (!prompt) {
        return res.status(404).json({ message: "Not found" });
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

  // Toggle star
  app.post("/api/prompts/:id/star", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user.claims.sub;
      const starred = await storage.toggleStar(userId, id);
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
      await storage.deleteCollection(id);
      res.json({ message: "Deleted" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete collection" });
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

  app.get("/api/dashboard/prompts", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const userPrompts = await storage.getPromptsByUserId(userId, true);
      res.json(userPrompts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch dashboard prompts" });
    }
  });

  // AI Enhance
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

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content },
        ],
        max_tokens: 4096,
      });

      const enhanced = response.choices[0]?.message?.content || content;
      res.json({ enhanced });
    } catch (error) {
      console.error("Error enhancing:", error);
      res.status(500).json({ message: "Failed to enhance content" });
    }
  });

  return httpServer;
}

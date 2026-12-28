/**
 * Runs only with TEST_DATABASE_URL set to a database you can afford to write to:
 *   TEST_DATABASE_URL=postgresql://… npm test
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

const run = randomUUID().slice(0, 8);
const [alice, bob] = [`test-alice-${run}`, `test-bob-${run}`];

test("storage", { skip: !url && "TEST_DATABASE_URL is not set" }, async (t) => {
  const { storage } = await import("@/server/storage");
  const { db } = await import("@/server/db");
  const { withinLimit } = await import("@/server/rate-limit");
  const { createUser, issueCode, redeemCode } = await import("@/server/auth-users");
  const schema = await import("@shared/schema");
  const { eq, inArray, like } = await import("drizzle-orm");

  const publish = (userId: string, status = "published") =>
    storage.createPrompt({ userId, title: "Test", slug: `test-${run}`, content: "secret body", status });

  try {
    await db.insert(schema.users).values([
      { id: alice, email: `${alice}@agora.test`, handle: `alice_${run}` },
      { id: bob, handle: `bob_${run}` },
    ]);

    await t.test("drafts are readable by their owner only, including through a collection", async () => {
      const draft = await publish(alice, "draft");
      assert.equal(await storage.getReadablePrompt(draft.id, bob), undefined);
      assert.equal(await storage.getReadablePrompt(draft.id, null), undefined);
      assert.equal(await storage.getPromptDetail(draft.id, bob), undefined);
      assert.ok(await storage.getReadablePrompt(draft.id, alice));
      const shelf = await storage.createCollection(bob, "Shelf");
      await storage.addToCollection(shelf.id, draft.id);
      assert.deepEqual(await storage.getCollectionCards(shelf.id, bob), []);
      assert.deepEqual(await storage.getCollectionContents(shelf.id, bob), []);
    });

    await t.test("public user data has no email or password hash", async () => {
      const prompt = await publish(alice);
      const payload = JSON.stringify([
        await storage.getPublicUser(`alice_${run}`),
        await storage.getPromptDetail(prompt.id),
        await storage.listPrompts({ q: "secret body" }),
        await storage.getTopCreators(50),
      ]);
      assert.ok(payload.includes(`alice_${run}`));
      assert.ok(!/agora\.test|passwordHash|"email"/.test(payload));
    });

    await t.test("parallel spending can't overdraw", async () => {
      const results = await Promise.all(Array.from({ length: 10 }, () => storage.deductCredits(bob, 5, "test")));
      assert.equal(results.filter(Boolean).length, 4); // 20 welcome credits
      assert.equal(await storage.getCreditBalance(bob), 0);
      const ledger = await storage.getCreditHistory(bob);
      assert.equal(ledger.reduce((sum, tx) => sum + tx.amount, 0), 0);
    });

    await t.test("a beta pack is granted once", async () => {
      const claims = await Promise.all([1, 2, 3].map(() => storage.claimPack(bob, 100, "Beta pack: starter")));
      assert.equal(claims.filter(Boolean).length, 1);
      assert.equal(await storage.getCreditBalance(bob), 100);
    });

    await t.test("parallel stars count once and unstarring returns to zero", async () => {
      const prompt = await publish(alice);
      await Promise.all([1, 2, 3].map(() => storage.starAllByCreator(bob, alice, true)));
      assert.equal((await storage.getPromptById(prompt.id))!.starCount, 1);
      assert.equal((await storage.getUserStats(alice)).stargazers, 1);
      assert.equal(await storage.toggleStar(bob, prompt.id), false);
      assert.equal((await storage.getPromptById(prompt.id))!.starCount, 0);
      const defaults = (await storage.getCollectionsByUserId(bob)).filter((c) => c.isDefault);
      assert.equal(defaults.length, 1);
    });

    await t.test("a fork of a fork credits its parent and the first creator", async () => {
      const root = await publish(alice);
      const fork = await storage.forkPrompt(bob, root);
      assert.equal(fork.status, "draft");
      await storage.updatePrompt(fork.id, { status: "published" });
      const second = await storage.forkPrompt("someone-else", (await storage.getPromptById(fork.id))!);
      const detail = await storage.getPromptDetail(second.id, "someone-else");
      assert.equal(detail!.parent!.id, fork.id);
      assert.equal(detail!.parent!.author!.id, bob);
      assert.equal(detail!.origin!.id, alice);
      assert.deepEqual((await storage.getPromptDetail(root.id))!.forks.map((f) => f.id), [fork.id]);
      await storage.deletePrompt((await storage.getPromptById(fork.id))!);
      assert.equal((await storage.getPromptById(root.id))!.forkCount, 0);
      assert.equal((await storage.getPromptDetail(second.id, "someone-else"))!.parent, null);
      await storage.deletePrompt(second);
    });

    await t.test("search treats wildcards as text and matches tags", async () => {
      await storage.createPrompt({ userId: alice, title: "Tagged", slug: "t", tags: [`tag-${run}`], status: "published" });
      assert.equal((await storage.listPrompts({ q: `tag-${run}` })).length, 1);
      assert.equal((await storage.listPrompts({ q: `tag_${run}` })).length, 0);
    });

    await t.test("a code works once, and guesses stop after eight even in parallel", async () => {
      const user = (await createUser(`${bob}@agora.test`, `carol_${run}`))!;
      const log = t.mock.method(console, "log", () => {});
      const lastCode = () => /: (\d{6})$/.exec(String(log.mock.calls.at(-1)!.arguments[0]))![1];
      await issueCode(user);
      const code = lastCode();
      const both = await Promise.all([redeemCode(user.email!, code), redeemCode(user.email!, code)]);
      assert.equal(both.filter(Boolean).length, 1);

      await issueCode(user);
      const second = lastCode();
      const wrong = second === "000000" ? "111111" : "000000";
      await Promise.all(Array.from({ length: 20 }, () => redeemCode(user.email!, wrong)));
      assert.equal(await redeemCode(user.email!, second), null);
      await db.delete(schema.users).where(eq(schema.users.id, user.id));
    });

    await t.test("a saved key is unreadable in the table and opens only for its owner", async () => {
      process.env.API_KEY_SECRET ??= randomUUID();
      const { listKeys, readKey, removeKey, saveKey } = await import("@/server/user-keys");
      const key = `sk-test-${run}-abcd`;
      await saveKey(bob, "openai", "sk-an-older-key");
      await saveKey(bob, "openai", key);
      const [row] = await db.select().from(schema.userApiKeys).where(eq(schema.userApiKeys.userId, bob));
      assert.ok(!JSON.stringify(row).includes(key) && !Buffer.from(row.sealedKey, "base64").includes(key));
      assert.ok(!JSON.stringify(await listKeys(bob)).includes(row.sealedKey));
      assert.equal(await readKey(bob, "openai"), key);
      await db.insert(schema.userApiKeys).values({ ...row, userId: alice });
      const log = t.mock.method(console, "error", () => {});
      assert.equal(await readKey(alice, "openai"), null);
      log.mock.restore();
      await removeKey(bob, "openai");
      assert.equal(await readKey(bob, "openai"), null);
    });

    await t.test("the creator pool counts people once, needs enough of them, and pays a month once", async () => {
      const { monthOf, MONTHLY_POOL } = await import("@shared/economy");
      const popular = await publish(alice);
      const quiet = await publish(bob);
      const fans = Array.from({ length: 10 }, (_, i) => `test-fan-${i}-${run}`);
      const before = (await storage.getEarnings(alice)).people;
      await Promise.all([...fans, ...fans].map((fan) => storage.engage(fan, [popular.id], "run")));
      await storage.engage(alice, [popular.id], "run"); // her own
      await storage.engage(fans[0], [quiet.id], "run"); // one person isn't enough
      await storage.toggleStar(fans[0], popular.id);
      await storage.toggleStar(fans[0], popular.id);
      const earned = await storage.getEarnings(alice);
      assert.equal((earned.people.run ?? 0) - (before.run ?? 0), 10);
      assert.equal(earned.people.star, before.star); // given, then taken back
      assert.ok(earned.estimate > 0);
      assert.equal((await storage.getEarnings(bob)).estimate, 0);

      const nextMonth = new Date();
      nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1, 1);
      const paidBefore = await storage.getCreatorEarnings(alice);
      await Promise.all([1, 2, 3].map(() => storage.settlePools(nextMonth)));
      const paid = (await storage.getCreatorEarnings(alice)) - paidBefore;
      assert.equal(paid, earned.estimate);
      assert.ok(paid <= MONTHLY_POOL);
      await db.delete(schema.creatorPools).where(eq(schema.creatorPools.month, monthOf(new Date())));
      await db.delete(schema.stars).where(inArray(schema.stars.userId, fans));
    });

    await t.test("the rate limiter counts parallel hits", async () => {
      const hits = await Promise.all(Array.from({ length: 6 }, () => withinLimit(`test:${run}`, 4, 60)));
      assert.equal(hits.filter(Boolean).length, 4);
    });
  } finally {
    const mine = [alice, bob];
    await db.delete(schema.userApiKeys).where(inArray(schema.userApiKeys.userId, mine));
    await db.delete(schema.collections).where(like(schema.collections.userId, `test-fan-%-${run}`));
    await db.delete(schema.prompts).where(inArray(schema.prompts.userId, mine));
    await db.delete(schema.collections).where(inArray(schema.collections.userId, mine));
    await db.delete(schema.creditTransactions).where(inArray(schema.creditTransactions.userId, mine));
    await db.delete(schema.userCredits).where(inArray(schema.userCredits.userId, mine));
    await db.delete(schema.users).where(inArray(schema.users.id, mine));
    await db.delete(schema.rateLimits).where(like(schema.rateLimits.key, `test:${run}%`));
    await db.$client.end();
  }
});

import { randomUUID } from "node:crypto";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

const run = randomUUID().slice(0, 8);
const [alice, bob] = [`test-alice-${run}`, `test-bob-${run}`];
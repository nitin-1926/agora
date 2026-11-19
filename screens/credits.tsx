"use client";

const PACKS = [
  { id: "starter", name: "Starter", credits: 100, price: 5, text: "To try a few prompts" },
  { id: "pro", name: "Pro", credits: 500, price: 20, text: "For regular prompt writing" },
  { id: "power", name: "Power", credits: 1000, price: 35, text: "For reviewing answers often" },
] as const;
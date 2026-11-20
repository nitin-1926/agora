"use client";

const MINIMUM = 50;

type Criterion = { required: number; current: number; met: boolean };
type Eligibility = {
  publishedPrompts: Criterion;
  totalStars: Criterion;
  peopleWhoRan: Criterion;
  accountAge: { required: number; currentDays: number; met: boolean };
  totalEarnings: Criterion;
  isEligible: boolean;
};
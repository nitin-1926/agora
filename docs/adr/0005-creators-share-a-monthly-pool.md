# 5. Creators share a monthly pool by engagement

Status: Accepted, 2026-12-28

## Context
Creators earned 30% of the credits spent on each run. Runs no longer cost credits (ADR 4), and the PRD (section 5.4) always meant earnings to follow engagement as a whole, not one run at a time.

## Decision
- 10,000 credits a month are split in proportion to points: run 15, star 10, fork 10, comment 8, copy 5, download 5, share 3, view 1. All weights are the PRD's except fork, which it doesn't mention.
- One point entry per signed-in person, prompt, kind and calendar month. Authors' own use, drafts and anonymous visitors don't count. A prompt needs 10 different people in the month to earn.
- A finished month is shared out the first time anyone's credits are loaded. The row in `creator_pools` makes sure it happens once, so there is no scheduled job.

## Alternatives
- The PRD's rolling 30 days: a calendar month can be closed and paid once without a job that runs on an exact day.
- Paying from existing counters: they include anonymous and repeat visits, so they are easy to inflate.

## Consequences
The estimate shown during a month moves as other creators' points arrive. With few creators, each gets a large share.

# 3. Rate limits are counted in Postgres

Status: Accepted, 2026-12-27

## Context
Sign-in, emailed codes and AI calls need limits. Counting in memory resets on every serverless instance, so it limits nothing there. Redis would be a second service.

## Decision
One `rate_limits` table, one atomic upsert per limited request.

## Consequences
A limited request costs one extra write. That is small next to a password hash, an email or a model call, which are the only things limited.

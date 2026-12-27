# 2. Covers and avatars live in Postgres and are served by route

Status: Accepted, 2026-12-27

## Context
Images were stored as data URLs and returned inside every feed response, so one page of prompts could weigh megabytes. Object storage would fix that but adds an account and credentials to run the project.

## Decision
Keep the bytes in the row. The browser shrinks an image before upload, the server accepts only JPEG, PNG and WebP under a size cap, and JSON carries a URL to `/api/prompts/:id/cover` or `/api/users/:id/avatar` instead of the data.

## Consequences
One database is the only thing to set up. If image traffic grows, move the bytes to object storage; only the two routes and the two write paths change.

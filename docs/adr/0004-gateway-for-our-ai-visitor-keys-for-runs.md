# 4. Agora's AI goes through a gateway; runs use the visitor's key

Status: Accepted, 2026-12-28

## Context
Playground runs were paid for with the owner's provider keys, so every visitor cost money. Agora's own AI features needed one place for keys, spending limits and fallback.

## Decision
- Enhance, scores and rankings go through the shared Cloudflare AI Gateway, which holds the provider keys and caps Agora at $10 a month. `server/gateway.ts` tries its models in order and never switches once text has been shown.
- A playground run calls the provider directly with the visitor's own key. It still uses only the model they picked (ADR 1).
- Keys are stored per account, encrypted with AES-256-GCM under `API_KEY_SECRET` and bound to the account and provider. They are never returned or logged.
- Credits pay for what Agora pays for: 1 for Enhance, 1 to score and rank a run. Failures are refunded. Scoring a published prompt is free.

## Alternatives
- Keys in the browser only: nothing to protect on the server, but they would have to be entered on every device.
- The Anthropic SDK for the gateway: the AI SDK is needed for three providers in the playground anyway, so a second library adds nothing.

## Consequences
A database leak alone doesn't expose keys. Losing or changing `API_KEY_SECRET` means people have to add theirs again.

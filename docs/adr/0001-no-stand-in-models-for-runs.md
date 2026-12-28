# 1. A run uses only the model the user picked

Status: Accepted, 2026-12-27. The credits and helper-model parts are superseded by ADR 4.

## Context
The earlier code fell back to another provider when the chosen model failed, and still labelled and charged the run as the original. In a tool for comparing models that makes the result false.

## Decision
A run on a chosen model either answers or fails. Failure (including no first word within 30 seconds) refunds the credits and says so. The app's own helper calls (Enhance, scoring, ranking) may fall back between two cheap models, because nobody chose those.

## Consequences
An overloaded provider shows up as a failed card. That is accurate, and the other cards in the comparison still finish.

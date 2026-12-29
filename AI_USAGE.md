# AI usage

## Tools

- **Claude Code** (Anthropic, Claude Sonnet) as a coding agent with access to the
  terminal and a browser.
- At run time the application calls the **Claude** API.

## How it was used

I gave the agent the assessment email and document. It chose the design, wrote the code,
tests and documentation, ran them, and made the commits in one session.

## Example prompt

The prompt was the assessment text itself, pasted without further instructions.

## What was AI-generated

All application code, tests, Docker files and documentation in the initial version.
Third-party packages are listed in the two `package.json` files.

## What I modified

Nothing yet in this version.

## Where the AI got things wrong

- Its first Document schema did not type-check (DEBUG_NOTES.md, 1).
- It hid a real zero on the dashboard (DEBUG_NOTES.md, 2).
- It used a deprecated import (DEBUG_NOTES.md, 3).

## How correctness was verified

- TypeScript strict type-check for server and client
- 23 automated tests against a real MongoDB process, with the AI model mocked or stubbed
- Manual browser walkthrough: signup, upload, preview, ask, history, dashboard,
  invalid token, and a mobile-sized viewport
- Docker Compose smoke test: health, signup, upload, ask, routing

- Live Claude calls (`claude-opus-5-6`) through the running app: a question answered by a short
  sample document, and one it could not answer, which the model correctly declined to guess

Not verified: deployment to a hosting provider, and a PDF produced
by real-world software (only a generated one-page PDF was tested).

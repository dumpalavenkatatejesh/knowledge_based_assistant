# AI usage

## Tools

- **Claude Code** (Anthropic, Claude Sonnet) as a coding agent with access to the
  terminal and a browser.
- At run time the application calls the **Claude** API.

## How I worked with it

I used Claude Code to build the first version, including its design, code, tests and documents.
I chose Claude as the AI provider and MongoDB Atlas as the database, and I directed the changes
by instructing the agent.

## Decisions I made

- **AI provider: Claude only.** The first version used Gemini. I asked about using my Claude
  key or Ollama, then had Gemini and Ollama removed, on the agent's recommendation, to keep
  one provider that I can explain.
- **Database: MongoDB Atlas.** I moved from the local database to my own Atlas cluster.
- **Credentials.** I set the API key and database password myself, in a file git ignores.

## Choices the agent made

BM25 keyword retrieval instead of embeddings, the database schema, JWT in `localStorage`,
the project structure and the UI. The reasons and trade-offs are in ARCHITECTURE.md.

## Example prompts

- The assessment text, pasted as the first prompt
- "claude key i have or else can i use ollama"
- "then why you added ollama and gemini"

## Where the AI got things wrong

- Its first Document schema did not type-check (DEBUG_NOTES.md, 1).
- It hid a real zero on the dashboard (DEBUG_NOTES.md, 2).
- It used a deprecated import (DEBUG_NOTES.md, 3).

## How correctness was verified

These checks were run by the agent:

- TypeScript strict type-check for server and client
- 23 automated tests against a real MongoDB process, with the AI model mocked or stubbed
- Browser walkthrough: signup, upload, preview, ask, history, dashboard, invalid token,
  and a mobile-sized viewport
- Docker Compose smoke test (run before the change to Claude only)
- Live Claude calls (`claude-opus-5-6`): one question answered by a sample document, and one
  it could not answer, where the model said so instead of guessing
- Connection to MongoDB Atlas

Not verified: deployment to a hosting provider, and a PDF produced by real-world software
(only a generated one-page PDF was tested).

# AI usage

## Tools

- **Claude Code** (Anthropic, Claude Sonnet) as a coding agent.
- At run time the application calls the **Claude** API.

## How I worked with it

I used Claude Code to build the first version, based on my prototype, architecture, design, tests and documents.
I chose Claude as the AI provider and MongoDB Atlas as the database, and I directed the changes
by instructing the agent.

## Decisions I made

- **AI provider: Claude only.** I have first version used Gemini. I had noticed which is giving inacurate results. Then I had removed Gemini, to keep one provider (claude).
- **Database: MongoDB Atlas.** I moved from the local database to my own Atlas cluster.
- **Credentials.** I set the API key and database password myself, in a file git ignores.

## Choices that I made for Information Retrieval

BM25 keyword retrieval instead of embeddings, the database schema, JWT in `localStorage`,
the project structure and the UI. The reasons and trade-offs are in ARCHITECTURE.md.

## Example prompts

- Implement Phase 1. Set up the React TypeScript frontend and Node.js Express TypeScript backend. Configure Tailwind CSS, environment variables, scripts and MongoDB connection. Show the folder structure and explain every configuration. Give me commands to run both applications locally. Do not implement authentication yet.
- "Implement complete user authentication using Express, MongoDB, Mongoose, bcrypt and JWT. Include registration, login, validation, authentication middleware, protected routes and logout handling on the frontend. Explain the authentication flow and how JWT protects APIs. Provide API testing examples."
- "Implement document management. Allow authenticated users to upload PDF, TXT and Markdown files using Multer. Extract text from each format, validate file types and file sizes, store document metadata in MongoDB, and implement list, preview and delete APIs. Ensure users can only access their own documents. Explain the complete upload flow."

## Where the AI got things wrong

- Its first Document schema did not type-check (DEBUG_NOTES.md, 1).
- It hid a real zero on the dashboard (DEBUG_NOTES.md, 2).
- It used a deprecated import (DEBUG_NOTES.md, 3).

## How correctness was verified

- TypeScript strict type-check for server and client
- 23 automated tests against a real MongoDB process, with the AI model mocked or stubbed
- Browser walkthrough: signup, upload, preview, ask, history, dashboard, invalid token,
  and a mobile-sized viewport
- Docker Compose smoke test (run before the change to Claude only)
- Live Claude calls (`claude-opus-5-6`): one question answered by a sample document, and one
  it could not answer, where the model said so instead of guessing
- Connection to MongoDB Atlas
- Successfully uploaded the assessment requirement(PDF) for document parsing and i have asked mutliple questions it is given accurate answers and I have uploaded txt file for this quite accurate answers was given.



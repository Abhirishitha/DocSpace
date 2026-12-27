# Ajaia Docs
Needs Node 20+.

    npm install
    npm run dev      # builds, then serves http://localhost:3000
    npm test

Without `DATABASE_URL`, data is in memory and lost on restart. Set `DATA_DIR=./data` to keep it locally, or `DATABASE_URL` to use Postgres.

## Deploy (Render + Neon)
Build: `npm install --include=dev && npm run build`. Start: `npm start`. Set `DATABASE_URL` to the Neon connection string.

## Review sharing
Demo users: asha, ben, chitra (no passwords). As asha, create and share a document with ben, then switch to ben.

## Limits
- Mock auth: anyone can act as any demo user. Do not store private data.
- Import: .txt and .md, up to 200,000 characters. Markdown headings and flat lists convert; other syntax stays as text.
- Shared users can edit and rename. Concurrent saves: last one wins.
- No delete or unshare.

## Next, with 2-4 more hours
Save-conflict detection, real login, unshare, .docx import.

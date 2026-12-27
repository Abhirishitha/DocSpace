# Architecture
React and TipTap frontend, one Express server, Postgres (PGlite locally). One service keeps deployment simple.
Content is stored as TipTap JSON, which preserves structure without rendering raw HTML. Access is checked on the server for every document request.
Priorities: editing, saving, sharing and import. Cut: real-time editing, comments, history, real auth.

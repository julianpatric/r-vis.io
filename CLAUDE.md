- Pass `--build` with `docker compose ... run cli` so the current code runs, not an old image.
- After schema edits, run `npm run generate:types -w apps/cms` and `npm run payload -w apps/cms -- migrate:create <name>`.
- Do not edit `apps/cms/src/payload-types.ts` by hand; regenerate it with `npm run generate:types -w apps/cms`.
- Do not edit `apps/cms/next-env.d.ts`.
- Commit new migration files in `apps/cms/src/migrations/` alongside the schema change.

## Atomic Commits

After completing each task, create a git commit immediately. Do not batch multiple tasks into a single commit.

**Rules:**

1. One commit per completed task — commit as soon as the task is done. This is standing authorization, do not wait for per commit approval.
2. Stage only the files changed for that specific task (use `git add <files>`, not `git add .`)
3. Write a concise commit message: `<type>: <what changed>` (e.g., `feat: add user auth endpoint`, `fix: resolve null check in parser`)
4. Valid types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `style`
5. Do NOT push automatically — commits stay local until the user explicitly requests a push
6. If a task touches multiple concerns, prefer splitting into smaller sequential commits

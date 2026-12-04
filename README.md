# r-vis.io

Portfolio site for **r—vis**. This is a monorepo with two Next.js apps:

| App | Domain | What it is |
|-----|--------|------------|
| `apps/web` | r-vis.io | The public site. Reads content from the CMS's REST API. |
| `apps/cms` | cms.r-vis.io | [Payload CMS](https://payloadcms.com/): admin (`/admin`), REST API (`/api`), media uploads, Postgres. |

Both are self-hosted with Docker Compose on Dokploy.

**Live site:** [https://r-vis.io](https://r-vis.io)

## How the pieces fit

```
browser ──▶ r-vis.io (web) ──REST──▶ cms.r-vis.io (cms) ──▶ postgres
   │                                     │
   └──── images/video ──────────────────▶┘ (media volume)

editor saves in /admin ──▶ cms hook POSTs web /api/revalidate ──▶ web refreshes cached content
```

- **Caching:** the site caches every CMS response under the `cms` tag. When content changes, the CMS's `afterChange`/`afterDelete` hooks (`apps/cms/src/hooks/revalidateWeb.ts`) call the site's `/api/revalidate` with a shared `REVALIDATE_SECRET`, so edits show up immediately. Cached data also expires after an hour as a fallback.
- **Media:** images and video are served by the CMS (`https://cms.r-vis.io/api/media/file/...`). Every upload also gets a 1500px (`card`) and a 2500px (`hero`) resized copy.
- **Server-to-server requests:** inside Docker, the site's server code reaches the CMS directly at `http://cms:3000` (`CMS_INTERNAL_URL`).

## Repository layout

```
├── Dockerfile               # Targets: web, cms, cms-cli
├── docker-compose.yml       # Production: web, cms, postgres (+ `cli` tools profile)
├── docker-compose.dev.yml   # Local dev: postgres only
├── apps/
│   ├── web/
│   │   ├── public/
│   │   └── src/
│   │       ├── app/         # Pages, sitemap.xml, /api/revalidate
│   │       ├── lib/cms.js   # REST client for the CMS
│   │       ├── components/  styles/  assets/
│   └── cms/
│       ├── scripts/import-from-sanity.ts
│       ├── media/           # Local dev uploads (gitignored)
│       └── src/
│           ├── payload.config.ts
│           ├── collections/ # Users, Media, Projects
│           ├── globals/     # Homepage
│           ├── hooks/       # Site revalidation
│           ├── migrations/  # Postgres migrations (run automatically in prod)
│           └── app/(payload)/  # Admin + API routes (generated)
```

## Local development

Requires Node 22+ and Docker.

```bash
docker compose -f docker-compose.dev.yml up -d   # Postgres on localhost:5432
cp apps/cms/.env.example apps/cms/.env           # set PAYLOAD_SECRET and REVALIDATE_SECRET
cp apps/web/.env.example apps/web/.env.local     # same REVALIDATE_SECRET as the CMS
npm install
npm run dev                                      # web on :3000, cms on :3001
```

- Site: http://localhost:3000
- Admin: http://localhost:3001/admin (the first visit asks you to create an admin user)
- Empty database? Run `npm run import:sanity -w apps/cms` to pull in the content from Sanity.

### Changing the schema

Edit `apps/cms/src/collections/*` or `apps/cms/src/globals/*`, then:

```bash
npm run generate:types -w apps/cms
npm run payload -w apps/cms -- migrate:create <name>
```

Commit the new file in `apps/cms/src/migrations/`. The CMS runs pending migrations automatically when it starts in production. If you change the shape of the data, update `apps/web/src/lib/cms.js` to match.

### Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Both apps (`dev:web` / `dev:cms` for one) |
| `npm run build` | Build both apps; no database or CMS needed at build time |
| `npm run generate:types -w apps/cms` | Regenerate `payload-types.ts` |
| `npm run payload -w apps/cms -- <cmd>` | Payload CLI (`migrate`, `migrate:status`, …) |
| `npm run import:sanity -w apps/cms` | Import content from the old Sanity dataset (safe to rerun) |

## Deploying with Dokploy

1. **Create a Compose service** that points at this repo (branch `main`, compose path `./docker-compose.yml`).
2. **Environment tab:** fill in the values from `.env.example`. Compose reads them directly.
   ```
   PAYLOAD_SECRET=<openssl rand -hex 32>
   REVALIDATE_SECRET=<openssl rand -hex 32>
   CMS_URL=https://cms.r-vis.io
   NEXT_PUBLIC_CLARITY_PROJECT_ID=...
   POSTGRES_USER=rvis
   POSTGRES_PASSWORD=<strong password>
   POSTGRES_DB=rvis
   ```
3. **Domains tab:** add two domains, both with HTTPS:
   - `r-vis.io` → service `web`, port `3000`
   - `cms.r-vis.io` → service `cms`, port `3000`

   Point both DNS records at the VPS. If the service list is empty, click refresh in the dialog or deploy once first.
4. **Deploy**, then open `https://cms.r-vis.io/admin` and create the first admin user.
5. **Import from Sanity** (one-time; rerunning updates instead of duplicating). On the server, in the folder where Dokploy cloned the repo (usually `/etc/dokploy/compose/<app-name>/code`):
   ```bash
   docker compose -p <app-name> --profile tools run --build --rm cli npm run import:sanity
   ```
   Always pass `--build`. Without it, Compose can reuse an old `cli` image from an earlier deploy.

### Backups

Back up two volumes: `<app-name>_pgdata` (the database) and `<app-name>_media` (uploads). You can use Dokploy's volume backups, or run:

```bash
docker compose -p <app-name> exec -T postgres pg_dump -U rvis rvis | gzip > rvis-$(date +%F).sql.gz
docker run --rm -v <app-name>_media:/media -v "$PWD":/backup alpine tar czf /backup/media-$(date +%F).tgz -C /media .
```

## License

Private project (`private: true` in `package.json`).

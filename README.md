# r-vis.io

Portfolio site for **r—vis**: a Next.js app with [Payload CMS](https://payloadcms.com/) built in. The site, the admin panel (`/admin`) and the content API (`/api`) run as one app, with Postgres for data and a local `media/` folder for uploads. It's self-hosted with Docker Compose.

**Live site:** [https://r-vis.io](https://r-vis.io)

## Tech stack

| Area | Choice |
|------|--------|
| Framework | Next.js 15 (App Router) |
| UI | React 19, global CSS, Motion, Lenis |
| CMS | Payload 3 (`/admin`), Postgres adapter, local media storage |
| Hosting | Docker Compose on a VPS (app + Postgres), reverse proxy for TLS |

## Repository layout

```
├── Dockerfile               # Multi-stage build → Next standalone server
├── docker-compose.yml       # Production: app + postgres (+ `cli` tools profile)
├── docker-compose.dev.yml   # Local dev: postgres only
├── media/                   # Uploaded files (gitignored; a Docker volume in prod)
├── scripts/
│   └── import-from-sanity.ts  # One-off Sanity → Payload content import
└── src/
    ├── payload.config.ts    # Payload config (collections, db, media sizes)
    ├── payload-types.ts     # Generated: `npm run generate:types`
    ├── collections/         # Users, Media, Projects
    ├── globals/Homepage.ts  # Homepage hero + grid items
    ├── migrations/          # Postgres schema migrations (run automatically in prod)
    ├── lib/payload.ts       # Data helpers used by the pages
    ├── app/
    │   ├── (frontend)/      # The public site (home, about, contact, projects, sitemap)
    │   └── (payload)/       # Payload admin + API routes (generated, don't edit)
    ├── components/
    └── styles/
```

## Local development

Requires Node 22+ and Docker.

```bash
cp .env.example .env   # then set PAYLOAD_SECRET, and uncomment the local DATABASE_URI / NEXT_PUBLIC_SERVER_URL lines
docker compose -f docker-compose.dev.yml up -d
npm install
npm run dev
```

- Site: http://localhost:3000
- Admin: http://localhost:3000/admin (the first visit asks you to create an admin user)

In dev, Payload pushes schema changes straight to the database.

### Changing the schema

Edit `src/collections/*` or `src/globals/*`, then:

```bash
npm run generate:types
npx payload migrate:create <name>
```

Commit the new file in `src/migrations/`. Production runs pending migrations automatically when the app starts.

### Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / serve (no database needed at build time) |
| `npm run generate:types` | Regenerate `src/payload-types.ts` |
| `npm run generate:importmap` | Regenerate the admin import map (after adding custom admin components) |
| `npm run payload -- <cmd>` | Payload CLI (`migrate`, `migrate:status`, …) |
| `npm run import:sanity` | Import all content from the old Sanity dataset (safe to rerun) |

## Deploying to a VPS

1. Install Docker and the Compose plugin on the server and clone the repo.
2. Create `.env` from `.env.example`. Set a strong `PAYLOAD_SECRET` and `POSTGRES_PASSWORD`, and set `NEXT_PUBLIC_SERVER_URL=https://r-vis.io`.
3. Start the stack:

   ```bash
   docker compose up -d --build
   ```

   Migrations run on startup. The app container exposes port 3000 but publishes no host port: on Dokploy, add the domain in the service's Domains tab (service `app`, port `3000`).
4. Without Dokploy, publish the port (`ports: ["127.0.0.1:3000:3000"]` on `app`) and put a reverse proxy in front for TLS. For example, with Caddy on the host:

   ```
   r-vis.io {
     encode zstd gzip
     reverse_proxy 127.0.0.1:3000
   }
   ```

   If uploads of large videos fail, raise the proxy's request body limit.
5. Open `https://r-vis.io/admin` and create the first admin user.
6. Import the content from Sanity. This is a one-time step, and rerunning it updates instead of duplicating:

   ```bash
   docker compose --profile tools run --rm cli npm run import:sanity
   ```

### Updating

```bash
git pull && docker compose up -d --build
```

### Backups

Back up two things: the database and the media volume.

```bash
docker compose exec -T postgres pg_dump -U rvis rvis | gzip > rvis-$(date +%F).sql.gz
docker run --rm -v r-visio_media:/media -v "$PWD":/backup alpine tar czf /backup/media-$(date +%F).tgz -C /media .
```

(Run `docker volume ls` to check the volume name. It is prefixed with the Compose project name, which is the folder name by default.)

## License

Private project (`private: true` in `package.json`).

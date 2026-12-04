import path from 'path'
import { fileURLToPath } from 'url'
import { buildConfig, type SharpDependency } from 'payload'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Projects } from './collections/Projects'
import { Homepage } from './globals/Homepage'
import { migrations } from './migrations'
import { googleLoginEnabled } from './auth/google'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  // Public origin of the CMS (https://cms.r-vis.io); media URLs are built from it.
  serverURL: process.env.CMS_URL || '',
  admin: {
    user: Users.slug,
    importMap: { baseDir: path.resolve(dirname) },
    meta: { titleSuffix: ' | r—vis' },
    components: {
      // The button only shows once GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set.
      beforeLogin: [
        {
          path: '/components/GoogleLoginButton',
          clientProps: { enabled: googleLoginEnabled() },
        },
      ],
    },
  },
  collections: [Users, Media, Projects],
  globals: [Homepage],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URI || '' },
    // Schema changes go through migrations (src/migrations) instead of dev push in production.
    prodMigrations: migrations,
  }),
  // sharp 0.35 added an options-only overload that Payload's (0.34-based) type doesn't model; runtime calls are unchanged.
  sharp: sharp as unknown as SharpDependency,
})

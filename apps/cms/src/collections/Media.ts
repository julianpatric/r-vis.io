import { revalidateAfterChange, revalidateAfterDelete } from '../hooks/revalidateWeb'
import type { CollectionConfig } from 'payload'

export const Media: CollectionConfig = {
  slug: 'media',
  hooks: {
    afterChange: [revalidateAfterChange],
    afterDelete: [revalidateAfterDelete],
  },
  access: {
    read: () => true,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      label: 'Alternative text',
    },
  ],
  upload: {
    // Relative to the project root; mounted as a Docker volume in production.
    staticDir: process.env.MEDIA_DIR || 'media',
    mimeTypes: ['image/*', 'video/*'],
    focalPoint: true,
    // Replace Sanity's ?w=1500 / ?w=2500 CDN params.
    imageSizes: [
      { name: 'card', width: 1500, withoutEnlargement: true },
      { name: 'hero', width: 2500, withoutEnlargement: true },
    ],
    adminThumbnail: 'card',
  },
}

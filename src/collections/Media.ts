import type { CollectionConfig } from 'payload'

export const Media: CollectionConfig = {
  slug: 'media',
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
    staticDir: 'media',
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

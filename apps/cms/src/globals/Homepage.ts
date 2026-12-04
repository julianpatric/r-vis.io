import { revalidateGlobalAfterChange } from '../hooks/revalidateWeb'
import type { GlobalConfig } from 'payload'
import { displayTypeField } from '../fields/displayType'

export const Homepage: GlobalConfig = {
  slug: 'homepage',
  hooks: {
    afterChange: [revalidateGlobalAfterChange],
  },
  access: {
    read: () => true,
  },
  fields: [
    { name: 'heroImage', type: 'upload', relationTo: 'media', label: 'Default hero image' },
    {
      name: 'items',
      type: 'array',
      label: 'Grid items',
      fields: [
        { name: 'image', type: 'upload', relationTo: 'media', required: true },
        displayTypeField,
        { name: 'alt', type: 'text', label: 'Alternative text' },
        { name: 'caption', type: 'text' },
        {
          name: 'link',
          type: 'text',
          label: 'Links to',
          admin: { description: 'Project slug this image links to, e.g. "my-project".' },
        },
      ],
    },
  ],
}

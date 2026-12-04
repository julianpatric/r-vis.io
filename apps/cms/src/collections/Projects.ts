import { revalidateAfterChange, revalidateAfterDelete } from '../hooks/revalidateWeb'
import type { CollectionConfig, FieldHook } from 'payload'
import { displayTypeField } from '../fields/displayType'

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96)

const formatSlug: FieldHook = ({ value, data }) => {
  if (typeof value === 'string' && value.length > 0) return slugify(value)
  if (typeof data?.title === 'string') return slugify(data.title)
  return value
}

export const Projects: CollectionConfig = {
  slug: 'projects',
  hooks: {
    afterChange: [revalidateAfterChange],
    afterDelete: [revalidateAfterDelete],
  },
  access: {
    read: () => true,
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'client', 'slug', 'updatedAt'],
  },
  fields: [
    { name: 'title', type: 'text', label: 'Project title', required: true },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Generated from the title if left empty.',
      },
      hooks: { beforeValidate: [formatSlug] },
    },
    { name: 'client', type: 'text', label: 'Client name' },
    { name: 'description', type: 'textarea' },
    { name: 'coverPhoto', type: 'upload', relationTo: 'media', label: 'Cover image' },
    {
      name: 'images',
      type: 'array',
      label: 'Photos',
      fields: [
        { name: 'image', type: 'upload', relationTo: 'media', required: true },
        displayTypeField,
        {
          name: 'alt',
          type: 'text',
          label: 'Alternative text',
          admin: { description: 'Short description for accessibility.' },
        },
        {
          name: 'caption',
          type: 'text',
          admin: { description: 'Displayed at the bottom right of this image.' },
        },
      ],
    },
    {
      name: 'youtubeID',
      type: 'text',
      label: 'YouTube video ID',
      admin: { description: 'Enter the ID of the YouTube video you want to embed.' },
    },
    { name: 'videoBg', type: 'upload', relationTo: 'media', label: 'Video background' },
    {
      name: 'endtag',
      type: 'text',
      admin: { description: 'Text shown at the bottom of the page.' },
    },
    { name: 'endtagLink', type: 'text', admin: { description: 'Link for the endtag.' } },
  ],
}

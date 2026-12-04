import type { Field } from 'payload'

export const displayTypeField: Field = {
  name: 'displayType',
  type: 'radio',
  label: 'Display type',
  admin: { description: 'How should we display this image?' },
  defaultValue: 'full-row',
  options: [
    { label: 'Full-row image', value: 'full-row' },
    { label: 'Two-column image', value: 'two-column' },
    { label: 'Isolated image', value: 'isolate' },
  ],
}

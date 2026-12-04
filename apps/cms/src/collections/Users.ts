import type { CollectionConfig } from 'payload'
import { googleAuthEndpoints } from '../auth/google'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: { useAsTitle: 'email' },
  auth: true,
  endpoints: googleAuthEndpoints,
  fields: [],
}

import path from 'path'
import { buildConfig } from 'payload'
import { cloudStoragePlugin } from '@payloadcms/plugin-cloud-storage'
import { supabaseMediaAdapter } from './lib/supabaseMediaStorage'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { en as adminLanguage } from '@payloadcms/translations/languages/en'
import { fileURLToPath } from 'url'
import { Admins } from './collections/Admins'
import { Media } from './collections/Media'
import { Folders } from './collections/Folders'
import { Tags } from './collections/Tags'
import { Users } from './collections/Users'
import { Dentists } from './collections/Dentists'
import { DentalServices } from './collections/DentalServices'
import { DentistSchedules } from './collections/DentistSchedules'
import { Appointments } from './collections/Appointments'
import { Reviews } from './collections/Reviews'
import { Notifications } from './collections/Notifications'
import { Activities } from './collections/Activities'
import { postgresAdapter } from '@payloadcms/db-postgres'


const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  email: nodemailerAdapter({
    defaultFromAddress: process.env.SMTP_USER || 'your-gmail@gmail.com',
    defaultFromName: 'WellDent Dental Care',
    transportOptions: {
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    },
  }),
  secret: process.env.PAYLOAD_SECRET!,

   db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL,
    },
  }),
  auth: {
    
    jwtOrder: ['JWT', 'Bearer', 'cookie'],
  },

  graphQL: {
    disablePlaygroundInProduction: true,
    disableIntrospectionInProduction: true,
  },

  admin: {
    user: Admins.slug,
    constrainWidth: true,
    dashboard: {
      widgets: [],
      defaultLayout: [
        { widgetSlug: 'activity', width: 'full' },
        { widgetSlug: 'collections', width: 'full' },
      ],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  i18n: {
    fallbackLanguage: 'en',
    supportedLanguages: { en: adminLanguage },
  },
  collections: [
    Admins,
    Media,
    Folders,
    Tags,
    Users,
    Dentists,
    DentalServices,
    DentistSchedules,
    Appointments,
    Reviews,
    Notifications,
    Activities,
  ],
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  localization: {
    locales: [{ code: 'en', label: 'English' }],
    fallback: true,
    defaultLocale: 'en',
  },
  plugins: [cloudStoragePlugin({ collections: { media: { adapter: supabaseMediaAdapter, disableLocalStorage: true } } })],
})

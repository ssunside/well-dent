# WellDent Dental Appointment System

Dental clinic appointment management built with Next.js, Payload CMS and Tailwind CSS.

- **Patients** register, log in, book appointments (service, dentist, date and time), and review or cancel their appointments.
- **Administrators** manage patients, dentists, dental services, schedules and appointments, and view reports.

## Getting started

```bash
pnpm install
pnpm dev
```

The patient portal is served at `/` and the administrator portal at `/admin-login`.
Node.js `^24.22.3 || >=26.13.1` and pnpm 9–11 are required (see `.mise.toml`).

## Scripts

| Command         | Description                              |
| --------------- | ---------------------------------------- |
| `pnpm dev`      | Start the development server             |
| `pnpm build`    | Production build (`payload build`)       |
| `pnpm start`    | Run the production build                 |
| `pnpm format`   | Format the source with oxfmt             |

## Backend

Data, authentication and file storage are provided by `@payloadcms/figma` through `buildFigmaConfig()`
in `src/payload.config.ts`. The environment variables it needs (for example `FIGMA_EID`) are supplied by the
hosting platform; the app cannot reach its data without them.

## Structure

```
src/
  app/(frontend)/   Pages, server actions and global styles
  app/(payload)/    Payload admin and API routes (managed by Payload)
  collections/      Payload collection definitions
  access/           Collection access rules
  components/       UI grouped by feature (auth, patient, admin, appointments, ...)
  lib/              App auth and clinic domain logic (types, formatting, availability)
```

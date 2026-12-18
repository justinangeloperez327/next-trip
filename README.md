# Next Trip

A day-by-day itinerary planner. Create a trip with a destination and dates
(for example, 5 days in Georgia) and Next Trip creates one day per date for you
to fill with activities.

## Stack

- [Next.js 16](https://nextjs.org) (App Router, Cache Components, Server Actions)
- [shadcn/ui](https://ui.shadcn.com) (new-york style, Tailwind CSS v4, Radix UI, lucide icons)
- [Prisma 7](https://www.prisma.io) with PostgreSQL via `@prisma/adapter-pg`
- Deploys to [Vercel](https://vercel.com)

## Local development

```bash
pnpm install
cp .env.example .env          # then set DATABASE_URL to your Postgres
pnpm db:migrate               # apply migrations
pnpm db:seed                  # optional: adds a sample 5-day Georgia trip
pnpm dev
```

Open http://localhost:3000.

Add more shadcn/ui components with `pnpm dlx shadcn@latest add <component>`.

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` | Start the dev server |
| `pnpm build` | Generate the Prisma client and build |
| `pnpm db:migrate` | Create and apply a migration in development |
| `pnpm db:deploy` | Apply pending migrations (production) |
| `pnpm db:seed` | Seed the sample Georgia trip |
| `pnpm db:studio` | Open Prisma Studio |

## Deploying to Vercel

1. Import this repository in Vercel.
2. In the project's **Storage** tab, add a Postgres database from the
   Marketplace (Neon or Prisma Postgres). This sets `DATABASE_URL`
   (and `DATABASE_URL_UNPOOLED` for Neon) for you. Any other Postgres works
   too: add `DATABASE_URL` under **Environment Variables**.
3. Deploy. The `vercel-build` script runs `prisma generate`,
   `prisma migrate deploy` and `next build`, so the schema is applied on every deploy.

## Data model

- **Trip**: title, destination, start and end date, notes
- **Day**: one per date in the trip, with an optional title
- **Activity**: time, title, location, notes and category, belonging to a day

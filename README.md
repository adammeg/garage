This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Workshop planning and Telegram

Open **Rendez-vous** in the workspace navigation and select a calendar day to review bookings, completed maintenance, and scheduling changes. Mechanics can create, edit, move, or cancel upcoming appointments, and block or reopen a morning (09:00–13:00), afternoon (13:00–17:00), or whole day. Bookings use one-hour slots in Africa/Tunis and close at midnight before the appointment day.

The production scheduler in `vercel.json` calls `GET /api/cron/planning` daily at 06:00 UTC (07:00 Tunis). Configure these server-side environment variables in addition to the existing MongoDB settings and redeploy:

- `CRON_SECRET` authenticates scheduler requests. Use a random secret of at least 32 characters.
- `TELEGRAM_ENCRYPTION_KEY` encrypts bot tokens in MongoDB. Generate a stable 64-character hex key with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Changing this key requires mechanics to enter their tokens again.

Each mechanic opens a chat with their BotFather-created bot, sends `/start`, then enters the bot token and numeric chat ID under **Mes notifications Telegram**. A group can receive the schedule if the bot is a member and can post there. A mechanic can disable delivery from the same form.

On other hosts, schedule an HTTPS GET to the same endpoint with `Authorization: Bearer <CRON_SECRET>` at 07:00 Africa/Tunis. Successful deliveries are recorded per mechanic and local date. A failed run returns HTTP 502 and can be retried the same day. For delivery in the 07:00 minute, use a scheduler with minute-level precision. Vercel Hobby schedules can run later within the hour.

Run `npm test` with Node.js 22.18 or later, followed by `npm run lint` and `npm run build`.

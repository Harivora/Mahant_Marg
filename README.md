# BAPS Rajkot • Utsav Express (31 Dec – 18 Jan)

Interactive 2D campus railway timeline celebrating **Param Pujya Mahant Swami Maharaj's Rajkot Vicharan** at **BAPS Shri Swaminarayan Mandir, Kalawad Road, Rajkot**.

## Key Features
- **2D Interactive Campus Map & Heritage Utsav Train**: Custom SVG campus featuring Main Entry Gate, Premvati & Prasad Mandap, Yogi Sabhagruh, Main Mandir & Shikhar, Abhishek Mandapam, Sant Niwas / Kutir, Pramukh Swami Sabhagruh, and Sabha Khand.
- **Multi-Venue Days (Days 1–19, 31 Dec – 18 Jan)**: Every day supports 1 to N venue stops; the articulated steam train rides smoothly along the curved campus track from venue to venue.
- **Presentation / LED Kiosk Mode & Auto-Tour**: Fullscreen LED mode with configurable dwell speed, **3-bell ceremonial start chime**, gentle arrival chimes, and dual visual themes (**Evening Illuminated** & **Devotional Sandstone**).
- **Bilingual (English & ગુજરાતી)** + **Sarvam AI Voice (`/api/tts`)**: Instant language toggle + natural Gujarati/English speech via Sarvam AI (`SARVAM_API_KEY`), with browser speech fallback.
- **Admin (`/admin`) & Volunteer (`/volunteer`) Portals**: Passcode-protected portals to edit all 19 days, add multi-venue stops, upload session photos, and publish post-session **Main Lessons** and **Main Sources**.
- **WhatsApp & QR Sharing**: Built-in scannable QR generator for `bapsrajkot.org` + 1-click WhatsApp share.

## Local Development
```bash
cp .env.example .env.local
npm install
npm run dev
```
Open `http://localhost:3000` (Map), `http://localhost:3000/volunteer` (Volunteer Portal), or `http://localhost:3000/admin` (Admin Center).

## Adding Your Sarvam AI Key
Set `SARVAM_API_KEY` in `.env.local` (or Vercel / AWS environment variables):
```env
SARVAM_API_KEY=your_sarvam_api_subscription_key
SARVAM_TTS_MODEL=bulbul:v3
```

## Deploying Free on Vercel (`bapsrajkot.org`)
1. Push this repo to GitHub and import into Vercel.
2. Add Environment Variables in Vercel:
   - `ADMIN_PIN`, `VOLUNTEER_PIN`, `AUTH_SECRET`
   - `SARVAM_API_KEY`
   - For persistent live Volunteer/Admin edits on Vercel Free Tier, attach a free **Upstash Redis** integration (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`).
3. Add `bapsrajkot.org` in Vercel Project → Domains.

## Future Migration to AWS
This app uses `output: "standalone"` and includes a production `Dockerfile` plus `/api/health`:
- Deploy directly to **AWS App Runner**, **ECS Fargate**, or **EC2** using `docker build -t baps-rajkot-utsav .`
- Mount `/app/data` to an **EFS volume** (or extend `src/lib/store.ts` to DynamoDB / RDS).

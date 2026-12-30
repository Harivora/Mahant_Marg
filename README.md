# BAPS Rajkot • Utsav Express (31 Dec – 18 Jan)

Interactive 2D campus railway timeline celebrating **Param Pujya Mahant Swami Maharaj's Rajkot Vicharan** at **BAPS Shri Swaminarayan Mandir, Kalawad Road, Rajkot**.

## Key Features
- **Live, clock-driven tracker**: every session has a start and end time (India time). The app works out where Swamishri's golf car is at this moment and moves it by itself:
  parked at the venue during a session, driving to the next venue so it arrives exactly at the start time (the drive takes the whole gap, capped at 5 minutes), and resting at **Sant Ashram** overnight and in long breaks. Prev/Next and the day strip only *browse*; the app returns to live after 2 idle minutes or with **Back to live**.
- **Demo clock**: the real schedule is not published yet, so the **Demo** button (or `?demo=1` in the address) runs the whole schedule at 1x to 900x with a day picker and a time scrubber. Presentations work at any moment.
- **3D campus** (Three.js) with a 2D map fallback: procedural sky with moving clouds, sun-matched lighting, carved sandstone Mandir, detailed people (men, women, sants, students, children), Swamishri's decorated golf car with suspension, flags, swaying trees, doves, drifting petals. Evening mode adds floodlights, lamp glows and stars. Opens in daytime.
- **Quiet by default**: no sound or narration until the visitor asks. Chimes are a toggle; narration plays only when **Listen** is pressed (Sarvam AI Gujarati/English, with browser-speech fallback).
- **Compact UI**: one small "Now" card (status, event, time, venue, what is next); details, lessons and sources expand on demand. LED kiosk mode for big screens.
- **Bilingual (English and ગુજરાતી)**, WhatsApp and QR sharing.
- **Admin (`/admin`) and Volunteer (`/volunteer`) portals** (passcode): edit days and stops with time pickers, set the rest venue, shift a running-late day by N minutes, upload session photos, publish lessons and sources.

## Live GPS of Swamishri's golf car
1. An admin opens `/tracker` once, signs in and sends the **Phone link** to the phone that rides in the golf car. Opening that link starts the tracking by itself, with no passcode. The phone asks once to allow location; keep the screen on. The link only lets a phone send its position. Changing `AUTH_SECRET` stops old links, so set a long random one.
2. **Calibrate once (admin):** stand on the path at a stop, wait until GPS shows under 20 m, tap that stop. Do at least 3 stops spread around the campus; all 7 is best.
3. **Who sees the exact spot (admin, on `/tracker`):** *Everyone* (default) shows it to all. *Staff only* shows the public only which stop Swamishri is at; signed-in staff see the live position.
4. The map snaps the car onto the paved path. With no signal for 30 seconds it goes back to the timetable. The demo clock ignores GPS.
5. **Arrival rally:** Bullets with BAPS flags, Fortuner Legenders, Range Rovers, Swamishri's golf car and the Innova Hycross, from Kotecha Chowk in through Gate No. 3. The **Rally** button plays it. On 31 December and 1 January it also starts by itself when the phone is on Kalawad Road, and follows it; the road needs no calibration.
On Vercel, Upstash Redis is required so every server instance sees the same position.

## Phones and tablets
Browsers on phones give a page far less memory than a computer, and close the tab when it asks for too much. So on touch devices the same 3D scene is stored in much less memory (`src/lib/device.ts`, `three/textureStore.ts`, `three/packGeometry.ts`):
- Make every canvas picture with `canvasTexture()`, never `new THREE.CanvasTexture()`. It shrinks big pictures on phones and frees the canvas once the graphics chip has it.
- If the phone drops the 3D map, it is built again in a lighter form; if that fails too, the 2D map takes over. The 3D/2D button tries 3D again.

## Detail that fits the device
While the loading sign is up, the page finds out what the device can draw (`src/lib/device.ts`) and builds the map at one of four details: **full** (strong computers), **high**, **medium**, **low** (`PLANS` in `three/smooth3D.ts`).
1. The graphics chip's name, memory and cores give a first idea, and a speed test of a third of a second checks it.
2. The finished map is timed behind the loading sign. That settles sharpness and an even pace: 60 pictures a second, or a steady 30 where 60 would stutter. Far too slow means one step lighter.
3. The answer is kept for a month, so later visits skip the test. If the phone grows warm and slows down, sharpness is lowered a little, never while a finger is on the map.

Rules that keep it smooth: nothing is prepared after the map is shown (`warmUp`), things that stand still are not worked out again (`freeze`; place moving things with `updateMatrixWorld(true)`), shadows are kept instead of redrawn, and far things are drawn plainer or left out (`DetailKeeper`).

By hand: `?quality=full|high|medium|low`, `?view=2d`, and `?perf=1` to see detail, pace and loading times on screen.

## Tests
```bash
npm test   # schedule engine, GPS, sun, and graphics chip recognition
```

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

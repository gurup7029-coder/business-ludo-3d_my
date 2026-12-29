# Business Ludo 3D — Beginner Deployment Guide

## 1. Create a Supabase Project (Mumbai `ap-south-1`)
1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Select **Region: South Asia (Mumbai) `ap-south-1`**.
3. In **Authentication → Providers**, enable **Anonymous Sign-Ins** (for Guest Login).
4. In **Project Settings → API**, copy your **Project URL** and **anon public key**.

## 2. Run Database Migrations
1. Install the Supabase CLI (`npm install -g supabase`) and log in (`supabase login`).
2. Link your project:
   ```bash
   supabase link --project-ref YOUR_PROJECT_REF
   ```
3. Push the migrations (`001_initial_schema.sql` and `002_security_triggers.sql`):
   ```bash
   supabase db push
   ```

## 3. Deploy Supabase Edge Functions
Deploy all 5 server-authoritative functions:
```bash
supabase functions deploy create-room
supabase functions deploy join-room
supabase functions deploy start-match
supabase functions deploy game-action
supabase functions deploy claim-daily-reward
```

## 4. Configure Environment Variables
1. Copy `.env.example` to `apps/web/.env`:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
   ```

## 5. Deploy Frontend to Vercel
1. Push this repository to GitHub.
2. Go to [vercel.com](https://vercel.com), click **Add New Project**, and import your repo.
3. Set **Root Directory** to `apps/web`.
4. Set **Build Command** to `npm run build` and **Output Directory** to `dist`.
5. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel **Environment Variables**.
6. Click **Deploy**. Your PWA is live and installable on Android & iPhone!

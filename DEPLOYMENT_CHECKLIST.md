# Deployment Checklist — Do This In Order

## 1️⃣ Supabase Setup (10 mins)

- [ ] Create account at supabase.com
- [ ] Create new project (region: closest to you)
- [ ] Go to SQL Editor → New Query
- [ ] Paste entire `database/schema.sql` file
- [ ] Click "Run" to create all tables
- [ ] Go to Settings → API
- [ ] Copy:
  - [ ] `SUPABASE_URL` (project URL)
  - [ ] `ANON_PUBLIC_KEY` (for frontend)
  - [ ] `SERVICE_ROLE_KEY` (for backend — KEEP SECRET!)
- [ ] Go to Settings → Configuration → JWT Secret (copy it)

**Test:** Try signing up in Supabase Auth panel to confirm it works

---

## 2️⃣ Get API Keys (5 mins)

**Anthropic:**
- [ ] Go to https://console.anthropic.com
- [ ] Create API key
- [ ] Copy: `ANTHROPIC_API_KEY`

**PayU** (optional):
- [ ] Go to https://www.payu.in
- [ ] Sign up as merchant
- [ ] Get Merchant Key + Salt

---

## 3️⃣ Backend Deploy (10 mins)

**Prepare:**
- [ ] Create `.env` file in `backend/` folder
- [ ] Copy content from `.env.example`
- [ ] Fill in all variables from Supabase + Anthropic
- [ ] Create random `ADMIN_SECRET_KEY` (use: `openssl rand -base64 32`)

**Deploy to Render:**
- [ ] Push code to GitHub (private repo)
- [ ] Go to https://render.com (sign up)
- [ ] Click "New" → "Web Service"
- [ ] Connect GitHub repo
- [ ] Fill in:
  - [ ] **Name**: `claude-franchise-backend`
  - [ ] **Runtime**: Node
  - [ ] **Build Command**: `npm install`
  - [ ] **Start Command**: `npm start`
  - [ ] **Plan**: Free (or Starter if free used up)
- [ ] Click "Advanced" → Add Environment Variables:
  - [ ] `PORT=5000`
  - [ ] `NODE_ENV=production`
  - [ ] `SUPABASE_URL`
  - [ ] `SUPABASE_SERVICE_ROLE_KEY`
  - [ ] `ANTHROPIC_API_KEY`
  - [ ] `PAYU_MERCHANT_KEY`
  - [ ] `PAYU_MERCHANT_SALT`
  - [ ] `PAYU_MODE=test`
  - [ ] `ADMIN_SECRET_KEY`
  - [ ] `FRONTEND_URL=https://your-app.vercel.app` (placeholder)
- [ ] Click "Deploy"
- [ ] Wait 3-5 minutes
- [ ] Copy your backend URL: `https://xxx.onrender.com`

**Test:** Open `https://xxx.onrender.com/health` — should show `{"status":"OK"}`

---

## 4️⃣ Frontend Deploy (10 mins)

**Prepare:**
- [ ] Create `.env.local` in `frontend/` folder
- [ ] Copy content from `.env.example`
- [ ] Fill in:
  - [ ] `VITE_SUPABASE_URL` (from Supabase)
  - [ ] `VITE_SUPABASE_ANON_KEY` (public key)
  - [ ] `VITE_API_URL=https://xxx.onrender.com` (your backend URL)

**Deploy to Vercel:**
- [ ] Push code to GitHub
- [ ] Go to https://vercel.com (sign up with GitHub)
- [ ] Click "Add New" → "Project"
- [ ] Select your repo
- [ ] Fill in:
  - [ ] **Framework**: React
  - [ ] **Build Command**: `npm run build`
- [ ] Click "Environment Variables"
- [ ] Add all 3 from `.env.local`:
  - [ ] `VITE_SUPABASE_URL`
  - [ ] `VITE_SUPABASE_ANON_KEY`
  - [ ] `VITE_API_URL`
- [ ] Click "Deploy"
- [ ] Wait 2-3 minutes
- [ ] Copy your frontend URL: `https://your-app.vercel.app`

**Test:** Open your frontend URL in browser — should load login page

---

## 5️⃣ Connect Frontend ↔ Backend (2 mins)

- [ ] Go to Render dashboard
- [ ] Select your backend service
- [ ] Go to "Environment"
- [ ] Update `FRONTEND_URL` to your Vercel URL
- [ ] Click "Save"
- [ ] Service will auto-redeploy

---

## 6️⃣ Final Tests (5 mins)

- [ ] Open your app in browser
- [ ] Try **Sign Up** with email
- [ ] Check Supabase > Auth > Users (should see new user)
- [ ] Try **Sign In** with created account
- [ ] Should redirect to dashboard
- [ ] Try **Start Chat** → send message
- [ ] Wait for Claude response (1st time slower)
- [ ] Check backend logs on Render (should see API calls)
- [ ] Click **Subscription** → see plans
- [ ] Check **History** → previous chat should be listed

---

## 🎉 You're Live!

Share your app URL with users!

---

## 📊 Monitoring

**Check Backend Logs:**
- Render Dashboard → Select service → Logs tab

**Check Errors:**
- Vercel Dashboard → Deployments → click deployment → View details

**Monitor API Usage:**
- Anthropic Console → Usage tab (shows token usage + costs)

**Check User Activity:**
- Supabase Dashboard → SQL Editor → Run: `SELECT * FROM profiles;`

---

## 💰 Cost Alert

Set up billing alerts in Anthropic Console! You're charged per token used.

---

## 🔐 Security Reminders

- ✅ Never commit `.env` files
- ✅ Rotate `ADMIN_SECRET_KEY` monthly
- ✅ Keep `SERVICE_ROLE_KEY` SECRET
- ✅ Monitor API costs weekly
- ✅ Review active users monthly

---

## 🚀 Next: Scale It Up

- Add more models (when Claude 4 releases)
- Implement GitHub integration
- Add email notifications
- Build admin dashboard
- Launch mobile app

---

**You built a SaaS! 🎊**

# SaveIt — Complete Setup & Deployment Guide

A full-stack YouTube + Instagram video / Reel / Story downloader.

---

## Project Structure

```
saveit/
├── backend/           ← Node.js + Express + yt-dlp API
│   ├── server.js
│   ├── package.json
│   ├── railway.toml   ← Railway deployment config
│   ├── Procfile       ← Heroku / Railway fallback
│   └── .env.example
└── frontend/
    └── public/
        └── index.html ← Entire frontend (single HTML file)
```

---

## Prerequisites (install on your computer first)

| Tool | Install |
|------|---------|
| Node.js 18+ | https://nodejs.org |
| Git | https://git-scm.com |
| yt-dlp | See Step 1 below |
| ffmpeg | See Step 1 below |

---

## STEP 1 — Install yt-dlp and ffmpeg on your machine

### Windows
```powershell
# Install Chocolatey first (run PowerShell as admin), then:
choco install yt-dlp ffmpeg
```

### macOS
```bash
brew install yt-dlp ffmpeg
```

### Linux (Ubuntu/Debian)
```bash
sudo apt update
sudo apt install ffmpeg python3 python3-pip -y
sudo pip3 install yt-dlp
```

Verify both installed:
```bash
yt-dlp --version
ffmpeg -version
```

---

## STEP 2 — Run the backend locally

```bash
# Navigate to backend folder
cd saveit/backend

# Install Node dependencies
npm install

# Copy the env example
cp .env.example .env

# Start the server
npm run dev
# (or: node server.js)
```

You should see:
```
✅  SaveIt backend running on http://localhost:3001
```

Test it works:
```bash
curl http://localhost:3001/api/health
# → {"status":"ok","time":"..."}
```

---

## STEP 3 — Run the frontend locally

The frontend is a single HTML file. Just open it in your browser:

```bash
# Option A: Open directly
open saveit/frontend/public/index.html   # macOS
start saveit/frontend/public/index.html  # Windows

# Option B: Use a simple dev server (recommended to avoid CORS issues)
npx serve saveit/frontend/public
# Then open http://localhost:3000
```

The `window.API_BASE` in `index.html` already points to `http://localhost:3001` so it will connect to your local backend automatically.

---

## STEP 4 — Test a download locally

1. Open the frontend in your browser
2. Paste a YouTube URL (e.g. `https://www.youtube.com/watch?v=dQw4w9WgXcQ`)
3. Click **Fetch** — you should see video info appear
4. Select a quality → click **Download**
5. The file will download through your browser

---

## STEP 5 — Deploy the backend to Railway (free, recommended)

Railway gives you a free backend server with yt-dlp and ffmpeg support.

### 5a — Create accounts
- Sign up at https://railway.app (free tier available)
- Sign up at https://github.com (to push your code)

### 5b — Push backend to GitHub

```bash
cd saveit/backend

# Initialize git repo
git init
git add .
git commit -m "Initial SaveIt backend"

# Create a new repo on github.com, then:
git remote add origin https://github.com/YOUR_USERNAME/saveit-backend.git
git branch -M main
git push -u origin main
```

### 5c — Deploy on Railway

1. Go to https://railway.app/new
2. Click **Deploy from GitHub repo**
3. Select your `saveit-backend` repository
4. Railway auto-detects `railway.toml` and installs yt-dlp + ffmpeg
5. Click **Deploy**
6. Go to **Settings → Networking → Generate Domain**
7. Copy the generated URL — it will look like:
   `https://saveit-backend-production-xxxx.up.railway.app`

### 5d — Set environment variable on Railway

In Railway dashboard → your project → **Variables** tab:
```
PORT=3001
FRONTEND_URL=https://your-netlify-site.netlify.app
```

---

## STEP 6 — Deploy the frontend to Netlify (free)

### 6a — Update the API URL in index.html

Open `frontend/public/index.html` and find this line near the top:
```html
window.API_BASE = "http://localhost:3001";
```

Change it to your Railway backend URL:
```html
window.API_BASE = "https://saveit-backend-production-xxxx.up.railway.app";
```

### 6b — Deploy to Netlify

**Option A: Drag & drop (easiest)**
1. Go to https://app.netlify.com
2. Sign up / log in
3. Drag the entire `frontend/public/` folder onto the Netlify dashboard
4. Your site is live at a random URL like `https://random-name-12345.netlify.app`
5. (Optional) Go to **Site settings → Domain management** to set a custom name

**Option B: Via GitHub (auto-deploys on push)**
```bash
cd saveit/frontend

git init
git add .
git commit -m "SaveIt frontend"
git remote add origin https://github.com/YOUR_USERNAME/saveit-frontend.git
git push -u origin main
```
Then on Netlify: **Add new site → Import from Git → Select your frontend repo → Deploy**

---

## STEP 7 — Set CORS to allow your Netlify URL

After deploying frontend, go to Railway → Variables and update:
```
FRONTEND_URL=https://your-actual-site.netlify.app
```

Then redeploy the backend (Railway does this automatically when you save variables).

---

## STEP 8 — Final check

1. Open your Netlify site URL
2. Paste a YouTube or Instagram URL
3. Click Fetch → select quality → Download
4. File downloads ✅

---

## Alternative Hosting Options

### Backend alternatives

| Platform | Free tier | Notes |
|----------|-----------|-------|
| Railway | ✅ $5/mo credit | Best option — has yt-dlp support |
| Render | ✅ 750hrs/mo | May need custom Docker image for yt-dlp |
| VPS (DigitalOcean/Hetzner) | ❌ ~$4-6/mo | Full control, best for production |
| Fly.io | ✅ Limited | Works but cold starts |

### Frontend alternatives

| Platform | Free | Notes |
|----------|------|-------|
| Netlify | ✅ | Best for static sites |
| Vercel | ✅ | Also great, easy GitHub integration |
| GitHub Pages | ✅ | Free, slightly more setup |
| Cloudflare Pages | ✅ | Very fast CDN |

---

## VPS Deployment (DigitalOcean / Hetzner — production)

Use this if Railway's free tier isn't enough or you want full control.

```bash
# 1. SSH into your server
ssh root@YOUR_SERVER_IP

# 2. Install Node.js, ffmpeg, yt-dlp
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs ffmpeg python3-pip
sudo pip3 install yt-dlp

# 3. Clone your repo
git clone https://github.com/YOUR_USERNAME/saveit-backend.git
cd saveit-backend
npm install

# 4. Install PM2 to keep it running
npm install -g pm2
pm2 start server.js --name saveit
pm2 startup
pm2 save

# 5. Install Nginx as reverse proxy
sudo apt install nginx -y

# 6. Create Nginx config
sudo nano /etc/nginx/sites-available/saveit
```

Paste this into the Nginx config file:
```nginx
server {
    listen 80;
    server_name YOUR_DOMAIN.com;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        # Needed for large file downloads
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
    }
}
```

```bash
# Enable the site
sudo ln -s /etc/nginx/sites-available/saveit /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx

# 7. Add free SSL with Let's Encrypt
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d YOUR_DOMAIN.com
```

---

## Keeping yt-dlp updated

YouTube and Instagram frequently update — yt-dlp needs to be updated regularly:

```bash
# On your server (run weekly or via cron)
pip3 install -U yt-dlp

# Or add a weekly cron job:
crontab -e
# Add this line:
0 3 * * 1 pip3 install -U yt-dlp >> /var/log/yt-dlp-update.log 2>&1
```

On Railway, yt-dlp is installed fresh on each deploy, so it's always up to date.

---

## Troubleshooting

**"yt-dlp: command not found" on server**
```bash
which yt-dlp          # check location
sudo ln -s $(which yt-dlp) /usr/local/bin/yt-dlp
```

**CORS errors in browser console**
- Make sure `FRONTEND_URL` env variable on Railway matches your Netlify URL exactly
- Check no trailing slash on the URL

**Download starts but file is 0 bytes**
- ffmpeg may not be installed — check with `ffmpeg -version` on the server
- Some formats require merging audio+video, which needs ffmpeg

**Instagram downloads fail**
- Instagram URLs sometimes expire — try with a fresh link
- Private accounts cannot be downloaded

**"Video unavailable" errors**
- The video may be geo-restricted, age-gated, or private
- Try updating yt-dlp: `pip3 install -U yt-dlp`

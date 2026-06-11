# AnosBox

Anonymous, high-speed file hosting. Drop a file, get a link.

## Stack

- **Frontend**: React 18 + Vite + TailwindCSS v4 + Framer Motion
- **Backend**: Vercel Serverless Functions (Node.js)
- **Storage**: Cloudflare R2 (S3-compatible, free tier: 10 GB / 1M requests/month)

## Deploy on Vercel

### Step 1 — Cloudflare R2 setup

1. Go to [dash.cloudflare.com](https://dash.cloudflare.com) → **R2 Object Storage**
2. Create a bucket named `anosbox` (or any name)
3. Enable **Public access** on the bucket → copy the **Public bucket URL**
4. Go to **Manage R2 API Tokens** → Create token with **Object Read & Write** permissions
5. Note down:
   - Account ID (top-right of Cloudflare dashboard)
   - Access Key ID
   - Secret Access Key
   - Bucket name
   - Public bucket URL (e.g. `https://pub-abc123.r2.dev`)

### Step 2 — Deploy to Vercel

1. Push this repo to GitHub
2. Go to [vercel.com](https://vercel.com) → **New Project** → Import from GitHub
3. Set **Root Directory** to `vercel-deploy`
4. Add these **Environment Variables** in Vercel project settings:

| Variable | Value |
|---|---|
| `R2_ACCOUNT_ID` | Your Cloudflare Account ID |
| `R2_ACCESS_KEY_ID` | R2 API Access Key ID |
| `R2_SECRET_ACCESS_KEY` | R2 API Secret Key |
| `R2_BUCKET_NAME` | `anosbox` (your bucket name) |
| `R2_PUBLIC_URL` | `https://pub-XXXX.r2.dev` |

5. Click **Deploy** — done!

## Local development

```bash
cd vercel-deploy
npm install
# Create .env.local with your R2 credentials (see .env.example)
npm run dev
```

## File limits

- Maximum file size: **100 MB**
- Blocked types: `.exe`, `.php`, `.sh`, `.bat`, and other dangerous executables
- Rate limit: handled by Cloudflare R2 + Vercel edge

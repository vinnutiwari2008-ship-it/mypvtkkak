# Sentinel / ADMIN SERVER - Vercel Key Verification Backend

A complete Vercel Serverless Key Verification System for the **ADMIN SERVER / SentinelVPN** Android app.

---

## 🚀 How to Deploy on Vercel (Step-by-Step)

### Method 1: Deploy via Vercel Website (No command line needed)

1. **GitHub Repository Banayein:**
   - [GitHub](https://github.com) par ek naya repository create karein (name: `sentinel-key-server`).
   - Is `vercel-key-server` folder ke saare files (`api/`, `public/`, `keys.json`, `vercel.json`, `package.json`) GitHub repository me upload/push kar dein.

2. **Vercel par Import Karein:**
   - [Vercel Dashboard](https://vercel.com/dashboard) me jayein.
   - **"Add New..."** -> **"Project"** par click karein.
   - Aapne jo GitHub repository banaya hai, use **Import** karein.
   - **Deploy** button par click karein.

3. **Deploy hone ke baad:**
   - Aapko ek naya Vercel Domain milega, jaise:
     `https://sentinel-key-server.vercel.app`

4. **Aapka Key Verification URL ban jayega:**
   `https://sentinel-key-server.vercel.app/connect`

---

### Method 2: Deploy via Vercel CLI

1. Command Prompt / PowerShell kholein `vercel-key-server` folder me.
2. Run karein:
   ```bash
   npx vercel
   ```
3. Screen par onscreen prompts follow karein. Deploy hone ke baad aapko aapka `https://<your-project>.vercel.app/connect` URL mil jayega!

---

## 🔑 Default Keys included in `keys.json`:

| License Key | Game | Expiry Date | Status |
| :--- | :--- | :--- | :--- |
| `ADMIN-KEY-2026` | PUBG | 2030-12-31 23:59:59 | ACTIVE |
| `VIP-KEY-8888` | PUBG | 2027-01-01 00:00:00 | ACTIVE |
| `TEST-KEY-1234` | PUBG | 2026-12-31 23:59:59 | ACTIVE |

Naye keys add karne ke liye `keys.json` me naya entry add kar dein.

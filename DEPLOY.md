# Deployment options (free first)

## Live (Vercel — free, always online, no card)
**https://growwgroup.vercel.app**

- Repo is Vercel-ready: `api/index.js`, `vercel.json`, `server.js` exports the Express app.
- Deploy: `vercel --prod` (or import the GitHub repo in the Vercel dashboard).
- Works: login, dashboard, group management pages, all APIs (in-memory demo data).
- Does **not** work: real WhatsApp QR gateway (serverless = no long-lived socket, ephemeral storage).

### A. Vercel notes
`vercel.json` rewrites every `/prod-api1/*` request to `/api/index?__p=<tail>`; the function rebuilds
the original URL and lets Express handle its normal routes. Keep this file if you redeploy.


## B. Own PC + Cloudflare Tunnel — free, real WhatsApp
Keep the PC running:

```powershell
# terminal 1
cd rocket-cs-replica
npm start

# terminal 2
cloudflared tunnel --url http://localhost:3210 --no-autoupdate
```

Use the printed `https://xxxx.trycloudflare.com` URL. Real WhatsApp works because the gateway
runs as a normal process on your machine, with the session saved in `wa_auth/`.

## C. Old Android phone + Termux — free, 24/7, real WhatsApp
1. Install Termux from F-Droid.
2. `pkg update -y && pkg upgrade -y`
3. `pkg install nodejs git cloudflared -y`
4. `termux-wake-lock`
5. `git clone https://github.com/shrutiverma9177-creator/groww-crm && cd groww-crm && npm install && npm start`
6. Second Termux session: `cloudflared tunnel --url http://localhost:3210`
7. Keep the phone on the charger, disable battery optimisation for Termux.

## D. Oracle Cloud Always Free VPS — free VM, card needed at signup only
Best for true 24/7: run `npm start` behind a reverse proxy (Caddy/Nginx) or keep using Cloudflare Tunnel.

## Notes on other hosts
- Render free: card verification required; free instances sleep, ephemeral disk → WhatsApp session lost.
- Hugging Face Docker Spaces: PRO plan required now.
- Koyeb: free tier removed.
- Any "sleeping" host will drop the WhatsApp socket.

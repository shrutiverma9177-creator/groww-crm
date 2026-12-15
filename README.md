# Groww Group Customer Service System

Same-to-same UI replica (English) with a real WhatsApp Web gateway integration (Baileys) for group creation.

## Run locally

```bash
npm install
npm start
```

Open http://localhost:3210

Login:
- Username: `PKM0020`
- Password: `aa112233`
- Enter the captcha shown on the page

## Connect real WhatsApp (for real group creation)

### Option 1 — Everything local (simplest)
1. Run `npm start` and open http://localhost:3210
2. Login → **Settings > WhatsApp Connection** → **Connect / Show QR**
3. On your phone: WhatsApp > **Linked devices** > **Link a device** > scan QR
4. Use **Group Management** to create groups / add members for real

### Option 2 — Online panel (Vercel) + real WhatsApp (free)  ⭐ recommended
This gives you a 24/7 online CRM URL **and** real WhatsApp:

1. Open the online panel: https://growwgroup.vercel.app (or your own Vercel URL)
2. On your PC/phone run the gateway: `npm start`
3. Expose the gateway with a free tunnel: `cloudflared tunnel --url http://localhost:3210 --no-autoupdate`
4. Copy the printed `https://xxxx.trycloudflare.com` URL
5. In the online panel go to **Settings > WhatsApp Connection** → paste the URL into **Gateway URL** → **Save & Connect**
6. Scan the QR — now the online panel controls your real WhatsApp

> WhatsApp session is stored locally in `wa_auth/` on the machine running the gateway. Keep it private.

## Public link without a card (Cloudflare Tunnel)

Expose the local app on a free public HTTPS URL (no account, no card). Keep the PC running:

```powershell
# terminal 1
npm start

# terminal 2
cloudflared tunnel --url http://localhost:3210 --no-autoupdate
```

`cloudflared` prints a URL like `https://xxxx-yyyy.trycloudflare.com` — that is your public panel.
The URL changes every restart. Because the app runs on your own PC, the real WhatsApp gateway works too.

## Deploy on free hosting (demo panel)

This Node/Express app can be deployed to free hosts like **Render** (Web Service):

- Build command: `npm install`
- Start command: `npm start`
- Environment: `Node`

> Note: Render now asks for card verification even on the free plan (no charge). Hugging Face Docker Spaces need a PRO plan. Both give a demo panel only — not a reliable WhatsApp gateway.

### Important limitation (real WhatsApp gateway on free hosting)
The real WhatsApp gateway needs an always-on process and persistent disk for `wa_auth/` session. Most free hosting tiers sleep/restart and use ephemeral storage, so the WhatsApp connection will disconnect or lose session.

- **Demo UI (no real WhatsApp):** free hosting is fine.
- **Real WhatsApp gateway:** use your own PC (kept on) or a VPS (recommended). "Always free" VPS options may work but are limited; a small paid VPS is most reliable.

## Notes

- WhatsApp does not allow hiding your phone number from recipients (name is shown, number is still visible). Use a dedicated business/virtual number for marketing.
- Unofficial WhatsApp Web gateways carry ban/ToS risk. Use warm-up, delays, and opt-in contacts only.

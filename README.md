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

1. Login to the panel
2. Go to **Settings > WhatsApp Connection**
3. Click **Connect / Show QR**
4. On your phone: WhatsApp > **Linked devices** > **Link a device** > scan QR
5. After connected, use **Group Management > Batch Create Groups / Group List / Add Members to Group**

> WhatsApp session is stored locally in `wa_auth/`. Keep it private.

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

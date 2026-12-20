# Oracle Cloud Always Free deployment (24/7, no PC)

This hosts the panel **and** the real WhatsApp gateway on one Oracle VPS. The client gets one HTTPS link; no local tunnel is needed.

## 1) Create the VM (OCI console)

- Login: https://cloud.oracle.com
- **Compute → Instances → Create Instance**
- Image: **Ubuntu 22.04 / 24.04**
- Shape (Always Free): prefer `VM.Standard.A1.Flex` (Ampere, up to 4 OCPU / 24 GB). If it is not listed in your availability domain (common in some regions), select **`VM.Standard.E2.1.Micro`** — this is the other Always Free option (1 OCPU / 1 GB). Other shapes shown are **paid**.
- Generate/save an SSH key pair. Paste the **public key** into OCI.
- Enable **Public IPv4 address**.
- After create, note the **Public IP**. Username is usually `ubuntu`.

## 2) Open firewall port

**Networking → VCN → Security Lists → Default Security List → Add Ingress Rules**

- Source CIDR: `0.0.0.0/0`
- Destination Port: `443` (HTTPS)
- Protocol: TCP

(Optional: also open `3210` only if you want direct `http://IP:3210` testing.)

## 3) Point a free domain to the IP

Use https://www.duckdns.org/ (free):

- Create a subdomain, e.g. `growwgroup.duckdns.org`
- Set its IP to the Oracle **Public IP**
- Save the **token** shown on the DuckDNS page

## 4) Install and run the app (paste on the VPS over SSH)

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs git pm2 caddy

# On the 1 GB Micro shape, add swap so Baileys/Node does not run out of memory:
sudo fallocate -l 1G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

git clone https://github.com/shrutiverma9177-creator/groww-crm.git ~/groww-crm
cd ~/groww-crm
npm ci

PORT=3210 pm2 start server.js --name groww-crm
pm2 save
pm2 startup | tail -n 1
```

Run the last printed `pm2 startup ...` command if it asks you to.

## 5) Configure HTTPS (replace domain before pasting)

```bash
sudo tee /etc/caddy/Caddyfile >/dev/null <<'EOF'
growwgroup.duckdns.org {
  reverse_proxy 127.0.0.1:3210
}
EOF
sudo systemctl reload caddy
```

Keep DuckDNS updated automatically (replace `TOKEN` and `growwgroup`):

```bash
(crontab -l 2>/dev/null; echo "*/5 * * * * curl -s 'https://www.duckdns.org/update?domains=growwgroup&token=TOKEN&ip=' >/dev/null") | crontab -
```

## 6) Use it

Open `https://growwgroup.duckdns.org`:

- Login with the demo account.
- **Settings → WhatsApp Connection → Gateway URL**: set to
  `https://growwgroup.duckdns.org` (same server = gateway).
- **Connect / Show QR** → scan once with WhatsApp → **Linked Devices → Link a device**.
- Give the same HTTPS link to the client. PC can stay off.

## Notes

- `wa_auth/` contains the linked WhatsApp session. Keep the VPS backed up and do not expose the folder publicly.
- Baileys is an unofficial WhatsApp gateway. Use opt-in contacts and warm-up delays.
- The current login is a demo login. Change it before giving the panel to a real client.

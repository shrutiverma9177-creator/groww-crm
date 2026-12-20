import makeWASocket, { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import Pino from 'pino';
import fs from 'fs';
import path from 'path';

const logger = Pino({ level: 'silent' });

export class WhatsAppGateway {
  constructor(authDir) {
    this.authDir = authDir;
    this.sock = null;
    this.qr = null;
    this.qrDataUrl = null;
    this.pairingCode = null;
    this.pairingPhone = null;
    this.status = 'disconnected'; // disconnected | connecting | qr | connected
    this.user = null;
    this.lastError = null;
    this.connectingPromise = null;
    this.logs = [];
  }

  log(msg) {
    const line = `[${new Date().toLocaleTimeString()}] ${msg}`;
    this.logs.unshift(line);
    this.logs = this.logs.slice(0, 80);
    console.log('[WA]', msg);
  }

  getState() {
    return {
      status: this.status,
      qr: this.qrDataUrl,
      pairingCode: this.pairingCode,
      user: this.user,
      lastError: this.lastError,
      logs: this.logs.slice(0, 20),
      hasAuth: this.hasAuth(),
    };
  }

  async connect(opts = {}) {
    if (this.status === 'connected') return this.getState();
    if (this.connectingPromise) return this.connectingPromise;
    this.connectingPromise = this._connect(opts).finally(() => { this.connectingPromise = null; });
    return this.connectingPromise;
  }

  // Connect by entering the WhatsApp phone number instead of scanning a QR code.
  async connectWithPairingCode(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) {
      throw new Error('Enter a valid phone number with country code (8-15 digits)');
    }
    if (this.status === 'connected' || this.hasAuth()) await this.logout();
    this.pairingPhone = digits;
    this.pairingCode = null;
    this.connectingPromise = this._connect({ pairingPhone: digits }).finally(() => { this.connectingPromise = null; });
    const state = await this.connectingPromise;
    if (!this.pairingCode) throw new Error('WhatsApp did not return a pairing code. Try again.');
    return state;
  }

  hasAuth() {
    try { return fs.existsSync(this.authDir) && fs.readdirSync(this.authDir).length > 0; }
    catch { return false; }
  }

  async _connect(opts = {}) {
    try {
      this.status = 'connecting';
      this.lastError = null;
      this.qr = null;
      this.qrDataUrl = null;
      if (!opts.pairingPhone) { this.pairingCode = null; this.pairingPhone = null; }
      fs.mkdirSync(this.authDir, { recursive: true });
      const { state, saveCreds } = await useMultiFileAuthState(this.authDir);
      let version;
      try {
        const v = await fetchLatestBaileysVersion();
        version = v.version;
      } catch {
        version = undefined;
      }

      const sock = makeWASocket({
        version,
        auth: state,
        logger,
        browser: ['GrowwGroup', 'Chrome', '1.0.0'],
        syncFullHistory: false,
        markOnlineOnConnect: false,
      });
      this.sock = sock;

      sock.ev.on('creds.update', saveCreds);

      if (opts.pairingPhone) {
        await new Promise(r => setTimeout(r, 400));
        const code = await sock.requestPairingCode(opts.pairingPhone);
        this.pairingCode = code;
        this.status = 'qr';
        this.log(`Pairing code ready: ${code}`);
      }

      sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr && !this.pairingPhone) {
          this.qr = qr;
          this.status = 'qr';
          try { this.qrDataUrl = await QRCode.toDataURL(qr, { margin: 1, width: 280 }); } catch {}
          this.log('QR code ready. Scan it with WhatsApp.');
        }
        if (connection === 'open') {
          this.status = 'connected';
          this.qr = null;
          this.qrDataUrl = null;
          this.pairingCode = null;
          this.pairingPhone = null;
          this.user = sock.user || null;
          this.log(`Connected as ${this.user?.id || 'unknown'}`);
        }
        if (connection === 'close') {
          const code = lastDisconnect?.error?.output?.statusCode;
          const reason = lastDisconnect?.error?.message || String(code || 'unknown');
          this.lastError = reason;
          this.log(`Connection closed: ${reason}`);
          const loggedOut = code === DisconnectReason.loggedOut;
          this.sock = null;
          this.user = null;
          this.qr = null;
          this.qrDataUrl = null;
          if (loggedOut) {
            this.status = 'disconnected';
            this.log('Logged out. Clear auth and reconnect to pair again.');
          } else {
            this.status = 'disconnected';
            // auto-reconnect for non-logout closes
            this.log('Reconnecting in 3s...');
            setTimeout(() => {
              if (this.status !== 'connected') {
                const opts = this.pairingPhone ? { pairingPhone: this.pairingPhone } : {};
                this.connect(opts).catch(()=>{});
              }
            }, 3000);
          }
        }
      });

      // wait briefly for qr or open
      await new Promise((r) => setTimeout(r, 1500));
      return this.getState();
    } catch (e) {
      this.status = 'disconnected';
      this.lastError = e?.message || String(e);
      this.log('Connect error: ' + this.lastError);
      return this.getState();
    }
  }

  async logout() {
    try { if (this.sock) await this.sock.logout(); } catch {}
    try { this.sock?.end?.(undefined); } catch {}
    this.sock = null;
    this.user = null;
    this.qr = null;
    this.qrDataUrl = null;
    this.pairingCode = null;
    this.pairingPhone = null;
    this.status = 'disconnected';
    try { fs.rmSync(this.authDir, { recursive: true, force: true }); } catch {}
    this.log('Logged out and auth cleared.');
    return this.getState();
  }

  ensureConnected() {
    if (!this.sock || this.status !== 'connected') {
      const err = new Error('WhatsApp is not connected. Go to Settings > WhatsApp Connection and scan the QR code.');
      err.code = 'WA_NOT_CONNECTED';
      throw err;
    }
  }

  async createGroup(name, participants = []) {
    this.ensureConnected();
    const p = participants.map(normalizeJid).filter(Boolean);
    // Baileys requires at least 1 participant for group creation in many cases; handle gracefully
    const res = await this.sock.groupCreate(name, p);
    return {
      id: res.id,
      subject: res.subject || name,
      participants: (res.participants || []).map(x => x.id || x),
      inviteLink: await this.safeInviteLink(res.id),
      raw: { id: res.id, subject: res.subject }
    };
  }

  async safeInviteLink(groupJid) {
    try { return await this.sock.groupInviteCode(groupJid).then(code => `https://chat.whatsapp.com/${code}`); } catch { return null; }
  }

  async addParticipants(groupJid, participants = []) {
    this.ensureConnected();
    const p = participants.map(normalizeJid).filter(Boolean);
    if (!p.length) throw new Error('No valid phone numbers provided');
    const res = await this.sock.groupParticipantsUpdate(groupJid, p, 'add');
    return res;
  }

  async fetchGroups() {
    this.ensureConnected();
    const all = await this.sock.groupFetchAllParticipating();
    return Object.values(all || {}).map(g => ({
      id: g.id,
      name: g.subject,
      owner: g.owner || '',
      members: (g.participants || []).length,
      creation: g.creation,
      desc: g.desc || ''
    }));
  }
}

export function normalizeJid(input) {
  let s = String(input || '').trim();
  if (!s) return null;
  if (s.endsWith('@g.us') || s.endsWith('@s.whatsapp.net')) return s;
  // remove +, spaces, dashes
  s = s.replace(/[^0-9]/g, '');
  if (!s) return null;
  // basic sanity: 8-15 digits
  if (s.length < 8 || s.length > 15) return null;
  return s + '@s.whatsapp.net';
}

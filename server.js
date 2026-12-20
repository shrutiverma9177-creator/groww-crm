import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WhatsAppGateway, normalizeJid } from './gateway.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const gateway = new WhatsAppGateway(path.join(__dirname, 'wa_auth'));

const db = {
  users: [{ username: 'PKM0020', password: 'aa112233', name: 'Admin', role: 'admin' }],
  accounts: [
    { id: 1, account: '8613800010001', nickname: 'WA-01', group: 'Default Group', status: 'Online', ip: '183.22.11.5', port: '3001', type: 'Personal', remark: 'Main account' },
  ],
  groups: [
    { id: 1, name: 'Test Group A', owner: '8613800010001', members: 12, status: 'Active', link: 'https://chat.whatsapp.com/DEMOA123', createdAt: '2026-12-09 10:21:00' },
  ],
  buildTasks: [],
  invites: [],
  fans: [
    { id: 1, phone: '628123456789', name: 'Budi', account: '8613800010001', tags: ['New'], addTime: '2026-12-08 09:00:00' },
  ],
  kf: [
    { id: 1, username: 'kf001', name: 'Agent 01', status: 'Online', accounts: 2, today: 56 },
  ],
  materials: [
    { id: 1, type: 'Text', name: 'Welcome Message', content: 'Hello, welcome! How can I help you?', createdAt: '2026-12-01 10:00:00' },
  ],
  massTasks: [],
  notices: [{ title: 'System Notice', content: 'Welcome to Groww Group Customer Service System.' }],
  nextId: { group: 2, build: 1, invite: 1, account: 2 }
};

const ok = (data = null, msg = 'Success') => ({ code: 200, msg, data });
const fail = (msg = 'Failed', code = 500) => ({ code, msg });
const now = () => new Date().toLocaleString('sv-SE').replace('T', ' ').slice(0, 19);

function auth(req, res, next) {
  const t = req.headers['authorization'] || '';
  if (!t.includes('demo-token')) return res.status(401).json(fail('Not logged in or session expired', 401));
  next();
}

// Captcha (demo)
app.get('/prod-api1/captchaImage', (req, res) => {
  const a = Math.floor(Math.random() * 90) + 10;
  const uuid = 'demo-' + Date.now() + '-' + Math.random().toString(16).slice(2);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='110' height='38'>
    <rect width='110' height='38' fill='#f3f5f7'/>
    <line x1='0' y1='30' x2='110' y2='8' stroke='#c0c4cc'/>
    <line x1='0' y1='10' x2='110' y2='35' stroke='#dcdfe6'/>
    <text x='18' y='26' font-size='24' fill='#409EFF' font-family='Arial' font-weight='700'>${a}</text>
  </svg>`;
  const img = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
  res.json({ msg: 'Success', img, code: 200, captchaEnabled: true, uuid, _demoCode: String(a) });
});

app.post('/prod-api1/login', (req, res) => {
  const { username, password, code } = req.body || {};
  if (!username || !password) return res.json(fail('Username and password are required'));
  if (!code) return res.json(fail('Verification code is required'));
  const u = db.users.find(x => x.username === username && x.password === password);
  if (!u) return res.json(fail('Incorrect username or password'));
  res.json({ code: 200, msg: 'Success', token: 'demo-token-' + Buffer.from(username).toString('base64') });
});

app.get('/prod-api1/getInfo', auth, (req, res) => {
  res.json({ code: 200, msg: 'Success', user: { userName: 'PKM0020', nickName: 'Admin', admin: true }, roles: ['admin'], permissions: ['*:*:*'] });
});
app.post('/prod-api1/logout', (req, res) => res.json(ok()));

// Generic
app.get('/prod-api1/system/account/list', auth, (req, res) => {
  const wa = gateway.getState();
  const rows = [...db.accounts];
  if (wa.user) {
    rows.unshift({ id: 0, account: wa.user.id?.split(':')[0]?.split('@')[0] || wa.user.id, nickname: wa.user.name || 'WhatsApp Connected', group: 'WhatsApp Gateway', status: wa.status === 'connected' ? 'Online' : 'Offline', ip: '-', port: '-', type: 'WhatsApp (Gateway)', remark: 'Live connected account' });
  }
  res.json({ code: 200, rows, total: rows.length });
});
app.post('/prod-api1/system/account', auth, (req, res) => {
  const { account, nickname, group, type } = req.body || {};
  const acc = String(account || '').replace(/\D/g, '');
  if (acc.length < 8 || acc.length > 15) return res.json(fail('Enter a valid account number (8-15 digits)'));
  const row = {
    id: db.nextId.account++,
    account: acc,
    nickname: nickname || acc,
    group: group || 'Default Group',
    status: 'Offline',
    ip: '-',
    port: '-',
    type: type || 'Personal',
    remark: 'Added manually'
  };
  db.accounts.push(row);
  res.json(ok(row, 'Account imported'));
});
app.delete('/prod-api1/system/account/:id', auth, (req, res) => {
  const id = String(req.params.id);
  if (id === '0') return res.json(fail('The live WhatsApp account cannot be deleted here. Use Disconnect instead.'));
  const i = db.accounts.findIndex(x => String(x.id) === id);
  if (i < 0) return res.json(fail('Account not found'));
  const removed = db.accounts.splice(i, 1)[0];
  res.json(ok(removed, 'Account deleted'));
});
app.get('/prod-api1/fans/list', auth, (req, res) => res.json({ code: 200, rows: db.fans, total: db.fans.length }));
app.get('/prod-api1/kf/list', auth, (req, res) => res.json({ code: 200, rows: db.kf, total: db.kf.length }));
app.get('/prod-api1/material/list', auth, (req, res) => res.json({ code: 200, rows: db.materials, total: db.materials.length }));
app.get('/prod-api1/mass/list', auth, (req, res) => res.json({ code: 200, rows: db.massTasks, total: db.massTasks.length }));
app.get('/prod-api1/common/notice', (req,res)=> res.json({code:200, data: db.notices[0]}));

// --- WhatsApp Gateway endpoints ---
const SERVERLESS = !!process.env.VERCEL;
const SERVERLESS_MSG = 'Real WhatsApp gateway is not available on serverless hosting (Vercel). Run the app locally or on an always-on VPS to connect WhatsApp.';

app.get('/prod-api1/wa/gateway/status', auth, (req, res) => {
  const state = gateway.getState();
  state.serverless = SERVERLESS;
  if (SERVERLESS) state.lastError = SERVERLESS_MSG;
  res.json(ok(state));
});
app.post('/prod-api1/wa/gateway/connect', auth, async (req, res) => {
  if (SERVERLESS) return res.json(fail(SERVERLESS_MSG));
  try { const state = await gateway.connect(); res.json(ok(state, state.status === 'qr' ? 'QR ready - scan with WhatsApp' : 'Connecting...')); }
  catch(e) { res.json(fail(e.message)); }
});
app.post('/prod-api1/wa/gateway/logout', auth, async (req, res) => {
  try { const state = await gateway.logout(); res.json(ok(state, 'Logged out')); }
  catch(e) { res.json(fail(e.message)); }
});
app.post('/prod-api1/wa/gateway/disconnect', auth, async (req, res) => {
  try { const state = await gateway.logout(); res.json(ok(state, 'WhatsApp disconnected. Scan QR again to reconnect.')); }
  catch(e) { res.json(fail(e.message)); }
});
app.post('/prod-api1/wa/gateway/pairing-code', auth, async (req, res) => {
  if (SERVERLESS) return res.json(fail(SERVERLESS_MSG));
  const phone = String(req.body?.phone || '').replace(/\D/g, '');
  if (phone.length < 8 || phone.length > 15) return res.json(fail('Enter a valid phone number with country code (8-15 digits)'));
  try {
    const state = await gateway.connectWithPairingCode(phone);
    res.json(ok(state, 'Pairing code ready. Enter it in WhatsApp > Linked Devices > Link via number.'));
  } catch(e) { res.json(fail(e.message)); }
});
app.get('/prod-api1/wa/gateway/groups', auth, async (req, res) => {
  try {
    const groups = await gateway.fetchGroups();
    // merge into local cache for listing
    for (const g of groups) {
      const existing = db.groups.find(x => x.waId === g.id);
      const row = { waId: g.id, name: g.name, owner: (g.owner||'').split('@')[0].split(':')[0], members: g.members, status: 'Active', link: '', createdAt: g.creation ? new Date(g.creation * 1000).toLocaleString('sv-SE').replace('T',' ').slice(0,19) : '-' };
      if (existing) Object.assign(existing, row);
      else db.groups.unshift({ id: db.nextId.group++, ...row });
    }
    res.json(ok(groups, `Synced ${groups.length} group(s) from WhatsApp`));
  } catch(e) { res.json(fail(e.message)); }
});

// --- Group management (uses real gateway when connected) ---
app.get('/prod-api1/wa/group/list', auth, async (req, res) => {
  const { name = '' } = req.query;
  let rows = db.groups;
  // if connected, try to sync lightweight (best-effort)
  if (gateway.status === 'connected') {
    try {
      const groups = await gateway.fetchGroups();
      // update cache
      const byId = new Map(db.groups.map(g => [g.waId, g]));
      for (const g of groups) {
        const row = { waId: g.id, name: g.name, owner: (g.owner||'').split('@')[0].split(':')[0], members: g.members, status: 'Active', link: (byId.get(g.id)?.link || ''), createdAt: g.creation ? new Date(g.creation * 1000).toLocaleString('sv-SE').replace('T',' ').slice(0,19) : (byId.get(g.id)?.createdAt || now()) };
        if (byId.has(g.id)) Object.assign(byId.get(g.id), row);
        else { const nr = { id: db.nextId.group++, ...row }; db.groups.unshift(nr); byId.set(g.id, nr); }
      }
      rows = db.groups;
    } catch (e) {
      // fall back to cached
      rows = db.groups;
    }
  }
  const filtered = rows.filter(g => !name || String(g.name||'').toLowerCase().includes(String(name).toLowerCase()));
  res.json({ code: 200, rows: filtered, total: filtered.length, gateway: { connected: gateway.status === 'connected', user: gateway.user } });
});

app.post('/prod-api1/wa/group/create', auth, async (req, res) => {
  const { name, members = [] } = req.body || {};
  if (!name) return res.json(fail('Group name is required'));
  const memberList = Array.isArray(members) ? members : String(members).split(/[\n,，\s]+/).filter(Boolean);
  try {
    if (gateway.status !== 'connected') return res.json(fail('WhatsApp is not connected. Open "WhatsApp Connection" and scan the QR code first.'));
    const created = await gateway.createGroup(name, memberList);
    const g = { id: db.nextId.group++, waId: created.id, name: created.subject, owner: (gateway.user?.id||'').split(':')[0].split('@')[0], members: (created.participants||[]).length || memberList.length, status: 'Active', link: created.inviteLink || '', createdAt: now() };
    db.groups.unshift(g);
    res.json(ok(g, 'Group created on WhatsApp successfully'));
  } catch (e) {
    res.json(fail('WhatsApp error: ' + (e.message || String(e))));
  }
});

app.post('/prod-api1/wa/group/batchCreate', auth, async (req, res) => {
  const { prefix, count, members = [] } = req.body || {};
  const n = Math.max(1, Math.min(50, Number(count) || 1));
  if (!prefix) return res.json(fail('Group name prefix is required'));
  if (gateway.status !== 'connected') return res.json(fail('WhatsApp is not connected. Open "WhatsApp Connection" and scan the QR code first.'));
  const memberList = Array.isArray(members) ? members : String(members).split(/[\n,，\s]+/).filter(Boolean);
  const created = [];
  const errors = [];
  for (let i = 1; i <= n; i++) {
    const name = `${prefix}-${i}`;
    try {
      const r = await gateway.createGroup(name, memberList);
      const g = { id: db.nextId.group++, waId: r.id, name: r.subject, owner: (gateway.user?.id||'').split(':')[0].split('@')[0], members: (r.participants||[]).length || memberList.length, status: 'Active', link: r.inviteLink || '', createdAt: now() };
      db.groups.unshift(g); created.push(g);
      // small delay to reduce ban risk
      await new Promise(rp => setTimeout(rp, 1500));
    } catch (e) {
      errors.push({ name, error: e.message || String(e) });
    }
  }
  const task = { id: db.nextId.build++, name: `${prefix} batch creation`, account: (gateway.user?.id||'').split(':')[0].split('@')[0], count: n, prefix, status: errors.length ? 'Partial' : 'Completed', success: created.length, fail: errors.length, createdAt: now() };
  db.buildTasks.unshift(task);
  res.json(ok({ task, created, errors }, `Batch creation finished: ${created.length} success, ${errors.length} failed`));
});

app.get('/prod-api1/wa/group/buildList', auth, (req,res)=> res.json({code:200, rows: db.buildTasks, total: db.buildTasks.length}));

app.post('/prod-api1/wa/group/invite', auth, async (req, res) => {
  const { groupId, phones } = req.body || {};
  const g = db.groups.find(x => String(x.id) === String(groupId) || String(x.waId) === String(groupId));
  if (!g) return res.json(fail('Group not found'));
  const list = Array.isArray(phones) ? phones : String(phones||'').split(/[\n,，\s]+/).filter(Boolean);
  if (!list.length) return res.json(fail('Please enter phone numbers to invite'));
  try {
    if (gateway.status !== 'connected') return res.json(fail('WhatsApp is not connected. Open "WhatsApp Connection" and scan the QR code first.'));
    if (!g.waId) return res.json(fail('This group is not a real WhatsApp group (no WhatsApp group ID). Create it after connecting WhatsApp.'));
    const result = await gateway.addParticipants(g.waId, list);
    g.members += list.length;
    const rec = { id: db.nextId.invite++, group: g.name, count: list.length, status: 'Submitted', createdAt: now(), result };
    db.invites.unshift(rec);
    res.json(ok(rec, `Add-members request submitted: ${list.length} number(s)`));
  } catch (e) {
    res.json(fail('WhatsApp error: ' + (e.message || String(e))));
  }
});
app.get('/prod-api1/wa/group/inviteList', auth, (req,res)=> res.json({code:200, rows: db.invites, total: db.invites.length}));

// SPA fallback
app.use((req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

const port = process.env.PORT || 3210;
if (!process.env.VERCEL) {
  app.listen(port, () => console.log(`Groww Group CRM running at http://localhost:${port}`));
  // Restore an existing WhatsApp session automatically after a server/PM2 restart.
  if (fs.existsSync(path.join(__dirname, 'wa_auth'))) {
    gateway.connect().catch(e => gateway.log('Auto-connect failed: ' + (e?.message || e)));
  }
}

export default app;

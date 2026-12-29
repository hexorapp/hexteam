require('dotenv').config();
const express = require('express');
const session = require('express-session');
const crypto = require('crypto');
const { Client, GatewayIntentBits } = require('discord.js');

const { DISCORD_CLIENT_ID: ID, DISCORD_CLIENT_SECRET: SECRET, DISCORD_BOT_TOKEN: TOKEN,
  DISCORD_GUILD_ID: GUILD, SESSION_SECRET, BASE_URL = 'http://localhost:3000', PORT = 3000 } = process.env;
const REDIRECT = `${BASE_URL}/auth/callback`;
const app = express();
app.set('trust proxy', 1);
app.use(session({
  secret: SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: BASE_URL.startsWith('https'), maxAge: 7 * 864e5 }
}));
app.use(express.static('public'));

// Bot: reads who is online in your server
const bot = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildPresences] });
let ready = false;
const streams = new Set();

const person = m => ({
  id: m.id, name: m.displayName, username: m.user.username,
  avatar: m.displayAvatarURL({ size: 128 }),
  status: m.presence?.status || 'offline'
});
function snapshot() {
  const g = ready && bot.guilds.cache.get(GUILD);
  if (!g) return { ready: false, total: 0, online: [] };
  const online = g.members.cache.filter(m => !m.user.bot && m.presence && m.presence.status !== 'offline')
    .map(person).sort((a, b) => a.name.localeCompare(b.name));
  return { ready: true, total: g.memberCount, online };
}
let timer;
function broadcast() {
  clearTimeout(timer);
  timer = setTimeout(() => { const d = `data: ${JSON.stringify(snapshot())}\n\n`; streams.forEach(r => r.write(d)); }, 800);
}
bot.once('ready', async () => {
  const g = bot.guilds.cache.get(GUILD);
  if (!g) return console.error('Bot is not in the server. Check DISCORD_GUILD_ID and invite the bot.');
  await g.members.fetch({ withPresences: true });
  ready = true; broadcast(); console.log('Bot connected:', g.name);
});
['presenceUpdate', 'guildMemberAdd', 'guildMemberRemove', 'guildMemberUpdate'].forEach(e => bot.on(e, broadcast));
if (TOKEN) bot.login(TOKEN).catch(e => console.error('Bot login failed:', e.message));
else console.warn('No DISCORD_BOT_TOKEN: online list is disabled.');

// Login with Discord
app.get('/auth/discord', (req, res) => {
  if (!ID || !SECRET) return res.status(500).send('Add DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET to .env');
  req.session.state = crypto.randomBytes(16).toString('hex');
  const q = new URLSearchParams({ client_id: ID, redirect_uri: REDIRECT, response_type: 'code', scope: 'identify', state: req.session.state });
  res.redirect(`https://discord.com/oauth2/authorize?${q}`);
});
app.get('/auth/callback', async (req, res) => {
  const { code, state } = req.query;
  if (!code || !state || state !== req.session.state) return res.redirect('/?login=failed');
  try {
    const t = await (await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      body: new URLSearchParams({ client_id: ID, client_secret: SECRET, grant_type: 'authorization_code', code, redirect_uri: REDIRECT })
    })).json();
    const u = await (await fetch('https://discord.com/api/users/@me', { headers: { Authorization: `Bearer ${t.access_token}` } })).json();
    if (!u.id) throw new Error('no user');
    req.session.regenerate(() => {
      req.session.user = {
        id: u.id, username: u.username, name: u.global_name || u.username,
        avatar: u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=256`
          : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(u.id) >> 22n) % 6n)}.png`
      };
      res.redirect('/#profile');
    });
  } catch { res.redirect('/?login=failed'); }
});
app.post('/auth/logout', (req, res) => req.session.destroy(() => res.sendStatus(204)));

app.get('/api/me', (req, res) => {
  const user = req.session.user;
  if (!user) return res.json({ user: null });
  const m = ready && bot.guilds.cache.get(GUILD)?.members.cache.get(user.id);
  res.json({ user, member: m ? {
    status: person(m).status, joined: m.joinedAt,
    roles: m.roles.cache.filter(r => r.id !== GUILD).sort((a, b) => b.position - a.position).map(r => r.name)
  } : null });
});
app.get('/api/live', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' });
  res.write(`data: ${JSON.stringify(snapshot())}\n\n`);
  streams.add(res);
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => { clearInterval(ping); streams.delete(res); });
});
app.listen(PORT, () => console.log(`HEX TEAM running on ${BASE_URL}`));

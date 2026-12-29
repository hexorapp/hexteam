const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const music = $('#music'), player = $('.player');
music.volume = 0.4;
const toggle = () => music.paused ? music.play().catch(() => {}) : music.pause();
$('#play').onclick = toggle;
$('#vol').oninput = e => music.volume = e.target.value;
music.onplay = () => { player.classList.add('playing'); $('#play').textContent = '❚❚'; };
music.onpause = () => { player.classList.remove('playing'); $('#play').textContent = '▶'; };
// Browsers block autoplay, so the Enter click starts the music
$('#enter').onclick = () => { $('#gate').classList.add('gone'); music.play().catch(() => {}); };

const label = { online: 'Online', idle: 'Idle', dnd: 'Do not disturb', offline: 'Offline' };
async function loadMe() {
  const { user, member } = await (await fetch('/api/me')).json();
  if (!user) {
    if (location.search.includes('login=failed')) $('#me').textContent = 'Discord login did not finish. Press "Login with Discord" to try again.';
    return;
  }
  const info = el('div', {}, el('h3', { textContent: user.name }), el('small', { textContent: '@' + user.username }));
  if (member) {
    info.append(el('small', { textContent: `${label[member.status]}, member since ${new Date(member.joined).toLocaleDateString()}` }),
      ...member.roles.map(r => el('span', { className: 'tag', textContent: r })));
  } else info.append(el('small', { textContent: 'Join the HEX Discord server to show your status and roles.' }));
  $('#me').replaceChildren(el('img', { src: user.avatar, alt: '' }), info);
  $('#login').textContent = 'Log out';
  $('#login').onclick = async e => { e.preventDefault(); await fetch('/auth/logout', { method: 'POST' }); location.href = '/'; };
  $('#cta').hidden = true;
}
loadMe();

new EventSource('/api/live').onmessage = e => {
  const d = JSON.parse(e.data);
  $('#count').textContent = d.ready ? `${d.online.length} / ${d.total}` : '';
  const rows = d.online.map(m => el('li', {},
    el('span', { className: 'av' }, el('img', { src: m.avatar, alt: '' }), el('span', { className: 'dot ' + m.status })),
    el('div', {}, el('b', { textContent: m.name }), el('small', { textContent: label[m.status] }))));
  $('#list').replaceChildren(...(rows.length ? rows : [el('li', { className: 'empty', textContent: d.ready ? 'Nobody is online right now.' : 'The Discord bot is not connected yet.' })]));
  loadMe();
};

// Loading animation, then show the Enter button
const started = performance.now();
(function load(now) {
  const n = Math.min(100, Math.round((now - started) / 22));
  $('#fill').style.width = n + '%';
  $('#pct').textContent = n < 100 ? `Loading ${n}%` : 'Ready';
  if (n < 100) return requestAnimationFrame(load);
  $('#enter').hidden = false;
})(started);
const seen = new IntersectionObserver(list => list.forEach(x => x.isIntersecting && x.target.classList.add('show')));
document.querySelectorAll('.reveal').forEach(s => seen.observe(s));

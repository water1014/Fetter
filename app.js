const APPS = [
  {
    id: 'chat',
    name: '聊天',
    icon: '<path d="M9 13h30a5 5 0 0 1 5 5v13a5 5 0 0 1-5 5H22l-9 7v-7h-4a5 5 0 0 1-5-5V18a5 5 0 0 1 5-5z"/>'
  },
  {
    id: 'diary',
    name: '日记',
    icon: '<rect x="10" y="8" width="28" height="32" rx="3"/><path d="M18 8v32"/><path d="M24 18h8M24 24h8"/>'
  },
  {
    id: 'letter',
    name: '信箱',
    icon: '<rect x="6" y="13" width="36" height="24" rx="3"/><path d="M7 15l17 12 17-12"/>'
  },
  {
    id: 'calendar',
    name: '日历',
    icon: '<rect x="7" y="10" width="34" height="30" rx="3"/><path d="M7 20h34"/><path d="M16 6v8M32 6v8"/>'
  },
  {
    id: 'album',
    name: '相册',
    icon: '<rect x="6" y="10" width="36" height="30" rx="3"/><circle cx="16" cy="20" r="3"/><path d="M8 36l10-10 6 6 8-8 12 12"/>'
  },
  {
    id: 'listen',
    name: '一起听',
    icon: '<path d="M10 28v-4a14 14 0 0 1 28 0v4"/><rect x="7" y="28" width="8" height="11" rx="3"/><rect x="33" y="28" width="8" height="11" rx="3"/>'
  }
];

const START = new Date(2026, 11, 23);

function tick() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  document.getElementById('clock').textContent = h + ':' + m;

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = Math.floor((today - START) / 86400000) + 1;
  document.getElementById('days').textContent = day > 0 ? day : 0;
}

const grid = document.getElementById('grid');

APPS.forEach(app => {
  const btn = document.createElement('button');
  btn.className = 'app';
  btn.innerHTML = `
    <svg class="icon" viewBox="0 0 48 48" aria-hidden="true">${app.icon}</svg>
    <span class="app-name">${app.name}</span>`;
  btn.addEventListener('click', () => openPage(app));
  grid.appendChild(btn);
});

const page = document.getElementById('page');
const title = document.getElementById('page-title');

function openPage(app) {
  title.textContent = app.name;
  page.classList.add('open');
}

function closePage() {
  page.classList.remove('open');
}

document.getElementById('back').addEventListener('click', closePage);

tick();
setInterval(tick, 15000);

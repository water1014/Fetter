const START = new Date(2026, 11, 23);

const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

function tick() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  document.getElementById('clock').textContent = hh + ':' + mm;

  const md = (now.getMonth() + 1) + '.' + now.getDate();
  document.getElementById('date').textContent = md + ' ' + WEEK[now.getDay()];

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = Math.floor((today - START) / 86400000) + 1;
  const n = day > 0 ? day : 0;
  document.getElementById('days').textContent = n;
  const d2 = document.getElementById('days2');
  if (d2) d2.textContent = n;
}

tick();
setInterval(tick, 15000);

const PAGE_NAMES = {
  chat: '聊天',
  diary: '日记',
  letter: '信箱',
  calendar: '日历',
  album: '相册',
  listen: '一起听',
  settings: '设置'
};

const page = document.getElementById('page');
const ptitle = document.getElementById('ptitle');

document.querySelectorAll('[data-app]').forEach(el => {
  el.addEventListener('click', () => {
    ptitle.textContent = PAGE_NAMES[el.dataset.app] || '';
    page.classList.add('open');
  });
});

document.getElementById('back').addEventListener('click', () => {
  page.classList.remove('open');
});

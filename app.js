const START = new Date(2026, 11, 23);

function tick() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  document.getElementById('clock').textContent = hh + ':' + mm;
  document.getElementById('date').textContent = (now.getMonth() + 1) + '.' + now.getDate();

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = Math.max(0, Math.floor((today - START) / 86400000) + 1);
  document.getElementById('days').textContent = day;
}

tick();
setInterval(tick, 15000);

const PAGE_NAMES = {
  chat: '聊天', diary: '日记', letter: '信箱', calendar: '日历',
  album: '相册', listen: '一起听', settings: '设置'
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

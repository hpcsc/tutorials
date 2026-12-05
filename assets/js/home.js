{
const search = document.querySelector('.catalog .search');
const buttons = [...document.querySelectorAll('.filters button')];
const tutorials = [...document.querySelectorAll('.tutorials > li')];
const none = document.querySelector('.catalog .none');
let topic = '';

const filter = () => {
  const words = search.value.trim().toLowerCase();
  let shown = 0;
  for (const t of tutorials) {
    const match = (!topic || t.dataset.topics.split(' ').includes(topic)) && (!words || t.dataset.text.includes(words));
    t.hidden = !match;
    if (match) shown++;
  }
  none.hidden = shown > 0;
};

const pick = key => {
  topic = buttons.some(b => b.dataset.topic === key) ? key : '';
  for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.topic === topic));
  filter();
};

document.querySelector('.filters').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  pick(b.dataset.topic);
  history.replaceState(null, '', topic ? `#topic=${topic}` : location.pathname);
});
search.addEventListener('input', filter);

const fromHash = () => pick((location.hash.match(/^#topic=([\w-]+)$/) || [])[1] || '');
addEventListener('hashchange', fromHash);
fromHash();
}

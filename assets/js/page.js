{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

for (const b of $$('.copy')) {
  b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(b.nextElementSibling.textContent);
      b.textContent = 'Copied';
    } catch {
      b.textContent = 'Select and copy';
    }
    setTimeout(() => { b.textContent = 'Copy'; }, 1600);
  });
}

const rail = $('.toc > ol');
const sectionLinks = new Map($$('.toc > ol > li > a').map(a => [a.getAttribute('href').slice(1), a]));
const subLinks = new Map($$('.toc .sub a').map(a => [a.getAttribute('href').slice(1), a]));
const headings = $$('main section[id], main h3[id]');
const mark = (links, id) => {
  for (const a of links.values()) a.removeAttribute('aria-current');
  links.get(id)?.setAttribute('aria-current', 'true');
};
const keepInRail = a => {
  if (!a || rail.scrollHeight <= rail.clientHeight) return;
  const r = a.getBoundingClientRect(), box = rail.getBoundingClientRect();
  if (r.top < box.top || r.bottom > box.bottom) rail.scrollTop += r.top - box.top - box.height / 3;
};
const toc = $('.toc');
const tocButton = $('.toc-button');
const tocNow = $('.toc-now');
let shown = '';
const spy = () => {
  const line = innerHeight * 0.2;
  let section = null, sub = null;
  for (const h of headings) {
    if (h.closest('details:not([open])')) continue;
    if (h.getBoundingClientRect().top > line) break;
    if (h.tagName === 'SECTION') { section = h.id; sub = null; } else sub = h.id;
  }
  if (`${section} ${sub}` === shown) return;
  shown = `${section} ${sub}`;
  mark(sectionLinks, section);
  mark(subLinks, sub);
  for (const li of $$('.toc > ol > li')) li.classList.toggle('open', li.firstElementChild === sectionLinks.get(section));
  tocNow.replaceChildren(...(sectionLinks.get(section)?.cloneNode(true).childNodes || []));
  keepInRail(subLinks.get(sub) || sectionLinks.get(section));
};
const setMenu = open => {
  toc.classList.toggle('open', open);
  tocButton.setAttribute('aria-expanded', open);
  if (open) keepInRail($('.sub a[aria-current]', rail) || $('a[aria-current]', rail));
};
tocButton.addEventListener('click', () => setMenu(!toc.classList.contains('open')));
document.addEventListener('click', e => {
  if (!toc.contains(e.target) || e.target.closest('.toc a')) setMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !toc.classList.contains('open')) return;
  setMenu(false);
  tocButton.focus();
});
let spyQueued = false;
addEventListener('scroll', () => {
  if (spyQueued) return;
  spyQueued = true;
  requestAnimationFrame(() => { spyQueued = false; spy(); });
}, {passive: true});
spy();
document.addEventListener('toggle', () => { shown = ''; spy(); }, true);

const openDeep = id => {
  const target = id && document.getElementById(id);
  const box = target && target.closest('details');
  if (!box || box.open) return null;
  box.open = true;
  return target;
};
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (a) openDeep(decodeURIComponent(a.getAttribute('href').slice(1)));
});
addEventListener('hashchange', () => openDeep(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView());
openDeep(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
}

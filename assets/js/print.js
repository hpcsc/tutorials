{
if (new URLSearchParams(location.search).has('phone')) document.documentElement.classList.add('phone');
document.querySelector('.printer')?.addEventListener('click', () => print());

let closed = [];
addEventListener('beforeprint', () => {
  closed = [...document.querySelectorAll('details:not([open])')];
  for (const box of closed) box.open = true;
});
addEventListener('afterprint', () => {
  for (const box of closed) box.open = false;
  closed = [];
});
}

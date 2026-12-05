{
const root = document.documentElement;
const button = document.querySelector('.theme');
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const current = () => root.dataset.theme || (systemDark.matches ? 'dark' : 'light');
const other = () => current() === 'dark' ? 'light' : 'dark';

const label = () => {
  const text = `Switch to the ${other()} theme`;
  button.setAttribute('aria-label', text);
  button.title = text;
};

button.addEventListener('click', () => {
  root.dataset.theme = other();
  try {
    localStorage.setItem('theme', root.dataset.theme);
  } catch {}
  label();
});
systemDark.addEventListener('change', label);
label();
}

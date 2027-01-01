import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const library = process.env.STEP_DIAGRAMS;
if (!library || !existsSync(join(library, 'cli.js'))) {
  console.error('Set STEP_DIAGRAMS to a clone of https://github.com/hpcsc/step-diagrams, version 0.3.0 or later.');
  process.exit(2);
}

const load = createRequire(join(resolve(library), 'cli.js'));
const { check } = load('./src/build');
const { figureHtml, diagramCss, runtime } = load('./src/markup');
const { stepSvg } = load('./src/svg');
const { COLORS } = load('./src/theme');
const { stepStates, partState } = load('./src/steps');
const { pathPoints } = load('./src/geometry');

const TOUCH = 4;

function arrowsToHiddenParts(diagram) {
  const parts = [...(diagram.boxes || []), ...(diagram.frames || [])].filter(part => part.id);
  const touches = ([x, y], part) => x >= part.x - TOUCH && x <= part.x + part.w + TOUCH && y >= part.y - TOUCH && y <= part.y + (part.h ?? 48) + TOUCH;
  return stepStates(diagram.steps).flatMap((state, i) => {
    const hiddenParts = parts.filter(part => state.hidden.includes(part.id));
    return (diagram.arrows || []).filter(arrow => !partState(state, arrow.id, arrow.optional).hidden).flatMap(arrow => {
      const points = pathPoints(arrow.path);
      return hiddenParts
        .filter(part => touches(points[0], part) || touches(points.at(-1), part))
        .map(part => `step ${i + 1}: the arrow "${arrow.id}" touches the hidden part "${part.id}". Hide the arrow too.`);
    });
  });
}

const wanted = process.argv.slice(2);
const tutorials = readdirSync(join(root, 'content')).filter(name => existsSync(join(root, 'content', name, 'steps')));
const unknown = wanted.filter(name => !tutorials.includes(name));
if (unknown.length) {
  console.error(`no steps/ folder in: ${unknown.join(', ')}`);
  process.exit(2);
}

let failed = false;
for (const tutorial of wanted.length ? wanted : tutorials) {
  const folder = join(root, 'content', tutorial, 'steps');
  for (const file of readdirSync(folder).filter(name => name.endsWith('.json'))) {
    const path = join(folder, file);
    const name = basename(file, '.json');
    const { still, ...diagram } = JSON.parse(readFileSync(path, 'utf8'));
    const problems = [...check(diagram, { dir: folder }), ...arrowsToHiddenParts(diagram)];
    if (diagram.id !== name) problems.push(`the id "${diagram.id}" must be the name of the file, "${name}"`);
    for (const problem of problems) console.error(`${tutorial}/steps/${file}: ${problem}`);
    if (problems.length) {
      failed = true;
      continue;
    }
    writeFileSync(join(folder, `${name}.html`), figureHtml(diagram).trim() + '\n');
    writeFileSync(join(folder, `${name}.svg`), stepSvg(diagram, still ?? diagram.steps.length));
    console.log(`${tutorial}/steps/${name}: ${diagram.steps.length} steps`);
  }
}

const tokens = Object.keys(COLORS.light).map(name => `--${name}:light-dark(${COLORS.light[name]},${COLORS.dark[name]})`);
const fonts = ['--sans:Inter,system-ui,sans-serif', '--mono:"JetBrains Mono",ui-monospace,monospace'];
const note = '/* scripts/steps.mjs writes this file from the step-diagrams library. */\n';
writeFileSync(join(root, 'assets/css/steps.css'), `${note}.steps{${[...tokens, ...fonts].join(';')}}\n${diagramCss}`);

const mount = /mountPage\(\);\s*$/;
if (!mount.test(runtime)) throw new Error('the runtime of step-diagrams does not end with mountPage()');
const player = runtime.replace(mount, `const follow = root => {
  const scroll = root.querySelector('.scroll');
  const parts = [...root.querySelectorAll('[data-id].active:not([hidden])')].map(part => part.getBoundingClientRect());
  if (!parts.length || scroll.scrollWidth <= scroll.clientWidth) return;
  const left = Math.min(...parts.map(part => part.left)), right = Math.max(...parts.map(part => part.right));
  const box = scroll.getBoundingClientRect();
  scroll.scrollLeft += Math.min(left - box.left - 12, (left + right) / 2 - box.left - box.width / 2);
};
for (const root of document.querySelectorAll('[data-diagram]')) {
  mountDiagram(root, JSON.parse(root.querySelector('script[type="application/json"]').textContent));
  new MutationObserver(() => follow(root)).observe(root.querySelector('[data-control="step"]'), { childList: true });
}
`);
writeFileSync(join(root, 'assets/js/steps.js'), `${note}{\n${player}}\n`);

process.exit(failed ? 1 : 0);

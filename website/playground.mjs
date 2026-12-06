import { inspectAnchor, inspectDeclaration, examples } from './demo.mjs';
const get = id => document.getElementById(id);
function show(id, value) {
  const target = get(id);
  if (target) target.textContent = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
}
function inspectRoute() {
  const result = inspectAnchor(get('anchor-input').value, get('named-policy').value);
  show('parsed-output', result.parsed ?? result.parseError);
  show('canonical-output', result.canonical ?? 'No canonical value: parse failed.');
  show('validation-output', result.validation);
  show('resolved-output', result.resolved);
  const status = get('route-status');
  status.dataset.valid = String(result.resolved.success);
  status.textContent = result.resolved.success ? 'Resolved against the example registry.' : `Not resolved · ${result.resolved.errorCode || 'invalid input'}`;
}
const routeForm = get('route-form');
if (routeForm) {
  routeForm.addEventListener('submit', event => { event.preventDefault(); inspectRoute(); });
  document.querySelectorAll('[data-example]').forEach(button => {
    button.addEventListener('click', () => { get('anchor-input').value = examples[Number(button.dataset.example)].input; inspectRoute(); });
  });
  routeForm.querySelectorAll('button').forEach(button => { button.disabled = false; });
  inspectRoute();
}
const declarationForm = get('declaration-form');
if (declarationForm) {
  declarationForm.addEventListener('submit', event => {
    event.preventDefault();
    const result = inspectDeclaration(get('declaration-input').value);
    show('declaration-json-output', result.json);
    show('declaration-text-output', result.text);
    show('declaration-status', 'Parsed with the current SDK. This tolerant parser does not establish specification conformance.');
  });
  declarationForm.querySelector('button').disabled = false;
}
document.documentElement.dataset.playground = 'ready';

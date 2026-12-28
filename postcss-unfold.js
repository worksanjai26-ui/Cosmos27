/* `html body :is(.a, .b)` has to be tried against every element of the page: the browser files a rule under the class or
   tag its last part starts with, and `:is()` gives it none. This writes such a rule out as `html body .a, html body .b`,
   which it finds at once. Only where every choice weighs the same, so nothing in the design can change place. */
const split = (s) => {                      // at commas outside brackets
  const out = []; let depth = 0, from = 0;
  for (let i = 0; i < s.length; i++) {
    if ('(['.includes(s[i])) depth++; else if (')]'.includes(s[i])) depth--;
    else if (s[i] === ',' && !depth) { out.push(s.slice(from, i).trim()); from = i + 1; }
  }
  return [...out, s.slice(from).trim()];
};
const lastPart = (s) => {                   // where the last compound begins
  let depth = 0;
  for (let i = s.length - 1; i >= 0; i--) {
    if (')]'.includes(s[i])) depth++; else if ('(['.includes(s[i])) depth--;
    else if (!depth && /[\s>+~]/.test(s[i])) return i + 1;
  }
  return 0;
};
const weight = (s) => (/^[a-z][a-z0-9]*$/i.test(s) ? 'tag' : /^(\.[\w-]+)+$/.test(s) ? `class${s.split('.').length - 1}` : null);
const unfold = (sel) => {
  const at = lastPart(sel);
  if (!sel.startsWith(':is(', at)) return [sel];
  let depth = 0, end = at + 3;
  for (; end < sel.length; end++) { if (sel[end] === '(') depth++; else if (sel[end] === ')' && !--depth) break; }
  const choices = split(sel.slice(at + 4, end)), w = weight(choices[0]);
  if (!w || choices.some((c) => weight(c) !== w)) return [sel];
  return choices.map((c) => sel.slice(0, at) + c + sel.slice(end + 1));
};
const plugin = () => ({
  postcssPlugin: 'unfold-is',
  OnceExit(root) {
    root.walkRules((rule) => {
      if (rule.parent?.name?.endsWith('keyframes') || !rule.selector.includes(':is(')) return;
      const next = split(rule.selector).flatMap(unfold).join(',\n');
      if (next !== rule.selector) rule.selector = next;
    });
  }
});
plugin.postcss = true;
export default plugin;

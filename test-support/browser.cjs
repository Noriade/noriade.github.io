const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

async function browser(html, scripts = []) {
  // No automatic resources or inline scripts: evaluate only named local files.
  const dom = new JSDOM(html, { url: 'https://noriade.invalid/', runScripts: 'outside-only' });
  const { window } = dom;
  window.eval(read('js/jquery-1.11.0.js'));
  for (const script of scripts) window.eval(read(script));
  await new Promise((resolve) => window.jQuery(resolve));
  window.jQuery.support.transition = false;
  return { dom, window, $: window.jQuery };
}
module.exports = { browser, read, root };

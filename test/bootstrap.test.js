const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { minify } = require('terser');
const { browser, read, root } = require('../test-support/browser.cjs');

const bundles = ['js/bootstrap.js', 'js/bootstrap.min.js'];
const marker = '<img data-xss-probe="true">';

async function fixture(t, bundle, html = '<!doctype html><html><body></body></html>') {
  const context = await browser(html, [bundle]);
  t.after(() => context.dom.window.close());
  assert.equal(context.$.fn.jquery, '1.11.0', 'test the jQuery actually served');
  return context;
}

// Invalid CSS may be rejected, but must never reach jQuery's HTML constructor.
function assertSelectorOnly($, operation) {
  const init = $.fn.init;
  const htmlInputs = [];
  $.fn.init = function (selector, context) {
    if (typeof selector === 'string' && selector.includes('data-xss-probe') && /^\s*</.test(selector)) {
      htmlInputs.push(selector);
    }
    return new init(selector, context);
  };
  $.fn.init.prototype = $.fn;
  try {
    try { operation(); } catch (error) {
      assert.match(error.message, /Syntax error|not a valid selector|invalid selector/i);
    }
    assert.deepEqual(htmlInputs, []);
    assert.equal($('[data-xss-probe]').length, 0);
  } finally { $.fn.init = init; }
}

for (const bundle of bundles) {
  for (const page of ['index.html', 'en/index.html']) {
    test(`${bundle}: actual ${page} navigation and modal behavior`, async (t) => {
      const { $, window } = await fixture(t, bundle, read(page));
      // The exported toggle is commented out on both homepages. Exercise the
      // real collapse target with an explicit test-only data-API trigger.
      assert.equal($('.navbar-toggle').length, 0);
      const target = $('#bs-example-navbar-collapse-1');
      assert.equal(target.length, 1);
      const toggle = $('<button class="navbar-toggle" data-toggle="collapse">')
        .attr('data-target', '#' + target.attr('id')).appendTo('body');
      toggle.trigger('click');
      assert.ok(target.hasClass('in'));
      toggle.trigger('click');
      assert.ok(!target.hasClass('in'));
      const dropdown = $('[data-toggle="dropdown"]').first();
      assert.equal(dropdown.length, 1);
      dropdown.trigger('click');
      assert.ok(dropdown.parent().hasClass('open'));
      $(window.document).trigger('click');
      assert.ok(!dropdown.parent().hasClass('open'));
      const modal = $('.modal').first().removeClass('fade');
      assert.equal(modal.length, 1);
      // Homepage modal launch links are commented out; exercise their data API.
      const launch = $('<a data-toggle="modal">').attr('href', '#' + modal.attr('id')).appendTo('body');
      launch.trigger('click');
      assert.ok(modal.hasClass('in'));
      assert.equal(modal.attr('aria-hidden'), 'false');
      modal.find('[data-dismiss="modal"]').first().trigger('click');
      assert.ok(!modal.hasClass('in'));
      assert.equal(modal.attr('aria-hidden'), 'true');
      assert.equal($('.modal-backdrop').length, 0);
      window.eval(read('js/freelancer.js'));
      assert.ok($('body').data('bs.scrollspy'));
    });
  }

  const selectorCases = [
    ['alert data-target', ($) => $('<button data-dismiss="alert">').attr('data-target', marker).appendTo('body').trigger('click')],
    ['carousel data-target', ($) => $('<a data-slide="next">').attr('data-target', marker).appendTo('body').trigger('click')],
    ['collapse data-target', ($) => $('<button data-toggle="collapse">').attr('data-target', marker).appendTo('body').trigger('click')],
    ['collapse data-parent', ($) => { $('<div id="panel" class="collapse">').appendTo('body'); $('<button data-toggle="collapse" data-target="#panel">').attr('data-parent', marker).appendTo('body').trigger('click'); }],
    ['collapse parent option', ($) => $('<div class="collapse">').appendTo('body').collapse({ parent: marker })],
    ['dropdown data-target', ($) => $('<a data-toggle="dropdown">').attr('data-target', marker).appendTo('body').trigger('click')],
    ['modal data-target', ($) => $('<a data-toggle="modal">').attr('data-target', marker).appendTo('body').trigger('click')],
    ['tooltip viewport option', ($) => $('<span title="tip">').appendTo('body').tooltip({ viewport: marker })],
    ['tooltip container option', ($) => $('<span title="tip">').appendTo('body').tooltip({ container: marker, animation: false }).tooltip('show')],
    ['affix target option', ($) => $('<span>').appendTo('body').affix({ target: marker })],
    ['tab data-target', ($) => $('<ul><li><a data-toggle="tab">tab</a></li></ul>').appendTo('body').find('a').attr('data-target', marker).trigger('click')]
  ];
  for (const [name, operation] of selectorCases) {
    test(`${bundle}: ${name} never constructs HTML`, async (t) => {
      const { $ } = await fixture(t, bundle);
      assertSelectorOnly($, () => operation($));
    });
  }
  test(`${bundle}: tooltip and popover DOM content stays literal even with html=true`, async (t) => {
    const { $ } = await fixture(t, bundle);
    const tip = $('<span>').attr('title', marker).appendTo('body');
    tip.tooltip({ html: true, animation: false }).tooltip('show');
    assert.equal($('.tooltip-inner').text(), marker);
    const pop = $('<span>').attr({ title: marker, 'data-content': marker }).appendTo('body');
    pop.popover({ html: true, animation: false }).popover('show');
    assert.equal($('.popover-title').text(), marker);
    assert.equal($('.popover-content').text(), marker);
    assert.equal($('[data-xss-probe]').length, 0);
  });
  test(`${bundle}: normal parent, viewport, container, affix and alert selectors remain usable`, async (t) => {
    const { $, window } = await fixture(t, bundle);
    const parent = $('<div id="parent"><div class="panel"><div id="item" class="collapse"></div></div></div>').appendTo('body');
    $('#item').collapse({ parent: '#parent', toggle: false }).collapse('show');
    assert.ok($('#item').hasClass('in'));
    assert.equal($('#item').data('bs.collapse').$parent[0], parent[0]);
    const other = $('<div class="collapse">').appendTo(parent).collapse({ parent: parent[0], toggle: false });
    assert.equal(other.data('bs.collapse').$parent[0], parent[0]);
    const tip = $('<span title="plain">').appendTo('body').tooltip({ viewport: { selector: 'body', padding: 0 }, container: 'body', animation: false });
    tip.tooltip('show');
    assert.equal($('.tooltip-inner').text(), 'plain');
    const affix = $('<span>').appendTo('body').affix({ target: window });
    assert.equal(affix.data('bs.affix').$target[0], window);
    const scopedAffix = $('<span>').appendTo('body').affix({ target: '#parent' });
    assert.equal(scopedAffix.data('bs.affix').$target[0], parent[0]);
    const nodeTip = $('<span title="element viewport">').appendTo('body').tooltip({ viewport: parent[0], animation: false });
    assert.equal(nodeTip.data('bs.tooltip').$viewport[0], parent[0]);
    const alert = $('<div id="feedback" class="alert in"><button data-dismiss="alert" data-target="#feedback">close</button></div>').appendTo('body');
    alert.find('button').trigger('click');
    assert.equal($('#feedback').length, 0);
  });
}

test('served minified Bootstrap is reproducible from the reviewed source', async () => {
  const result = await minify(read('js/bootstrap.js'), { compress: true, mangle: true, format: { comments: /^!/ } });
  assert.equal(read('js/bootstrap.min.js').trim(), result.code.trim());
});

test('all exported HTML script references resolve to local assets', () => {
  let pages = 0;
  let bootstrapPages = 0;
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['.git', 'node_modules', '_site', 'coverage'].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.html')) {
        pages++;
        const html = fs.readFileSync(full, 'utf8');
        const sources = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)].map((match) => match[1]);
        for (const source of sources) {
          if (/^(?:https?:)?\/\//.test(source)) continue;
          const local = source.split(/[?#]/)[0];
          assert.ok(fs.existsSync(path.resolve(local.startsWith('/') ? root : dir, '.' + (local.startsWith('/') ? local : '/' + local))), `${full}: ${source}`);
        }
        if (sources.includes('/js/bootstrap.min.js')) {
          bootstrapPages++;
          assert.ok(sources.indexOf('/js/jquery-1.11.0.js') < sources.indexOf('/js/bootstrap.min.js'));
        }
      }
    }
  }
  walk(root);
  assert.ok(pages > 0 && bootstrapPages > 0);
  console.log(`Export inventory: ${pages} HTML files; ${bootstrapPages} use served Bootstrap`);
});

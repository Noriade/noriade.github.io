const { test } = require('node:test');
const assert = require('node:assert/strict');
const { browser, read } = require('../test-support/browser.cjs');

async function setup(t, scriptName, contactEndpoint = 'https://formspree.io/f/demo') {
  const { dom, window, $ } = await browser(`<!doctype html><html><body>
    <form id="contactForm" action="https://formspree.io/f/contact">
      <input id="name" name="name"><input id="email" name="_replyto">
      <textarea id="message" name="message"></textarea>
    </form><div id="success"></div></body></html>`);
  t.after(() => dom.window.close());
  window.NORIADE_BASE_PATH = '/preview';
  window.NORIADE_CONTACT_ENDPOINT = contactEndpoint;
  window.NORIADE_CONTACT_MESSAGES = { success: 'Message sent ok.', error: 'Message failed.' };
  let options;
  $.fn.jqBootstrapValidation = function (value) { options = value; return this; };
  window.eval(read(`js/${scriptName}`));
  await new Promise((resolve) => window.jQuery(resolve));
  $('#name').val('Jane');
  $('#email').val('jane@example.com');
  $('#message').val('Hello');
  assert.ok(options, 'form validation registered');
  return { $, submit: () => options.submitSuccess($('#contactForm'), { preventDefault() {} }) };
}

function assertReset($) {
  for (const field of ['name', 'email', 'message']) assert.equal($(`#${field}`).val(), '');
}

test('contact_me.js shows success and resets all form fields', async (t) => {
  const { $, submit } = await setup(t, 'contact_me.js');
  let request;
  $.ajax = (args) => { request = args; args.success({ status: 'success', message: 'Message sent ok.' }); };
  submit();
  assert.equal(request.url, '/preview/mail/contact_me.php');
  assert.equal($('#success .alert-success').length, 1);
  assert.ok($('#success .alert-success').text().includes('Message sent ok.'));
  assertReset($);
});

test('contact_me.js shows failure and resets all form fields', async (t) => {
  const { $, submit } = await setup(t, 'contact_me.js');
  let request;
  $.ajax = (args) => { request = args; args.error(); };
  submit();
  assert.equal(request.url, '/preview/mail/contact_me.php');
  const html = $('#success .alert-danger').html();
  assert.ok(html.includes('Message failed.'));
  assert.ok(html.includes('</strong>'));
  assertReset($);
});

test('contact_me.js renders an API message as text instead of HTML', async (t) => {
  const { $, submit } = await setup(t, 'contact_me.js');
  const message = '<img src=x onerror=alert(1)>';
  $.ajax = ({ success }) => success({ status: 'error', message });
  submit();
  assert.equal($('#success img').length, 0);
  assert.equal($('#success .alert-danger strong').text(), message);
});

test('contact_me_static.js posts to the configured endpoint and renders feedback', async (t) => {
  const { $, submit } = await setup(t, 'contact_me_static.js');
  let request;
  $.ajax = (args) => { request = args; args.success(); };
  submit();
  assert.equal(request.url, 'https://formspree.io/f/demo');
  assert.deepEqual(JSON.parse(JSON.stringify(request.data)), [
    { name: 'name', value: 'Jane' }, { name: '_replyto', value: 'jane@example.com' },
    { name: 'message', value: 'Hello' }, { name: '_subject', value: 'Website contact form' }
  ]);
  assert.ok($('#success .alert-success').text().includes('Message sent ok.'));
  assertReset($);
});

test('contact_me_static.js falls back to form action and preserves all named order fields', async (t) => {
  const { $, submit } = await setup(t, 'contact_me_static.js', '');
  $('#contactForm').attr('action', 'https://formspree.io/f/order');
  $('#contactForm').append('<input name="firstname" value="Jane"><input name="postalcode" value="75001"><input name="_subject" value="New order">');
  let request;
  $.ajax = (args) => { request = args; args.success(); };
  submit();
  assert.equal(request.url, 'https://formspree.io/f/order');
  for (const [name, value] of [['firstname', 'Jane'], ['postalcode', '75001'], ['_subject', 'New order']]) {
    assert.ok(request.data.some((field) => field.name === name && field.value === value));
  }
  assert.equal(request.data.filter(({ name }) => name === '_subject').length, 1);
});

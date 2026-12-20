// Runs the example page (built against dist/) in Chromium. Run with `npm run test:browser`.
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { after, before, describe, it } from 'node:test';

import { chromium } from 'playwright';
import { preview } from 'vite';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

// Keys differ on macOS: ⌘ instead of Ctrl
const MAC = process.platform === 'darwin';
const KEYS = {
  selectAll: 'ControlOrMeta+A',
  bold: 'ControlOrMeta+B',
  documentEnd: MAC ? 'Meta+ArrowDown' : 'Control+End',
  selectWordBack: MAC ? 'Alt+Shift+ArrowLeft' : 'Control+Shift+ArrowLeft',
};

let server;
let browser;
let page;
let baseUrl;

const section = (id) => page.getByTestId(id);
const valueOf = async (id) => (await section(id).getByTestId('value').textContent()) ?? '';
const content = (id) => section(id).locator('.lee-content');
const waitForValue = async (id, predicate, label) => {
  const deadline = Date.now() + 3000;
  let last = '';
  while (Date.now() < deadline) {
    last = await valueOf(id);
    if (predicate(last)) return last;
    await page.waitForTimeout(50);
  }
  assert.fail(`${label}: value was ${JSON.stringify(last)}`);
};

const reset = async (id, value) => {
  await section(id).getByTestId('source').fill(value);
  await section(id).getByTestId('load').click();
};

const insertField = async (id, name) => {
  await section(id).getByRole('button', { name: 'Insert field' }).click();
  await section(id)
    .getByRole('option', { name: new RegExp(`^${name}`) })
    .click();
};

// Put the caret at the logical end of a block. Keys cannot do this the same way everywhere: on macOS End scrolls,
// and ⌘→ goes to the visual right, which is the start of a right-to-left line.
const caretAtEndOf = async (locator) => {
  await locator.click();
  await locator.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(false);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  });
  // ProseMirror reads the new selection on the next selectionchange event
  await page.waitForTimeout(50);
};

// Select characters start to end of the first paragraph's text, counting across formatting
const selectText = (id, start, end) =>
  content(id)
    .locator('p')
    .first()
    .evaluate(
      (paragraph, [from, to]) => {
        const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        const at = (index) => {
          let rest = index;
          for (const node of nodes) {
            if (rest <= node.length) return [node, rest];
            rest -= node.length;
          }
          return [nodes.at(-1), nodes.at(-1).length];
        };
        const range = document.createRange();
        range.setStart(...at(from));
        range.setEnd(...at(to));
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      },
      [start, end]
    );

const placeCaretAtEnd = async (id) => {
  await content(id).click();
  await page.keyboard.press(KEYS.documentEnd);
};

// Paste HTML and files the way a browser does, as if copied from another app
const paste = (id, { html = '', files = [] }) =>
  content(id).evaluate(
    (element, [markup, list]) => {
      const data = new DataTransfer();
      if (markup) data.setData('text/html', markup);
      for (const { name, type, bytes } of list) data.items.add(new File([new Uint8Array(bytes)], name, { type }));
      element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    },
    [html, files]
  );

const errorsOf = (id) => section(id).getByTestId('errors').locator('li').allTextContents();

const NOT_COPIED =
  'Some pasted images could not be copied. Save them to your computer and add them with the image button.';

before(async () => {
  server = await preview({
    configFile: 'example/vite.config.js',
    preview: { port: 0, host: '127.0.0.1' },
    logLevel: 'silent',
  });
  baseUrl = server.resolvedUrls.local[0];
  // CHROMIUM_PATH points at a browser other than the one this Playwright version downloads
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  page = await browser.newPage();
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(baseUrl);
  await content('html').waitFor();
  await content('lazy').waitFor();
  assert.deepEqual(problems, []);
});

after(async () => {
  await browser?.close();
  await new Promise((resolve) => server?.httpServer.close(resolve));
});

describe('HTML format', () => {
  it('shows <<angle>> markers as text and leaves the value alone until the user edits', async () => {
    assert.match(await content('html').textContent(), /Dear <<First Name>>,/);
    assert.equal(
      await valueOf('html'),
      '<p>Dear <<First Name>>,</p><p>Your order from <strong>{{Company}}</strong> is ready.</p>'
    );
  });

  it('applies bold from the keyboard and sends debounced HTML', async () => {
    await reset('html', '<p>Hello</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.type(' ');
    await page.keyboard.press(KEYS.bold);
    await page.keyboard.type('world');
    const value = await waitForValue('html', (v) => v.includes('<strong>'), 'bold');
    assert.equal(value, '<div>Hello <strong>world</strong></div>');
  });

  it('inserts a merge field with spaces around it', async () => {
    await reset('html', '<p>Hi</p>');
    await placeCaretAtEnd('html');
    await insertField('html', 'Email');
    await page.keyboard.type('there');
    const value = await waitForValue('html', (v) => v.includes('there'), 'marker');
    assert.equal(value, '<div>Hi {{Email}} there</div>');
  });

  it('finds a field by search and inserts it with Enter', async () => {
    await reset('html', '<p>Total</p>');
    await placeCaretAtEnd('html');
    await section('html').getByRole('button', { name: 'Insert field' }).click();
    const options = section('html').getByRole('option');
    assert.equal(await options.count(), 12);
    await section('html').getByLabel('Search fields').fill('inv');
    assert.deepEqual(await options.locator('.lee-field-name').allTextContents(), ['Invoice Amount']);
    await page.keyboard.press('Enter');
    const value = await waitForValue('html', (v) => v.includes('Invoice'), 'search');
    assert.equal(value, '<div>Total {{Invoice Amount}} </div>');
    assert.equal(await section('html').getByRole('option').count(), 0);
  });

  it('inserts a long question-style field', async () => {
    await reset('html', '<p>Name:</p>');
    await placeCaretAtEnd('html');
    await section('html').getByRole('button', { name: 'Insert field' }).click();
    await section('html').getByLabel('Search fields').fill('first name?');
    await page.keyboard.press('Enter');
    const value = await waitForValue('html', (v) => v.includes('?}}'), 'long field');
    assert.equal(value, '<div>Name: {{What is your first name?}} </div>');
  });

  it('turns a line into a code block from the More menu, and clears formatting from the toolbar', async () => {
    await reset('html', '<p>const a = 1;</p>');
    await placeCaretAtEnd('html');
    await section('html').getByRole('button', { name: 'More formatting' }).click();
    await section('html').getByRole('menuitemcheckbox', { name: 'Code block' }).click();
    let value = await waitForValue('html', (v) => v.includes('<pre'), 'code block');
    assert.match(
      value,
      /^<pre style="margin: 0\.25em 0;[^"]*white-space: pre-wrap;[^"]*"><code>const a = 1;<\/code><\/pre>$/
    );

    await reset('html', '<p><strong><em>Loud</em></strong></p>');
    await content('html').click();
    await page.keyboard.press(KEYS.selectAll);
    await section('html').getByRole('button', { name: 'Clear formatting' }).click();
    value = await waitForValue('html', (v) => !v.includes('<strong>'), 'clear');
    assert.equal(value, '<div>Loud</div>');
  });

  it('loads a stored heading as bold text at the nearest size, keeping its alignment', async () => {
    await reset('html', '<h1 style="text-align: center;">Title</h1><h3>Section</h3><p>Body</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.type('!');
    const value = await waitForValue('html', (v) => v.includes('!'), 'stored heading');
    assert.equal(
      value,
      '<div style="text-align: center;"><span style="font-size: xx-large;"><strong>Title</strong></span></div><div><span style="font-size: large;"><strong>Section</strong></span></div><div>Body!</div>'
    );
  });

  it('pastes a heading as bold text at the nearest size', async () => {
    await reset('html', '<p>Intro</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.press('Enter');
    await paste('html', { html: '<h2>Pasted title</h2>' });
    const value = await waitForValue('html', (v) => v.includes('Pasted'), 'pasted heading');
    assert.equal(
      value,
      '<div>Intro</div><div><span style="font-size: large;"><strong>Pasted title</strong></span></div>'
    );
  });

  it('turns a line into a list from the toolbar, or a quote from the More menu, and back to text', async () => {
    const press = (name) => section('html').getByRole('button', { name, exact: true }).click();
    await reset('html', '<p>Hello</p>');
    await placeCaretAtEnd('html');
    await press('Numbered list');
    await waitForValue('html', (v) => v.includes('<ol'), 'numbered list');
    await press('Bulleted list');
    let value = await waitForValue('html', (v) => v.includes('<ul'), 'bulleted list');
    assert.ok(!value.includes('<ol'), 'one list replaces the other');
    const pressed = await section('html').getByRole('button', { name: 'Bulleted list' }).getAttribute('aria-pressed');
    assert.equal(pressed, 'true');
    await press('Bulleted list');
    value = await waitForValue('html', (v) => !v.includes('<ul'), 'text again');
    assert.equal(value, '<div>Hello</div>');
    const quote = async () => {
      await section('html').getByRole('button', { name: 'More formatting' }).click();
      await section('html').getByRole('menuitemcheckbox', { name: 'Quote' }).click();
    };
    await quote();
    await waitForValue('html', (v) => v.includes('<blockquote'), 'quote');
    await quote();
    value = await waitForValue('html', (v) => !v.includes('<blockquote'), 'quote off');
    assert.equal(value, '<div>Hello</div>');
  });

  it('opens a menu from the keyboard on its checked item, and moves through it with the arrows', async () => {
    await reset('html', '<p><span style="font-size: large;">Title</span></p>');
    await content('html').click();
    await page.keyboard.press(KEYS.selectAll);
    const button = section('html').getByRole('button', { name: 'Text size' });
    const focused = () => page.evaluate(() => document.activeElement?.textContent);
    await button.click();
    assert.ok(
      await page.evaluate(() => document.activeElement?.closest('.ProseMirror')),
      'a click leaves the editor focused'
    );
    await page.keyboard.press('Escape');

    await button.focus();
    await page.keyboard.press('Enter');
    assert.equal(await focused(), 'Large');
    await page.keyboard.press('ArrowDown');
    assert.equal(await focused(), 'Huge');
    await page.keyboard.press('ArrowDown');
    assert.equal(await focused(), 'Small');
    await page.keyboard.press('End');
    assert.equal(await focused(), 'Huge');
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowDown');
    assert.equal(await focused(), 'Normal');
    await page.keyboard.press('Enter');
    const value = await waitForValue('html', (v) => !v.includes('font-size'), 'normal size');
    assert.equal(value, '<div>Title</div>');
  });

  it("sets the whole email's font from the Font menu, as a <div> around it, and reads it back", async () => {
    const SERIF = `<div style="font-family: Georgia, 'Times New Roman', serif;"><div>One</div></div>`;
    await reset('html', '<p>One</p>');
    const ARIAL = 'Arial, Helvetica, sans-serif';
    const GEORGIA = 'Georgia, "Times New Roman", serif';
    // The font follows a loaded value a render later, so wait for it
    const font = (family, label) =>
      page
        .waitForFunction(
          ([selector, expected]) => getComputedStyle(document.querySelector(selector)).fontFamily === expected,
          ['[data-testid="html"] .lee-content', family],
          { timeout: 3000 }
        )
        .catch(async () => {
          const shown = await content('html').evaluate((el) => getComputedStyle(el).fontFamily);
          assert.fail(`${label}: in ${shown}, not ${family}; value ${JSON.stringify(await valueOf('html'))}`);
        });
    const button = section('html').getByRole('button', { name: 'Font', exact: true });
    const serif = section('html').getByRole('menuitemradio', { name: 'Serif', exact: true });
    await font(ARIAL, 'default');
    await button.click();
    await serif.click();
    await font(GEORGIA, 'picked');
    assert.equal(await waitForValue('html', (v) => v.includes('Georgia'), 'serif'), SERIF);

    await reset('html', '<p>Two</p>');
    await font(ARIAL, 'HTML without the <div>');
    await reset('html', SERIF);
    await font(GEORGIA, 'read back');
    await button.click();
    assert.equal(await serif.getAttribute('aria-checked'), 'true');
    await section('html').getByRole('menuitemradio', { name: 'Sans Serif' }).click();
    assert.equal(
      await waitForValue('html', (v) => !v.includes('Georgia'), 'default'),
      '<div>One</div>',
      'no <div> for Arial'
    );
  });

  it('breaks a line inside a paragraph with Shift+Enter', async () => {
    await reset('html', '<p>Regards,</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('Alex');
    const value = await waitForValue('html', (v) => v.includes('Alex'), 'line break');
    assert.equal(value, '<div>Regards,<br>Alex</div>');
  });

  it('breaks a line from the More menu', async () => {
    await reset('html', '<p>12 Main Street</p>');
    await placeCaretAtEnd('html');
    await section('html').getByRole('button', { name: 'More formatting' }).click();
    await section('html').getByRole('menuitem', { name: 'Line break' }).click();
    await page.keyboard.type('Springfield');
    const value = await waitForValue('html', (v) => v.includes('Springfield'), 'line break button');
    assert.equal(value, '<div>12 Main Street<br>Springfield</div>');
  });

  it('inserts a divider from the More menu', async () => {
    await reset('html', '<p>Best,</p>');
    await placeCaretAtEnd('html');
    await section('html').getByRole('button', { name: 'More formatting' }).click();
    await section('html').getByRole('menuitem', { name: 'Divider' }).click();
    await page.keyboard.type('PS');
    const value = await waitForValue('html', (v) => v.includes('PS'), 'divider');
    assert.equal(
      value,
      '<div>Best,</div><hr style="border-width: 1px 0px 0px; border-style: solid; border-color: #d4d4d4; margin: 16px 0px;"><div>PS</div>'
    );
  });

  it('marks fields that are not in the list, ignoring case, spaces and {{Embed …}}', async () => {
    await reset(
      'html',
      [
        '<p>Hi {{First Name}}, {{ first name }}, {{Frist Name}} and <<Citty>></p>',
        '<p>{{Embed QR Code, "Brand Basics - {{First Name}} - Seat {{Seat}}", width=200}}</p>',
        '<p>{{Embed Link, Add the session to your calendar, {{Email}}}}</p>',
        '<p>{{Embed File, Directions to the studio.pdf}}</p>',
      ].join('')
    );
    const unknown = content('html').locator('.lee-token-unknown[data-field]');
    // A field inside an embed is still a column, so {{Seat}} is checked like any other
    assert.deepEqual(await unknown.evaluateAll((elements) => elements.map((element) => element.dataset.field)), [
      '{{Frist Name}}',
      '<<Citty>>',
      '{{Seat}}',
    ]);
    assert.equal(await unknown.first().getAttribute('title'), null, 'no slow browser tooltip as well');
  });

  it('shows Field not found when pointing at an unknown field, and nothing on a known one', async () => {
    await reset('html', '<p>Hi {{First Name}} and {{Frist Name}}</p>');
    const tooltip = section('html').locator('.lee-tooltip');
    await content('html').locator('.lee-token-unknown[data-field]').hover();
    await tooltip.waitFor();
    assert.equal(await tooltip.textContent(), 'Field not found');
    await content('html').locator('[data-field="{{First Name}}"]').hover();
    await page.waitForTimeout(400);
    assert.equal(await tooltip.count(), 0);
    await section('html').getByRole('button', { name: 'Bold' }).hover();
    await section('html').locator('.lee-tooltip').first().waitFor();
    assert.equal(
      await section('html').locator('.lee-tooltip').count(),
      1,
      "a toolbar button shows only the toolbar's tooltip"
    );
    await page.mouse.move(0, 0);
  });

  it('highlights merge fields on screen only', async () => {
    await reset('html', '<p>Dear {{First Name}}, from <strong>{{Company}}</strong> and <<City>>, not {{ this</p>');
    const tokens = content('html').locator('[data-field]');
    assert.deepEqual(await tokens.evaluateAll((elements) => elements.map((element) => element.dataset.field)), [
      '{{First Name}}',
      '{{Company}}',
      '<<City>>',
    ]);
    await placeCaretAtEnd('html');
    await page.keyboard.type(' {{Pho');
    assert.equal(await tokens.count(), 3, 'not until the field is closed');
    await page.keyboard.type('ne}}');
    assert.equal(await tokens.count(), 4);
    const value = await waitForValue('html', (v) => v.includes('Phone'), 'highlight');
    assert.doesNotMatch(value, /lee-token|data-field/);
  });

  it('lists the unknown fields for the app, each once, by name', async () => {
    await reset('html', '<p>Hi {{First Name}}, {{ company }}</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.type(' {{Frist Name}} <<Citty>> {{Frist Name}}');
    await waitForValue('html', (v) => v.includes('Citty'), 'unknown fields');
    assert.equal(await section('html').getByTestId('unknown').textContent(), 'Unknown fields: Frist Name, Citty');
  });

  it('keeps blank lines as <div><br></div>', async () => {
    await reset('html', '<p>One</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Two');
    const value = await waitForValue('html', (v) => v.includes('Two'), 'blank line');
    assert.equal(value, '<div>One</div><div><br></div><div>Two</div>');
  });

  it('sets text colour, alignment and direction as inline HTML', async () => {
    await reset('html', '<p>Colour me</p>');
    await content('html').click();
    await page.keyboard.press(KEYS.selectAll);
    await section('html').getByRole('button', { name: 'Color' }).click();
    await section('html')
      .getByRole('group', { name: 'Text color' })
      .getByRole('menuitemradio', { name: 'Red' })
      .click();
    await waitForValue('html', (v) => v.includes('color'), 'colour');
    await section('html').getByRole('button', { name: 'Color' }).click();
    await section('html')
      .getByRole('group', { name: 'Highlight' })
      .getByRole('menuitemradio', { name: 'Yellow' })
      .click();
    await waitForValue('html', (v) => v.includes('background-color'), 'background');
    await section('html').getByRole('button', { name: 'Alignment' }).click();
    await section('html').getByRole('button', { name: 'Align center' }).click();
    await section('html').getByRole('button', { name: 'Alignment' }).click();
    await section('html').getByRole('button', { name: 'Right-to-left text' }).click();
    const value = await waitForValue('html', (v) => v.includes('rtl') && v.includes('center'), 'align');
    assert.match(value, /<span style="color: #c4453c; background-color: #fbf0c6;?">Colour me<\/span>/);
    assert.match(value, /text-align: center/);
    assert.match(value, /dir="rtl"/);
  });

  it("keeps the gaps of an older editor's <p> paragraphs as blank lines", async () => {
    await reset('html', '<p>Hi Sam,</p><p style="text-align: center;">Thanks.</p><p>Regards,<br>Alex</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.type('!');
    const value = await waitForValue('html', (v) => v.includes('!'), 'old paragraphs');
    assert.equal(
      value,
      '<div>Hi Sam,</div><div><br></div><div style="text-align: center;">Thanks.</div><div><br></div><div>Regards,<br>Alex!</div>'
    );
  });

  it('shows a stored blank line one line tall', async () => {
    await reset('html', '<div>One</div><div><br></div><div>Two</div>');
    const heights = await content('html')
      .locator('p')
      .evaluateAll((lines) => lines.map((line) => line.getBoundingClientRect().height));
    assert.equal(heights.length, 3);
    assert.equal(heights[1], heights[0]);
  });

  it('reads its own <div> lines back with their alignment and direction', async () => {
    const html = '<div style="text-align: center;">Centred</div><div dir="rtl">مرحبا</div><div><br></div><div>End';
    await reset('html', `${html}</div>`);
    await placeCaretAtEnd('html');
    await page.keyboard.type('!');
    const value = await waitForValue('html', (v) => v.includes('!'), 'div lines');
    assert.equal(value, `${html}!</div>`);
  });

  it('keeps the colour, size and font of text written in Gmail', async () => {
    await reset(
      'html',
      '<div><font size="4" color="#ff0000" face="georgia, serif">Big</font> <span style="font-family:verdana,sans-serif">plain</span></div>'
    );
    await placeCaretAtEnd('html');
    await page.keyboard.type('!');
    const value = await waitForValue('html', (v) => v.includes('!'), 'Gmail fonts');
    assert.equal(
      value,
      '<div><span style="color: #ff0000; font-size: large; font-family: georgia, serif;">Big</span> <span style="font-family: verdana, sans-serif;">plain!</span></div>'
    );
  });

  it('sets the text size from the Text size menu, and Normal removes it', async () => {
    await reset('html', '<p>Size me</p>');
    await content('html').click();
    await page.keyboard.press(KEYS.selectAll);
    await section('html').getByRole('button', { name: 'Text size' }).click();
    await section('html').getByRole('menuitemradio', { name: 'Large' }).click();
    const large = await waitForValue('html', (v) => v.includes('font-size'), 'large');
    assert.equal(large, '<div><span style="font-size: large;">Size me</span></div>');
    await section('html').getByRole('button', { name: 'Text size' }).click();
    const checked = section('html').getByRole('menuitemradio', { name: 'Large' });
    assert.equal(await checked.getAttribute('aria-checked'), 'true', 'the menu ticks the size at the caret');
    await section('html').getByRole('menuitemradio', { name: 'Normal' }).click();
    const normal = await waitForValue('html', (v) => !v.includes('font-size'), 'normal');
    assert.equal(normal, '<div>Size me</div>');
  });

  it('adds a link to the selected text', async () => {
    await reset('html', '<p>Visit us</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.press(KEYS.selectWordBack);
    await section('html').getByRole('button', { name: 'Insert hyperlink' }).click();
    await section('html').getByLabel('Link URL').fill('example.com');
    await section('html').getByRole('button', { name: 'Apply' }).click();
    const value = await waitForValue('html', (v) => v.includes('href'), 'link');
    assert.match(value, /<a target="_blank" rel="noopener noreferrer" href="https:\/\/example\.com">us<\/a>/);
  });

  it('inserts a button from the More menu, keeps it when loaded and edited, and removes it', async () => {
    const BUTTON =
      'display: inline-block; padding: 12px 24px; border-radius: 6px; background-color: #171717; color: #ffffff; font-weight: bold; text-decoration: none;';
    const buttonForm = async () => {
      await section('html').getByRole('button', { name: 'More formatting' }).click();
      await section('html').getByRole('menuitem', { name: 'Button' }).click();
    };
    await reset('html', '<p>Your parcel is on its way.</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.press('Enter');
    await buttonForm();
    await section('html').getByLabel('Link URL').fill('{{Tracking Link}}');
    await section('html').getByRole('button', { name: 'Apply' }).click();
    assert.equal(await section('html').getByLabel('Button text').count(), 1, 'not applied without button text');
    await section('html').getByLabel('Button text').fill('Track your order');
    await section('html').getByRole('button', { name: 'Apply' }).click();
    const value = await waitForValue('html', (v) => v.includes('inline-block'), 'button');
    assert.equal(
      value,
      '<div>Your parcel is on its way.</div>' +
        `<div><a target="_blank" rel="noopener noreferrer" href="{{Tracking Link}}" style="${BUTTON}">Track your order</a></div>`
    );

    await reset('html', value);
    await content('html').locator('a').click();
    assert.equal(
      await section('html').getByRole('button', { name: 'Insert hyperlink' }).getAttribute('data-active'),
      null,
      'a saved button loads as a button, not a plain link'
    );
    await section('html').getByRole('button', { name: 'Insert hyperlink' }).click();
    await section('html').getByLabel('Link URL').fill('example.com/track');
    await section('html').getByRole('button', { name: 'Apply' }).click();
    const edited = await waitForValue('html', (v) => v.includes('example.com'), 'edited');
    assert.match(edited, /href="https:\/\/example\.com\/track" style="display: inline-block;/, 'still a button');

    await content('html').locator('a').click();
    await buttonForm();
    await section('html').getByRole('button', { name: 'Remove' }).click();
    const text = await waitForValue('html', (v) => !v.includes('<a'), 'removed');
    assert.equal(text, '<div>Your parcel is on its way.</div><div>Track your order</div>');
  });

  it("colours a button's fill from the Color menu, keeps it when loaded, and goes back to the default", async () => {
    const button = (fill) =>
      `<div><a target="_blank" rel="noopener noreferrer" href="https://example.com" style="display: inline-block; padding: 12px 24px; border-radius: 6px; background-color: ${fill}; color: #ffffff; font-weight: bold; text-decoration: none;">Buy</a></div>`;
    const fills = async () => {
      await content('html').locator('a').click();
      await section('html').getByRole('button', { name: 'Color' }).click();
      return section('html').getByRole('group', { name: 'Button color' });
    };
    await reset('html', button('#171717'));
    const row = await fills();
    assert.equal(await section('html').getByRole('group', { name: 'Text color' }).count(), 0, 'the text stays white');
    await row.getByRole('menuitemradio', { name: 'Blue' }).click();
    const blue = await waitForValue('html', (v) => v.includes('#2f6fb3'), 'blue');
    assert.equal(blue, button('#2f6fb3'));

    await reset('html', blue);
    const loaded = await fills();
    assert.equal(await loaded.getByRole('menuitemradio', { name: 'Blue' }).getAttribute('aria-checked'), 'true');
    await loaded.getByRole('menuitemradio', { name: 'Default' }).click();
    assert.equal(await waitForValue('html', (v) => v.includes('#171717'), 'default'), button('#171717'));
  });

  it("keeps a button's colour when its text changes, and turns a link into a button only with an address", async () => {
    const buttonForm = async () => {
      await content('html').locator('a').click();
      await section('html').getByRole('button', { name: 'More formatting' }).click();
      await section('html').getByRole('menuitem', { name: 'Button' }).click();
    };
    await reset(
      'html',
      '<div><a href="https://example.com" style="display: inline-block; background-color: #2f6fb3;">Buy</a></div>'
    );
    await buttonForm();
    await section('html').getByLabel('Button text').fill('Buy now');
    await section('html').getByRole('button', { name: 'Apply' }).click();
    const renamed = await waitForValue('html', (v) => v.includes('Buy now'), 'renamed');
    assert.match(renamed, /background-color: #2f6fb3;/, 'still blue');

    await reset('html', '<div><a href="https://example.com/docs">Read the docs</a></div>');
    await buttonForm();
    const address = section('html').getByLabel('Link URL');
    assert.equal(await address.inputValue(), 'https://example.com/docs', "the link's address is shown");
    await address.fill('');
    await section('html').getByRole('button', { name: 'Apply' }).click();
    assert.equal(await address.count(), 1, 'not applied without an address');
    await page.keyboard.press('Escape');
    assert.equal(await valueOf('html'), '<div><a href="https://example.com/docs">Read the docs</a></div>');
  });

  it('keeps the button form inside a narrow editor', async () => {
    const editor = section('html').locator('.lee');
    await editor.evaluate((element) => (element.style.width = '420px'));
    try {
      await section('html').getByRole('button', { name: 'More formatting' }).click();
      await section('html').getByRole('menuitem', { name: 'Button' }).click();
      await page.waitForTimeout(300); // past the opening animation, which scales it
      const panel = await section('html').locator('.lee-panel').boundingBox();
      const frame = await editor.boundingBox();
      assert.ok(panel.x >= frame.x - 1, 'inside the left edge');
      assert.ok(panel.x + panel.width <= frame.x + frame.width + 1, 'inside the right edge');
    } finally {
      await page.keyboard.press('Escape');
      await editor.evaluate((element) => (element.style.width = ''));
    }
  });

  it('groups the More menu: blocks with Button first, a line, then formatting within a line', async () => {
    await section('html').getByRole('button', { name: 'More formatting' }).click();
    const rows = await section('html')
      .locator('.lee-panel [role^="menuitem"], .lee-panel [role="separator"]')
      .evaluateAll((items) => items.map((item) => item.textContent || '|'));
    assert.deepEqual(rows, ['Button', 'Table', 'Divider', 'Quote', 'Code block', '|', 'Strikethrough', 'Line break']);
    await page.keyboard.press('Escape');
  });

  it('opens the link panel inside the editor, though its button is near the right-hand end', async () => {
    await section('html').getByRole('button', { name: 'Insert hyperlink' }).click();
    const panel = await section('html').locator('.lee-panel').boundingBox();
    const frame = await section('html').locator('.lee').boundingBox();
    assert.ok(panel.x + panel.width <= frame.x + frame.width, 'inside the right edge');
    await page.keyboard.press('Escape');
  });

  it('uploads an image from the toolbar and inserts its URL', async () => {
    await reset('html', '<p>Logo:</p>');
    await placeCaretAtEnd('html');
    await section('html')
      .locator('input[type=file]')
      .setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG });
    const value = await waitForValue('html', (v) => v.includes('<img'), 'upload');
    assert.match(value, /<img[^>]+src="http:\/\/127\.0\.0\.1:\d+\/sample\.png\?name=logo\.png"/);
    assert.match(value, /alt=""/);
  });

  it('keeps an image wider than the editor in proportion', async () => {
    // Tiptap sets the stored height inline, which max-width alone would leave at full height
    await reset('html', '<div><img src="/sample.png" width="1200" height="400"></div>');
    const editor = section('html').locator('.lee');
    await editor.evaluate((element) => (element.style.width = '400px'));
    // img[src]: ProseMirror adds empty separator images beside inline ones
    const image = content('html').locator('img[src]');
    await image.evaluate((img) => img.decode());
    const { shown, natural } = await image.evaluate((img) => {
      const box = img.getBoundingClientRect();
      return { shown: box.width / box.height, natural: img.naturalWidth / img.naturalHeight };
    });
    await editor.evaluate((element) => (element.style.width = ''));
    assert.ok(Math.abs(shown - natural) < 0.05, `shown at ${shown.toFixed(2)}:1, not ${natural.toFixed(2)}:1`);
  });

  it('writes the size the server reports, as given', async () => {
    await reset('html', '<p>Banner:</p>');
    await placeCaretAtEnd('html');
    await section('html')
      .locator('input[type=file]')
      .setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: PNG });
    const value = await waitForValue('html', (v) => v.includes('name=wide.png'), 'sized upload');
    assert.match(value, /<img[^>]*width="1200"/);
    assert.match(value, /<img[^>]*height="400"/);
  });

  it('shows a placeholder where the image will go while it uploads', async () => {
    await reset('html', '<div>Before</div><div>After</div>');
    await caretAtEndOf(content('html').locator('p').first());
    await section('html')
      .locator('input[type=file]')
      .setInputFiles({ name: 'slow.png', mimeType: 'image/png', buffer: PNG });
    const placeholder = content('html').locator('.lee-upload');
    await placeholder.waitFor({ timeout: 1000 });
    assert.equal(await placeholder.count(), 1);
    assert.match(
      await placeholder.getAttribute('class'),
      /lee-upload-block/,
      'on a line of its own, where the image goes'
    );
    assert.match(await placeholder.locator('img').getAttribute('src'), /^blob:/);
    // It is not part of the document: the value does not change and never holds the preview
    await caretAtEndOf(content('html').locator('p').nth(1));
    await page.keyboard.type(' typed');
    const typed = await waitForValue('html', (v) => v.includes('typed'), 'typing during upload');
    assert.doesNotMatch(typed, /blob:|lee-upload/);
    await placeholder.waitFor({ state: 'detached', timeout: 3000 });
    const value = await waitForValue('html', (v) => v.includes('<img'), 'placeholder replaced');
    assert.match(
      value,
      /^<div>Before<\/div><div><img [^>]*src="http:\/\/127\.0\.0\.1:\d+\/sample\.png\?name=slow\.png"[^>]*><\/div><div>After typed<\/div>$/
    );
  });

  it('keeps several uploads in order', async () => {
    await reset('html', '<p>Gallery:</p>');
    await placeCaretAtEnd('html');
    await section('html')
      .locator('input[type=file]')
      .setInputFiles([
        { name: 'one.png', mimeType: 'image/png', buffer: PNG },
        { name: 'two.png', mimeType: 'image/png', buffer: PNG },
        { name: 'three.png', mimeType: 'image/png', buffer: PNG },
      ]);
    const value = await waitForValue('html', (v) => (v.match(/<img/g) || []).length === 3, 'three images');
    const names = [...value.matchAll(/name=(\w+)\.png/g)].map(([, name]) => name);
    assert.deepEqual(names, ['one', 'two', 'three']);
    assert.match(value, /^<div>Gallery:<\/div><div>(<img [^>]*>){3}<\/div>$/, 'one row');
  });

  const uploadOne = (id) =>
    section(id).locator('input[type=file]').setInputFiles({ name: 'pic.png', mimeType: 'image/png', buffer: PNG });

  it('splits a paragraph around an image inserted in the middle of its text', async () => {
    await reset('html', '<p><strong>Before</strong>After</p>');
    await caretAtEndOf(content('html').locator('strong'));
    await uploadOne('html');
    const value = await waitForValue('html', (v) => v.includes('<img'), 'split');
    assert.match(value, /^<div><strong>Before<\/strong><\/div><div><img [^>]*><\/div><div>After<\/div>$/);
  });

  it('puts an image on an empty line, or in a table cell, where the cursor is', async () => {
    await reset('html', '<p>Hi</p><p></p>');
    await caretAtEndOf(content('html').locator('p').nth(1));
    await uploadOne('html');
    let value = await waitForValue('html', (v) => v.includes('<img'), 'empty line');
    assert.match(value, /^<div>Hi<\/div><div><img [^>]*><\/div>$/);

    await reset('html', '<table><tbody><tr><td><p>Price</p></td></tr></tbody></table>');
    await caretAtEndOf(content('html').locator('td p'));
    await uploadOne('html');
    value = await waitForValue('html', (v) => v.includes('<img'), 'table cell');
    assert.match(value, /<td [^>]*>Price<img [^>]*><\/td>/);
  });

  it('removes the placeholder when an upload fails', async () => {
    await reset('html', '<p>Oops</p>');
    await placeCaretAtEnd('html');
    await section('html')
      .locator('input[type=file]')
      .setInputFiles({ name: 'fail.png', mimeType: 'image/png', buffer: PNG });
    await page.waitForTimeout(400);
    assert.equal(await content('html').locator('.lee-upload').count(), 0);
    assert.equal(await content('html').locator('img').count(), 0);
  });

  it('refuses SVG images, which Gmail does not show', async () => {
    await section('html')
      .locator('input[type=file]')
      .setInputFiles({
        name: 'logo.svg',
        mimeType: 'image/svg+xml',
        buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
      });
    await page.waitForTimeout(100);
    const errors = await section('html').getByTestId('errors').locator('li').allTextContents();
    assert.equal(errors.at(-1), 'Please select a valid image file (image/svg+xml)');
  });

  it('reports a file that is not an image and an upload that fails', async () => {
    await section('html')
      .locator('input[type=file]')
      .setInputFiles({ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF') });
    await section('html')
      .locator('input[type=file]')
      .setInputFiles({ name: 'fail.png', mimeType: 'image/png', buffer: PNG });
    await page.waitForTimeout(400);
    const errors = await section('html').getByTestId('errors').locator('li').allTextContents();
    assert.deepEqual(errors.slice(-2), [
      'Please select a valid image file (application/pdf)',
      'Sorry the file could not be uploaded! The server said no',
    ]);
  });

  it('uploads a pasted image instead of embedding base64', async () => {
    await reset('html', '<p>Pasted:</p>');
    await placeCaretAtEnd('html');
    await content('html').evaluate(
      (element, bytes) => {
        const data = new DataTransfer();
        data.items.add(new File([new Uint8Array(bytes)], 'pasted.png', { type: 'image/png' }));
        element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
      },
      [...PNG]
    );
    const value = await waitForValue('html', (v) => v.includes('<img'), 'paste');
    assert.match(value, /sample\.png\?name=pasted\.png/);
    assert.doesNotMatch(value, /data:/);
  });

  it('uploads a dropped image', async () => {
    await reset('html', '<p>Dropped:</p>');
    await content('html').evaluate(
      (element, bytes) => {
        const data = new DataTransfer();
        data.items.add(new File([new Uint8Array(bytes)], 'dropped.png', { type: 'image/png' }));
        const rect = element.getBoundingClientRect();
        const init = {
          dataTransfer: data,
          bubbles: true,
          cancelable: true,
          clientX: rect.left + 100,
          clientY: rect.top + 15,
        };
        element.dispatchEvent(new DragEvent('dragover', init));
        element.dispatchEvent(new DragEvent('drop', init));
      },
      [...PNG]
    );
    const value = await waitForValue('html', (v) => v.includes('<img'), 'drop');
    assert.match(value, /sample\.png\?name=dropped\.png/);
  });

  it('reports a pasted image in a type Gmail does not show', async () => {
    await reset('html', '<p>Logo:</p>');
    await placeCaretAtEnd('html');
    const svg = [...Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')];
    await paste('html', { files: [{ name: 'logo.svg', type: 'image/svg+xml', bytes: svg }] });
    await page.waitForTimeout(100);
    assert.equal((await errorsOf('html')).at(-1), 'Please select a valid image file (image/svg+xml)');
    assert.doesNotMatch(await content('html').innerHTML(), /<img/);
  });

  it('pastes the text, not the picture, when an app copies both', async () => {
    await reset('html', '<p>Table:</p>');
    await placeCaretAtEnd('html');
    await paste('html', {
      html: '<p>Quarterly numbers</p>',
      files: [{ name: 'image.png', type: 'image/png', bytes: [...PNG] }],
    });
    const value = await waitForValue('html', (v) => v.includes('Quarterly numbers'), 'text paste');
    await page.waitForTimeout(300);
    assert.doesNotMatch(await valueOf('html'), /<img/);
    assert.ok(value);
  });

  it('keeps linked images in pasted HTML as they are', async () => {
    await reset('html', '<p>From the web:</p>');
    await placeCaretAtEnd('html');
    await paste('html', { html: '<p>A photo <img src="https://example.com/photo.png"> here</p>' });
    const value = await waitForValue('html', (v) => v.includes(' here'), 'pasted HTML image');
    await page.waitForTimeout(300);
    assert.match(await valueOf('html'), /A photo <img[^>]*src="https:\/\/example\.com\/photo\.png"[^>]*> here/);
    assert.ok(value);
  });

  it('uploads base64 images in pasted HTML', async () => {
    await reset('html', '<p>From an app:</p>');
    await placeCaretAtEnd('html');
    const data = `data:image/png;base64,${PNG.toString('base64')}`;
    await paste('html', { html: `<p>Chart <img src="${data}"> done</p>` });
    const value = await waitForValue('html', (v) => v.includes('name=image.png'), 'pasted base64 image');
    assert.match(value, /Chart <img[^>]*src="[^"]*sample\.png\?name=image\.png"[^>]*> done/);
    assert.doesNotMatch(value, /data:/);
  });

  it('removes pasted images from files on the computer and says so once', async () => {
    await reset('html', '<p>From Word:</p>');
    await placeCaretAtEnd('html');
    const before = (await errorsOf('html')).length;
    await paste('html', {
      html: '<p>Logo <img src="file:///C:/Users/me/logo.png"> and <img src="file:///tmp/photo.png"> end</p>',
    });
    const value = await waitForValue('html', (v) => v.includes(' end'), 'pasted text');
    await page.waitForTimeout(300);
    assert.doesNotMatch(await valueOf('html'), /<img/);
    assert.ok(value.includes('Logo'));
    assert.deepEqual((await errorsOf('html')).slice(before), [NOT_COPIED]);
  });

  it('uploads base64 images in stored HTML once the user edits', async () => {
    const data = `data:image/png;base64,${PNG.toString('base64')}`;
    await reset('html', `<p>Old email <img src="${data}"> image</p>`);
    await page.waitForTimeout(500);
    assert.match(await content('html').innerHTML(), /src="data:image\/png/);
    assert.match(await valueOf('html'), /data:image\/png/);
    await placeCaretAtEnd('html');
    await page.keyboard.type('!');
    const value = await waitForValue('html', (v) => v.includes('name=image.png') && v.includes('!'), 'stored base64');
    assert.doesNotMatch(value, /data:image/);
  });

  it('saves an email with only blank lines, or an empty list, as empty', async () => {
    await reset('html', '<p>Something</p>');
    await content('html').click();
    await page.keyboard.press(KEYS.selectAll);
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('- ');
    await page.waitForTimeout(100);
    assert.equal(await content('html').locator('ul').count(), 1);
    await waitForValue('html', (v) => v === '', 'empty');
  });

  it('writes list items without a <p> inside', async () => {
    await reset('html', '<p>List</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.press('Enter');
    await page.keyboard.type('- one');
    await page.keyboard.press('Enter');
    await page.keyboard.type('two');
    const value = await waitForValue('html', (v) => v.includes('two'), 'list');
    assert.equal(value, '<div>List</div><ul style="margin: 0.25em 0;"><li>one</li><li>two</li></ul>');
  });

  it('loads a value changed outside the editor', async () => {
    await reset('html', '<p>From the HTML view</p>');
    assert.equal(await content('html').locator('p').textContent(), 'From the HTML view');
  });
});

describe('Right-to-left text', () => {
  it('gives Arabic paragraphs dir="rtl" and leaves English alone', async () => {
    await reset('html', '<p>Hello</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.press('Enter');
    await page.keyboard.type('مرحبا بكم');
    const value = await waitForValue('html', (v) => v.includes('بكم'), 'arabic');
    assert.equal(value, '<div>Hello</div><div dir="rtl">مرحبا بكم</div>');
  });

  it('skips a merge field at the start when choosing the direction', async () => {
    await reset('html', '<p>x</p>');
    await content('html').click();
    await page.keyboard.press(KEYS.selectAll);
    await page.keyboard.type('{{First Name}} عزيزي');
    const value = await waitForValue('html', (v) => v.includes('عزيزي'), 'field first');
    assert.equal(value, '<div dir="rtl">{{First Name}} عزيزي</div>');
  });

  it('follows the text as it changes, and Hebrew, Persian and Urdu too', async () => {
    await reset('html', '<div>שלום</div><div>سلام</div><div>ہیلو</div>');
    await placeCaretAtEnd('html');
    await page.keyboard.type(' x');
    let value = await waitForValue('html', (v) => v.includes(' x'), 'scripts');
    assert.equal(value, '<div dir="rtl">שלום</div><div dir="rtl">سلام</div><div dir="rtl">ہیلو x</div>');

    await reset('html', '<p>مرحبا</p>');
    await content('html').click();
    await page.keyboard.press(KEYS.selectAll);
    await page.keyboard.type('Hello again');
    value = await waitForValue('html', (v) => v.includes('again'), 'back to ltr');
    assert.equal(value, '<div>Hello again</div>');
  });

  it('keeps a direction the writer picks', async () => {
    await reset('html', '<p>مرحبا</p>');
    await placeCaretAtEnd('html');
    await section('html').getByRole('button', { name: 'Alignment' }).click();
    await section('html').getByRole('button', { name: 'Left-to-right text' }).click();
    await page.keyboard.type(' بكم');
    let value = await waitForValue('html', (v) => v.includes('بكم'), 'manual ltr');
    assert.equal(value, '<div dir="ltr">مرحبا بكم</div>');

    await section('html').getByRole('button', { name: 'Alignment' }).click();
    await section('html').getByRole('button', { name: 'Text direction: automatic' }).click();
    value = await waitForValue('html', (v) => v.includes('rtl'), 'back to auto');
    assert.equal(value, '<div dir="rtl">مرحبا بكم</div>');
  });

  it('keeps a stored direction that differs from the text', async () => {
    await reset('html', '<p dir="rtl">Hello</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.type(' world');
    const value = await waitForValue('html', (v) => v.includes('world'), 'stored');
    assert.equal(value, '<div dir="rtl">Hello world</div>');
  });

  it('puts Arabic lists and quotes on the right', async () => {
    await reset('html', '<ul><li><p>واحد</p></li><li><p>اثنان</p></li></ul><blockquote><p>اقتباس</p></blockquote>');
    await caretAtEndOf(content('html').locator('blockquote p'));
    await page.keyboard.type('!');
    const value = await waitForValue('html', (v) => v.includes('!'), 'list');
    assert.equal(
      value,
      '<ul dir="rtl" style="margin: 0.25em 0;"><li dir="rtl">واحد</li><li dir="rtl">اثنان</li></ul><blockquote dir="rtl" style="margin: 0.25em 0; padding-right: 12px; border-right: 3px solid #d4d4d4; color: #525252;"><div dir="rtl">اقتباس!</div></blockquote>'
    );
  });

  it('treats right as the natural alignment of a right-to-left paragraph', async () => {
    await reset('html', '<p>مرحبا</p>');
    await placeCaretAtEnd('html');
    await section('html').getByRole('button', { name: 'Alignment' }).click();
    const right = section('html').getByRole('button', { name: 'Align right' });
    assert.equal(await right.getAttribute('aria-pressed'), 'true');
    await section('html').getByRole('button', { name: 'Align center' }).click();
    let value = await waitForValue('html', (v) => v.includes('center'), 'center');
    assert.equal(value, '<div dir="rtl" style="text-align: center;">مرحبا</div>');
    await section('html').getByRole('button', { name: 'Alignment' }).click();
    await section('html').getByRole('button', { name: 'Align right' }).click();
    value = await waitForValue('html', (v) => !v.includes('center'), 'natural');
    assert.equal(value, '<div dir="rtl">مرحبا</div>');
  });
});

describe('Right-to-left editor', () => {
  it('mirrors the toolbar', async () => {
    const bar = await section('rtl').locator('.lee-toolbar').boundingBox();
    const undo = await section('rtl').getByRole('button', { name: 'Undo' }).boundingBox();
    const field = await section('rtl').getByRole('button', { name: 'Insert field' }).boundingBox();
    assert.ok(undo.x > bar.x + bar.width / 2, 'undo on the right');
    assert.ok(field.x < bar.x + bar.width / 2, 'insert field on the left');
  });

  it('writes dir on every block, following each one', async () => {
    await reset('rtl', '<p>x</p>');
    await content('rtl').click();
    await page.keyboard.press(KEYS.selectAll);
    await page.keyboard.type('مرحبا');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Hello');
    await page.keyboard.press('Enter');
    await page.keyboard.type('123');
    const value = await waitForValue('rtl', (v) => v.includes('123'), 'rtl editor');
    assert.equal(value, '<div dir="rtl">مرحبا</div><div dir="ltr">Hello</div><div dir="rtl">123</div>');
  });

  it('inserts an Arabic merge field', async () => {
    await reset('rtl', '<p>عزيزي</p>');
    await placeCaretAtEnd('rtl');
    await insertField('rtl', 'الاسم');
    const value = await waitForValue('rtl', (v) => v.includes('{{'), 'arabic field');
    assert.equal(value, '<div dir="rtl">عزيزي {{الاسم}} </div>');
  });
});

describe('Toolbar', () => {
  it('fits on one row in an editor 640 pixels wide, as in a Google Sheets dialog', async () => {
    const editor = section('html').locator('.lee');
    // 638 inside its 1px border: the editor's own box is content-box
    await editor.evaluate((element) => (element.style.width = '638px'));
    // Groups of different heights are centred on the row, so their tops can differ by a pixel
    const spread = await editor.locator('.lee-toolbar > *').evaluateAll((items) => {
      const tops = items.map((item) => item.getBoundingClientRect().top);
      return Math.max(...tops) - Math.min(...tops);
    });
    await editor.evaluate((element) => (element.style.width = ''));
    assert.ok(spread < 10, `one row, not tops ${spread}px apart`);
  });
});

describe('Tooltips', () => {
  const tooltip = () => section('html').locator('.lee-tooltip');
  const tipName = () => tooltip().textContent();

  it('shows the name after a short delay on hover, and the button has its shortcut for screen readers', async () => {
    await page.mouse.move(0, 0);
    await page.waitForTimeout(600);
    await section('html').getByRole('button', { name: 'Bold' }).hover();
    assert.equal(await tooltip().count(), 0, 'not shown at once');
    await tooltip().waitFor({ timeout: 1000 });
    assert.equal(await tipName(), 'Bold');
    assert.equal(
      await section('html').getByRole('button', { name: 'Bold' }).getAttribute('aria-keyshortcuts'),
      MAC ? 'Meta+B' : 'Control+B'
    );
  });

  it('moves to the next button at once', async () => {
    await section('html').getByRole('button', { name: 'Italic' }).hover();
    await page.waitForTimeout(50);
    assert.equal(await tipName(), 'Italic');
  });

  it('hides on click and on Escape', async () => {
    await section('html').getByRole('button', { name: 'Italic' }).click();
    assert.equal(await tooltip().count(), 0);
    await section('html').getByRole('button', { name: 'Underline' }).hover();
    await tooltip().waitFor({ timeout: 1000 });
    await page.keyboard.press('Escape');
    assert.equal(await tooltip().count(), 0);
    await section('html').getByRole('button', { name: 'Italic' }).click();
  });

  it('shows on keyboard focus', async () => {
    await page.mouse.move(0, 0);
    await section('html').getByRole('button', { name: 'Bold' }).focus();
    await page.keyboard.press('Tab');
    await tooltip().waitFor({ timeout: 1000 });
    assert.equal(await tipName(), 'Italic');
  });

  it('shows on a greyed-out button', async () => {
    await reset('html', '<p>Hi</p>');
    const redo = section('html').getByRole('button', { name: 'Redo' });
    assert.equal(await redo.isDisabled(), true);
    await page.mouse.move(0, 0);
    await page.waitForTimeout(600);
    await redo.hover();
    await tooltip().waitFor({ timeout: 1000 });
    assert.equal(await tipName(), 'Redo');
  });

  it('does not show over a menu opened while tooltips are warm', async () => {
    await page.mouse.move(0, 0);
    await page.waitForTimeout(600);
    await section('html').getByRole('button', { name: 'Bold' }).hover();
    await tooltip().waitFor({ timeout: 1000 });
    await section('html').getByRole('button', { name: 'More formatting' }).click();
    await page.waitForTimeout(100);
    assert.equal(await tooltip().count(), 0);
    await page.keyboard.press('Escape');
  });

  it('calls the link button Insert hyperlink', async () => {
    await page.mouse.move(0, 0);
    await page.waitForTimeout(600);
    await section('html').getByRole('button', { name: 'Insert hyperlink' }).hover();
    await tooltip().waitFor({ timeout: 1000 });
    assert.equal(await tooltip().textContent(), 'Insert hyperlink');
  });

  it('stays inside the editor at the right-hand edge', async () => {
    await page.mouse.move(0, 0);
    await page.waitForTimeout(600);
    await section('html').getByRole('button', { name: 'Insert field' }).hover();
    await tooltip().waitFor({ timeout: 1000 });
    const tip = await tooltip().boundingBox();
    const bar = await section('html').locator('.lee-toolbar').boundingBox();
    assert.ok(tip.x + tip.width <= bar.x + bar.width, 'inside the right edge');
    assert.equal(await tooltip().textContent(), 'Insert field');
  });
});

describe('Formatting merge fields', () => {
  const field = '<p>Dear {{First Name}}, hi</p>';

  const format = async (html, start, end, action) => {
    await reset('html', html);
    await content('html').click();
    await selectText('html', start, end);
    await page.waitForTimeout(50);
    await action();
  };

  it('bolds the whole field when part of it is bolded', async () => {
    await format(field, 7, 12, () => page.keyboard.press(KEYS.bold));
    const value = await waitForValue('html', (v) => v.includes('strong'), 'part bold');
    assert.equal(value, '<div>Dear <strong>{{First Name}}</strong>, hi</div>');
  });

  it('colours the whole field when the colour crosses its edge', async () => {
    await format(field, 5, 10, async () => {
      await section('html').getByRole('button', { name: 'Color' }).click();
      await section('html')
        .getByRole('group', { name: 'Text color' })
        .getByRole('menuitemradio', { name: 'Red' })
        .click();
    });
    const value = await waitForValue('html', (v) => v.includes('color'), 'crossing colour');
    assert.match(value, /^<div>Dear <span style="color: [^"]+">\{\{First Name\}\}<\/span>, hi<\/div>$/);
  });

  it('links the whole field when the link starts inside it', async () => {
    await format(field, 13, 23, async () => {
      await section('html').getByRole('button', { name: 'Insert hyperlink' }).click();
      await section('html').getByLabel('Link URL').fill('example.com');
      await section('html').getByRole('button', { name: 'Apply' }).click();
    });
    const value = await waitForValue('html', (v) => v.includes('href'), 'crossing link');
    assert.match(value, /^<div>Dear <a [^>]*href="https:\/\/example\.com">\{\{First Name\}\}, hi<\/a><\/div>$/);
  });

  it('removes formatting from the whole field when it is removed from part', async () => {
    await format('<p>Dear <strong>{{First Name}}</strong>, hi</p>', 7, 12, () => page.keyboard.press(KEYS.bold));
    const value = await waitForValue('html', (v) => !v.includes('strong'), 'part unbold');
    assert.equal(value, '<div>Dear {{First Name}}, hi</div>');
  });

  it('undoes the change in one step', async () => {
    await format(field, 7, 12, () => page.keyboard.press(KEYS.bold));
    await waitForValue('html', (v) => v.includes('strong'), 'bold before undo');
    await section('html').getByRole('button', { name: 'Undo' }).click();
    const value = await waitForValue('html', (v) => !v.includes('strong'), 'undo');
    assert.equal(value, '<div>Dear {{First Name}}, hi</div>');
  });

  it('tidies fields with partial formatting in stored HTML', async () => {
    await reset('html', '<p>Dear {{<strong>First</strong> Name}}, hi</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.type('!');
    const value = await waitForValue('html', (v) => v.includes('!'), 'stored');
    assert.equal(value, '<div>Dear <strong>{{First Name}}</strong>, hi!</div>');
  });
});

describe('Without image uploads', () => {
  it('takes its height from minHeight and maxHeight, numbers as pixels', async () => {
    const heights = (id) =>
      section(id)
        .locator('.lee-scroll')
        .evaluate((element) => [getComputedStyle(element).minHeight, getComputedStyle(element).maxHeight]);
    assert.deepEqual(await heights('plain'), ['120px', '192px']);
    assert.deepEqual(await heights('html'), ['224px', '448px'], 'the defaults, 14rem and 28rem');
  });

  it('hides the image button', async () => {
    assert.equal(await section('html').getByRole('button', { name: 'Insert image' }).count(), 1);
    assert.equal(await section('plain').getByRole('button', { name: 'Insert image' }).count(), 0);
  });

  it('removes base64 images from pasted HTML and ignores pasted files', async () => {
    await reset('plain', '<p>Plain:</p>');
    await placeCaretAtEnd('plain');
    const data = `data:image/png;base64,${PNG.toString('base64')}`;
    await paste('plain', { html: `<p>Photo <img src="${data}"> text</p>` });
    await paste('plain', { files: [{ name: 'shot.png', type: 'image/png', bytes: [...PNG] }] });
    const value = await waitForValue('plain', (v) => v.includes('text'), 'plain paste');
    await page.waitForTimeout(300);
    assert.doesNotMatch(await valueOf('plain'), /<img/);
    assert.ok(value);
    assert.deepEqual(await errorsOf('plain'), []);
  });

  it('removes base64 images from stored HTML', async () => {
    const data = `data:image/png;base64,${PNG.toString('base64')}`;
    await reset('plain', `<p>Old <img src="${data}"> email</p>`);
    await placeCaretAtEnd('plain');
    await page.keyboard.type('!');
    const value = await waitForValue('plain', (v) => v.includes('!'), 'plain stored base64');
    assert.doesNotMatch(value, /<img/);
  });
});

describe('Loaded with React.lazy', () => {
  it('mounts and sends edits', async () => {
    await placeCaretAtEnd('lazy');
    await page.keyboard.type(', welcome');
    const value = await waitForValue('lazy', (v) => v.includes('welcome'), 'lazy edit');
    assert.equal(value, '<div>Hello {{First Name}}, welcome</div>');
  });

  it('shows the table grips', async () => {
    await placeCaretAtEnd('lazy');
    await section('lazy').getByRole('button', { name: 'More formatting' }).click();
    await section('lazy').getByRole('menuitem', { name: 'Table' }).click();
    await section('lazy').getByRole('button', { name: 'Row options' }).waitFor();
  });
});

describe('Tables', () => {
  const insertTable = async (id) => {
    await section(id).getByRole('button', { name: 'More formatting' }).click();
    await section(id).getByRole('menuitem', { name: 'Table' }).click();
  };
  const grip = (id, kind) => section(id).getByRole('button', { name: `${kind} options` });
  const tableOption = async (id, kind, name) => {
    await grip(id, kind).click();
    await section(id)
      .getByRole(['Header row', 'Full width'].includes(name) ? 'menuitemcheckbox' : 'menuitem', { name })
      .click();
  };
  const addBar = (id, kind) => section(id).getByRole('button', { name: `Add ${kind}`, exact: true });
  const TWO_BY_TWO =
    '<table><tbody><tr><th><p>A</p></th><th><p>B</p></th></tr><tr><td><p>1</p></td><td><p>2</p></td></tr></tbody></table>';
  const count = (value, pattern) => (value.match(pattern) ?? []).length;

  it('inserts a table with a header row and writes email-safe HTML', async () => {
    await reset('html', '<p>Order:</p>');
    await placeCaretAtEnd('html');
    await insertTable('html');
    await page.keyboard.type('Item');
    await page.keyboard.press('Tab');
    await page.keyboard.type('Qty');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.type('{{Product}}');
    const value = await waitForValue('html', (v) => v.includes('{{Product}}'), 'table');
    assert.match(value, /<table style="border-collapse: collapse;"><tbody><tr><th style="[^"]*">Item<\/th>/);
    assert.match(value, /<th style="border: 1px solid #d4d4d4;[^"]*background-color: #f5f5f5;[^"]*text-align: left;">/);
    assert.match(
      value,
      /<td style="border: 1px solid #d4d4d4; padding: 10px 14px; vertical-align: top;">\{\{Product\}\}<\/td>/
    );
    assert.equal(count(value, /<tr>/g), 3);
    assert.equal(count(value, /<t[hd] /g), 9);
    assert.doesNotMatch(value, /<t[dh][^>]*><p|colgroup|min-width|rgb\(/);
  });

  it('shows the grips for a table, and not for the text around it', async () => {
    await grip('html', 'Row').waitFor();
    await content('html').locator('p').first().click();
    await grip('html', 'Row').waitFor({ state: 'hidden' });
    assert.equal(await addBar('html', 'row').count(), 0);
  });

  it('adds and deletes rows and columns', async () => {
    await reset('html', TWO_BY_TWO);
    await content('html').locator('td').first().click();
    await tableOption('html', 'Row', 'Add row below');
    await waitForValue('html', (v) => count(v, /<tr>/g) === 3, 'row added');
    // The cursor stays in the first column, so the new column goes between A and B
    await tableOption('html', 'Column', 'Add column right');
    let value = await waitForValue('html', (v) => count(v, /<th /g) === 3, 'column added');
    assert.match(value, /<th [^>]*>A<\/th><th [^>]*><br><\/th><th [^>]*>B<\/th>/);
    // Deleting takes the cursor's column (A) and row (1, 2)
    await tableOption('html', 'Column', 'Delete column');
    await content('html').locator('td').first().click();
    await tableOption('html', 'Row', 'Delete row');
    value = await waitForValue('html', (v) => count(v, /<tr>/g) === 2 && count(v, /<th /g) === 2, 'deleted');
    assert.match(value, /<th [^>]*><br><\/th><th [^>]*>B<\/th>/);
    assert.doesNotMatch(value, />(A|1|2)</);
  });

  it('adds a column on the left of the cursor', async () => {
    await reset('html', '<table><tbody><tr><td><p>First</p></td><td><p>Second</p></td></tr></tbody></table>');
    await content('html').locator('td').first().click();
    await tableOption('html', 'Column', 'Add column left');
    const value = await waitForValue('html', (v) => count(v, /<td /g) === 3, 'column left');
    assert.match(value, /<tr><td [^>]*><br><\/td><td [^>]*>First<\/td>/);
  });

  it('turns the header row off and on, and deletes the table', async () => {
    await reset(
      'html',
      '<p>Before</p><table><tbody><tr><th><p>A</p></th></tr><tr><td><p>1</p></td></tr></tbody></table>'
    );
    await content('html').locator('th').first().click();
    await tableOption('html', 'Row', 'Header row');
    await waitForValue('html', (v) => !v.includes('<th') && count(v, /<td /g) === 2, 'no header');
    await tableOption('html', 'Row', 'Header row');
    await waitForValue('html', (v) => count(v, /<th /g) === 1, 'header back');
    await tableOption('html', 'Row', 'Delete table');
    const value = await waitForValue('html', (v) => !v.includes('<table'), 'table deleted');
    assert.equal(value, '<div>Before</div>');
  });

  it('stretches the table to full width and back, from either grip, and keeps it when loaded', async () => {
    await reset('html', TWO_BY_TWO);
    await content('html').locator('td').first().click();
    await tableOption('html', 'Row', 'Full width');
    let value = await waitForValue('html', (v) => v.includes('width: 100%'), 'full width');
    assert.match(value, /^<table style="border-collapse: collapse; width: 100%;">/);
    await content('html').locator('td').first().click();
    await tableOption('html', 'Column', 'Full width');
    value = await waitForValue('html', (v) => !v.includes('width'), 'as wide as its text');
    assert.match(value, /^<table style="border-collapse: collapse;">/);

    await reset('html', TWO_BY_TWO.replace('<table>', '<table style="width: 100%;">'));
    await content('html').locator('td').first().click();
    await grip('html', 'Row').click();
    const option = section('html').getByRole('menuitemcheckbox', { name: 'Full width' });
    assert.equal(await option.getAttribute('aria-checked'), 'true');
    await page.keyboard.press('Escape');
  });

  it('adds a row and a column at the end with the + bars', async () => {
    await reset('html', TWO_BY_TWO);
    await content('html').locator('th').first().click();
    await addBar('html', 'row').click();
    await waitForValue('html', (v) => count(v, /<tr>/g) === 3, 'row appended');
    await addBar('html', 'column').click();
    const value = await waitForValue('html', (v) => count(v, /<t[hd] /g) === 9, 'column appended');
    assert.match(value, />A<\/th><th [^>]*>B<\/th><th [^>]*><br><\/th><\/tr>/);
    assert.match(value, />2<\/td><td [^>]*><br><\/td><\/tr><tr>/);
  });

  it('acts on the row under the mouse, not the one with the cursor', async () => {
    await reset('html', TWO_BY_TWO);
    await content('html').locator('th').first().click();
    await content('html').locator('td').first().hover();
    await page.waitForTimeout(50);
    await tableOption('html', 'Row', 'Delete row');
    const value = await waitForValue('html', (v) => count(v, /<tr>/g) === 1, 'hovered row deleted');
    assert.match(value, />A<\/th>/);
  });

  it('does not offer a table inside a table', async () => {
    await reset('html', '<table><tbody><tr><td><p>Cell</p></td></tr></tbody></table>');
    await content('html').locator('td').first().click();
    await section('html').getByRole('button', { name: 'More formatting' }).click();
    assert.equal(await section('html').getByRole('menuitem', { name: 'Table' }).isDisabled(), true);
    await page.keyboard.press('Escape');
  });

  it('keeps a table pasted from a spreadsheet, without its classes', async () => {
    await reset('html', '<p>Pasted:</p>');
    await placeCaretAtEnd('html');
    await paste('html', {
      html: '<table class="sheet"><tr><td class="s0">Name</td><td class="s0">Total</td></tr><tr><td>Ann</td><td>42</td></tr></table>',
    });
    const value = await waitForValue('html', (v) => v.includes('Ann'), 'pasted table');
    assert.match(value, /<td style="[^"]*">Name<\/td>/);
    assert.doesNotMatch(value, /class=/);
  });

  it('runs a right-to-left table from the right and adds "left" columns on the left', async () => {
    await reset('rtl', '<table><tbody><tr><th><p>المنتج</p></th><th><p>السعر</p></th></tr></tbody></table>');
    await content('rtl').locator('th').first().click();
    // The first cell is on the right, so the column to its left comes after it
    await tableOption('rtl', 'Column', 'Add column left');
    const value = await waitForValue('rtl', (v) => count(v, /<th /g) === 3, 'rtl column');
    assert.match(value, /<table dir="rtl" style="border-collapse: collapse;">/);
    assert.match(
      value,
      /<th dir="rtl" style="[^"]*text-align: right;">المنتج<\/th><th [^>]*><br><\/th><th [^>]*>السعر/
    );
  });
});

describe('Field autocomplete', () => {
  it('lists matching fields after {{ and inserts the one picked with Enter', async () => {
    await reset('html', '<p>Hi</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.type(' {{fir');
    const list = section('html').locator('.lee-autocomplete');
    assert.equal(await list.getByRole('option').first().textContent(), 'First Name');
    await page.keyboard.press('Enter');
    const value = await waitForValue('html', (v) => v.includes('{{First Name}}'), 'autocomplete');
    assert.equal(value, '<div>Hi {{First Name}} </div>');
    assert.equal(await list.count(), 0);
  });

  it('closes on Escape, and does not open inside a closed field', async () => {
    await reset('html', '<p>Hi {{Email}}</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.type(' {{com');
    const list = section('html').locator('.lee-autocomplete');
    assert.equal(await list.count(), 1);
    await page.keyboard.press('Escape');
    assert.equal(await list.count(), 0);
    await page.keyboard.type('pany}}');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await list.count(), 0);
  });
});

describe('Fields menu', () => {
  const open = async (id) => {
    const button = section(id).getByRole('button', { name: 'Insert field' });
    await button.click();
    const panel = section(id).locator('.lee-toolbar-end .lee-panel');
    await panel.waitFor();
    // It grows in from 4px higher: measure where it settles
    await panel.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
    return { button, panel, list: panel.locator('.lee-fields-list') };
  };
  const labels = (list) => list.locator('.lee-fields-group-label').allTextContents();

  it('lines up with the Fields button and opens 4px below the toolbar', async () => {
    const { button, panel } = await open('html');
    const [buttonBox, panelBox, toolbarBox] = await Promise.all([
      button.boundingBox(),
      panel.boundingBox(),
      section('html').locator('.lee-toolbar').boundingBox(),
    ]);
    await page.keyboard.press('Escape');
    assert.equal(Math.round(panelBox.x + panelBox.width), Math.round(buttonBox.x + buttonBox.width));
    assert.equal(Math.round(panelBox.y - (toolbarBox.y + toolbarBox.height)), 4);
  });

  it('opens above the toolbar when the window has no room for it below', async () => {
    const size = page.viewportSize();
    await page.setViewportSize({ width: size.width, height: 600 });
    // The toolbar at the bottom of the window, as in a small popup with the editor near its end
    await section('html')
      .locator('.lee-toolbar')
      .evaluate((toolbar) => window.scrollBy(0, toolbar.getBoundingClientRect().bottom - window.innerHeight + 8));
    const { button, panel } = await open('html');
    const [buttonBox, panelBox] = await Promise.all([button.boundingBox(), panel.boundingBox()]);
    await page.keyboard.press('Escape');
    await page.setViewportSize(size);
    assert.ok(panelBox.y + panelBox.height <= buttonBox.y, 'The panel ends above its button');
    assert.ok(panelBox.y >= 0, 'The panel starts inside the window');
  });

  it('lines up with the Fields button on the left in a right-to-left editor', async () => {
    const { button, panel } = await open('rtl');
    const [buttonBox, panelBox] = await Promise.all([button.boundingBox(), panel.boundingBox()]);
    await page.keyboard.press('Escape');
    assert.equal(Math.round(panelBox.x), Math.round(buttonBox.x));
  });

  it('lists fields without a group as one list, with no headings', async () => {
    const { list } = await open('html');
    assert.deepEqual(await labels(list), []);
    assert.equal(await list.locator('.lee-fields-group').count(), 0);
    assert.equal(await list.getByRole('option').count(), 12);
    await page.keyboard.press('Escape');
  });

  it('lists fields under their group headings, and drops a heading with no matches', async () => {
    const { list } = await open('sample');
    assert.deepEqual(await labels(list), ['Contact', 'Order', 'Questions']);
    assert.equal(await list.getByRole('group', { name: 'Order' }).getByRole('option').count(), 2);
    await page.keyboard.type('name');
    assert.deepEqual(await labels(list), ['Contact', 'Questions']);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    assert.equal(await list.locator('[data-active]').textContent(), 'What is your first name?');
    await page.keyboard.press('Escape');
  });

  it('shows a shadow at the bottom while more fields are below', async () => {
    const { list } = await open('sample');
    const shadow = () => list.evaluate((element) => Number(getComputedStyle(element, '::after').opacity));
    assert.equal(await shadow(), 1);
    await list.evaluate((element) => element.scrollTo(0, element.scrollHeight));
    await page.waitForTimeout(100);
    assert.equal(await shadow(), 0);
    await page.keyboard.press('Escape');
  });

  it('shows no shadow when every field fits', async () => {
    await reset('html', '<p>Hi</p>');
    const { list } = await open('rtl');
    assert.equal(await list.evaluate((element) => element.scrollHeight > element.clientHeight), false);
    assert.equal(await list.evaluate((element) => Number(getComputedStyle(element, '::after').opacity)), 0);
    await page.keyboard.press('Escape');
  });
});

describe('Image and link menus', () => {
  it('sets alt text and a size from the menu over a selected image', async () => {
    await reset('html', '<p>Logo <img src="/sample.png"> end</p>');
    await content('html').locator('img').click();
    const menu = section('html').locator('.lee-image-menu');
    await menu.getByRole('button', { name: 'Alt text' }).click();
    await page.keyboard.type('Company logo');
    await page.keyboard.press('Enter');
    await menu.getByRole('button', { name: 'Small (300px)' }).click();
    const value = await waitForValue('html', (v) => v.includes('width="300"'), 'image menu');
    assert.match(value, /<img src="\/sample\.png" alt="Company logo" width="300" height="\d+"/);
  });

  it('shows the link under the cursor, edits its text and address, and removes it', async () => {
    await reset('html', '<p>Visit <a href="https://example.com">our site</a> today</p>');
    await content('html').locator('a').click();
    const menu = section('html').locator('.lee-link-menu');
    // The menu is a box of its own, not loose buttons over the text
    assert.notEqual(await menu.evaluate((element) => getComputedStyle(element).boxShadow), 'none');
    assert.equal(await menu.locator('.lee-link-preview').textContent(), 'https://example.com');
    await menu.getByRole('button', { name: 'Edit link' }).click();
    await menu.getByLabel('Link text').fill('our new site');
    await menu.getByLabel('Link URL').fill('example.org');
    await page.keyboard.press('Enter');
    let value = await waitForValue('html', (v) => v.includes('example.org'), 'link edit');
    assert.match(value, /<a [^>]*href="https:\/\/example\.org">our new site<\/a>/);
    await content('html').locator('a').click();
    await menu.getByRole('button', { name: 'Remove link' }).click();
    value = await waitForValue('html', (v) => !v.includes('<a '), 'unlink');
    assert.equal(value, '<div>Visit our new site today</div>');
  });
});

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
    assert.equal(value, '<p>Hello <strong>world</strong></p>');
  });

  it('inserts a merge field with spaces around it', async () => {
    await reset('html', '<p>Hi</p>');
    await placeCaretAtEnd('html');
    await insertField('html', 'Email');
    await page.keyboard.type('there');
    const value = await waitForValue('html', (v) => v.includes('there'), 'marker');
    assert.equal(value, '<p>Hi {{Email}} there</p>');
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
    assert.equal(value, '<p>Total {{Invoice Amount}} </p>');
    assert.equal(await section('html').getByRole('option').count(), 0);
  });

  it('inserts a long question-style field', async () => {
    await reset('html', '<p>Name:</p>');
    await placeCaretAtEnd('html');
    await section('html').getByRole('button', { name: 'Insert field' }).click();
    await section('html').getByLabel('Search fields').fill('first name?');
    await page.keyboard.press('Enter');
    const value = await waitForValue('html', (v) => v.includes('?}}'), 'long field');
    assert.equal(value, '<p>Name: {{What is your first name?}} </p>');
  });

  it('turns a line into a code block and clears formatting from the More menu', async () => {
    await reset('html', '<p>const a = 1;</p>');
    await placeCaretAtEnd('html');
    await section('html').getByRole('button', { name: 'More formatting' }).click();
    await section('html').getByRole('menuitemcheckbox', { name: 'Code block' }).click();
    let value = await waitForValue('html', (v) => v.includes('<pre>'), 'code block');
    assert.equal(value, '<pre><code>const a = 1;</code></pre>');

    await reset('html', '<p><strong><em>Loud</em></strong></p>');
    await content('html').click();
    await page.keyboard.press(KEYS.selectAll);
    await section('html').getByRole('button', { name: 'More formatting' }).click();
    await section('html').getByRole('menuitem', { name: 'Clear formatting' }).click();
    value = await waitForValue('html', (v) => !v.includes('<strong>'), 'clear');
    assert.equal(value, '<p>Loud</p>');
  });

  it('changes the text style from the menu', async () => {
    await reset('html', '<p>Title</p>');
    await placeCaretAtEnd('html');
    await section('html').getByRole('button', { name: 'Text style' }).click();
    await section('html').getByRole('menuitemradio', { name: 'Heading 2' }).click();
    const value = await waitForValue('html', (v) => v.includes('<h2'), 'heading');
    assert.equal(value, '<h2>Title</h2>');
    assert.equal(await section('html').getByRole('button', { name: 'Text style' }).textContent(), 'Heading 2');
  });

  it('breaks a line inside a paragraph with Shift+Enter', async () => {
    await reset('html', '<p>Regards,</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('Alex');
    const value = await waitForValue('html', (v) => v.includes('Alex'), 'line break');
    assert.equal(value, '<p>Regards,<br>Alex</p>');
  });

  it('breaks a line from the More menu', async () => {
    await reset('html', '<p>12 Main Street</p>');
    await placeCaretAtEnd('html');
    await section('html').getByRole('button', { name: 'More formatting' }).click();
    await section('html').getByRole('menuitem', { name: 'Line break' }).click();
    await page.keyboard.type('Springfield');
    const value = await waitForValue('html', (v) => v.includes('Springfield'), 'line break button');
    assert.equal(value, '<p>12 Main Street<br>Springfield</p>');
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

  it('keeps blank lines as <p><br></p>', async () => {
    await reset('html', '<p>One</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Two');
    const value = await waitForValue('html', (v) => v.includes('Two'), 'blank line');
    assert.equal(value, '<p>One</p><p><br></p><p>Two</p>');
  });

  it('sets text colour, alignment and direction as inline HTML', async () => {
    await reset('html', '<p>Colour me</p>');
    await content('html').click();
    await page.keyboard.press(KEYS.selectAll);
    await section('html').getByRole('button', { name: 'Text color' }).click();
    await section('html').getByRole('button', { name: '#e60000' }).click();
    await waitForValue('html', (v) => v.includes('color'), 'colour');
    await section('html').getByRole('button', { name: 'Alignment' }).click();
    await section('html').getByRole('button', { name: 'Align center' }).click();
    await section('html').getByRole('button', { name: 'Alignment' }).click();
    await section('html').getByRole('button', { name: 'Right-to-left text' }).click();
    const value = await waitForValue('html', (v) => v.includes('rtl') && v.includes('center'), 'align');
    assert.match(value, /<span style="color: (#e60000|rgb\(230, 0, 0\));?">Colour me<\/span>/);
    assert.match(value, /text-align: center/);
    assert.match(value, /dir="rtl"/);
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

  it('writes the size the server reports, scaled to fit an email', async () => {
    await reset('html', '<p>Banner:</p>');
    await placeCaretAtEnd('html');
    await section('html')
      .locator('input[type=file]')
      .setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: PNG });
    const value = await waitForValue('html', (v) => v.includes('name=wide.png'), 'sized upload');
    assert.match(value, /<img[^>]*width="600"/);
    assert.match(value, /<img[^>]*height="200"/);
  });

  it('shows a placeholder where the image will go while it uploads', async () => {
    await reset('html', '<p>Before</p><p>After</p>');
    await caretAtEndOf(content('html').locator('p').first());
    await section('html')
      .locator('input[type=file]')
      .setInputFiles({ name: 'slow.png', mimeType: 'image/png', buffer: PNG });
    const placeholder = content('html').locator('.lee-upload');
    await placeholder.waitFor({ timeout: 1000 });
    assert.equal(await placeholder.count(), 1);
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
      /^<p>Before<img [^>]*src="http:\/\/127\.0\.0\.1:\d+\/sample\.png\?name=slow\.png"[^>]*><\/p><p>After typed<\/p>$/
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
    assert.equal(value, '<p>List</p><ul><li>one</li><li>two</li></ul>');
  });

  it('loads a value changed outside the editor', async () => {
    await reset('html', '<h2>From the HTML view</h2>');
    assert.equal(await content('html').locator('h2').textContent(), 'From the HTML view');
  });
});

describe('Markdown format', () => {
  const source = () => section('markdown').locator('textarea.lee-source');
  const toolbar = () => section('markdown').getByRole('toolbar', { name: 'Formatting' });
  // Select characters start to end, or put the cursor at start
  const selectSource = (start, end = start) =>
    source().evaluate(
      (textarea, [from, to]) => {
        textarea.focus();
        textarea.setSelectionRange(from, to);
      },
      [start, end]
    );
  const sourceValue = () => source().inputValue();
  // Load a value and wait until it is in the text area, so a selection made next isn't reset by it
  const load = async (value) => {
    await reset('markdown', value);
    const deadline = Date.now() + 3000;
    while ((await sourceValue()) !== value && Date.now() < deadline) await page.waitForTimeout(20);
  };

  it('shows the Markdown itself, in a text area', async () => {
    assert.equal(await sourceValue(), 'Dear {{First Name}},\n\nYour order is **ready**.');
    assert.equal(await section('markdown').locator('.lee-content strong').count(), 0);
  });

  it('has no colours, underline or alignment, which Markdown cannot store', async () => {
    assert.equal(await toolbar().getByRole('button', { name: 'Bold' }).count(), 1);
    for (const name of ['Text color', 'Background color', 'Underline', 'Alignment', 'More formatting']) {
      assert.equal(await toolbar().getByRole('button', { name }).count(), 0, name);
    }
  });

  it('sends what the user types, symbols and all', async () => {
    await load('Hi,');
    await source().click();
    await page.keyboard.press(KEYS.documentEnd);
    await page.keyboard.type('\n\n**Thanks** for [visiting](https://example.com)');
    const value = await waitForValue('markdown', (v) => v.includes('example.com)'), 'typed markdown');
    assert.equal(value, 'Hi,\n\n**Thanks** for [visiting](https://example.com)');
  });

  it('wraps the selection in ** with the Bold button and ⌘B, and unwraps it', async () => {
    await load('Make this bold');
    await selectSource(5, 9);
    await toolbar().getByRole('button', { name: 'Bold' }).click();
    await waitForValue('markdown', (v) => v === 'Make **this** bold', 'bold');
    await page.keyboard.press(KEYS.bold);
    await waitForValue('markdown', (v) => v === 'Make this bold', 'unbold');
  });

  it('undoes a toolbar change with ⌘Z', async () => {
    await load('Undo me');
    await selectSource(0, 4);
    await toolbar().getByRole('button', { name: 'Italic' }).click();
    await waitForValue('markdown', (v) => v === '_Undo_ me', 'italic');
    await page.keyboard.press('ControlOrMeta+Z');
    await waitForValue('markdown', (v) => v === 'Undo me', 'undone');
  });

  it('makes headings and lists of the selected lines', async () => {
    await load('Agenda\nOne\nTwo');
    await selectSource(2);
    await toolbar().getByRole('button', { name: 'Text style' }).click();
    await toolbar().getByRole('menuitemradio', { name: 'Heading 2' }).click();
    await waitForValue('markdown', (v) => v.startsWith('## Agenda'), 'heading');
    assert.equal(await toolbar().getByRole('button', { name: 'Text style' }).textContent(), 'Heading 2');
    await selectSource(10, 17);
    await toolbar().getByRole('button', { name: 'Numbered list' }).click();
    await waitForValue('markdown', (v) => v === '## Agenda\n1. One\n2. Two', 'list');
  });

  it('links the selected text', async () => {
    await load('Visit our site today');
    await selectSource(6, 14);
    await toolbar().getByRole('button', { name: 'Insert hyperlink' }).click();
    await section('markdown').getByRole('textbox', { name: 'Link URL' }).fill('example.com');
    await page.keyboard.press('Enter');
    await waitForValue('markdown', (v) => v === 'Visit [our site](https://example.com) today', 'link');
  });

  it('inserts a table to fill in, and merge fields', async () => {
    await load('Prices:');
    await selectSource(7);
    await toolbar().getByRole('button', { name: 'Table' }).click();
    await page.keyboard.type('Item');
    let value = await waitForValue('markdown', (v) => v.includes('| Item |'), 'table');
    assert.match(value, /^Prices:\n\n\| Item \| Column 2 \|\n\| -+ \| -+ \|\n\|\s+\|\s+\|\n\n$/);
    await selectSource(7);
    await insertField('markdown', 'First Name');
    value = await waitForValue('markdown', (v) => v.includes('{{First Name}}'), 'field');
    assert.match(value, /^Prices: \{\{First Name\}\}\n/);
  });

  it('saves only blank lines as empty', async () => {
    await load('Something');
    await source().click();
    await page.keyboard.press(KEYS.selectAll);
    await page.keyboard.type('\n\n  \n');
    await waitForValue('markdown', (v) => v === '', 'empty markdown');
    // The blank lines stay in the text area while the user types
    assert.equal(await sourceValue(), '\n\n  \n');
  });

  it('uploads an image and writes it as Markdown', async () => {
    await load('Logo:');
    await selectSource(5);
    await section('markdown')
      .locator('input[type=file]')
      .setInputFiles({ name: 'slow-logo.png', mimeType: 'image/png', buffer: PNG });
    // While it uploads, a placeholder sits in the text
    await waitForValue('markdown', (v) => v.includes('![Uploading slow-logo.png'), 'placeholder');
    const value = await waitForValue('markdown', (v) => v.includes('name=slow-logo.png'), 'markdown image');
    assert.match(value, /^Logo: !\[\]\(http:\/\/127\.0\.0\.1:\d+\/sample\.png\?name=slow-logo\.png\) $/);
  });

  it('uploads base64 images in stored Markdown on the first edit', async () => {
    const data = `data:image/png;base64,${PNG.toString('base64')}`;
    await load(`Chart: ![chart](${data})`);
    await page.waitForTimeout(400);
    assert.match(await sourceValue(), /data:image\/png/);
    await source().click();
    await page.keyboard.press(KEYS.documentEnd);
    await page.keyboard.type('!');
    const value = await waitForValue('markdown', (v) => v.includes('name=image.png') && v.endsWith('!'), 'stored');
    assert.match(value, /^Chart: !\[chart\]\(http[^)]+name=image\.png\)!$/);
  });
});

describe('Right-to-left text', () => {
  it('gives Arabic paragraphs dir="rtl" and leaves English alone', async () => {
    await reset('html', '<p>Hello</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.press('Enter');
    await page.keyboard.type('مرحبا بكم');
    const value = await waitForValue('html', (v) => v.includes('بكم'), 'arabic');
    assert.equal(value, '<p>Hello</p><p dir="rtl">مرحبا بكم</p>');
  });

  it('skips a merge field at the start when choosing the direction', async () => {
    await reset('html', '<p>x</p>');
    await content('html').click();
    await page.keyboard.press(KEYS.selectAll);
    await page.keyboard.type('{{First Name}} عزيزي');
    const value = await waitForValue('html', (v) => v.includes('عزيزي'), 'field first');
    assert.equal(value, '<p dir="rtl">{{First Name}} عزيزي</p>');
  });

  it('follows the text as it changes, and Hebrew, Persian and Urdu too', async () => {
    await reset('html', '<p>שלום</p><p>سلام</p><p>ہیلو</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.type(' x');
    let value = await waitForValue('html', (v) => v.includes(' x'), 'scripts');
    assert.equal(value, '<p dir="rtl">שלום</p><p dir="rtl">سلام</p><p dir="rtl">ہیلو x</p>');

    await reset('html', '<p>مرحبا</p>');
    await content('html').click();
    await page.keyboard.press(KEYS.selectAll);
    await page.keyboard.type('Hello again');
    value = await waitForValue('html', (v) => v.includes('again'), 'back to ltr');
    assert.equal(value, '<p>Hello again</p>');
  });

  it('keeps a direction the writer picks', async () => {
    await reset('html', '<p>مرحبا</p>');
    await placeCaretAtEnd('html');
    await section('html').getByRole('button', { name: 'Alignment' }).click();
    await section('html').getByRole('button', { name: 'Left-to-right text' }).click();
    await page.keyboard.type(' بكم');
    let value = await waitForValue('html', (v) => v.includes('بكم'), 'manual ltr');
    assert.equal(value, '<p dir="ltr">مرحبا بكم</p>');

    await section('html').getByRole('button', { name: 'Alignment' }).click();
    await section('html').getByRole('button', { name: 'Text direction: automatic' }).click();
    value = await waitForValue('html', (v) => v.includes('rtl'), 'back to auto');
    assert.equal(value, '<p dir="rtl">مرحبا بكم</p>');
  });

  it('keeps a stored direction that differs from the text', async () => {
    await reset('html', '<p dir="rtl">Hello</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.type(' world');
    const value = await waitForValue('html', (v) => v.includes('world'), 'stored');
    assert.equal(value, '<p dir="rtl">Hello world</p>');
  });

  it('puts Arabic lists and quotes on the right', async () => {
    await reset('html', '<ul><li><p>واحد</p></li><li><p>اثنان</p></li></ul><blockquote><p>اقتباس</p></blockquote>');
    await caretAtEndOf(content('html').locator('blockquote p'));
    await page.keyboard.type('!');
    const value = await waitForValue('html', (v) => v.includes('!'), 'list');
    assert.equal(
      value,
      '<ul dir="rtl"><li dir="rtl">واحد</li><li dir="rtl">اثنان</li></ul><blockquote dir="rtl"><p dir="rtl">اقتباس!</p></blockquote>'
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
    assert.equal(value, '<p dir="rtl" style="text-align: center;">مرحبا</p>');
    await section('html').getByRole('button', { name: 'Alignment' }).click();
    await section('html').getByRole('button', { name: 'Align right' }).click();
    value = await waitForValue('html', (v) => !v.includes('center'), 'natural');
    assert.equal(value, '<p dir="rtl">مرحبا</p>');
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
    assert.equal(value, '<p dir="rtl">مرحبا</p><p dir="ltr">Hello</p><p dir="rtl">123</p>');
  });

  it('inserts an Arabic merge field', async () => {
    await reset('rtl', '<p>عزيزي</p>');
    await placeCaretAtEnd('rtl');
    await insertField('rtl', 'الاسم');
    const value = await waitForValue('rtl', (v) => v.includes('{{'), 'arabic field');
    assert.equal(value, '<p dir="rtl">عزيزي {{الاسم}} </p>');
  });
});

describe('Tooltips', () => {
  const tooltip = () => section('html').locator('.lee-tooltip');

  it('shows the name and shortcut after a short delay on hover', async () => {
    await page.mouse.move(0, 0);
    await page.waitForTimeout(600);
    await section('html').getByRole('button', { name: 'Bold' }).hover();
    assert.equal(await tooltip().count(), 0, 'not shown at once');
    await tooltip().waitFor({ timeout: 1000 });
    assert.equal(await tooltip().textContent(), 'Bold');
    assert.equal(
      await section('html').getByRole('button', { name: 'Bold' }).getAttribute('aria-keyshortcuts'),
      MAC ? 'Meta+B' : 'Control+B'
    );
  });

  it('moves to the next button at once', async () => {
    await section('html').getByRole('button', { name: 'Italic' }).hover();
    await page.waitForTimeout(50);
    assert.equal(await tooltip().textContent(), 'Italic');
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
    await section('html').getByRole('button', { name: 'Bulleted list' }).focus();
    await page.keyboard.press('Tab');
    await tooltip().waitFor({ timeout: 1000 });
    assert.equal(await tooltip().textContent(), 'Numbered list');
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
    assert.equal(value, '<p>Dear <strong>{{First Name}}</strong>, hi</p>');
  });

  it('colours the whole field when the colour crosses its edge', async () => {
    await format(field, 5, 10, async () => {
      await section('html').getByRole('button', { name: 'Text color' }).click();
      await section('html').getByRole('button', { name: '#e60000' }).click();
    });
    const value = await waitForValue('html', (v) => v.includes('color'), 'crossing colour');
    assert.match(value, /^<p>Dear <span style="color: [^"]+">\{\{First Name\}\}<\/span>, hi<\/p>$/);
  });

  it('links the whole field when the link starts inside it', async () => {
    await format(field, 13, 23, async () => {
      await section('html').getByRole('button', { name: 'Insert hyperlink' }).click();
      await section('html').getByLabel('Link URL').fill('example.com');
      await section('html').getByRole('button', { name: 'Apply' }).click();
    });
    const value = await waitForValue('html', (v) => v.includes('href'), 'crossing link');
    assert.match(value, /^<p>Dear <a [^>]*href="https:\/\/example\.com">\{\{First Name\}\}, hi<\/a><\/p>$/);
  });

  it('removes formatting from the whole field when it is removed from part', async () => {
    await format('<p>Dear <strong>{{First Name}}</strong>, hi</p>', 7, 12, () => page.keyboard.press(KEYS.bold));
    const value = await waitForValue('html', (v) => !v.includes('strong'), 'part unbold');
    assert.equal(value, '<p>Dear {{First Name}}, hi</p>');
  });

  it('undoes the change in one step', async () => {
    await format(field, 7, 12, () => page.keyboard.press(KEYS.bold));
    await waitForValue('html', (v) => v.includes('strong'), 'bold before undo');
    await section('html').getByRole('button', { name: 'Undo' }).click();
    const value = await waitForValue('html', (v) => !v.includes('strong'), 'undo');
    assert.equal(value, '<p>Dear {{First Name}}, hi</p>');
  });

  it('tidies fields with partial formatting in stored HTML', async () => {
    await reset('html', '<p>Dear {{<strong>First</strong> Name}}, hi</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.type('!');
    const value = await waitForValue('html', (v) => v.includes('!'), 'stored');
    assert.equal(value, '<p>Dear <strong>{{First Name}}</strong>, hi!</p>');
  });
});

describe('Without image uploads', () => {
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

describe('Tables', () => {
  const insertTable = async (id) => {
    await section(id).getByRole('button', { name: 'More formatting' }).click();
    await section(id).getByRole('menuitem', { name: 'Table' }).click();
  };
  const tableMenu = (id) => section(id).locator('.lee-table-menu');
  const tableOption = async (id, name) => {
    await tableMenu(id).getByRole('button', { name: 'More table options' }).click();
    await tableMenu(id)
      .getByRole(name === 'Header row' ? 'menuitemcheckbox' : 'menuitem', { name })
      .click();
  };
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
      /<td style="border: 1px solid #d4d4d4; padding: 6px 10px; vertical-align: top;">\{\{Product\}\}<\/td>/
    );
    assert.equal(count(value, /<tr>/g), 3);
    assert.equal(count(value, /<t[hd] /g), 9);
    assert.doesNotMatch(value, /<t[dh][^>]*><p|colgroup|min-width|rgb\(/);
  });

  it('shows the table menu only while the cursor is in a table', async () => {
    assert.equal(await tableMenu('html').isVisible(), true);
    await content('html').locator('p').first().click();
    await page.waitForTimeout(100);
    assert.equal(await tableMenu('html').isVisible(), false);
  });

  it('adds and deletes rows and columns', async () => {
    await reset(
      'html',
      '<table><tbody><tr><th><p>A</p></th><th><p>B</p></th></tr><tr><td><p>1</p></td><td><p>2</p></td></tr></tbody></table>'
    );
    await content('html').locator('td').first().click();
    await tableMenu('html').getByRole('button', { name: 'Add row below' }).click();
    await waitForValue('html', (v) => count(v, /<tr>/g) === 3, 'row added');
    // The cursor stays in the first column, so the new column goes between A and B
    await tableMenu('html').getByRole('button', { name: 'Add column right' }).click();
    let value = await waitForValue('html', (v) => count(v, /<th /g) === 3, 'column added');
    assert.match(value, /<th [^>]*>A<\/th><th [^>]*><br><\/th><th [^>]*>B<\/th>/);
    // Deleting takes the cursor's column (A) and row (1, 2)
    await tableOption('html', 'Delete column');
    await tableOption('html', 'Delete row');
    value = await waitForValue('html', (v) => count(v, /<tr>/g) === 2 && count(v, /<th /g) === 2, 'deleted');
    assert.match(value, /<th [^>]*><br><\/th><th [^>]*>B<\/th>/);
    assert.doesNotMatch(value, />(A|1|2)</);
  });

  it('adds a column on the left of the cursor', async () => {
    await reset('html', '<table><tbody><tr><td><p>First</p></td><td><p>Second</p></td></tr></tbody></table>');
    await content('html').locator('td').first().click();
    await tableMenu('html').getByRole('button', { name: 'Add column left' }).click();
    const value = await waitForValue('html', (v) => count(v, /<td /g) === 3, 'column left');
    assert.match(value, /<tr><td [^>]*><br><\/td><td [^>]*>First<\/td>/);
  });

  it('turns the header row off and on, and deletes the table', async () => {
    await reset(
      'html',
      '<p>Before</p><table><tbody><tr><th><p>A</p></th></tr><tr><td><p>1</p></td></tr></tbody></table>'
    );
    await content('html').locator('td').first().click();
    await tableOption('html', 'Header row');
    await waitForValue('html', (v) => !v.includes('<th') && count(v, /<td /g) === 2, 'no header');
    await tableOption('html', 'Header row');
    await waitForValue('html', (v) => count(v, /<th /g) === 1, 'header back');
    await tableOption('html', 'Delete table');
    const value = await waitForValue('html', (v) => !v.includes('<table'), 'table deleted');
    assert.equal(value, '<p>Before</p>');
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
    await tableMenu('rtl').getByRole('button', { name: 'Add column left' }).click();
    const value = await waitForValue('rtl', (v) => count(v, /<th /g) === 3, 'rtl column');
    assert.match(value, /<table dir="rtl" style="border-collapse: collapse;">/);
    assert.match(
      value,
      /<th dir="rtl" style="[^"]*text-align: right;">المنتج<\/th><th [^>]*><br><\/th><th [^>]*>السعر/
    );
  });
});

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

const placeCaretAtEnd = async (id) => {
  await content(id).click();
  await page.keyboard.press('Control+End');
};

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
    await page.keyboard.press('Control+B');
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
    await page.keyboard.press('Control+A');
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
    await page.keyboard.press('Control+A');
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
    await page.keyboard.press('Control+Shift+ArrowLeft');
    await section('html').getByRole('button', { name: 'Link', exact: true }).click();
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
    assert.match(value, /alt="logo\.png"/);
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

  it('drops base64 images that arrive in pasted or stored HTML', async () => {
    await reset('html', '<p>Inline <img src="data:image/png;base64,AAAA"> image</p>');
    await placeCaretAtEnd('html');
    await page.keyboard.type('!');
    const value = await waitForValue('html', (v) => v.includes('!'), 'base64');
    assert.doesNotMatch(value, /data:image/);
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
  it('hides the toolbar items Markdown cannot store', async () => {
    const toolbar = section('markdown').getByRole('toolbar');
    assert.equal(await toolbar.getByRole('button', { name: 'Bold' }).count(), 1);
    for (const name of ['Text color', 'Background color', 'Underline', 'Alignment', 'Right-to-left text']) {
      assert.equal(await toolbar.getByRole('button', { name }).count(), 0, name);
    }
  });

  it('reads Markdown and writes it back with merge fields intact', async () => {
    assert.equal(await content('markdown').locator('strong').textContent(), 'ready');
    await placeCaretAtEnd('markdown');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Control+B');
    await page.keyboard.type('Thanks');
    await page.keyboard.press('Control+B');
    await insertField('markdown', 'First Name');
    const value = await waitForValue('markdown', (v) => v.includes('Thanks** {{'), 'markdown');
    assert.match(
      value,
      /^Dear \{\{First Name\}\},\n\nYour order is \*\*ready\*\*\.\n\n\*\*Thanks\*\* \{\{First Name\}\}\s*$/
    );
  });

  it('turns lists, headings and links into Markdown', async () => {
    await reset('markdown', '## Agenda\n\n- One\n- Two\n\n[Site](https://example.com)');
    await placeCaretAtEnd('markdown');
    await page.keyboard.type(' now');
    const value = await waitForValue('markdown', (v) => v.includes('now'), 'markdown blocks');
    assert.match(value, /^## Agenda\n\n- One\n- Two\n\n\[Site\]\(https:\/\/example\.com\) now\s*$/);
  });

  it('inserts an uploaded image as Markdown', async () => {
    await reset('markdown', 'Logo:');
    await placeCaretAtEnd('markdown');
    await section('markdown')
      .locator('input[type=file]')
      .setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG });
    const value = await waitForValue('markdown', (v) => v.includes('!['), 'markdown image');
    assert.match(value, /!\[logo\.png\]\(http:\/\/127\.0\.0\.1:\d+\/sample\.png\?name=logo\.png\)/);
  });
});

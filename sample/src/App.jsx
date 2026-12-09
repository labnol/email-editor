import { EmailEditor } from '@labnol/email-editor';
import { useState } from 'react';
import { toast, Toaster } from 'react-hot-toast';

import { formatHtml } from './formatHtml.js';

const FIELDS = ['First Name', 'Last Name', 'Email', 'Company'];

const INITIAL_HTML = [
  '<div>Dear {{First Name}},</div>',
  '<div><br></div>',
  '<div>Your order from <strong>{{Company}}</strong> is ready.</div>',
  '<div><br></div>',
  '<div>Thanks,</div>',
  '<div>The Team</div>',
].join('');

const MODE = { EDITOR: 'editor', HTML: 'html' };

export const App = () => {
  const [html, setHtml] = useState(INITIAL_HTML);
  const [mode, setMode] = useState(MODE.EDITOR);

  const onClickEditor = () => setMode(MODE.EDITOR);
  const onClickHtml = () => setMode(MODE.HTML);
  const onChangeSource = (e) => setHtml(e.target.value);
  const onError = (message) => toast.error(message);

  return (
    <main>
      <Toaster position='bottom-center' />
      <header>
        <h1>Email editor</h1>
        <div className='tabs' role='group' aria-label='View'>
          <button type='button' aria-pressed={mode === MODE.EDITOR} onClick={onClickEditor}>
            Editor
          </button>
          <button type='button' aria-pressed={mode === MODE.HTML} onClick={onClickHtml}>
            HTML
          </button>
        </div>
      </header>

      {/* The editor sends its last change when it unmounts, so switching to HTML never loses typing */}
      {mode === MODE.EDITOR && (
        <>
          <div className='frame'>
            <EmailEditor
              value={html}
              onChange={setHtml}
              onError={onError}
              fields={FIELDS}
              placeholder='Write your email. Use {{First Name}} and other fields to personalize it.'
            />
          </div>
          <section className='panel'>
            <h2>Raw HTML</h2>
            <p>
              What onChange sends, 300 ms after you stop typing. This is what you store on your server when you save.
            </p>
            {/* Formatted only for reading: the saved HTML has no line breaks or indents */}
            <pre>{formatHtml(html)}</pre>
          </section>
        </>
      )}

      {mode === MODE.HTML && (
        <textarea
          className='frame source'
          aria-label='HTML source'
          spellCheck={false}
          value={html}
          onChange={onChangeSource}
        />
      )}
    </main>
  );
};

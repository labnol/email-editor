import '@labnol/email-editor/style.css';

import { EmailEditor } from '@labnol/email-editor';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';

const MARKERS = ['First Name', 'Email', 'Company'];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Stands in for a real upload: waits, then returns the URL of a sample image served by this page
const uploadImage = async (file) => {
  await sleep(150);
  if (file.name.startsWith('fail')) throw new Error('The server said no');
  return `${window.location.origin}/sample.png?name=${encodeURIComponent(file.name)}`;
};

const Markers = ({ insertMarker }) => (
  <div style={{ display: 'flex', gap: 4 }}>
    {MARKERS.map((name) => (
      <button
        key={name}
        type='button'
        data-marker={name}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => insertMarker(name)}
      >
        {name}
      </button>
    ))}
  </div>
);

const Demo = ({ id, format, initial }) => {
  const [value, setValue] = useState(initial);
  const [errors, setErrors] = useState([]);
  const [source, setSource] = useState(initial);

  return (
    <section data-testid={id} style={{ marginBottom: 32 }}>
      <h2 style={{ font: '600 16px system-ui' }}>{format === 'markdown' ? 'Markdown' : 'HTML'}</h2>
      <EmailEditor
        format={format}
        value={value}
        onChange={(next) => {
          setValue(next);
          setSource(next);
        }}
        debounce={100}
        onUploadImage={uploadImage}
        onError={(message) => setErrors((list) => [...list, message])}
        renderMarkers={({ insertMarker }) => <Markers insertMarker={insertMarker} />}
        placeholder='Write your email. Use {{First Name}} and other fields to personalize it.'
      />
      <p style={{ font: '12px system-ui', color: '#6b7280' }}>Source: edit and press Load to send a new value in</p>
      <textarea
        data-testid='source'
        rows={6}
        style={{ width: '100%', fontFamily: 'monospace' }}
        value={source}
        onChange={(e) => setSource(e.target.value)}
      />
      <button type='button' data-testid='load' onClick={() => setValue(source)}>
        Load
      </button>
      <pre data-testid='value' style={{ whiteSpace: 'pre-wrap', background: '#f3f4f6', padding: 8 }}>
        {value}
      </pre>
      <ul data-testid='errors'>
        {errors.map((message, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <li key={i}>{message}</li>
        ))}
      </ul>
    </section>
  );
};

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <main style={{ maxWidth: 760, margin: '24px auto', fontFamily: 'system-ui' }}>
      <Demo
        id='html'
        format='html'
        initial='<p>Dear <<First Name>>,</p><p>Your order from <strong>{{Company}}</strong> is ready.</p>'
      />
      <Demo id='markdown' format='markdown' initial={'Dear {{First Name}},\n\nYour order is **ready**.'} />
    </main>
  </StrictMode>
);

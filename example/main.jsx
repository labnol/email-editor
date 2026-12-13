import '@labnol/email-editor/style.css';

import { EmailEditor } from '@labnol/email-editor';
import { lazy, StrictMode, Suspense, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';

import { SAMPLE_EMAIL } from './sampleEmail.js';

const FIELDS = [
  'First Name',
  'Last Name',
  'Email',
  'Company',
  'Job Title',
  'Phone',
  'City',
  'Country',
  'Order Number',
  'Invoice Amount',
  'What is your first name?',
  'Which of our products are you most interested in, and what would you like to use it for?',
];

// The first editor lists its fields under headings
const GROUPED_FIELDS = [
  ...FIELDS.slice(0, 8).map((label) => ({ label, group: 'Contact' })),
  ...FIELDS.slice(8, 10).map((label) => ({ label, group: 'Order' })),
  ...FIELDS.slice(10).map((label) => ({ label, group: 'Questions' })),
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Stands in for a real upload: waits, then returns the URL of a sample image served by this page
const uploadImage = async (file) => {
  await sleep(file.name.startsWith('slow') ? 1500 : 150);
  if (file.name.startsWith('fail')) throw new Error('The server said no');
  const url = `${window.location.origin}/sample.png?name=${encodeURIComponent(file.name)}`;
  // A server that resizes can report the stored size, which the editor writes as width and height
  if (file.name.startsWith('wide')) return { url, width: 1200, height: 400 };
  return url;
};

const Demo = ({ id, dir, title, fields = FIELDS, initial, upload = uploadImage, minHeight, maxHeight }) => {
  const [value, setValue] = useState(initial);
  const [errors, setErrors] = useState([]);
  const [source, setSource] = useState(initial);
  const [unknown, setUnknown] = useState([]);
  const editorRef = useRef(null);

  return (
    <section data-testid={id} style={{ marginBottom: 32 }}>
      <h2 style={{ font: '600 16px system-ui' }}>{title}</h2>
      <EmailEditor
        ref={editorRef}
        dir={dir}
        value={value}
        onChange={(next) => {
          setValue(next);
          setSource(next);
          setUnknown(editorRef.current.getUnknownFields());
        }}
        onUploadImage={upload ?? undefined}
        onError={(message) => setErrors((list) => [...list, message])}
        fields={fields}
        minHeight={minHeight}
        maxHeight={maxHeight}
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
      <p data-testid='unknown' style={{ font: '12px system-ui', color: '#6b7280' }}>
        Unknown fields: {unknown.join(', ') || 'none'}
      </p>
      <ul data-testid='errors'>
        {errors.map((message, i) => (
          // eslint-disable-next-line @eslint-react/no-array-index-key
          <li key={i}>{message}</li>
        ))}
      </ul>
    </section>
  );
};

// Apps load pages with React.lazy. Under Suspense, React can run the editor's effect cleanups and run them again,
// and Tiptap destroys the editor in between.
const LazyDemo = lazy(() => sleep(50).then(() => ({ default: Demo })));

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <main style={{ maxWidth: 760, margin: '24px auto', fontFamily: 'system-ui' }}>
      <Demo id='sample' title='Sample email' fields={GROUPED_FIELDS} initial={SAMPLE_EMAIL} />
      <Demo
        id='html'
        title='HTML'
        initial='<p>Dear <<First Name>>,</p><p>Your order from <strong>{{Company}}</strong> is ready.</p>'
      />
      <Demo
        id='rtl'
        title='Right to left (Arabic)'
        dir='rtl'
        fields={['الاسم', 'البريد الإلكتروني', 'الشركة', 'First Name']}
        initial='<p>عزيزي {{الاسم}}،</p><p>طلبك من <strong>{{الشركة}}</strong> جاهز للشحن.</p>'
      />
      <Demo
        id='plain'
        title='Without image uploads, and shorter'
        upload={null}
        initial='<p>No images here.</p>'
        minHeight={120}
        maxHeight='12rem'
      />
      <Suspense fallback={<p>Loading…</p>}>
        <LazyDemo id='lazy' title='Loaded with React.lazy' initial='<p>Hello {{First Name}}</p>' />
      </Suspense>
    </main>
  </StrictMode>
);

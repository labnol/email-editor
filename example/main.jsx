import '@labnol/email-editor/style.css';

import { EmailEditor } from '@labnol/email-editor';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';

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

const Demo = ({ id, format, dir, title, fields = FIELDS, initial, upload = uploadImage }) => {
  const [value, setValue] = useState(initial);
  const [errors, setErrors] = useState([]);
  const [source, setSource] = useState(initial);

  return (
    <section data-testid={id} style={{ marginBottom: 32 }}>
      <h2 style={{ font: '600 16px system-ui' }}>{title}</h2>
      {/* The app frames the editor: the package draws no outer border or focus ring */}
      <div className='demo-frame'>
        <EmailEditor
          format={format}
          dir={dir}
          value={value}
          onChange={(next) => {
            setValue(next);
            setSource(next);
          }}
          onUploadImage={upload ?? undefined}
          onError={(message) => setErrors((list) => [...list, message])}
          fields={fields}
          placeholder='Write your email. Use {{First Name}} and other fields to personalize it.'
        />
      </div>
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
        title='HTML'
        format='html'
        initial='<p>Dear <<First Name>>,</p><p>Your order from <strong>{{Company}}</strong> is ready.</p>'
      />
      <Demo
        id='markdown'
        title='Markdown'
        format='markdown'
        initial={'Dear {{First Name}},\n\nYour order is **ready**.'}
      />
      <Demo
        id='rtl'
        title='Right to left (Arabic)'
        format='html'
        dir='rtl'
        fields={['الاسم', 'البريد الإلكتروني', 'الشركة', 'First Name']}
        initial='<p>عزيزي {{الاسم}}،</p><p>طلبك من <strong>{{الشركة}}</strong> جاهز للشحن.</p>'
      />
      <Demo id='plain' title='Without image uploads' format='html' upload={null} initial='<p>No images here.</p>' />
    </main>
  </StrictMode>
);

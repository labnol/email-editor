# Right-to-left languages

Each paragraph and heading takes its direction from its first letter, so an Arabic, Hebrew, Persian or Urdu paragraph runs right to left and an English one left to right, in the same email. Merge fields are skipped when deciding, so `{{First Name}} عزيزي` is right to left. Lists and quotes follow their first paragraph, so bullets and the quote bar sit on the correct side. In a right-to-left paragraph, right is the default alignment.

The HTML says so explicitly, because email clients handle `dir="rtl"` more reliably than `dir="auto"`:

```html
<p>Hello {{First Name}},</p>
<p dir="rtl">مرحبا بكم في متجرنا</p>
<ul dir="rtl">
  <li dir="rtl">إرجاع مجاني</li>
</ul>
```

A left-to-right editor writes no `dir` on left-to-right paragraphs. A right-to-left editor (`dir='rtl'`) writes `dir` on every block, since the email has no wrapper to inherit it from.

To override a paragraph, open the alignment menu and pick **Left-to-right** or **Right-to-left**; the choice sticks as the text changes. **Auto** goes back to following the text. Stored HTML whose `dir` disagrees with its text is treated as a choice and kept.

A stored email gets its `dir` attributes the first time it is edited and saved.

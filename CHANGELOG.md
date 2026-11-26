# Changelog

## 1.2.0

### Merge fields are formatted as a whole

Before, applying formatting to only part of a merge field caused problems in merged emails:

- **Formatting inside a field was lost.** Bolding only "First" in `{{First Name}}` filled in the name without bold.
- **Formatting across a field's edge broke the email.** Colouring `{{Fir` produced `<span style="color:red">{{Fir</span>st Name}}`. When the field was merged, the closing tag went with it, and the rest of the email turned red.
- **Links that started inside a field disappeared**, leaving a stray `</a>`.

Now bold, italic, underline, strikethrough, text colour, highlight and links always cover the whole field:

| You do                          | HTML                                          |
| ------------------------------- | --------------------------------------------- |
| Bold "First"                    | `<strong>{{First Name}}</strong>`             |
| Colour `{{Fir`                  | `<span style="color:…">{{First Name}}</span>` |
| Link "Name}}, hi"               | `<a href="…">{{First Name}}, hi</a>`          |
| Un-bold "First" in a bold field | `{{First Name}}`                              |

- One undo reverses the whole change.
- Content saved with partial formatting is tidied the next time it is edited.
- Works for both `{{field}}` and `<<field>>` markers.

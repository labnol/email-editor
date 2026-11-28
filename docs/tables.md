# Tables

**More** (⋯) > **Table** inserts a table of three columns and three rows, the first a header row. Tab moves to the next cell, and Tab in the last cell adds a row. While the cursor is in a table, a small menu floats above it: add a row above or below, add a column left or right, and under ⋯, turn the header row on or off, delete the row or column, or delete the table. A table can't go inside another.

Email clients ignore stylesheets, so every cell carries its own style, and the editor shows the same:

```html
<table style="border-collapse: collapse;">
  <tbody>
    <tr>
      <th
        style="border: 1px solid #d4d4d4; padding: 6px 10px; vertical-align: top; background-color: #f5f5f5; font-weight: bold; text-align: left;"
      >
        Item
      </th>
      <th style="…">Price</th>
    </tr>
    <tr>
      <td style="border: 1px solid #d4d4d4; padding: 6px 10px; vertical-align: top;">{{Product}}</td>
      <td style="…">{{Price}}</td>
    </tr>
  </tbody>
</table>
```

- The table is as wide as its text, with no fixed column widths, so it fits a phone. Columns can't be dragged wider.
- A cell's text has no `<p>` around it, as in list items, and an empty cell is `<br>` so it keeps its height.
- Merge fields work in cells like anywhere else.
- A table pasted from Google Sheets, Excel or a web page is kept, in these styles; its cell backgrounds, widths and classes are dropped.
- In a right-to-left table, the first column is on the right and header cells align right. "Add column left" adds it on the left as you see it.

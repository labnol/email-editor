# Tables

The **Table** button, next to **Link** and **Image**, inserts a table of three columns and three rows, the first a header row. Tab moves to the next cell, and Tab in the last cell adds a row. A table can't go inside another.

Point at a cell, or put the cursor in it, and its row and column each get a grip on the table's edge. The row grip adds a row above or below, or deletes the row; on the first row it also turns the header row on or off. The column grip adds a column left or right, or deletes the column. Either can make the table full width, or delete it. The **+** bars under and beside the table add a row or a column at the end.

Email clients ignore stylesheets, so every cell carries its own style, and the editor shows the same:

```html
<table style="border-collapse: collapse;">
  <tbody>
    <tr>
      <th
        style="border: 1px solid #d4d4d4; padding: 10px 14px; vertical-align: top; background-color: #f5f5f5; font-weight: bold; text-align: left;"
      >
        Item
      </th>
      <th style="…">Price</th>
    </tr>
    <tr>
      <td style="border: 1px solid #d4d4d4; padding: 10px 14px; vertical-align: top;">{{Product}}</td>
      <td style="…">{{Price}}</td>
    </tr>
  </tbody>
</table>
```

- The table is as wide as its text, with no fixed column widths, so it fits a phone. Columns can't be dragged wider. **Full width**, in either grip's menu, stretches the table across the email instead: `width: 100%` on the `<table>`, which still fits a phone.
- A cell's text has no `<div>` around it, as in list items, and an empty cell is `<br>` so it keeps its height.
- Merge fields work in cells like anywhere else.
- A table pasted from Google Sheets, Excel or a web page is kept, in these styles; its cell backgrounds, column widths and classes are dropped. A table that is `width: 100%` stays full width.
- In a right-to-left table, the first column is on the right and header cells align right. "Add column left" adds it on the left as you see it.

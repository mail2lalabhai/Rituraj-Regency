# Manager page setup (one time)

## 1. Google Cloud (same project as your API key)
1. APIs & Services → Library: make sure **Google Sheets API** and **Google Drive API** are both Enabled.
2. APIs & Services → OAuth consent screen: User type **External**, app name "Rituraj Regency Manager", your email as support/contact. Publishing status **Testing**.
3. Scopes: add `.../auth/spreadsheets`, `.../auth/drive.file`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
4. Test users: add the Gmail address of each manager (5-6) and yourself.
5. Credentials → Create credentials → **OAuth client ID** → Web application.
   Authorized JavaScript origins: `https://mail2lalabhai.github.io` (no path, no trailing slash). Copy the Client ID.

## 2. Main maintenance sheet
1. Share → add each manager's Gmail as **Editor**.
2. Add a tab named exactly **Payments** with these headers in row 1 (A to M):
   Receipt no | Time | Manager email | Manager name | Flat | Year | Month | Previous received | New received | Mode | Date paid | Note | Cell
   The manager page checks this tab before saving. Once a positive payment is recorded for a flat and month, further saves for that flat/month are blocked for every manager and the manager name is shown.
3. Add a tab named exactly **Expense Log** with these headers in row 1 (A to L):
   Submission ID | Recorded At (IST) | Expense Date | Year | Month | Paid By | Manager Email | Paid to/for | Mode | Amount | Comments | Annual Cell
   The Manager page appends an audit entry here, including the selected payment mode, and writes the matching expense into the appropriate month block of `Expences_<year>`. The resident Expenses page reads the annual tabs; the annual cell reference in column L prevents the audit row from being counted twice. Keep this tab unprotected so managers can append entries. Managers can also edit it directly in Google Sheets. If you already have the Expense Log tab, insert the Mode column immediately after Paid to/for and keep Annual Cell last.
4. Add a tab named exactly **Portal Settings** with `Setting` and `Value` in A1:B1, `Show Monthly Balance` in A2, and `FALSE` in B2. Protect the tab owner-only except for B2, which managers need to control the Monthly Balance tab visibility from the Manager page. The setting controls display only; it does not make the underlying shared-sheet data private. The toggle is off by default.
5. Protect the ledger (this is what keeps managers out of everything else):
   open `manager.html#setup` on your site. It lists, for each year tab from 2026, the Received and Comments ranges.
   For each year tab: Data → Protect sheets and ranges → Add a sheet → pick the tab → Set permissions →
   Restrict who can edit: Only you → tick **Except certain cells** → add the listed ranges.
   For each `Expences_<year>` tab from 2025 onward, protect the sheet owner-only and add **B2:BI1000** as the exception. The portal searches from the first data row below each month header and writes to the first blank row, leaving populated rows untouched. Managers can also manually edit any cells in the exception range. When adding a future `Expences_YYYY` tab, use the same month-block layout and protection.
   Protect every other tab (older years, alternate/historical expense tabs, Access, Main_*) with Only you.
   Leave **Payments** and **Expense Log** unprotected; in **Portal Settings**, allow managers to edit only B2.
   When you add a new year tab, repeat this for it (duplicating last year's tab usually keeps the protection).

### Vacancy tracker tabs

The Manager page's **Vacancy status** screen reads and writes `Vacancy_YYYY` tabs in the same maintenance workbook configured by `SHEET_ID` in `common.js`. It expects a header row containing **Flat No.** and **Jan** through **Dec**; each flat has one row, with its monthly checkbox values starting in column C. The supplied 2026/2027 trackers match this layout.

Share the maintenance workbook with each manager's Google account as **Editor**. To keep the flat list and tracker structure protected, protect each `Vacancy_YYYY` sheet as owner-only except for **C2:N200** (extend the row limit if the tracker grows). The manager screen writes only the selected flat/month checkbox as TRUE or FALSE. TRUE means vacant and applies the fixed charge through the workbook's existing formulas; the portal does not edit the charge or formula cells.

## 3. Private contacts sheet
Create a NEW Google Sheet called "RR Contacts" (not the main one). Tab name **Contacts**, row 1 headers:
Flat | Owner name | Owner mobile | Tenant name | Tenant mobile
One row per flat; mobiles as 10 digits (or +91...). Leave tenant blank if none.
Share it with the managers as Viewer (not "anyone with the link"). Copy its ID from the URL.

## 4. Put the two values into manager.html
```
const OAUTH_CLIENT_ID   = '...your client id...';
const CONTACTS_SHEET_ID = '...contacts sheet id...';
```

## 5. Deploy and use
Deploy the updated portal files: `index.html`, `expenses.html`, `manager.html`, `common.js`, and `share-pdf.js` (keep the existing font assets in the site).
The portal navigation includes a Manager link, but manager functions still require Google sign-in with an account that has access to the maintenance sheet.
After signing in, use **Record expense** to enter Name - Paid by, date, payment mode, payee/purpose, amount, and comments. Each save adds an audit row to **Expense Log** and a data row to the matching month in `Expences_<year>`; the resident page displays the annual-tab entry after reload. Use **Past receipts** to find timestamped payment rows and share their receipts. Only rows with a positive payment amount are offered; the historical pending balance is omitted because it is not stored in the Payments tab.
Use **Monthly Report** to view each flat’s owner, last-month balance carried forward, current-month billed and received amounts, and total due. Flats listed in `EXCLUDED_FLATS` in `common.js` are omitted from the all-flats monthly report and its shared PDF; individual flat reports remain accessible. A small **VACANT -** label before the current-month billed amount indicates that the matching `Vacancy_<year>` tracker row is TRUE; the sheet remains responsible for calculating any vacancy charge. Print or share actions refresh the maintenance and owner data first. The print and shared PDF use A4 portrait and can span pages to keep the flat-wise table readable, with amounts right-aligned in their columns. Rows with total due above ₹5,000 are highlighted in both print output and the shared PDF. The report includes its heading and generated date and time in IST. On a phone, choose WhatsApp from the share sheet; if file sharing is unavailable, the PDF is saved and can be attached to a WhatsApp message.
On the Manager home page, use **Monthly Balance visibility** to show or hide a read-only Monthly Balance tab on the resident Expenses page. The monthly cash-in-hand amount is read directly from each maintenance sheet's row labeled **Cash in Hand**. Received totals and recorded expenses are shown for context only and are not used to calculate that value. A negative amount is shown as an advance due to members.
Use **Vacancy status** to select a year, flat, and month, check **Vacant for this month** when appropriate, and save. Confirm that the matching cell in `Vacancy_YYYY` is TRUE/FALSE and that the workbook's charge formula recalculates.
Open the manager page in Chrome or Safari (not inside WhatsApp).

## First test
Sign in -> pick a flat -> enter a small amount -> Save. Check: the selected maintenance Received cell changed, a line was added to
Comments, a row appeared in Payments, and the flat's pending amount dropped.

Then select **Record expense** -> enter Name - Paid by, date, payment mode, payee/purpose, amount, and comments -> Save. Check that the **Expense Log** audit row includes the selected Mode and annual cell reference, the matching `Expences_<year>` month block contains all five values, and the resident Expenses page displays the entry only once.

On the Manager home page, enable **Monthly Balance visibility** and reload the resident Expenses page. Confirm the Monthly Balance tab shows each month’s Cash in Hand value from the maintenance sheet, with received totals and recorded expenses for context. Disable the toggle and confirm the tab is hidden again.

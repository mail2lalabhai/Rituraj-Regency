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
3. Add a tab named exactly **Expense Log** with these headers in row 1 (A to J):
   Submission ID | Recorded At (IST) | Expense Date | Year | Month | Paid By | Manager Email | Paid to/for | Amount | Comments
   The Manager page appends each entry here. The resident Expenses page reads this tab and groups entries by the expense date. Keep the tab unprotected so managers can append rows. This is append-only through the portal, but not tamper-proof: any sheet editor can change or delete rows directly in Google Sheets. The main workbook is public to viewers, so expense entries are public too.
4. Protect the ledger (this is what keeps managers out of everything else):
   open `manager.html#setup` on your site. It lists, for each year tab from 2026, the Received and Comments ranges.
   For each year tab: Data → Protect sheets and ranges → Add a sheet → pick the tab → Set permissions →
   Restrict who can edit: Only you → tick **Except certain cells** → add the listed ranges.
   Protect every other tab (older years, historical expenses, Access, Main_*) with Only you.
   Leave **Payments** and **Expense Log** unprotected.
   When you add a new year tab, repeat this for it (duplicating last year's tab usually keeps the protection).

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
After signing in, use **Record expense** to append an expense or credit; it appears on the resident Expenses page after reload. Use **Past receipts** to find timestamped payment rows and share their receipts. Only rows with a positive payment amount are offered; the historical pending balance is omitted because it is not stored in the Payments tab.
Open the manager page in Chrome or Safari (not inside WhatsApp).

## First test
Sign in -> pick a flat -> enter a small amount -> Save. Check: Received cell changed, a line was added to
Comments, a row appeared in Payments, and the flat's pending amount dropped.

Then select **Record expense** -> enter a payee/purpose, amount, and date -> Save. Check that one row is appended to **Expense Log** and appears under the matching month on the resident Expenses page.

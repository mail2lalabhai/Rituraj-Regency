# Google Apps Script Proxy Setup

This directory contains a Google Apps Script proxy to protect your Google Sheets API key.

## Why a Proxy?

Storing a Google Sheets API key directly in client-side JavaScript (like `common.js`) is a security risk because:
- Anyone can view the source code and extract the API key
- The key can be used by anyone to access your sheets
- Google may revoke the key if abused

The proxy adds a server-side layer that keeps the API key hidden.

## Files

- `Code.gs` - The Google Apps Script code

## Setup Instructions

### Step 1: Create the Google Apps Script Project

1. Go to https://script.google.com/
2. Click "New project"
3. Delete any boilerplate code in the editor
4. Copy and paste the contents of `Code.gs` into the editor
5. Save the project (Ctrl+S or File → Save)

### Step 2: Configure Script Properties

1. Click "File" → "Project properties"
2. Click "Script properties" tab
3. Add a new property:
   - **Property name**: `API_KEY`
   - **Value**: Your Google Sheets API key from `common.js`
4. Click "Save"

### Step 3: Deploy as Web App

1. Click "Deploy" → "New deployment"
2. Select "Web app"
3. Configure:
   - **Execute as**: `Me` (your account)
   - **Who has access**: `Anyone` (to allow GitHub Pages access)
4. Click "Deploy"
5. If prompted, authorize the script
6. Copy the "Web app URL" from the deployment

**Note:** GitHub Pages is a static host. The proxy works by keeping the API key server-side in your Apps Script project, not by requiring a database or backend on GitHub Pages.

### Step 4: Update Frontend Configuration

1. Edit `common.js`
2. Set `USE_PROXY` to `true`
3. Update `PROXY_URL` with your deployed web app URL
4. The `API_KEY` will work automatically from Script Properties

```javascript
const SHEET_ID = '...';
const REQUIRE_PIN = true;
const EXCLUDED_FLATS = ['211', '503'];
const isExcludedFlat = flat => EXCLUDED_FLATS.includes(String(flat));
const MAX_COLS = 'CZ', MAX_ROWS = 200;

/* SECURITY NOTE: The API key below is exposed in client-side code.
 * For production, set up the Google Apps Script proxy:
 * 1. Copy google-apps-script-proxy/Code.gs to script.google.com
 * 2. Configure API key in Script Properties
 * 3. Deploy as Web App with "Anyone" access
 * 4. Update USE_PROXY below to true and set PROXY_URL/PROXY_TOKEN
 */
const API_KEY = 'AIzaSyDoz4N54mx1SU7m0TZHsbxlzF5YkgNhA9c';
const USE_PROXY = true;  // Set to true after deploying the proxy
const PROXY_URL = 'https://script.google.com/macros/s/YOUR_PROXY_DEPLOYMENT_ID/exec';
const PROXY_TOKEN = 'rr-maint-proxy-2024-secure';
```

### Step 5: Test

1. Visit your GitHub Pages site
2. Check browser console for any errors
3. Verify data loads correctly

## How It Works

1. Client requests: `proxy.com/path?query=value`
2. Proxy validates the token
3. Proxy adds API key server-side and forwards to Google Sheets API
4. Proxy returns response to client

## Security Notes

- **Never share the PROXY_TOKEN** - it's used to prevent unauthorized access to your proxy
- **Keep the API key in Script Properties** - not in the code
- **Monitor Google Cloud Console** for unusual API usage
- **Regenerate API key** if you suspect it's been compromised

## Troubleshooting

### 403 Forbidden errors

- Check that Script Properties has `API_KEY` set correctly
- Verify the Web App is deployed and accessible
- Ensure the spreadsheet is shared as "Anyone with the link – Viewer"

### CORS errors

- The web app should handle CORS automatically
- Make sure "Who has access" is set to "Anyone"

### Token validation fails

- Ensure `proxyToken` parameter matches `PROXY_TOKEN` in Code.gs
- Check for typos in the URL or token

### API Key still exposed

The `API_KEY` constant in `common.js` is still present but only used when `USE_PROXY=false`. After deploying the proxy:
1. Set `USE_PROXY=true` in `common.js`
2. You can optionally remove the `API_KEY` constant since it won't be used

## Regenerating API Key

If your API key is compromised:

1. Go to https://console.cloud.google.com/apis/credentials
2. Find your Google Sheets API key
3. Click "Delete"
4. Create a new key
5. Update Script Properties in your Apps Script project

## Note on Free Google Accounts

Yes, this proxy works with free Google accounts. You don't need a paid Google Workspace or Google Cloud billing account. The proxy uses:
- Google Apps Script (free)
- Google Sheets API (free for reasonable usage)
- UrlFetchApp service (included in Apps Script)
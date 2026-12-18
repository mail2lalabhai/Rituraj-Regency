# GitHub Pages Deployment Setup

This document explains how to set up secure API key storage for your GitHub Pages site.

## Setting Up Repository Secrets

The API key is now stored in GitHub Repository Secrets instead of being exposed in client-side code.

### Step 1: Add your Google Sheets API Key

1. Go to your GitHub repository
2. Click **Settings** → **Secrets and variables** → **Actions** → **New repository secret**
3. Add a new secret:
   - **Name:** `RR_MAIN_SHEETS_API_KEY`
   - **Value:** Your Google Sheets API key
4. Click **Add secret**

### Step 2: Update common.js

The workflow will automatically inject the API key during deployment. Your `common.js` should have:

```javascript
const API_KEY = 'YOUR_API_KEY_HERE';
```

This will be replaced during the build process with the actual key from secrets. You do NOT need to put your actual API key in the file - the workflow will inject it during deployment.

### Step 3: Push to main branch

```bash
git add .
git commit -m "Switch to GitHub Actions secrets for API key security"
git push origin main
```

## How It Works

1. When you push to `main`, GitHub Actions triggers
2. The workflow reads `RR_MAIN_SHEETS_API_KEY` from secrets
3. It injects the key into `common.js` during build
4. The site is deployed to GitHub Pages with the key embedded in the built files

## Security Notes

- The API key is **never exposed** in your source code
- The key is **only available** during the build process
- Anyone with repo access can see the key, so only give access to trusted collaborators

## Verification

After deployment:
1. Visit your GitHub Pages site
2. Open browser DevTools **Network** tab
3. Make a request on the page
4. You should see direct requests to `sheets.googleapis.com` (no proxy)

## Troubleshooting

### "Could not load data" errors
- Verify `RR_MAIN_SHEETS_API_KEY` is set correctly in repository secrets
- Check that your spreadsheet is shared as "Anyone with the link – Viewer"
- Ensure the API key has Sheets API enabled

### Build fails
- Check Actions tab for workflow logs
- Verify the API key has no extra whitespace

## Reverting to Direct API Key

If you prefer to keep the key in code (less secure but simpler):
1. Remove the workflow file: `.github/workflows/deploy.yml`
2. The API key will remain visible in `common.js`
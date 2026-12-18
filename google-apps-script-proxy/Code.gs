/**
 * Google Apps Script Proxy for Google Sheets API
 *
 * This script acts as a secure proxy for Google Sheets API requests.
 * The API key is stored server-side in Script Properties, not exposed client-side.
 *
 * Deploy Steps:
 * 1. Go to https://script.google.com/
 * 2. Create a new project
 * 3. Paste this entire file content
 * 4. Save the project
 * 5. Click "Deploy" -> "New deployment"
 * 6. Select "Web app"
 * 7. Set "Execute as" to "Me"
 * 8. Set "Who has access" to "Anyone"
 * 9. Click "Deploy"
 * 10. Copy the "Web app URL" for use in the frontend
 *
 * To update the API key:
 * 1. In the script editor, click "File" -> "Project properties"
 * 2. In "Script properties", add a property named "API_KEY" with your Google Sheets API key
 * 3. Save and redeploy
 */

// Script Properties - configure via File > Project Properties > Script Properties
// Add: API_KEY = your_google_sheets_api_key
const API_KEY = PropertiesService.getScriptProperties().getProperty('API_KEY');
const PROXY_TOKEN = 'rr-maint-proxy-2024-secure';

// The spreadsheet ID from common.js
const SHEET_ID = '1kxkmBtF8P0JKE-ctl1lATdnSwieqT5xsckPjWfXKfW0';

/**
 * Main entry point for all proxied requests
 * GET /?path=<sheet_api_path>&token=<proxy_token>
 */
function doGet(e) {
  try {
    // Validate token
    const token = e.parameter.token || '';
    if (token !== PROXY_TOKEN) {
      return createErrorResponse(403, 'Invalid or missing proxy token');
    }

    // Get the path to the Sheets API endpoint
    let path = e.parameter.path || '';
    if (!path) {
      return createErrorResponse(400, 'Missing path parameter');
    }

    // Remove leading slash if present
    path = path.replace(/^\/?/, '');

    // Build the Sheets API URL
    let sheetsUrl = 'https://sheets.googleapis.com/v4/spreadsheets/' + SHEET_ID + '/' + path;

    // Add API key as query parameter - key should be appended directly, already properly encoded in path
    const separator = path.includes('?') ? '&' : '?';
    sheetsUrl += separator + 'key=' + API_KEY;

    // Make the request with the API key
    const response = UrlFetchApp.fetch(sheetsUrl, {
      method: 'get',
      muteHttpExceptions: true
    });

    return ContentService
      .createTextOutput(response.getContentText())
      .setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return createErrorResponse(500, error.toString());
  }
}

/**
 * Handle POST requests for write operations
 */
function doPost(e) {
  try {
    // Validate token
    const token = e.parameter.token || '';
    if (token !== PROXY_TOKEN) {
      return createErrorJson(403, 'Invalid or missing proxy token');
    }

    // Get the path to the Sheets API endpoint
    let path = e.parameter.path || '';
    if (!path) {
      return createErrorJson(400, 'Missing path parameter');
    }

    // Remove leading slash if present
    path = path.replace(/^\/?/, '');

    // Build the Sheets API URL
    let sheetsUrl = 'https://sheets.googleapis.com/v4/spreadsheets/' + SHEET_ID + '/' + path;

    // Add API key as query parameter - key should be appended directly, already properly encoded in path
    const separator = path.includes('?') ? '&' : '?';
    sheetsUrl += separator + 'key=' + API_KEY;

    // For POST requests, get the body from the request
    const postData = e.postData ? e.postData.contents : null;

    // Make the request
    const options = {
      method: 'post',
      muteHttpExceptions: true,
      contentType: 'application/json'
    };
    if (postData) {
      options.payload = postData;
    }

    const response = UrlFetchApp.fetch(sheetsUrl, options);

    return ContentService
      .createTextOutput(response.getContentText())
      .setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return createErrorJson(500, error.toString());
  }
}

/**
 * Create a JSON error response (compatible with older Apps Script)
 */
function createErrorResponse(status, message) {
  const response = {
    error: {
      code: status,
      message: message
    }
  };
  return ContentService
    .createTextOutput(JSON.stringify(response))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Create a JSON error response (without explicit status code for compatibility)
 */
function createErrorJson(status, message) {
  const response = {
    error: {
      code: status,
      message: message
    }
  };
  return ContentService
    .createTextOutput(JSON.stringify(response))
    .setMimeType(ContentService.MimeType.JSON);
}
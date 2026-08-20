/**
 * EventPass — Google Apps Script Webhook Integration
 * 
 * Synchronizes Google Form submissions into Supabase Edge Function in real time.
 * 
 * Instructions:
 * 1. Open your Google Sheet linked to the Google Form.
 * 2. Click Extensions > Apps Script.
 * 3. Replace the editor code with this script.
 * 4. Configure SCRIPT_PROPERTIES (Project Settings > Script Properties):
 *    - SUPABASE_URL: e.g. https://your-project.supabase.co
 *    - WEBHOOK_SECRET: Shared secret matching GOOGLE_APPS_SCRIPT_SECRET in Supabase.
 *    - HOST_COLLEGE_NAME: (Optional) College name to auto-detect INTERNAL students (e.g. "Nexus College").
 * 5. Set up an installable trigger:
 *    - Triggers > Add Trigger
 *    - Function: onFormSubmitHandler
 *    - Event Source: From spreadsheet
 *    - Event Type: On form submit
 */

/**
 * Trigger handler executed automatically when a participant submits the Google Form.
 * @param {Object} e - Event object passed by Google Sheets onFormSubmit trigger.
 */
function onFormSubmitHandler(e) {
  try {
    const properties = PropertiesService.getScriptProperties();
    const supabaseUrl = properties.getProperty('SUPABASE_URL');
    const webhookSecret = properties.getProperty('WEBHOOK_SECRET');
    const hostCollege = (properties.getProperty('HOST_COLLEGE_NAME') || '').trim().toLowerCase();

    if (!supabaseUrl) {
      Logger.log('ERROR: SUPABASE_URL script property is not set.');
      return;
    }

    let rowData = {};

    if (e && e.namedValues) {
      // Form responses indexed by question title
      const values = e.namedValues;
      
      rowData = {
        name: getField(values, ['Full Name', 'Name', 'Participant Name']),
        email: getField(values, ['Email Address', 'Email', 'Participant Email']),
        phone: getField(values, ['Phone Number', 'Phone', 'Mobile', 'Contact']),
        college: getField(values, ['College Name', 'College', 'Institution', 'University']),
        year: getField(values, ['Year of Study', 'Year', 'Academic Year', 'Semester']),
        branch: getField(values, ['Branch / Department', 'Branch', 'Department', 'Course']),
        event_code: getField(values, ['Event Code', 'Event', 'Select Event']) || 'GEN',
        event_name: getField(values, ['Event Name', 'Event', 'Select Event']),
      };
    } else if (e && e.values) {
      // Fallback for array format
      rowData = {
        name: e.values[1] || '',
        email: e.values[2] || '',
        phone: e.values[3] || '',
        college: e.values[4] || '',
        year: e.values[5] || '',
        branch: e.values[6] || '',
        event_code: e.values[7] || 'GEN',
      };
    } else {
      Logger.log('WARNING: Invoked without event data. Running in test mode.');
      return;
    }

    // Determine participant type based on College
    let participantType = 'EXTERNAL';
    if (hostCollege && rowData.college.toLowerCase().includes(hostCollege)) {
      participantType = 'INTERNAL';
    }

    const payload = {
      name: rowData.name.trim(),
      email: rowData.email.trim(),
      phone: rowData.phone ? rowData.phone.trim() : null,
      college: rowData.college.trim(),
      year: rowData.year ? rowData.year.trim() : null,
      branch: rowData.branch ? rowData.branch.trim() : null,
      participant_type: participantType,
      event_code: rowData.event_code.trim().toUpperCase(),
      event_name: rowData.event_name ? rowData.event_name.trim() : undefined,
    };

    // Dispatch POST request to Supabase Edge Function
    const endpoint = `${supabaseUrl}/functions/v1/sync-registration`;
    const headers = {
      'Content-Type': 'application/json',
    };
    if (webhookSecret) {
      headers['x-webhook-secret'] = webhookSecret;
    }

    const options = {
      method: 'post',
      contentType: 'application/json',
      headers: headers,
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    };

    const response = UrlFetchApp.fetch(endpoint, options);
    const responseCode = response.getResponseCode();
    const responseBody = response.getContentText();

    Logger.log(`Sync status: ${responseCode} | Response: ${responseBody}`);

    if (responseCode >= 200 && responseCode < 300) {
      Logger.log(`SUCCESS: Synchronized registration for ${payload.email} -> ${payload.event_code}`);
    } else {
      Logger.log(`ERROR: Sync failed with code ${responseCode}: ${responseBody}`);
    }
  } catch (err) {
    Logger.log(`CRITICAL ERROR in onFormSubmitHandler: ${err.message}`);
  }
}

/**
 * Helper to retrieve field value matching various possible column headers.
 */
function getField(valuesObj, possibleHeaders) {
  for (let i = 0; i < possibleHeaders.length; i++) {
    const header = possibleHeaders[i];
    if (valuesObj[header] && valuesObj[header].length > 0) {
      return valuesObj[header][0];
    }
  }
  // Try case-insensitive lookup
  const keys = Object.keys(valuesObj);
  for (let i = 0; i < possibleHeaders.length; i++) {
    const target = possibleHeaders[i].toLowerCase();
    const foundKey = keys.find(k => k.toLowerCase() === target);
    if (foundKey && valuesObj[foundKey].length > 0) {
      return valuesObj[foundKey][0];
    }
  }
  return '';
}

/**
 * Test function to verify connection to Supabase Edge Function.
 */
function testSyncRegistration() {
  const mockEvent = {
    namedValues: {
      'Full Name': ['Test External Participant'],
      'Email Address': ['test.participant@example.com'],
      'Phone Number': ['+919876543210'],
      'College Name': ['State Engineering Institute'],
      'Year of Study': ['3rd Year'],
      'Branch / Department': ['Computer Science'],
      'Event Code': ['HACK'],
      'Event Name': ['Nexus Hackathon 2026'],
    }
  };
  onFormSubmitHandler(mockEvent);
}

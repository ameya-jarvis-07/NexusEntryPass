/**
 * EventPass — Google Apps Script Webhook Integration
 * 
 * Supports both Team and Individual Registrations.
 * Matches your exact Google Form columns:
 * - Team Name
 * - Team Leader Name, Email, Contact Number
 * - College/Institution Name
 * - Number of Members in the Team
 * - Team Member 2/3/4 Name, Email, Contact Number
 * - GitHub Profile
 * 
 * Instructions:
 * 1. Open your Google Sheet linked to the Google Form.
 * 2. Click Extensions > Apps Script.
 * 3. Replace all code with this script.
 * 4. Configure SCRIPT_PROPERTIES (Project Settings > Script Properties):
 *    - SUPABASE_URL: e.g. https://wuucbvqxtsbqvucmmnid.supabase.co
 *    - WEBHOOK_SECRET: (Optional) Secret matching GOOGLE_APPS_SCRIPT_SECRET in Supabase.
 *    - HOST_COLLEGE_NAME: (Optional) College name to auto-detect INTERNAL students (e.g. "Nexus College").
 *    - DEFAULT_EVENT_CODE: (Optional) e.g. "HACK" (defaults to "HACK" for Hackathon).
 * 5. Set up an installable trigger:
 *    - Triggers (clock icon) > Add Trigger
 *    - Function: onFormSubmitHandler
 *    - Event Source: From spreadsheet
 *    - Event Type: On form submit
 * 6. (Optional) Use the "EventPass" menu in Google Sheets to sync existing rows anytime!
 */

/**
 * Adds a custom menu to Google Sheets for bulk syncing existing responses.
 */
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('EventPass')
    .addItem('Sync All Existing Registrations to Supabase', 'syncAllExistingRows')
    .addToUi();
}

/**
 * Trigger handler executed automatically when a form response is submitted.
 * @param {Object} e - Event object passed by Google Sheets onFormSubmit trigger.
 */
function onFormSubmitHandler(e) {
  try {
    const properties = PropertiesService.getScriptProperties();
    const supabaseUrl = properties.getProperty('SUPABASE_URL');
    const supabaseAnonKey = properties.getProperty('SUPABASE_ANON_KEY') || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind1dWNidnF4dHNicXZ1Y21tbmlkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcyMjk0NTUsImV4cCI6MjEwMjgwNTQ1NX0.OLOQAhIKL6EmZ8F1quXjUTHFkNjKD00RPg1T3WpP_Bw';
    const webhookSecret = properties.getProperty('WEBHOOK_SECRET');
    const hostCollege = (properties.getProperty('HOST_COLLEGE_NAME') || '').trim().toLowerCase();
    const defaultEventCode = (properties.getProperty('DEFAULT_EVENT_CODE') || 'HACK').trim().toUpperCase();

    if (!supabaseUrl) {
      Logger.log('ERROR: SUPABASE_URL script property is not set.');
      return;
    }


    if (!e || (!e.namedValues && !e.values)) {
      Logger.log('WARNING: Invoked without event data.');
      return;
    }

    const values = e.namedValues || {};
    const teamName = getField(values, ['Team Name', 'Team', 'Project Name']) || 'Individual';
    const college = getField(values, ['College/Institution Name', 'College Name', 'College', 'Institution']) || 'External Institution';
    const eventCode = getField(values, ['Event Code', 'Event']) || defaultEventCode;

    // Determine participant type based on College
    let participantType = 'EXTERNAL';
    if (hostCollege && college.toLowerCase().includes(hostCollege)) {
      participantType = 'INTERNAL';
    }

    // Extract all members from the team submission
    const members = extractTeamMembers(values);

    Logger.log(`Found ${members.length} member(s) in team "${teamName}" from college "${college}"`);

    // Sync each member as an individual participant
    members.forEach((member, index) => {
      const payload = {
        name: member.name.trim(),
        email: member.email.trim().toLowerCase(),
        phone: member.phone ? member.phone.trim() : null,
        college: college.trim(),
        year: member.year ? member.year.trim() : null,
        branch: member.branch ? member.branch.trim() : null,
        participant_type: participantType,
        event_code: eventCode,
        event_name: `${teamName ? teamName + ' - ' : ''}${eventCode} Participant`,
      };

      sendToSupabase(supabaseUrl, supabaseAnonKey, webhookSecret, payload);
    });

  } catch (err) {
    Logger.log(`CRITICAL ERROR in onFormSubmitHandler: ${err.message}`);
  }
}

/**
 * Extracts all team members from the namedValues dictionary.
 */
function extractTeamMembers(values) {
  const members = [];

  // Member 1: Team Leader
  const leaderName = getField(values, ['Team Leader Name', 'Leader Name', 'Full Name', 'Name']);
  const leaderEmail = getField(values, ['Team Leader Email', 'Team Leader E-mail', 'Email Address', 'Email']);
  const leaderPhone = getField(values, ['Contact Number', 'Leader Contact Number', 'Phone Number', 'Phone', 'Mobile']);

  if (leaderName && leaderEmail) {
    members.push({
      name: leaderName,
      email: leaderEmail,
      phone: leaderPhone,
      role: 'Team Leader',
    });
  }

  // Member 2
  const m2Name = getField(values, ['Team Member 2 Name', 'Team Member 2\nName', 'Member 2 Name']);
  const m2Email = getField(values, ['Team Member 2 E-mail', 'Team Member 2\nE-mail', 'Team Member 2 Email', 'Member 2 Email']);
  const m2Phone = getField(values, ['Team Member 2 Contact Number', 'Team Member 2\nContact Number', 'Member 2 Contact']);

  if (m2Name && m2Email) {
    members.push({
      name: m2Name,
      email: m2Email,
      phone: m2Phone,
      role: 'Member 2',
    });
  }

  // Member 3
  const m3Name = getField(values, ['Team Member 3 Name', 'Team Member 3\nName', 'Member 3 Name']);
  const m3Email = getField(values, ['Team Member 3 E-Mail', 'Team Member 3 E-mail', 'Team Member 3\nE-Mail', 'Team Member 3 Email', 'Member 3 Email']);
  const m3Phone = getField(values, ['Team Member 3 Contact Number ', 'Team Member 3 Contact Number', 'Team Member 3\nContact Number', 'Member 3 Contact']);

  if (m3Name && m3Email) {
    members.push({
      name: m3Name,
      email: m3Email,
      phone: m3Phone,
      role: 'Member 3',
    });
  }

  // Member 4
  const m4Name = getField(values, ['Team Member 4 Name', 'Team Member 4\nName', 'Member 4 Name']);
  const m4Email = getField(values, ['Team Member 4 E-Mail', 'Team Member 4 E-mail', 'Team Member 4\nE-Mail', 'Team Member 4 Email', 'Member 4 Email']);
  const m4Phone = getField(values, ['Team Member 4 Contact Number ', 'Team Member 4 Contact Number', 'Team Member 4\nContact Number', 'Member 4 Contact']);

  if (m4Name && m4Email) {
    members.push({
      name: m4Name,
      email: m4Email,
      phone: m4Phone,
      role: 'Member 4',
    });
  }

  return members;
}

/**
 * Sends a single participant registration payload to the Supabase Edge Function
 * and automatically emails the participant their Registration ID.
 */
function sendToSupabase(supabaseUrl, supabaseAnonKey, webhookSecret, payload) {
  const endpoint = `${supabaseUrl}/functions/v1/sync-registration`;
  const headers = {
    'Content-Type': 'application/json',
    'apikey': supabaseAnonKey,
    'Authorization': `Bearer ${supabaseAnonKey}`,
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

  try {
    const response = UrlFetchApp.fetch(endpoint, options);
    const responseCode = response.getResponseCode();
    const responseBody = response.getContentText();

    Logger.log(`Sync status for ${payload.email}: ${responseCode} | Response: ${responseBody}`);

    if (responseCode >= 200 && responseCode < 300) {
      const json = JSON.parse(responseBody);
      if (json.success && json.data && json.data.registration_id) {
        const regId = json.data.registration_id;
        Logger.log(`SUCCESS: Registration ID ${regId} generated for ${payload.email}`);
        
        // Automatically send email with Registration ID
        sendConfirmationEmail(payload.email, payload.name, regId, payload.event_code, payload.college);
      }
    }
  } catch (e) {
    Logger.log(`Failed to send ${payload.email} to Supabase: ${e.message}`);
  }
}

/**
 * Sends a formatted confirmation email with the unique Registration ID.
 */
function sendConfirmationEmail(recipientEmail, recipientName, registrationId, eventCode, collegeName) {
  try {
    const subject = `Your Registration Confirmation & ID: ${registrationId}`;
    
    const htmlBody = `
      <div style="font-family: Arial, sans-serif; background-color: #05070d; color: #f1f5f9; padding: 24px; border-radius: 12px; max-width: 600px; margin: 0 auto; border: 1px solid #1e293b;">
        <div style="text-align: center; padding-bottom: 20px; border-bottom: 1px solid #1e293b;">
          <h2 style="color: #22c55e; margin: 0; font-size: 24px; font-weight: bold;">EventPass Registration Confirmed</h2>
          <p style="color: #94a3b8; font-size: 13px; margin-top: 4px;">Campus Visitor Entry & Verification Portal</p>
        </div>

        <div style="padding: 20px 0;">
          <p style="font-size: 15px; color: #e2e8f0;">Hello <strong>${recipientName}</strong>,</p>
          <p style="font-size: 14px; color: #94a3b8; line-height: 1.6;">
            Your registration for <strong>${eventCode} Event</strong> has been successfully confirmed in the system.
          </p>

          <div style="background-color: #0f172a; border: 2px dashed #22c55e; border-radius: 8px; padding: 16px; text-align: center; margin: 24px 0;">
            <span style="color: #94a3b8; font-size: 11px; text-transform: uppercase; font-family: monospace; letter-spacing: 1px;">Your Official Registration ID</span>
            <div style="color: #ffffff; font-size: 26px; font-weight: bold; font-family: monospace; letter-spacing: 2px; margin-top: 6px;">
              ${registrationId}
            </div>
          </div>

          <div style="background-color: #0f172a; border: 1px solid #1e293b; border-radius: 8px; padding: 14px; margin-bottom: 20px; font-size: 13px; color: #cbd5e1;">
            <p style="margin: 4px 0;"><strong>Institution:</strong> ${collegeName}</p>
            <p style="margin: 4px 0;"><strong>Event Code:</strong> ${eventCode}</p>
            <p style="margin: 4px 0;"><strong>Registered Email:</strong> ${recipientEmail}</p>
          </div>

          <h3 style="color: #ffffff; font-size: 15px; margin-top: 20px;">How to generate your Campus Entry QR Pass:</h3>
          <ol style="color: #94a3b8; font-size: 13px; line-height: 1.8; padding-left: 20px;">
            <li>Go to the EventPass website (or open <strong>/ticket</strong>).</li>
            <li>Enter your Registration ID: <strong style="color: #f1f5f9;">${registrationId}</strong></li>
            <li>Enter your registered email: <strong style="color: #f1f5f9;">${recipientEmail}</strong></li>
            <li>Click <strong>Verify</strong> to view and download your <strong>1-Time Gate Entry Pass</strong>!</li>
          </ol>
        </div>

        <div style="border-top: 1px solid #1e293b; padding-top: 16px; text-align: center; font-size: 11px; color: #64748b;">
          <p style="margin: 0;">EventPass • External Participant QR Entry & Visitor Verification System</p>
          <p style="margin: 4px 0 0 0;">Please keep this Registration ID safe. You will present the QR code at the college gate for entry.</p>
        </div>
      </div>
    `;

    MailApp.sendEmail({
      to: recipientEmail,
      subject: subject,
      htmlBody: htmlBody,
      name: 'EventPass Security Portal',
    });

    Logger.log(`Confirmation email sent successfully to ${recipientEmail}`);
  } catch (mailErr) {
    Logger.log(`Failed to send email to ${recipientEmail}: ${mailErr.message}`);
  }
}


/**
 * Flexible helper to retrieve field value matching various column variations (handles newlines & spaces).
 */
function getField(valuesObj, possibleHeaders) {
  const allKeys = Object.keys(valuesObj);

  for (let i = 0; i < possibleHeaders.length; i++) {
    const target = normalizeHeader(possibleHeaders[i]);

    // Check exact or normalized match
    for (let j = 0; j < allKeys.length; j++) {
      const key = allKeys[j];
      if (normalizeHeader(key) === target) {
        const val = valuesObj[key];
        if (Array.isArray(val) && val.length > 0 && String(val[0]).trim()) {
          return String(val[0]).trim();
        } else if (typeof val === 'string' && val.trim()) {
          return val.trim();
        }
      }
    }
  }
  return '';
}

/**
 * Normalizes header strings by stripping whitespace, newlines, and punctuation.
 */
function normalizeHeader(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[\r\n\t]/g, ' ')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Bulk syncs all existing rows in the active Google Sheet into Supabase.
 */
function syncAllExistingRows() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) {
    SpreadApp.getUi().alert('No submission rows found in this sheet.');
    return;
  }

  const headers = data[0];
  let syncCount = 0;

  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    const rowNamedValues = {};
    for (let c = 0; c < headers.length; c++) {
      rowNamedValues[headers[c]] = [row[c]];
    }

    onFormSubmitHandler({ namedValues: rowNamedValues });
    syncCount++;
  }

  SpreadsheetApp.getUi().alert(`Synced ${syncCount} form submission row(s) to Supabase! Check App and Execution Logs.`);
}

/**
 * Test function to verify script behavior with your exact form columns.
 */
function testSyncWithFormColumns() {
  const mockEvent = {
    namedValues: {
      'Team Name': ['Byte Builders'],
      'Team Leader Name': ['Ameya Ramteke'],
      'Team Leader Email': ['ameya.leader@example.com'],
      'Contact Number': ['+919876543210'],
      'College/Institution Name': ['Government College of Engineering'],
      'Number of Members in the Team ': ['3'],
      'Team Member 2\nName': ['Priya Sharma'],
      'Team Member 2\nE-mail': ['priya.m2@example.com'],
      'Team Member 2\nContact Number': ['+919876543211'],
      'Team Member 3\nName': ['Rohan Verma'],
      'Team Member 3\nE-Mail': ['rohan.m3@example.com'],
      'Team Member 3\nContact Number ': ['+919876543212'],
      'GitHub Profile': ['https://github.com/ameyaramteke'],
    }
  };

  onFormSubmitHandler(mockEvent);
}

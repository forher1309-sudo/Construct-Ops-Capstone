function doGet() {
  return ContentService
    .createTextOutput("DPR API WORKING");
}

function doPost(e) {

  try {

    const body = JSON.parse(e.postData.contents);

    const ss = SpreadsheetApp.openById(
      'YOUR_SPREADSHEET_ID'
    );

    // =====================================
    // DPR LIST
    // =====================================

    if (body.DPR_ID) {

      const dprSheet = ss.getSheetByName('DPR List');

      if (!dprSheet) {

        return ContentService
          .createTextOutput(JSON.stringify({
            ok: false,
            error: 'DPR List sheet not found'
          }))
          .setMimeType(ContentService.MimeType.JSON);
      }

      // Add DPR Entry
      dprSheet.appendRow([
        body.DPR_ID,
        body.Date,
        body.Project_ID,
        body.Project_Name,
        body.Activity,
        body.Work_Done_Today,
        body.Unit,
        body.Manpower,
        body.Remarks,
        body.Logged_By
      ]);

      // =====================================
      // UPDATE ACTIVITY LIST
      // =====================================

      const activitySheet = ss.getSheetByName('Activity List');

      if (activitySheet) {

        const data = activitySheet.getDataRange().getValues();

        for (let i = 1; i < data.length; i++) {

          const row = data[i];

          const activityName = row[2];

          if (activityName == body.Activity) {

            const plannedQty = Number(row[4]) || 0;
            const totalCompleted = Number(row[12]) || 0;

            const newCompleted =
              totalCompleted + Number(body.Work_Done_Today);

            const progress =
              plannedQty > 0
                ? ((newCompleted / plannedQty) * 100).toFixed(0)
                : 0;

            let status = "Not Started";

            if (progress > 0 && progress < 100) {
              status = "In Progress";
            }

            if (progress >= 100) {
              status = "Completed";
            }

            // Actual Start
            if (!row[7]) {
              activitySheet.getRange(i + 1, 8).setValue(body.Date);
            }

            // Actual End
            if (progress >= 100 && !row[8]) {
              activitySheet.getRange(i + 1, 9).setValue(body.Date);
            }

            // Total Completed
            activitySheet.getRange(i + 1, 13).setValue(newCompleted);

            // Progress
            activitySheet.getRange(i + 1, 14).setValue(progress + "%");

            // Status
            activitySheet.getRange(i + 1, 15).setValue(status);

            break;
          }
        }
      }

      return ContentService
        .createTextOutput(JSON.stringify({
          ok: true
        }))
        .setMimeType(ContentService.MimeType.JSON);
    }

// ====================================
// ADD PROJECT
// ====================================

if (body.Project_ID) {

  const sheet = ss.getSheetByName("Project List");

  if (!sheet) {
    return ContentService
      .createTextOutput(JSON.stringify({
        ok: false,
        error: "Project List sheet not found"
      }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  sheet.appendRow([
    "",
    body.Project_ID,
    body.Project_Name,
    body.Site_Location,
    body.Client_Name,
    body.Start_Date,
    body.Delivery_Date,
    "0%"
  ]);

  return ContentService
    .createTextOutput(JSON.stringify({
      ok: true
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

    // =====================================
    // PROJECT LIST - UPDATE PROJECT
    // =====================================

    if (body.action === "update_project") {

      const sheet = ss.getSheetByName("Project List");

      if (!sheet) {

        return ContentService
          .createTextOutput(JSON.stringify({
            ok: false,
            error: "Project List sheet not found"
          }))
          .setMimeType(ContentService.MimeType.JSON);
      }

      const data = sheet.getDataRange().getValues();

      for (let i = 1; i < data.length; i++) {

        Logger.log(body.project);
        Logger.log(data[i][1]);

        if (data[i][1] == body.project["Project ID"]) {

          sheet.getRange(i + 1, 3)
            .setValue(body.project["Project Name"]);

          sheet.getRange(i + 1, 4)
            .setValue(body.project["Project Location"]);

          sheet.getRange(i + 1, 5)
            .setValue(body.project["Client Name"]);

          sheet.getRange(i + 1, 6)
            .setValue(body.project["Start Date"]);

          sheet.getRange(i + 1, 7)
            .setValue(body.project["Tentative End Date"]);

          return ContentService
            .createTextOutput(JSON.stringify({
              ok: true
            }))
            .setMimeType(ContentService.MimeType.JSON);
        }
      }

      return ContentService
        .createTextOutput(JSON.stringify({
          ok: false,
          error: "Project not found"
        }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // =====================================
    // MATERIAL INWARD
    // =====================================

    if (body.Entry_ID) {

      // Validate required fields for Material_Inward
      if (!body.Project_ID || !String(body.Project_ID).trim()) {
        return ContentService
          .createTextOutput(JSON.stringify({ ok: false, error: 'Project_ID missing' }))
          .setMimeType(ContentService.MimeType.JSON);
      }

      if (!body.Material_Name || !String(body.Material_Name).trim()) {
        return ContentService
          .createTextOutput(JSON.stringify({ ok: false, error: 'Material_Name missing' }))
          .setMimeType(ContentService.MimeType.JSON);
      }

      const sheet = ss.getSheetByName('Material_Inward');

      // Debug: log current sheet data to inspect stored rows
      try {
        const sheetData = sheet.getDataRange().getValues();
        Logger.log('Material_Inward sheet data: ' + JSON.stringify(sheetData));
      } catch(e) {
        Logger.log('Failed to log Material_Inward sheet data: ' + e.message);
      }

      if (!sheet) {

        return ContentService
          .createTextOutput(JSON.stringify({
            ok: false,
            error: 'Material_Inward sheet not found'
          }))
          .setMimeType(ContentService.MimeType.JSON);
      }

      sheet.appendRow([
        body.Entry_ID,
        body.Project_ID,
        body.Entry_Date,
        body.Material_Name,
        body.Challan_Date,
        body.Challan_Number,
        body.Challan_Image_URL,
        body.Quantity,
        body.Unit,
        body.Rate_Per_Unit,
        body.Total_Amount,
        body.Submitted_By,
        body.Submission_Timestamp
      ]);

      return ContentService
        .createTextOutput(JSON.stringify({ ok: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // =====================================
    // MATERIAL OUTWARD
    // =====================================

    if (body.tab === "Material_Outward" && body.Entry_ID) {

      const sheet = ss.getSheetByName('Material_Outward');

      if (!sheet) {
        return ContentService
          .createTextOutput(JSON.stringify({ ok: false, error: 'Material_Outward sheet not found' }))
          .setMimeType(ContentService.MimeType.JSON);
      }

      sheet.appendRow([
        body.Entry_ID,
        body.Project_ID,
        body.Material_Name,
        body.Quantity,
        body.Unit,
        body.Used_For || "",
        body.Entry_Date || "",
        body.Remarks || ""
      ]);

      return ContentService
        .createTextOutput(JSON.stringify({ ok: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // =====================================
    // ACTIVITY LIST
    // =====================================

    if (body["Activity ID"]) {

      const sheet = ss.getSheetByName('Activity List');

      if (!sheet) {

        return ContentService
          .createTextOutput(JSON.stringify({
            ok: false,
            error: 'Activity List sheet not found'
          }))
          .setMimeType(ContentService.MimeType.JSON);
      }

      sheet.appendRow([
        body["Project Name"],
        body["Activity ID"],
        body["Activity"],
        body["Unit"],
        body["Planned Qty"],
        body["Planned Start"] || "",
        body["Planned End"] || "",
        body["Actual Start"] || "",
        body["Actual End"] || "",
        body["Client Rate"] || "",
        body["Earned Value"] || "",
        body["Weight %"] || "",
        body["Total Completed"] || 0,
        body["Progress"] || 0,
        body["Status"] || "Not Started",
        body["Delay Days"] || "",
        body["Risk Status"] || "On Track"
      ]);

      return ContentService
        .createTextOutput(JSON.stringify({
          ok: true
        }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // =====================================
    // UPDATE ACTIVITY
    // =====================================

    if (body.action === "update_activity") {

      const sheet = ss.getSheetByName('Activity List');

      if (!sheet) {

        return ContentService
          .createTextOutput(JSON.stringify({
            ok: false,
            error: 'Activity List sheet not found'
          }))
          .setMimeType(ContentService.MimeType.JSON);
      }

      const data = sheet.getDataRange().getValues();

      for (let i = 1; i < data.length; i++) {
        const row = data[i];
        const activityId = row[1]; // Activity ID is second column (index 1)
        if (activityId == body.originalActivityID || activityId == body.activity["Activity ID"]) {
          // Update columns based on header order used in appendRow earlier
          // Columns: 1 Project Name, 2 Activity ID, 3 Activity, 4 Unit, 5 Planned Qty,
          // 6 Planned Start,7 Planned End,8 Actual Start,9 Actual End,10 Client Rate,
          // 11 Earned Value,12 Weight %,13 Total Completed,14 Progress,15 Status,16 Delay Days,17 Risk Status

          sheet.getRange(i + 1, 1).setValue(body.activity["Project Name"] || "");
          sheet.getRange(i + 1, 2).setValue(body.activity["Activity ID"] || "");
          sheet.getRange(i + 1, 3).setValue(body.activity["Activity"] || "");
          sheet.getRange(i + 1, 4).setValue(body.activity["Unit"] || "");
          sheet.getRange(i + 1, 5).setValue(body.activity["Planned Qty"] || "");
          sheet.getRange(i + 1, 6).setValue(body.activity["Planned Start"] || "");
          sheet.getRange(i + 1, 7).setValue(body.activity["Planned End"] || "");
          sheet.getRange(i + 1, 8).setValue(body.activity["Actual Start"] || "");
          sheet.getRange(i + 1, 9).setValue(body.activity["Actual End"] || "");
          sheet.getRange(i + 1, 10).setValue(body.activity["Client Rate"] || "");
          sheet.getRange(i + 1, 11).setValue(body.activity["Earned Value"] || "");
          sheet.getRange(i + 1, 12).setValue(body.activity["Weight %"] || "");
          sheet.getRange(i + 1, 13).setValue(body.activity["Total Completed"] || "");
          sheet.getRange(i + 1, 14).setValue(body.activity["Progress"] || "");
          sheet.getRange(i + 1, 15).setValue(body.activity["Status"] || "");
          sheet.getRange(i + 1, 16).setValue(body.activity["Delay Days"] || "");
          sheet.getRange(i + 1, 17).setValue(body.activity["Risk Status"] || "");

          return ContentService
            .createTextOutput(JSON.stringify({ ok: true }))
            .setMimeType(ContentService.MimeType.JSON);
        }
      }

      return ContentService
        .createTextOutput(JSON.stringify({ ok: false, error: 'Activity not found' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // =====================================
    // UPDATE / DELETE MATERIAL ENTRY
    // =====================================

    if (body.action === "update_material_entry") {
      const tab = body.tab;
      const sheet = ss.getSheetByName(tab);
      if (!sheet) return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Sheet not found' })).setMimeType(ContentService.MimeType.JSON);
      const data = sheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        const row = data[i];
        const entryId = row[0];
        if (entryId == body.originalEntryId || entryId == body.entry.Entry_ID) {
          // For inward/outward, update common columns by header order used elsewhere
          if (tab === 'Material_Inward') {
            sheet.getRange(i + 1, 1).setValue(body.entry.Entry_ID || '');
            sheet.getRange(i + 1, 2).setValue(body.entry.Project_ID || '');
            sheet.getRange(i + 1, 3).setValue(body.entry.Material_Name || '');
            sheet.getRange(i + 1, 4).setValue(body.entry.Quantity || '');
            sheet.getRange(i + 1, 5).setValue(body.entry.Unit || '');
            sheet.getRange(i + 1, 6).setValue(body.entry.Challan_Number || '');
            sheet.getRange(i + 1, 7).setValue(body.entry.Vendor || '');
            sheet.getRange(i + 1, 8).setValue(body.entry.Entry_Date || '');
            sheet.getRange(i + 1, 9).setValue(body.entry.Remarks || '');
          } else if (tab === 'Material_Outward') {
            sheet.getRange(i + 1, 1).setValue(body.entry.Entry_ID || '');
            sheet.getRange(i + 1, 2).setValue(body.entry.Project_ID || '');
            sheet.getRange(i + 1, 3).setValue(body.entry.Material_Name || '');
            sheet.getRange(i + 1, 4).setValue(body.entry.Quantity || '');
            sheet.getRange(i + 1, 5).setValue(body.entry.Unit || '');
            sheet.getRange(i + 1, 6).setValue(body.entry.Used_For || '');
            sheet.getRange(i + 1, 7).setValue(body.entry.Entry_Date || '');
            sheet.getRange(i + 1, 8).setValue(body.entry.Remarks || '');
          }
          return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
        }
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Entry not found' })).setMimeType(ContentService.MimeType.JSON);
    }

    // Header-based partial update for Material_Inward.
    // Only writes the fields provided in body.fields, matched by header name.
    // Never touches Quantity / Material / Project / Unit / Entry_Date unless explicitly passed.
    if (body.action === "patch_material_inward") {
      const sheet = ss.getSheetByName('Material_Inward');
      if (!sheet) return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Sheet not found' })).setMimeType(ContentService.MimeType.JSON);
      const data = sheet.getDataRange().getValues();
      if (data.length < 1) return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Empty sheet' })).setMimeType(ContentService.MimeType.JSON);
      const headers = data[0].map(function (h) { return String(h).trim(); });
      // Ensure audit columns exist
      function ensureCol(name) {
        var idx = headers.indexOf(name);
        if (idx === -1) {
          sheet.getRange(1, headers.length + 1).setValue(name);
          headers.push(name);
          return headers.length - 1;
        }
        return idx;
      }
      ensureCol('Last_Updated_By');
      ensureCol('Last_Updated_Date');

      var entryIdCol = headers.indexOf('Entry_ID');
      if (entryIdCol === -1) entryIdCol = 0;
      var targetId = body.entryId || (body.fields && body.fields.Entry_ID);
      for (var i = 1; i < data.length; i++) {
        if (String(data[i][entryIdCol]) === String(targetId)) {
          var fields = body.fields || {};
          Object.keys(fields).forEach(function (key) {
            if (key === 'Entry_ID') return; // never change primary key
            var col = headers.indexOf(key);
            if (col === -1) return; // skip unknown headers; do not create silently
            sheet.getRange(i + 1, col + 1).setValue(fields[key]);
          });
          return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
        }
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Entry not found' })).setMimeType(ContentService.MimeType.JSON);
    }

    if (body.action === "delete_material_entry") {
      const tab = body.tab;
      const sheet = ss.getSheetByName(tab);
      if (!sheet) return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Sheet not found' })).setMimeType(ContentService.MimeType.JSON);
      const data = sheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        const entryId = data[i][0];
        if (entryId == body.entryId) {
          sheet.deleteRow(i + 1);
          return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
        }
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Entry not found' })).setMimeType(ContentService.MimeType.JSON);
    }

    // =====================================
    // UNKNOWN PAYLOAD
    // =====================================

    return ContentService
      .createTextOutput(JSON.stringify({
        ok: false,
        error: 'Unknown payload'
      }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch(err) {

    return ContentService
      .createTextOutput(JSON.stringify({
        ok: false,
        error: err.message
      }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
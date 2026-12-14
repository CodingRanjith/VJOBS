/**
 * Vinayaga Associates — Enquiry → Google Sheet
 *
 * SETUP (one-time):
 * 1. Open your spreadsheet:
 *    https://docs.google.com/spreadsheets/d/1qK6-G7vjysRT0lKL0aMAM6AYWOVnIjejH9qNlC9oUws/edit
 * 2. Extensions → Apps Script
 * 3. Delete any default code and paste this entire file
 * 4. Save (Ctrl+S)
 * 5. Deploy → New deployment → Type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 6. Copy the Web app URL
 * 7. Paste that URL into vinayaga-associates/js/config.js → GOOGLE_SCRIPT_URL
 *
 * Behaviour:
 * - Creates a sheet per month (e.g. "Dec 2025") if missing
 * - Appends: SNo | Date | Name | Email | Phone | Country | Service | Message | Source
 */

var SPREADSHEET_ID = "1qK6-G7vjysRT0lKL0aMAM6AYWOVnIjejH9qNlC9oUws";
var HEADERS = ["SNo", "Date", "Name", "Email", "Phone", "Country", "Service", "Message", "Source"];

function doGet() {
  return jsonResponse({
    ok: true,
    message: "Vinayaga Associates enquiry endpoint is live. Use POST to submit."
  });
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var data = JSON.parse(raw);

    var name = clean(data.name || data.fullName);
    var email = clean(data.email);
    var phone = clean(data.phone);
    var country = clean(data.country);
    var service = clean(data.service);
    var message = clean(data.message);
    var source = clean(data.source) || "Website";

    if (!name || !email || !phone || !country || !service || !message) {
      return jsonResponse({ ok: false, error: "Missing required fields." }, 400);
    }

    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheetName = monthSheetName_(new Date());
    var sheet = ss.getSheetByName(sheetName);

    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
      sheet.setFrozenRows(1);
      sheet.setColumnWidths(1, 1, 60);
      sheet.setColumnWidths(2, 1, 120);
      sheet.setColumnWidths(3, 1, 160);
      sheet.setColumnWidths(4, 1, 200);
      sheet.setColumnWidths(5, 1, 130);
      sheet.setColumnWidths(6, 1, 120);
      sheet.setColumnWidths(7, 1, 160);
      sheet.setColumnWidths(8, 1, 280);
      sheet.setColumnWidths(9, 1, 120);
    } else if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
      sheet.setFrozenRows(1);
    }

    // Header is always row 1 → first enquiry SNo = 1 when lastRow is 1
    var nextSno = Math.max(1, sheet.getLastRow());

    var now = new Date();
    var dateStr = Utilities.formatDate(now, Session.getScriptTimeZone() || "Asia/Kolkata", "dd/MM/yyyy HH:mm");

    sheet.appendRow([
      nextSno,
      dateStr,
      name,
      email,
      phone,
      country,
      service,
      message,
      source
    ]);

    return jsonResponse({
      ok: true,
      sheet: sheetName,
      sno: nextSno,
      message: "Enquiry received."
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) }, 500);
  }
}

function monthSheetName_(date) {
  var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return months[date.getMonth()] + " " + date.getFullYear();
}

function clean(value) {
  return String(value == null ? "" : value).trim();
}

function jsonResponse(payload, status) {
  var output = ContentService.createTextOutput(JSON.stringify(payload));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

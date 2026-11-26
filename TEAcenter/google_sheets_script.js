/**
 * TEA CENTER - GOOGLE SHEETS REAL-TIME SYNC SCRIPT
 * -------------------------------------------------
 * 1. Open your Google Drive and create a new Google Sheet (e.g. "Tea Center Master").
 * 2. In Google Sheets, click: Extensions -> Apps Script
 * 3. Delete any default code in Code.gs, paste THIS ENTIRE FILE, and click Save (Ctrl + S).
 * 4. Click the blue "Deploy" button (top right) -> "New deployment".
 * 5. Select type: "Web app".
 * 6. Set Description: "Tea Center POS Sync".
 * 7. Set "Execute as": "Me".
 * 8. Set "Who has access": "Anyone" (IMPORTANT!).
 * 9. Click "Deploy", approve permissions, and copy the Web App URL (ends with /exec).
 * 10. Paste that Web App URL in your Tea Center App under "Settings -> Google Sheets Webhook URL".
 * 
 * Done! Every invoice and GRN added in your POS will automatically appear in your Google Sheet!
 */

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // 1. SYNC INVOICE ROWS
    if (data.action === "ADD_INVOICE" && data.rows && data.rows.length > 0) {
      var invSheet = ss.getSheetByName("Invoices");
      if (!invSheet) {
        invSheet = ss.insertSheet("Invoices");
        // Header columns matching the exact user specification
        invSheet.appendRow([
          "InvoiceNo",
          "YearCode",
          "CustomerCode",
          "WhatsappNumber",
          "ProductCode",
          "ProductName",
          "TeaOutletCode",
          "Price",
          "Quantity",
          "DiscountValue",
          "ProductValue",
          "ExpiryDate",
          "BatchNo",
          "SyncedAt"
        ]);
        invSheet.getRange(1, 1, 1, 14).setFontWeight("bold").setBackground("#d8f3dc");
      }

      data.rows.forEach(function(row) {
        invSheet.appendRow([
          row.InvoiceNo || "",
          row.YearCode || "",
          row.CustomerCode || "",
          row.WhatsappNumber || "",
          row.ProductCode || "",
          row.ProductName || "",
          row.TeaOutletCode || "",
          row.Price || 0,
          row.Quantity || 0,
          row.DiscountValue || 0,
          row.ProductValue || 0,
          row.ExpiryDate || "",
          row.BatchNo || "",
          new Date()
        ]);
      });

      return ContentService.createTextOutput(JSON.stringify({ status: "success", count: data.rows.length }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 2. SYNC GRN ROW(S) (Supports multi-line items)
    if (data.action === "ADD_GRN") {
      var grnSheet = ss.getSheetByName("GRN");
      if (!grnSheet) {
        grnSheet = ss.insertSheet("GRN");
        // Header columns matching the exact user specification
        grnSheet.appendRow([
          "GRNNO",
          "InvoiceNo",
          "YearCode",
          "ProductCode",
          "TeaOutletCode",
          "Price",
          "Quantity",
          "ExpiryDate",
          "BatchNo",
          "SyncedAt"
        ]);
        grnSheet.getRange(1, 1, 1, 10).setFontWeight("bold").setBackground("#e0f2fe");
      }

      var grnRows = data.rows || (data.row ? [data.row] : []);
      grnRows.forEach(function(g) {
        grnSheet.appendRow([
          g.GRNNO || "",
          g.InvoiceNo || "",
          g.YearCode || "",
          g.ProductCode || "",
          g.TeaOutletCode || "",
          g.Price || 0,
          g.Quantity || 0,
          g.ExpiryDate || "",
          g.BatchNo || "",
          new Date()
        ]);
      });

      return ContentService.createTextOutput(JSON.stringify({ status: "success", count: grnRows.length }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ status: "ignored" }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

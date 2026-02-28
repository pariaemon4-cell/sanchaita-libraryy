// ═══════════════════════════════════════════════════════════
//  SANCHAITA LIBRARY — Google Apps Script Backend
//  Paste this into: script.google.com → New Project
//  Then: Deploy → New deployment → Web app
//  Access: Anyone
// ═══════════════════════════════════════════════════════════

const SHEET_NAME = 'Books';
const HEADERS = ['id','title','author','publisher','genre','language','isbn','format','bookshelf','volume','series','tags','cover','addedDate'];

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

function doGet(e) {
  try {
    const action = e.parameter.action || 'getAll';
    if (action === 'getAll') {
      const sheet = getSheet();
      const data = sheet.getDataRange().getValues();
      if (data.length <= 1) return jsonResponse({ books: [] });
      const headers = data[0];
      const books = data.slice(1).map(row => {
        const obj = {};
        headers.forEach((h, i) => obj[h] = row[i] || '');
        return obj;
      });
      return jsonResponse({ books, count: books.length });
    }
  } catch(err) {
    return jsonResponse({ error: err.message }, 500);
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const action = body.action;
    const sheet = getSheet();
    
    if (action === 'add' || action === 'update') {
      const book = body.book;
      if (!book || !book.id) throw new Error('Book data with id required');
      
      // Check if exists
      const data = sheet.getDataRange().getValues();
      const idCol = HEADERS.indexOf('id');
      let rowIdx = -1;
      for (let i = 1; i < data.length; i++) {
        if (data[i][idCol] === book.id) { rowIdx = i + 1; break; }
      }
      
      const row = HEADERS.map(h => book[h] !== undefined ? String(book[h]) : '');
      
      if (rowIdx > 0) {
        sheet.getRange(rowIdx, 1, 1, HEADERS.length).setValues([row]);
      } else {
        sheet.appendRow(row);
      }
      return jsonResponse({ success: true, id: book.id });
    }
    
    if (action === 'delete') {
      const id = body.id;
      const data = sheet.getDataRange().getValues();
      const idCol = HEADERS.indexOf('id');
      for (let i = 1; i < data.length; i++) {
        if (data[i][idCol] === id) {
          sheet.deleteRow(i + 1);
          return jsonResponse({ success: true });
        }
      }
      return jsonResponse({ success: false, message: 'Not found' });
    }
    
    if (action === 'bulkAdd') {
      const books = body.books || [];
      const rows = books.map(book => HEADERS.map(h => book[h] !== undefined ? String(book[h]) : ''));
      if (rows.length > 0) {
        sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, HEADERS.length).setValues(rows);
      }
      return jsonResponse({ success: true, count: rows.length });
    }
    
    if (action === 'clearAll') {
      const lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        sheet.deleteRows(2, lastRow - 1);
      }
      return jsonResponse({ success: true });
    }
    
  } catch(err) {
    return jsonResponse({ error: err.message }, 500);
  }
}

function jsonResponse(data, code) {
  const output = ContentService.createTextOutput(JSON.stringify(data));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

// ── Test function (run manually) ──
function testSetup() {
  const sheet = getSheet();
  Logger.log('Sheet ready: ' + sheet.getName());
  Logger.log('Headers: ' + sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0]);
}

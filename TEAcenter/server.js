// TEA CENTER - Multi-Outlet POS & GRN Server
// Zero-dependency pure Node.js HTTP server

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'database.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

// MIME types for static assets
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.csv': 'text/csv; charset=utf-8'
};

// Database helper functions
const DEFAULT_USERS = [
  { username: 'syadmin', password: '1234', role: 'syadmin', name: 'System Administrator' },
  { username: 'admin', password: '1234', role: 'admin', name: 'Administrator' },
  { username: 'user', password: '1234', role: 'user', name: 'Standard User' }
];

function readDb() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return { outlets: [], products: [], invoices: [], grns: [], settings: {}, users: DEFAULT_USERS };
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const db = JSON.parse(raw);
    if (!db.users || !Array.isArray(db.users) || db.users.length === 0) {
      db.users = DEFAULT_USERS;
      writeDb(db);
    }
    if (db.grns && Array.isArray(db.grns)) {
      const beforeCount = db.grns.length;
      db.grns = db.grns.filter(g => g && g.grnNo && String(g.grnNo).trim() !== '' && String(g.grnNo).trim() !== '-' && String(g.grnNo).trim().toLowerCase() !== 'undefined' && String(g.grnNo).trim().toLowerCase() !== 'null');
      if (db.grns.length !== beforeCount) {
        writeDb(db);
      }
    }
    return db;
  } catch (err) {
    console.error('Error reading database:', err);
    return { outlets: [], products: [], invoices: [], grns: [], settings: {}, users: DEFAULT_USERS };
  }
}

function writeDb(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Error writing database:', err);
    return false;
  }
}

// Get Local IPv4 addresses for mobile connection
function getLocalIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

// Helper to push data to Google Apps Script Webhook
function syncToGoogleSheets(webhookUrl, payload) {
  if (!webhookUrl || !webhookUrl.startsWith('https://script.google.com')) {
    return;
  }
  try {
    const parsedUrl = new URL(webhookUrl);
    const postData = JSON.stringify(payload);

    const options = {
      hostname: parsedUrl.hostname,
      path: parsedUrl.pathname + parsedUrl.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = https.request(options, (res) => {
      // Handles 302 redirects commonly used by Google Apps Script
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        https.get(res.headers.location, () => {
          console.log('Google Sheets sync redirect completed');
        });
      }
    });

    req.on('error', (e) => {
      console.warn('Google Sheets sync background error:', e.message);
    });

    req.write(postData);
    req.end();
  } catch (err) {
    console.warn('Failed to dispatch Google Sheets sync:', err.message);
  }
}

// Helper to parse JSON body from incoming request
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      // Guard against huge payload
      if (body.length > 10 * 1024 * 1024) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

// Helper to respond with JSON
function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(data));
}

// Escape CSV field
function escapeCsv(val) {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

// HTTP Server
const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // CORS Preflight
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    return res.end();
  }

  // API ROUTES
  if (pathname.startsWith('/api/')) {
    // GET /api/data
    if (pathname === '/api/data' && method === 'GET') {
      const db = readDb();
      return sendJson(res, 200, {
        outlets: db.outlets || [],
        products: db.products || [],
        invoices: db.invoices || [],
        grns: db.grns || [],
        settings: db.settings || {},
        users: (db.users || []).map(u => ({ username: u.username, role: u.role, name: u.name })),
        serverIps: getLocalIps(),
        port: PORT
      });
    }

    // POST /api/login - User Authentication
    if (pathname === '/api/login' && method === 'POST') {
      try {
        const { username, password } = await parseBody(req);
        if (!username || !password) {
          return sendJson(res, 400, { error: 'Username and password are required' });
        }
        const db = readDb();
        const user = (db.users || []).find(u => 
          u.username.toLowerCase() === String(username).trim().toLowerCase() && 
          String(u.password) === String(password)
        );
        if (!user) {
          return sendJson(res, 401, { error: 'Invalid username or password' });
        }
        return sendJson(res, 200, {
          success: true,
          user: {
            username: user.username,
            role: user.role,
            name: user.name || user.username
          }
        });
      } catch (err) {
        return sendJson(res, 500, { error: err.message });
      }
    }

    // POST /api/change-password - Change own password
    if (pathname === '/api/change-password' && method === 'POST') {
      try {
        const { username, oldPassword, newPassword } = await parseBody(req);
        if (!username || !oldPassword || !newPassword) {
          return sendJson(res, 400, { error: 'All fields are required' });
        }
        if (String(newPassword).trim().length < 4) {
          return sendJson(res, 400, { error: 'New password must be at least 4 characters' });
        }
        const db = readDb();
        const userIndex = (db.users || []).findIndex(u => 
          u.username.toLowerCase() === String(username).trim().toLowerCase()
        );
        if (userIndex === -1) {
          return sendJson(res, 404, { error: 'User not found' });
        }
        if (String(db.users[userIndex].password) !== String(oldPassword)) {
          return sendJson(res, 400, { error: 'Current password does not match' });
        }
        db.users[userIndex].password = String(newPassword).trim();
        writeDb(db);
        return sendJson(res, 200, { success: true, message: 'Password updated successfully' });
      } catch (err) {
        return sendJson(res, 500, { error: err.message });
      }
    }

    // POST /api/users/reset-password - Admin reset password
    if (pathname === '/api/users/reset-password' && method === 'POST') {
      try {
        const { targetUsername, newPassword } = await parseBody(req);
        if (!targetUsername || !newPassword) {
          return sendJson(res, 400, { error: 'Target username and new password required' });
        }
        if (String(newPassword).trim().length < 4) {
          return sendJson(res, 400, { error: 'Password must be at least 4 characters' });
        }
        const db = readDb();
        const userIndex = (db.users || []).findIndex(u => 
          u.username.toLowerCase() === String(targetUsername).trim().toLowerCase()
        );
        if (userIndex === -1) {
          return sendJson(res, 404, { error: 'User not found' });
        }
        db.users[userIndex].password = String(newPassword).trim();
        writeDb(db);
        return sendJson(res, 200, { success: true, message: `Password for ${targetUsername} reset successfully` });
      } catch (err) {
        return sendJson(res, 500, { error: err.message });
      }
    }

    // POST /api/invoices - Add new invoice
    if (pathname === '/api/invoices' && method === 'POST') {
      try {
        const payload = await parseBody(req);
        const db = readDb();
        db.invoices = db.invoices || [];

        // Normalize invoice structure
        // An invoice can have single or multiple line items
        const invoiceRecord = {
          invoiceNo: payload.invoiceNo,
          yearCode: payload.yearCode || new Date().getFullYear().toString(),
          customerCode: payload.customerCode || 'CUST-001',
          whatsappNumber: payload.whatsappNumber || '',
          teaOutletCode: payload.teaOutletCode || 'TC-01',
          paymentType: payload.paymentType || 'Cash',
          items: payload.items || [],
          totalAmount: Number(payload.totalAmount || 0),
          totalDiscount: Number(payload.totalDiscount || 0),
          createdAt: payload.createdAt || new Date().toISOString()
        };

        // If items are empty but top-level fields were supplied (single item shortcut)
        if (invoiceRecord.items.length === 0 && payload.productCode) {
          const price = Number(payload.price || 0);
          const quantity = Number(payload.quantity || 0);
          const discountValue = Number(payload.discountValue || 0);
          const productValue = (price * quantity) - discountValue;

          invoiceRecord.items.push({
            productCode: payload.productCode,
            productName: payload.productName || payload.productCode,
            price: price,
            quantity: quantity,
            discountValue: discountValue,
            productValue: productValue,
            expiryDate: payload.expiryDate || '',
            batchNo: payload.batchNo || ''
          });
          invoiceRecord.totalAmount = productValue;
          invoiceRecord.totalDiscount = discountValue;
        }

        // Add to db
        db.invoices.unshift(invoiceRecord);
        writeDb(db);

        // Async sync to Google Sheets if configured
        if (db.settings && db.settings.googleSheetWebhookUrl) {
          // Flatten rows for Google Sheets matching the exact user schema
          const flatRows = invoiceRecord.items.map(item => ({
            type: 'INVOICE',
            InvoiceNo: invoiceRecord.invoiceNo,
            YearCode: invoiceRecord.yearCode,
            CustomerCode: invoiceRecord.customerCode,
            WhatsappNumber: invoiceRecord.whatsappNumber,
            PaymentType: invoiceRecord.paymentType || 'Cash',
            ProductCode: item.productCode,
            ProductName: item.productName,
            TeaOutletCode: invoiceRecord.teaOutletCode,
            Price: item.price,
            Quantity: item.quantity,
            DiscountValue: item.discountValue,
            ProductValue: item.productValue,
            ExpiryDate: item.expiryDate,
            BatchNo: item.batchNo
          }));
          syncToGoogleSheets(db.settings.googleSheetWebhookUrl, { action: 'ADD_INVOICE', rows: flatRows });
        }

        return sendJson(res, 201, { success: true, invoice: invoiceRecord });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // POST /api/grns - Add new GRN (Supports multi-line items)
    if (pathname === '/api/grns' && method === 'POST') {
      try {
        const payload = await parseBody(req);
        const db = readDb();
        db.grns = db.grns || [];

        let items = Array.isArray(payload.items) ? payload.items : [];
        // If items are empty but single item fields passed (legacy/fallback)
        if (items.length === 0 && payload.productCode) {
          items.push({
            productCode: payload.productCode,
            productName: payload.productName || payload.productCode,
            price: Number(payload.price || 0),
            quantity: Number(payload.quantity || 0),
            batchNo: payload.batchNo || '',
            expiryDate: payload.expiryDate || ''
          });
        }

        const totalAmount = Number(payload.totalAmount !== undefined ? payload.totalAmount : items.reduce((sum, it) => sum + (Number(it.price || 0) * Number(it.quantity || 0)), 0));
        const totalQuantity = Number(payload.totalQuantity !== undefined ? payload.totalQuantity : items.reduce((sum, it) => sum + Number(it.quantity || 0), 0));

        // Validate unique Batch No: A Batch No cannot be duplicated in another GRN
        const incomingGrnNo = payload.grnNo;
        for (const item of items) {
          const itemBatch = String(item.batchNo || '').trim().toLowerCase();
          if (!itemBatch) continue;

          for (const existingGrn of db.grns) {
            if (existingGrn.grnNo === incomingGrnNo) continue;

            // Check items in existing GRN
            if (Array.isArray(existingGrn.items) && existingGrn.items.length > 0) {
              for (const exItem of existingGrn.items) {
                if (String(exItem.batchNo || '').trim().toLowerCase() === itemBatch) {
                  return sendJson(res, 400, {
                    error: `Batch No "${item.batchNo}" is already used in GRN ${existingGrn.grnNo} (Outlet: ${existingGrn.teaOutletCode})! Each Batch No must be unique to one GRN.`
                  });
                }
              }
            }
            // Check top-level batchNo in existing GRN
            if (String(existingGrn.batchNo || '').trim().toLowerCase() === itemBatch) {
              return sendJson(res, 400, {
                error: `Batch No "${item.batchNo}" is already used in GRN ${existingGrn.grnNo} (Outlet: ${existingGrn.teaOutletCode})! Each Batch No must be unique to one GRN.`
              });
            }
          }
        }

        const grnRecord = {
          grnNo: payload.grnNo,
          invoiceNo: payload.invoiceNo || '',
          yearCode: payload.yearCode || new Date().getFullYear().toString(),
          grnDate: payload.grnDate || (payload.createdAt ? payload.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
          teaOutletCode: payload.teaOutletCode || 'SA',
          items: items,
          totalAmount: totalAmount,
          totalQuantity: totalQuantity,
          createdAt: payload.createdAt || new Date().toISOString()
        };

        // Flat backward compatibility fields for single-item readers
        if (items.length > 0) {
          grnRecord.productCode = items[0].productCode;
          grnRecord.price = items[0].price;
          grnRecord.quantity = items[0].quantity;
          grnRecord.batchNo = items[0].batchNo;
          grnRecord.expiryDate = items[0].expiryDate;
        }

        db.grns.unshift(grnRecord);
        writeDb(db);

        // Async sync to Google Sheets if configured
        if (db.settings && db.settings.googleSheetWebhookUrl) {
          const flatRows = items.map(item => ({
            type: 'GRN',
            GRNNO: grnRecord.grnNo,
            InvoiceNo: grnRecord.invoiceNo,
            YearCode: grnRecord.yearCode,
            ProductCode: item.productCode,
            TeaOutletCode: grnRecord.teaOutletCode,
            Price: item.price,
            Quantity: item.quantity,
            ExpiryDate: item.expiryDate,
            BatchNo: item.batchNo
          }));
          syncToGoogleSheets(db.settings.googleSheetWebhookUrl, {
            action: 'ADD_GRN',
            rows: flatRows,
            row: flatRows[0] || {}
          });
        }

        return sendJson(res, 201, { success: true, grn: grnRecord });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // DELETE /api/invoices/:invoiceNo
    if (pathname.startsWith('/api/invoices/') && method === 'DELETE') {
      const invNo = decodeURIComponent(pathname.replace('/api/invoices/', ''));
      const db = readDb();
      db.invoices = (db.invoices || []).filter(inv => inv.invoiceNo !== invNo);
      writeDb(db);
      return sendJson(res, 200, { success: true, deleted: invNo });
    }

    // DELETE /api/grns/:grnNo
    if (pathname.startsWith('/api/grns/') && method === 'DELETE') {
      const grnNo = decodeURIComponent(pathname.replace('/api/grns/', ''));
      const db = readDb();
      db.grns = (db.grns || []).filter(g => g.grnNo !== grnNo);
      writeDb(db);
      return sendJson(res, 200, { success: true, deleted: grnNo });
    }

    // POST /api/grns/cost-price - Save/update cost price for a specific GRN, Outlet, Product & Batch
    if (pathname === '/api/grns/cost-price' && method === 'POST') {
      try {
        const { grnNo, outletCode, productCode, batchNo, costPrice } = await parseBody(req);
        const db = readDb();
        db.grns = db.grns || [];
        db.settings = db.settings || {};
        db.settings.grnCostPrices = db.settings.grnCostPrices || {};

        const price = Number(costPrice || 0);

        // 1. Save in settings lookup map: `${grnNo}___${outletCode}___${productCode}___${batchNo}`
        const key = `${grnNo}___${outletCode}___${productCode}___${batchNo}`;
        db.settings.grnCostPrices[key] = price;

        // 2. Save directly inside the GRN record
        if (grnNo && grnNo !== '-') {
          const targetGrn = db.grns.find(g => g.grnNo === grnNo);
          if (targetGrn) {
            if (Array.isArray(targetGrn.items)) {
              const it = targetGrn.items.find(i => 
                i.productCode === productCode && 
                String(i.batchNo || '').trim().toLowerCase() === String(batchNo || '').trim().toLowerCase()
              );
              if (it) {
                it.price = price;
                it.totalCost = price * Number(it.quantity || 0);
              }
            }
            if (targetGrn.productCode === productCode && String(targetGrn.batchNo || '').trim().toLowerCase() === String(batchNo || '').trim().toLowerCase()) {
              targetGrn.price = price;
              targetGrn.totalCost = price * Number(targetGrn.quantity || 0);
            }
          }
        }

        writeDb(db);
        return sendJson(res, 200, { success: true, grnNo, outletCode, productCode, batchNo, costPrice: price });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // POST /api/grns/issue-price - Save/update issue price for a specific GRN, Outlet, Product & Batch
    if (pathname === '/api/grns/issue-price' && method === 'POST') {
      try {
        const { grnNo, outletCode, productCode, batchNo, issuePrice } = await parseBody(req);
        const db = readDb();
        db.grns = db.grns || [];
        db.settings = db.settings || {};
        db.settings.grnIssuePrices = db.settings.grnIssuePrices || {};

        const price = Number(issuePrice || 0);

        // 1. Save in settings lookup map: `${grnNo}___${outletCode}___${productCode}___${batchNo}`
        const key = `${grnNo}___${outletCode}___${productCode}___${batchNo}`;
        db.settings.grnIssuePrices[key] = price;

        // 2. Save directly inside the GRN record
        if (grnNo && grnNo !== '-') {
          const targetGrn = db.grns.find(g => g.grnNo === grnNo);
          if (targetGrn) {
            if (Array.isArray(targetGrn.items)) {
              const it = targetGrn.items.find(i => 
                i.productCode === productCode && 
                String(i.batchNo || '').trim().toLowerCase() === String(batchNo || '').trim().toLowerCase()
              );
              if (it) it.issuePrice = price;
            }
            if (targetGrn.productCode === productCode && String(targetGrn.batchNo || '').trim().toLowerCase() === String(batchNo || '').trim().toLowerCase()) {
              targetGrn.issuePrice = price;
            }
          }
        }

        writeDb(db);
        return sendJson(res, 200, { success: true, grnNo, outletCode, productCode, batchNo, issuePrice: price });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // POST /api/products - Add/update product
    if (pathname === '/api/products' && method === 'POST') {
      try {
        const product = await parseBody(req);
        const db = readDb();
        db.products = db.products || [];
        const index = db.products.findIndex(p => p.code === product.code);
        if (index >= 0) {
          db.products[index] = { ...db.products[index], ...product };
        } else {
          db.products.push(product);
        }
        writeDb(db);
        return sendJson(res, 200, { success: true, product });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // DELETE /api/products/:code
    if (pathname.startsWith('/api/products/') && method === 'DELETE') {
      const prodCode = decodeURIComponent(pathname.replace('/api/products/', ''));
      const db = readDb();
      db.products = (db.products || []).filter(p => p.code !== prodCode);
      writeDb(db);
      return sendJson(res, 200, { success: true, deleted: prodCode });
    }

    // POST /api/outlets - Add/update outlet
    if (pathname === '/api/outlets' && method === 'POST') {
      try {
        const outlet = await parseBody(req);
        const db = readDb();
        db.outlets = db.outlets || [];
        const index = db.outlets.findIndex(o => o.code === outlet.code);
        if (index >= 0) {
          db.outlets[index] = { ...db.outlets[index], ...outlet };
        } else {
          db.outlets.push(outlet);
        }
        writeDb(db);
        return sendJson(res, 200, { success: true, outlet });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // DELETE /api/outlets/:code
    if (pathname.startsWith('/api/outlets/') && method === 'DELETE') {
      const outletCode = decodeURIComponent(pathname.replace('/api/outlets/', ''));
      const db = readDb();
      db.outlets = (db.outlets || []).filter(o => o.code !== outletCode);
      writeDb(db);
      return sendJson(res, 200, { success: true, deleted: outletCode });
    }

    // POST /api/settings - Update settings
    if (pathname === '/api/settings' && method === 'POST') {
      try {
        const newSettings = await parseBody(req);
        const db = readDb();
        db.settings = { ...(db.settings || {}), ...newSettings };
        writeDb(db);
        return sendJson(res, 200, { success: true, settings: db.settings });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // GET /api/export/invoices.csv - Exact columns requested by user
    if (pathname === '/api/export/invoices.csv' && method === 'GET') {
      const db = readDb();
      const headers = [
        'InvoiceNo',
        'YearCode',
        'CustomerCode',
        'WhatsappNumber',
        'PaymentType',
        'ProductCode',
        'ProductName',
        'TeaOutletCode',
        'Price',
        'Quantity',
        'DiscountValue',
        'ProductValue',
        'ExpiryDate',
        'BatchNo'
      ];

      const rows = [headers.join(',')];

      (db.invoices || []).forEach(inv => {
        (inv.items || []).forEach(item => {
          const row = [
            escapeCsv(inv.invoiceNo),
            escapeCsv(inv.yearCode),
            escapeCsv(inv.customerCode),
            escapeCsv(inv.whatsappNumber),
            escapeCsv(inv.paymentType || 'Cash'),
            escapeCsv(item.productCode),
            escapeCsv(item.productName),
            escapeCsv(inv.teaOutletCode),
            item.price !== undefined ? item.price : 0,
            item.quantity !== undefined ? item.quantity : 0,
            item.discountValue !== undefined ? item.discountValue : 0,
            item.productValue !== undefined ? item.productValue : 0,
            escapeCsv(item.expiryDate),
            escapeCsv(item.batchNo)
          ];
          rows.push(row.join(','));
        });
      });

      // UTF-8 BOM for proper opening in Excel
      const csvContent = '\uFEFF' + rows.join('\r\n');

      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="Tea_Invoices_Export.csv"'
      });
      return res.end(csvContent);
    }

    // GET /api/export/grns.csv - Exact columns requested by user (multi-line supported)
    if (pathname === '/api/export/grns.csv' && method === 'GET') {
      const db = readDb();
      const headers = [
        'GRNNO',
        'InvoiceNo',
        'YearCode',
        'ProductCode',
        'TeaOutletCode',
        'Price',
        'Quantity',
        'ExpiryDate',
        'BatchNo'
      ];

      const rows = [headers.join(',')];

      (db.grns || []).forEach(grn => {
        const items = (Array.isArray(grn.items) && grn.items.length > 0) ? grn.items : [{
          productCode: grn.productCode,
          price: grn.price,
          quantity: grn.quantity,
          expiryDate: grn.expiryDate,
          batchNo: grn.batchNo
        }];

        items.forEach(it => {
          const row = [
            escapeCsv(grn.grnNo),
            escapeCsv(grn.invoiceNo || ''),
            escapeCsv(grn.yearCode),
            escapeCsv(it.productCode),
            escapeCsv(grn.teaOutletCode),
            it.price !== undefined ? it.price : 0,
            it.quantity !== undefined ? it.quantity : 0,
            escapeCsv(it.expiryDate),
            escapeCsv(it.batchNo)
          ];
          rows.push(row.join(','));
        });
      });

      const csvContent = '\uFEFF' + rows.join('\r\n');

      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="Tea_GRN_Export.csv"'
      });
      return res.end(csvContent);
    }

    return sendJson(res, 404, { error: 'API route not found' });
  }

  // STATIC FILE SERVING
  let safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
  if (safePath === '/' || safePath === '\\') {
    safePath = '/index.html';
  }

  const filePath = path.join(PUBLIC_DIR, safePath);

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // Fallback to index.html for SPA routes
      const indexPath = path.join(PUBLIC_DIR, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(indexPath).pipe(res);
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
      }
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = getLocalIps();
  console.log(`\n======================================================`);
  console.log(`🍵 TEA CENTER POS & GRN SYSTEM STARTED SUCCESSFULLY!`);
  console.log(`======================================================`);
  console.log(`💻 Local PC Access:      http://localhost:${PORT}`);
  ips.forEach(ip => {
    console.log(`📱 Mobile/WiFi Access:   http://${ip}:${PORT}`);
  });
  console.log(`======================================================\n`);
});

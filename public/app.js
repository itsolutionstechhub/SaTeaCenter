// TEA CENTER - Multi-Outlet POS & GRN Frontend Controller

const state = {
  outlets: [],
  products: [],
  invoices: [],
  grns: [],
  settings: {
    shopName: 'CEYLON TEA CENTER',
    address: 'No. 45, Tea Garden Road, Kandy',
    phone: '077-1234567',
    googleSheetWebhookUrl: ''
  },
  serverIps: [],
  port: 3000,
  activeOutlet: '',
  currentInvoiceItems: [],
  currentGrnItems: [],
  lastSavedInvoice: null,
  isServerMode: true,
  currentUser: null,
  users: [
    { username: 'syadmin', password: '1234', role: 'syadmin', name: 'System Administrator' },
    { username: 'admin', password: '1234', role: 'admin', name: 'Administrator' },
    { username: 'user', password: '1234', role: 'user', name: 'Standard User' }
  ]
};

// ==========================================
// FIREBASE REALTIME CLOUD DATABASE ENGINE
// ==========================================
const firebaseConfig = {
  apiKey: "AIzaSyD4_Arjj9OEy_XQhi7_EhLZxUI3nUdBP2s",
  authDomain: "teacenter-1a0ce.firebaseapp.com",
  databaseURL: "https://teacenter-1a0ce-default-rtdb.firebaseio.com",
  projectId: "teacenter-1a0ce",
  storageBucket: "teacenter-1a0ce.firebasestorage.app",
  messagingSenderId: "678963512110",
  appId: "1:678963512110:web:eecd9e403295cb9c79b0bf"
};

let firebaseDb = null;
let isFirebaseOnline = false;
let isFirebaseInitialized = false;

// Safe list converter for Firebase data structures
function toSafeArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.filter(Boolean);
  if (typeof val === 'object') return Object.values(val).filter(Boolean);
  return [];
}

// Update Header Cloud Status Badge
function updateCloudBadge(status, text) {
  const badge = document.getElementById('cloudStatusBadge');
  const textEl = document.getElementById('cloudStatusText');
  if (!badge) return;
  badge.className = `cloud-badge ${status}`;
  if (textEl) textEl.innerText = text;
}

// Master Cloud Sync Helper (writes to Firebase Realtime DB)
async function cloudSync(nodeKey, val) {
  if (firebaseDb) {
    try {
      await firebaseDb.ref(nodeKey).set(val);
      return true;
    } catch (e) {
      console.warn(`[Firebase] Sync error for node "${nodeKey}":`, e);
    }
  }
  return false;
}

// Strictly validate GRN record (must have a valid, non-empty, non-dash GRN NO)
function isValidGrn(g) {
  if (!g || typeof g !== 'object') return false;
  if (!g.grnNo) return false;
  const num = String(g.grnNo).trim();
  return num !== '' && num !== '-' && num.toLowerCase() !== 'undefined' && num.toLowerCase() !== 'null';
}

// Default Seed Dataset for Initial Cloud Setup
const defaultSeedDatabase = {
  outlets: [
    { code: "SA", name: "Sarnia Tea Center Outlet" },
    { code: "DW", name: "Dickwella Tea Center Outlet" }
  ],
  products: [
    { code: "BOPF-500G", name: "BOPF Tea 500g", unit: "Packet", issuePrice: 7600 },
    { code: "DUST1-500G", name: "DUST 1 Tea 500g", unit: "Packet", issuePrice: 55 }
  ],
  users: [
    { username: "syadmin", password: "1234", role: "syadmin", name: "System Administrator" },
    { username: "admin", password: "1234", role: "admin", name: "Administrator" },
    { username: "user", password: "1234", role: "user", name: "Standard User" }
  ],
  settings: {
    shopName: "CEYLON TEA CENTER",
    address: "No. 45, Tea Garden Road, Kandy",
    phone: "077-1234567",
    googleSheetWebhookUrl: "",
    grnIssuePrices: {
      "GRN26-SA-0005___SA___DUST1-500G___2026/NO/06": 550,
      "GRN26-DW-0001___DW___BOPF-500G___2026/NO/07": 550
    },
    batchIssuePrices: {},
    grnCostPrices: {
      "GRN26-SA-0005___SA___DUST1-500G___2026/NO/06": 475
    }
  },
  grns: [
    {
      grnNo: "GRN26-SA-0005",
      invoiceNo: "1068",
      yearCode: "2026",
      grnDate: "2026-11-26",
      teaOutletCode: "SA",
      items: [
        {
          productCode: "DUST1-500G",
          productName: "DUST 1 Tea 500g",
          unit: "Packet",
          price: 475,
          quantity: 150,
          totalCost: 71250,
          batchNo: "2026/NO/06",
          expiryDate: "2027-11-26",
          issuePrice: 550
        }
      ],
      totalAmount: 71250,
      totalQuantity: 150,
      createdAt: "2026-11-26T08:05:10.944Z",
      productCode: "DUST1-500G",
      price: 475,
      quantity: 150,
      batchNo: "2026/NO/06",
      expiryDate: "2027-11-26",
      issuePrice: 550
    },
    {
      grnNo: "GRN26-DW-0001",
      yearCode: "2026",
      grnDate: "2026-11-15",
      productCode: "BOPF-500G",
      teaOutletCode: "DW",
      price: 450,
      quantity: 10,
      expiryDate: "2027-11-14",
      batchNo: "2026/NO/07",
      createdAt: "2026-11-15T02:21:42.353Z"
    },
    {
      grnNo: "GRN26-TC01-0003",
      yearCode: "2026",
      grnDate: "2026-11-13",
      productCode: "BOPF-500G",
      teaOutletCode: "TC-01",
      price: 450,
      quantity: 10,
      expiryDate: "2027-11-15",
      batchNo: "2026/NO/04",
      createdAt: "2026-11-13T13:36:44.887Z"
    },
    {
      grnNo: "GRN26-TC01-0002",
      yearCode: "2026",
      productCode: "DUST1-500G",
      teaOutletCode: "TC-01",
      price: 500,
      quantity: 10,
      expiryDate: "2027-11-13",
      batchNo: "2026/NO/04",
      createdAt: "2026-11-13T04:23:58.571Z"
    },
    {
      grnNo: "GRN26-TC01-0001",
      yearCode: "2026",
      productCode: "BOPF-500G",
      teaOutletCode: "TC-01",
      price: 450,
      quantity: 10,
      expiryDate: "2027-11-13",
      batchNo: "2026/NO/03",
      createdAt: "2026-11-13T04:22:55.871Z"
    }
  ],
  invoices: [
    {
      invoiceNo: "INV26-SA-0005",
      yearCode: "2026",
      customerCode: "CUST-001",
      whatsappNumber: "",
      teaOutletCode: "SA",
      paymentType: "Cash",
      items: [
        {
          productCode: "BOPF-500G",
          productName: "BOPF Tea 500g",
          price: 6500,
          quantity: 1,
          discountValue: 0,
          productValue: 6500,
          expiryDate: "2027-11-15",
          batchNo: "2026/NO/0"
        }
      ],
      totalAmount: 6500,
      totalDiscount: 0,
      createdAt: "2026-11-26T04:41:16.817Z"
    },
    {
      invoiceNo: "INV26-SA-0004",
      yearCode: "2026",
      customerCode: "CUST-001",
      whatsappNumber: "",
      teaOutletCode: "SA",
      paymentType: "Cash",
      items: [
        {
          productCode: "BOPF-500G",
          productName: "BOPF Tea 500g",
          price: 750,
          quantity: 1,
          discountValue: 0,
          productValue: 750,
          expiryDate: "2027-11-14",
          batchNo: "2026/NO/05"
        }
      ],
      totalAmount: 750,
      totalDiscount: 0,
      createdAt: "2026-11-26T04:35:28.733Z"
    },
    {
      invoiceNo: "INV26-SA-0003",
      yearCode: "2026",
      customerCode: "CUST-001",
      whatsappNumber: "0776730120",
      teaOutletCode: "SA",
      paymentType: "Bank Transfer",
      items: [
        {
          productCode: "BOPF-500G",
          productName: "BOPF Tea 500g",
          price: 750,
          quantity: 1,
          discountValue: 0,
          productValue: 750,
          expiryDate: "2027-11-14",
          batchNo: "2026/NO/05"
        }
      ],
      totalAmount: 750,
      totalDiscount: 0,
      createdAt: "2026-11-26T04:33:48.178Z"
    },
    {
      invoiceNo: "INV26-SA-0002",
      yearCode: "2026",
      customerCode: "CUST-001",
      whatsappNumber: "",
      teaOutletCode: "SA",
      items: [
        {
          productCode: "BOPF-500G",
          productName: "BOPF Tea 500g",
          price: 690,
          quantity: 2,
          discountValue: 0,
          productValue: 1380,
          expiryDate: "2027-11-25",
          batchNo: "2026/NO/09"
        }
      ],
      totalAmount: 1380,
      totalDiscount: 0,
      createdAt: "2026-11-25T08:44:27.394Z"
    },
    {
      invoiceNo: "INV26-SA-0001",
      yearCode: "2026",
      customerCode: "CUST-001",
      whatsappNumber: "",
      teaOutletCode: "SA",
      items: [
        {
          productCode: "BOPF-500G",
          productName: "BOPF Tea 500g",
          price: 600,
          quantity: 2,
          discountValue: 0,
          productValue: 1200,
          expiryDate: "2027-11-15",
          batchNo: "2026/NO/0"
        }
      ],
      totalAmount: 1200,
      totalDiscount: 0,
      createdAt: "2026-11-24T10:51:47.564Z"
    }
  ]
};

// Seed Firebase if empty
async function seedFirebaseFromLocal() {
  if (!firebaseDb) return;
  const seedPayload = {
    outlets: state.outlets.length > 0 ? state.outlets : defaultSeedDatabase.outlets,
    products: state.products.length > 0 ? state.products : defaultSeedDatabase.products,
    invoices: state.invoices.length > 0 ? state.invoices : defaultSeedDatabase.invoices,
    grns: state.grns.length > 0 ? state.grns : defaultSeedDatabase.grns,
    settings: (state.settings && state.settings.shopName) ? state.settings : defaultSeedDatabase.settings,
    users: state.users.length > 0 ? state.users : defaultSeedDatabase.users
  };
  try {
    await firebaseDb.ref().set(seedPayload);
    console.log('✅ Firebase initialized with seed data!');
  } catch (e) {
    console.error('Error seeding Firebase:', e);
  }
}

// Live Realtime Cloud Synchronization Initializer
function initFirebaseSync() {
  if (typeof firebase === 'undefined') {
    console.warn('[Firebase] SDK not loaded, using local/fallback mode.');
    updateCloudBadge('offline', 'Local Mode');
    return;
  }

  try {
    if (!firebase.apps || !firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    firebaseDb = firebase.database();

    // Live Connection State Monitor
    firebaseDb.ref('.info/connected').on('value', (snap) => {
      if (snap.val() === true) {
        isFirebaseOnline = true;
        updateCloudBadge('online', '☁️ Cloud Live');
      } else {
        isFirebaseOnline = false;
        updateCloudBadge('offline', '☁️ Connecting...');
      }
    });

    // Real-Time Database State Sync
    firebaseDb.ref().on('value', async (snapshot) => {
      const data = snapshot.val();

      // If Cloud Database has no outlets yet, seed it automatically
      if (!data || !data.outlets || Object.keys(data.outlets).length === 0) {
        console.log('[Firebase] Cloud DB empty. Seeding initial data...');
        await seedFirebaseFromLocal();
        return;
      }

      state.outlets = toSafeArray(data.outlets);
      state.products = toSafeArray(data.products);
      state.invoices = toSafeArray(data.invoices);

      // Clean and remove any GRN record that lacks a valid GRN NO
      const rawGrns = toSafeArray(data.grns);
      const validGrns = rawGrns.filter(isValidGrn);
      if (validGrns.length !== rawGrns.length) {
        console.log(`[Firebase] Purged ${rawGrns.length - validGrns.length} invalid GRN records missing GRN NO.`);
        cloudSync('grns', validGrns);
      }
      state.grns = validGrns;
      if (data.settings) {
        state.settings = { ...state.settings, ...data.settings };
      }
      if (data.users) {
        state.users = toSafeArray(data.users);
      }

      saveLocalState();

      if (state.outlets.length > 0) {
        if (!state.activeOutlet || !state.outlets.some(o => o.code === state.activeOutlet)) {
          state.activeOutlet = state.outlets[0].code;
        }
      }

      populateOutletSelectors();
      populateProductSelectors();
      generateNextInvoiceNo();
      generateNextGrnNo();
      renderAll();
    });

    isFirebaseInitialized = true;
  } catch (err) {
    console.error('[Firebase] Init error:', err);
    updateCloudBadge('offline', 'Cloud Error');
  }
}

// Initial App Boot
document.addEventListener('DOMContentLoaded', async () => {
  // Purge any legacy business data from browser localStorage (LocalStorage is strictly reserved for Login Session)
  try {
    localStorage.removeItem('teacenter_data');
    localStorage.removeItem('teacenter_users');
  } catch (e) {}

  await loadData();
  // Strictly purge any invalid GRN records missing GRN NO
  if (state.grns && state.grns.some(g => !isValidGrn(g))) {
    state.grns = state.grns.filter(isValidGrn);
    cloudSync('grns', state.grns);
  }
  setupDefaults();
  renderAll();
  initAuth();
  initFirebaseSync();
});

// Load Data from Server or Firebase Realtime Cloud Database
async function loadData() {
  try {
    const res = await fetch('/api/data');
    if (!res.ok) throw new Error('Server not reachable');
    const data = await res.json();
    state.outlets = data.outlets || [];
    state.products = data.products || [];
    state.invoices = data.invoices || [];
    state.grns = (data.grns || []).filter(isValidGrn);
    state.settings = data.settings || state.settings;
    if (data.users && Array.isArray(data.users)) {
      data.users.forEach(u => {
        const existing = state.users.find(eu => eu.username.toLowerCase() === u.username.toLowerCase());
        if (existing) {
          existing.role = u.role;
          existing.name = u.name;
        } else {
          state.users.push({ ...u, password: '1234' });
        }
      });
    }
    state.serverIps = data.serverIps || [];
    state.port = data.port || 3000;
    state.isServerMode = true;
  } catch (err) {
    console.info('[App] Server API not reachable. Operating with Firebase Realtime Cloud Database directly.');
    state.isServerMode = false;
  }

  // Set default active outlet if exists
  if (state.outlets.length > 0) {
    if (!state.activeOutlet || !state.outlets.some(o => o.code === state.activeOutlet)) {
      state.activeOutlet = state.outlets[0].code;
    }
  }
}

function saveLocalState() {
  // Business data (outlets, products, invoices, grns, settings, users) is strictly
  // synchronized with Firebase Realtime Cloud Database and Server DB.
  // LocalStorage is strictly reserved ONLY for user Login Session (tea_currentUser).
}

function seedInitialData() {
  state.outlets = [];
  state.products = [];
  saveLocalState();
}

// Tab Switching with Strict Role-Based Permissions
function switchTab(tabId) {
  // Permission Guard
  if (state.currentUser) {
    const role = state.currentUser.role || 'user';
    const rolePermissions = {
      syadmin: ['dashboard', 'invoice', 'grn', 'stock', 'reports', 'settings'],
      admin: ['dashboard', 'invoice', 'grn', 'stock', 'reports'],
      user: ['dashboard', 'invoice']
    };
    const allowed = rolePermissions[role] || ['dashboard', 'invoice'];
    if (!allowed.includes(tabId)) {
      alert(`⛔ Access Denied!\nYour account role (${role}) does not have permission to access the "${tabId.toUpperCase()}" tab.`);
      return;
    }
  }

  document.querySelectorAll('.tab-pane').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));

  const targetTab = document.getElementById(`tab-${tabId}`);
  if (targetTab) targetTab.classList.add('active');

  // Activate button
  const buttons = document.querySelectorAll('.nav-btn');
  buttons.forEach(btn => {
    if (btn.getAttribute('onclick')?.includes(tabId) || btn.id === `nav-tab-${tabId}`) {
      btn.classList.add('active');
    }
  });

  // Tab specific refreshes
  if (tabId === 'stock') renderStockTable();
  if (tabId === 'reports') renderAllInvoicesTable();
  if (tabId === 'dashboard') renderDashboard();
  if (tabId === 'invoice') generateNextInvoiceNo();
  if (tabId === 'grn') {
    generateNextGrnNo();
    renderGrnItemsTable();
    renderRecentGrns();
  }
}

// ========================================================
// AUTHENTICATION & ROLE-BASED ACCESS CONTROL
// ========================================================
function initAuth() {
  // Login Session is kept in localStorage (tea_currentUser)
  const storedUser = localStorage.getItem('tea_currentUser');
  if (storedUser) {
    try {
      const u = JSON.parse(storedUser);
      // Validate that user still exists in our roster
      const match = state.users.find(usr => usr.username.toLowerCase() === u.username.toLowerCase());
      if (match) {
        state.currentUser = { username: match.username, role: match.role, name: match.name };
      } else {
        state.currentUser = u;
      }
      hideLoginOverlay();
      applyUserPermissions(state.currentUser);
      return;
    } catch (e) {
      localStorage.removeItem('tea_currentUser');
    }
  }

  // Not logged in -> Show Login Screen
  showLoginOverlay();
}

function showLoginOverlay() {
  const overlay = document.getElementById('loginOverlay');
  if (overlay) {
    overlay.style.display = 'flex';
  }
  const uInput = document.getElementById('loginUsername');
  if (uInput) {
    setTimeout(() => uInput.focus(), 150);
  }
}

function hideLoginOverlay() {
  const overlay = document.getElementById('loginOverlay');
  if (overlay) {
    overlay.style.display = 'none';
  }
}

// Quick Fill Demo Credentials (syadmin, admin, user)
function quickFillLogin(username, password) {
  const uInput = document.getElementById('loginUsername');
  const pInput = document.getElementById('loginPassword');
  if (uInput) uInput.value = username;
  if (pInput) pInput.value = password;
  const errBox = document.getElementById('loginErrorMsg');
  if (errBox) errBox.style.display = 'none';
}

function togglePasswordVisibility(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  if (input.type === 'password') {
    input.type = 'text';
    if (btn) btn.innerText = '🙈';
  } else {
    input.type = 'password';
    if (btn) btn.innerText = '👁️';
  }
}

// Handle Login Submission
async function handleLoginSubmit(e) {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errBox = document.getElementById('loginErrorMsg');
  const submitBtn = document.getElementById('loginSubmitBtn');

  if (errBox) errBox.style.display = 'none';
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerText = 'Signing In...';
  }

  try {
    let authenticatedUser = null;

    if (state.isServerMode) {
      try {
        const res = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          authenticatedUser = data.user;
        } else if (res.status === 404 || (data && data.error === 'API route not found')) {
          // If server was started before route update, seamlessly authenticate using local user roster
          const localMatch = state.users.find(u => 
            u.username.toLowerCase() === username.toLowerCase() && 
            String(u.password) === String(password)
          );
          if (!localMatch) throw new Error('Invalid username or password');
          authenticatedUser = { username: localMatch.username, role: localMatch.role, name: localMatch.name };
        } else {
          throw new Error(data.error || 'Invalid credentials');
        }
      } catch (srvErr) {
        if (srvErr.message === 'Invalid username or password') {
          throw srvErr;
        }
        // Fallback to local authentication
        const localMatch = state.users.find(u => 
          u.username.toLowerCase() === username.toLowerCase() && 
          String(u.password) === String(password)
        );
        if (!localMatch) throw new Error('Invalid username or password');
        authenticatedUser = { username: localMatch.username, role: localMatch.role, name: localMatch.name };
      }
    } else {
      // Offline Local Mode
      const localMatch = state.users.find(u => 
        u.username.toLowerCase() === username.toLowerCase() && 
        String(u.password) === String(password)
      );
      if (!localMatch) throw new Error('Invalid username or password');
      authenticatedUser = { username: localMatch.username, role: localMatch.role, name: localMatch.name };
    }

    // Login successful
    state.currentUser = authenticatedUser;
    localStorage.setItem('tea_currentUser', JSON.stringify(authenticatedUser));

    hideLoginOverlay();
    applyUserPermissions(authenticatedUser);

    // If default password is still 1234, offer to change it
    if (password === '1234') {
      setTimeout(() => {
        const changeNow = confirm(`👋 Welcome ${authenticatedUser.username}!\n\nYour password is currently set to the default: 1234.\nWould you like to change your password now?`);
        if (changeNow) {
          openChangePasswordModal();
        }
      }, 350);
    }
  } catch (err) {
    if (errBox) {
      errBox.innerText = `❌ ${err.message || 'Invalid username or password'}`;
      errBox.style.display = 'block';
    }
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerText = '🔐 Sign In';
    }
  }
}

// Logout Current User
function logoutUser() {
  if (!confirm('Are you sure you want to log out?')) return;
  state.currentUser = null;
  localStorage.removeItem('tea_currentUser');
  const uInput = document.getElementById('loginUsername');
  const pInput = document.getElementById('loginPassword');
  if (uInput) uInput.value = '';
  if (pInput) pInput.value = '';
  const errBox = document.getElementById('loginErrorMsg');
  if (errBox) errBox.style.display = 'none';
  showLoginOverlay();
}

// Apply User Role Permissions & Tabs
function applyUserPermissions(user) {
  if (!user) return;
  const role = user.role || 'user';

  // Role permissions per user request:
  // syadmin: Settings, Reports & Excel, Stock Inventory, New GRN, New Invoice, Dashboard
  // admin: Reports & Excel, Stock Inventory, New GRN, New Invoice, Dashboard (No Settings)
  // user: New Invoice, Dashboard only
  const permissions = {
    syadmin: ['dashboard', 'invoice', 'grn', 'stock', 'reports', 'settings'],
    admin: ['dashboard', 'invoice', 'grn', 'stock', 'reports'],
    user: ['dashboard', 'invoice']
  };

  const allowedTabs = permissions[role] || ['dashboard', 'invoice'];

  const allTabs = ['dashboard', 'invoice', 'grn', 'stock', 'reports', 'settings'];
  allTabs.forEach(t => {
    const btn = document.getElementById(`nav-tab-${t}`);
    if (btn) {
      btn.style.display = allowedTabs.includes(t) ? '' : 'none';
    }
  });

  // Role badge in header
  const roleTag = document.getElementById('userRoleTag');
  if (roleTag) {
    let icon = '👤';
    let roleLabel = 'Standard User';
    if (role === 'syadmin') {
      icon = '👑';
      roleLabel = 'System Admin';
    } else if (role === 'admin') {
      icon = '🛡️';
      roleLabel = 'Admin';
    }
    roleTag.innerHTML = `${icon} <strong>${user.username}</strong> <span style="font-size:0.75rem; opacity:0.85;">(${roleLabel})</span>`;
  }

  // Dashboard quick actions
  const grnQuick = document.getElementById('quickBtnGrn');
  const invCsvQuick = document.getElementById('quickBtnInvCsv');
  const grnCsvQuick = document.getElementById('quickBtnGrnCsv');
  if (grnQuick) grnQuick.style.display = allowedTabs.includes('grn') ? '' : 'none';
  if (invCsvQuick) invCsvQuick.style.display = allowedTabs.includes('reports') ? '' : 'none';
  if (grnCsvQuick) grnCsvQuick.style.display = allowedTabs.includes('reports') ? '' : 'none';

  // If user is currently on an unauthorized tab, redirect to first allowed tab
  const activePane = document.querySelector('.tab-pane.active');
  const curTabId = activePane ? activePane.id.replace('tab-', '') : 'dashboard';
  if (!allowedTabs.includes(curTabId)) {
    switchTab(allowedTabs[0] || 'dashboard');
  }
}

// Change Password Modal & Handler
function openChangePasswordModal() {
  if (!state.currentUser) return;
  document.getElementById('cpUsername').value = state.currentUser.username;
  document.getElementById('cpOldPassword').value = '';
  document.getElementById('cpNewPassword').value = '';
  document.getElementById('cpConfirmPassword').value = '';

  const errBox = document.getElementById('cpErrorMsg');
  const succBox = document.getElementById('cpSuccessMsg');
  if (errBox) errBox.style.display = 'none';
  if (succBox) succBox.style.display = 'none';

  document.getElementById('changePasswordModal').classList.add('active');
  document.getElementById('cpOldPassword').focus();
}

function closeChangePasswordModal() {
  document.getElementById('changePasswordModal').classList.remove('active');
}

async function handleChangePasswordSubmit(e) {
  e.preventDefault();
  const username = state.currentUser.username;
  const oldPassword = document.getElementById('cpOldPassword').value;
  const newPassword = document.getElementById('cpNewPassword').value;
  const confirmPassword = document.getElementById('cpConfirmPassword').value;

  const errBox = document.getElementById('cpErrorMsg');
  const succBox = document.getElementById('cpSuccessMsg');
  if (errBox) errBox.style.display = 'none';
  if (succBox) succBox.style.display = 'none';

  if (newPassword !== confirmPassword) {
    errBox.innerText = '❌ New password and confirmation do not match!';
    errBox.style.display = 'block';
    return;
  }
  if (newPassword.length < 4) {
    errBox.innerText = '❌ New password must be at least 4 characters!';
    errBox.style.display = 'block';
    return;
  }

  const btn = document.getElementById('cpSubmitBtn');
  btn.disabled = true;
  btn.innerText = 'Updating...';

  try {
    if (state.isServerMode) {
      try {
        const res = await fetch('/api/change-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, oldPassword, newPassword })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok && res.status !== 404) throw new Error(data.error || 'Failed to update password');
      } catch (srvErr) {
        if (!srvErr.message.includes('API route not found') && !srvErr.message.includes('fetch')) {
          throw srvErr;
        }
      }
    }

    // Update in local state & Firebase Cloud
    const userIndex = state.users.findIndex(u => u.username.toLowerCase() === username.toLowerCase());
    if (userIndex !== -1) {
      state.users[userIndex].password = newPassword;
      await cloudSync('users', state.users);
    }

    succBox.innerText = '✅ Password changed successfully! Use your new password next time you log in.';
    succBox.style.display = 'block';

    setTimeout(() => {
      closeChangePasswordModal();
    }, 1500);
  } catch (err) {
    errBox.innerText = `❌ ${err.message}`;
    errBox.style.display = 'block';
  } finally {
    btn.disabled = false;
    btn.innerText = '💾 Update Password';
  }
}

// Admin Reset Password Modal & Handler (for syadmin)
function openAdminResetPasswordModal(targetUser) {
  document.getElementById('arpTargetUser').value = targetUser;
  document.getElementById('arpNewPassword').value = '';
  const errBox = document.getElementById('arpErrorMsg');
  if (errBox) errBox.style.display = 'none';
  document.getElementById('adminResetPasswordModal').classList.add('active');
  document.getElementById('arpNewPassword').focus();
}

function closeAdminResetPasswordModal() {
  document.getElementById('adminResetPasswordModal').classList.remove('active');
}

async function handleAdminResetPasswordSubmit(e) {
  e.preventDefault();
  const targetUsername = document.getElementById('arpTargetUser').value;
  const newPassword = document.getElementById('arpNewPassword').value.trim();
  const errBox = document.getElementById('arpErrorMsg');

  if (errBox) errBox.style.display = 'none';
  if (newPassword.length < 4) {
    errBox.innerText = '❌ Password must be at least 4 characters!';
    errBox.style.display = 'block';
    return;
  }

  try {
    if (state.isServerMode) {
      try {
        const res = await fetch('/api/users/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetUsername, newPassword })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok && res.status !== 404) throw new Error(data.error || 'Failed to reset password');
      } catch (srvErr) {
        if (!srvErr.message.includes('API route not found') && !srvErr.message.includes('fetch')) {
          throw srvErr;
        }
      }
    }

    const idx = state.users.findIndex(u => u.username.toLowerCase() === targetUsername.toLowerCase());
    if (idx !== -1) {
      state.users[idx].password = newPassword;
      await cloudSync('users', state.users);
    }

    alert(`✅ Password for "${targetUsername}" has been reset to: ${newPassword}`);
    closeAdminResetPasswordModal();
  } catch (err) {
    if (errBox) {
      errBox.innerText = `❌ ${err.message}`;
      errBox.style.display = 'block';
    }
  }
}

// Setup Form Defaults
function setupDefaults() {
  const currentYear = new Date().getFullYear().toString();
  document.getElementById('invYearCode').value = currentYear;
  
  const todayStr = new Date().toISOString().split('T')[0];
  const grnDateEl = document.getElementById('grnDate');
  if (grnDateEl) grnDateEl.value = todayStr;
  const grnYearEl = document.getElementById('grnYearCode');
  if (grnYearEl) grnYearEl.value = currentYear;

  const nextYearDate = new Date();
  nextYearDate.setFullYear(nextYearDate.getFullYear() + 1);
  const nextYearStr = nextYearDate.toISOString().split('T')[0];

  document.getElementById('itemExpiryDate').value = nextYearStr;
  document.getElementById('grnExpiryDate').value = nextYearStr;

  populateOutletSelectors();
  populateProductSelectors();
  generateNextInvoiceNo();
  generateNextGrnNo();
  renderSettingsForm();
}

// Payment badge helper
function getPaymentBadgeHtml(paymentType) {
  const pt = paymentType || 'Cash';
  let badgeClass = 'badge-cash';
  if (pt === 'Card') badgeClass = 'badge-card';
  else if (pt === 'Bank Transfer') badgeClass = 'badge-bank';
  else if (pt === 'Credit') badgeClass = 'badge-credit';
  return `<span class="badge ${badgeClass}" style="font-size:0.75rem; padding: 2px 6px;">${pt}</span>`;
}

// Select Payment Type (Cash, Card, Bank Transfer, Credit)
function selectPaymentType(type) {
  const hiddenInput = document.getElementById('invPaymentType');
  if (hiddenInput) hiddenInput.value = type;

  document.querySelectorAll('.pay-btn').forEach(btn => {
    if (btn.getAttribute('data-type') === type) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

// Populate Outlets
function populateOutletSelectors() {
  const activeSelect = document.getElementById('activeOutletSelect');
  const invSelect = document.getElementById('invOutletCode');
  const grnSelect = document.getElementById('grnOutletCode');
  const stockFilter = document.getElementById('stockOutletFilter');

  const optionsHtml = state.outlets.map(o => `<option value="${o.code}">${o.code} - ${o.name}</option>`).join('');

  if (activeSelect) activeSelect.innerHTML = `<option value="ALL">All Outlets</option>` + optionsHtml;

  const curOutlet = (state.activeOutlet && state.activeOutlet !== 'ALL') ? state.activeOutlet : (state.outlets[0]?.code || 'SA');

  if (invSelect) {
    if (invSelect.tagName === 'SELECT') {
      invSelect.innerHTML = optionsHtml;
      invSelect.value = curOutlet;
    } else {
      invSelect.value = curOutlet;
    }
  }

  const invBadge = document.getElementById('invActiveOutletBadge');
  if (invBadge) {
    const oObj = state.outlets.find(o => o.code === curOutlet);
    invBadge.innerText = `🏬 Outlet: ${curOutlet}${oObj ? ' (' + oObj.name + ')' : ''}`;
  }

  if (stockFilter && stockFilter.tagName === 'SELECT') {
    stockFilter.innerHTML = `<option value="ALL">All Outlets</option>` + optionsHtml;
  }

  if (grnSelect) {
    if (grnSelect.tagName === 'SELECT') {
      grnSelect.innerHTML = optionsHtml;
      grnSelect.value = curOutlet;
    } else {
      grnSelect.value = curOutlet;
    }
  }

  const grnBadge = document.getElementById('grnOutletBadge');
  if (grnBadge) {
    const oObj = state.outlets.find(o => o.code === curOutlet);
    grnBadge.innerText = `Receiving Outlet: ${curOutlet}${oObj ? ' (' + oObj.name + ')' : ''}`;
  }

  if (state.activeOutlet && activeSelect) {
    activeSelect.value = state.activeOutlet;
    if (stockFilter && stockFilter.tagName === 'SELECT') stockFilter.value = state.activeOutlet;
  }
}

// Populate Products (Step 3: Shows Product Name prominently)
function populateProductSelectors() {
  const itemSelect = document.getElementById('itemProductCode');
  const grnSelect = document.getElementById('grnProductCode');

  if (itemSelect) {
    itemSelect.innerHTML = `<option value="">-- Choose Product Name --</option>` + 
      state.products.map(p => {
        const priceTag = (p.issuePrice && p.issuePrice > 0) ? ` - Rs. ${Number(p.issuePrice).toFixed(2)}` : '';
        return `<option value="${p.code}">${p.name} [Code: ${p.code}] (${p.unit || 'Packet'}${priceTag})</option>`;
      }).join('');
  }

  if (grnSelect) {
    grnSelect.innerHTML = `<option value="">-- Choose Tea Product --</option>` + 
      state.products.map(p => {
        return `<option value="${p.code}">${p.name} [Code: ${p.code}] (${p.unit || 'Packet'})</option>`;
      }).join('');
  }
}

// Calculate Current Stock for an Outlet, Product, and optional BatchNo
function calculateCurrentStock(productCode, outletCode, batchNo = null) {
  let inQty = 0;
  let outQty = 0;

  const targetBatch = batchNo ? String(batchNo).trim() : null;

  // GRN Additions (Supports both multi-line items and legacy flat records)
  state.grns.forEach(g => {
    if (!isValidGrn(g)) return;
    const matchOutlet = !outletCode || outletCode === 'ALL' || g.teaOutletCode === outletCode;
    if (matchOutlet) {
      if (Array.isArray(g.items) && g.items.length > 0) {
        g.items.forEach(it => {
          if (it.productCode === productCode) {
            const matchBatch = !targetBatch || String(it.batchNo || '').trim() === targetBatch;
            if (matchBatch) {
              inQty += Number(it.quantity || 0);
            }
          }
        });
      } else if (g.productCode === productCode) {
        const matchBatch = !targetBatch || String(g.batchNo || '').trim() === targetBatch;
        if (matchBatch) {
          inQty += Number(g.quantity || 0);
        }
      }
    }
  });

  // Invoice Reductions
  state.invoices.forEach(inv => {
    const matchOutlet = !outletCode || outletCode === 'ALL' || inv.teaOutletCode === outletCode;
    if (matchOutlet) {
      (inv.items || []).forEach(it => {
        if (it.productCode === productCode) {
          const matchBatch = !targetBatch || String(it.batchNo || '').trim() === targetBatch;
          if (matchBatch) {
            outQty += Number(it.quantity || 0);
          }
        }
      });
    }
  });

  return inQty - outQty;
}

// Active Outlet Change in Header (Master Home Bar Control)
function onActiveOutletChange() {
  state.activeOutlet = document.getElementById('activeOutletSelect').value;
  const currentOutlet = (state.activeOutlet && state.activeOutlet !== 'ALL') ? state.activeOutlet : (state.outlets[0]?.code || 'SA');

  const invEl = document.getElementById('invOutletCode');
  if (invEl) invEl.value = currentOutlet;
  const grnEl = document.getElementById('grnOutletCode');
  if (grnEl) grnEl.value = currentOutlet;

  const invBadge = document.getElementById('invActiveOutletBadge');
  if (invBadge) {
    const oObj = state.outlets.find(o => o.code === currentOutlet);
    invBadge.innerText = `🏬 Outlet: ${currentOutlet}${oObj ? ' (' + oObj.name + ')' : ''}`;
  }

  const stockEl = document.getElementById('stockOutletFilter');
  if (stockEl) stockEl.value = state.activeOutlet;

  generateNextInvoiceNo();
  generateNextGrnNo();
  renderDashboard();
  renderStockTable();
  renderRecentGrns();
}

// Auto Generate Next Invoice Number
function generateNextInvoiceNo() {
  const currentOutlet = (state.activeOutlet && state.activeOutlet !== 'ALL') ? state.activeOutlet : (state.outlets[0]?.code || 'SA');
  const invOutletInput = document.getElementById('invOutletCode');
  if (invOutletInput) invOutletInput.value = currentOutlet;
  const outlet = currentOutlet;

  const currentYear = new Date().getFullYear().toString();
  const yearInput = document.getElementById('invYearCode');
  if (yearInput) yearInput.value = currentYear;
  const year = yearInput ? yearInput.value : currentYear;
  const yearShort = year.length >= 4 ? year.substring(2) : year;

  const invBadge = document.getElementById('invActiveOutletBadge');
  if (invBadge) {
    const oObj = state.outlets.find(o => o.code === outlet);
    invBadge.innerText = `🏬 Outlet: ${outlet}${oObj ? ' (' + oObj.name + ')' : ''}`;
  }

  // Count existing invoices for this outlet
  const outletInvoices = state.invoices.filter(i => i.teaOutletCode === outlet);
  let maxSeq = 0;
  outletInvoices.forEach(i => {
    const parts = (i.invoiceNo || '').split('-');
    if (parts.length >= 3) {
      const num = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(num) && num > maxSeq) maxSeq = num;
    }
  });

  const nextSeq = String(Math.max(outletInvoices.length + 1, maxSeq + 1)).padStart(4, '0');
  const invNoInput = document.getElementById('invInvoiceNo');
  if (invNoInput) invNoInput.value = `INV${yearShort}-${outlet.replace('-', '')}-${nextSeq}`;
}

// Auto Generate Next GRN Number & Set Auto Date / Year
function generateNextGrnNo() {
  const currentActive = (state.activeOutlet && state.activeOutlet !== 'ALL') ? state.activeOutlet : (state.outlets[0]?.code || 'SA');
  const outletInput = document.getElementById('grnOutletCode');
  if (outletInput) outletInput.value = currentActive;
  const outlet = currentActive;

  const now = new Date();
  const yearFull = now.getFullYear().toString();
  const yearShort = yearFull.substring(2);
  const todayStr = now.toISOString().split('T')[0];

  const dateInput = document.getElementById('grnDate');
  if (dateInput) dateInput.value = todayStr;

  const yearInput = document.getElementById('grnYearCode');
  if (yearInput) yearInput.value = yearFull;

  const grnBadge = document.getElementById('grnOutletBadge');
  if (grnBadge) {
    const oObj = state.outlets.find(o => o.code === outlet);
    grnBadge.innerText = `Receiving Outlet: ${outlet}${oObj ? ' (' + oObj.name + ')' : ''}`;
  }

  // Calculate highest sequence number for this outlet
  const outletGrns = state.grns.filter(g => g.teaOutletCode === outlet);
  let maxSeq = 0;
  outletGrns.forEach(g => {
    const parts = (g.grnNo || '').split('-');
    if (parts.length >= 3) {
      const num = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(num) && num > maxSeq) maxSeq = num;
    }
  });

  const nextSeq = String(Math.max(outletGrns.length + 1, maxSeq + 1)).padStart(4, '0');
  const grnNoInput = document.getElementById('grnGRNNO');
  if (grnNoInput) grnNoInput.value = `GRN${yearShort}-${outlet.replace('-', '')}-${nextSeq}`;
}

// Product selection in Invoice Line Item (Step 3)
function onItemProductSelect() {
  const code = document.getElementById('itemProductCode').value;
  const currentActive = (state.activeOutlet && state.activeOutlet !== 'ALL') ? state.activeOutlet : (state.outlets[0]?.code || 'SA');
  const outlet = document.getElementById('invOutletCode')?.value || currentActive;
  const product = state.products.find(p => p.code === code);

  const unitBadge = document.getElementById('itemUnitBadge');
  const batchSelect = document.getElementById('itemBatchSelect');

  if (product) {
    document.getElementById('itemProductName').value = product.name;
    if (unitBadge) unitBadge.innerText = `(${product.unit || 'Units'})`;

    // Populate available batches from GRN for this product and outlet
    const availableBatches = getAvailableBatches(code, outlet);
    
    if (batchSelect) {
      if (availableBatches.length > 0) {
        batchSelect.innerHTML = `<option value="">-- Choose Batch No (${availableBatches.length} Available) --</option>` +
          availableBatches.map(b => {
            const stockLabel = (b.stock <= 0) ? `Stock: 0 (Out of Stock - Blocked)` : `Stock: ${b.stock} ${product.unit || 'Units'}`;
            return `<option value="${b.batchNo}" data-grn="${b.grnNo}" data-exp="${b.expiryDate}" data-stock="${b.stock}">${b.batchNo} | GRN: ${b.grnNo} | ${stockLabel} | Exp: ${b.expiryDate || 'N/A'}</option>`;
          }).join('');

        // Auto select first batch with stock > 0, or first batch
        const firstGood = availableBatches.find(b => b.stock > 0) || availableBatches[0];
        let chosenBatch = null;
        let chosenGrn = '';
        if (firstGood) {
          batchSelect.value = firstGood.batchNo;
          document.getElementById('itemBatchNo').value = firstGood.batchNo;
          document.getElementById('itemExpiryDate').value = firstGood.expiryDate || '';
          updateInvoiceItemStockBadge(code, outlet, firstGood.batchNo, product.unit);
          chosenBatch = firstGood.batchNo;
          chosenGrn = firstGood.grnNo || '';
        }

        // Auto-fill Unit Price from Issue Price (GRN No, Outlet, Product Code, Batch No)
        const autoPrice = getIssuePrice(chosenGrn, outlet, code, chosenBatch) || product.issuePrice || 0;
        if (autoPrice > 0) {
          document.getElementById('itemPrice').value = autoPrice;
        }
      } else {
        batchSelect.innerHTML = `<option value="">-- No GRN Batches Found --</option>`;
        document.getElementById('itemBatchNo').value = '';
        document.getElementById('itemExpiryDate').value = '';
        updateInvoiceItemStockBadge(code, outlet, null, product.unit);

        const autoPrice = getIssuePrice('-', outlet, code, null) || product.issuePrice || 0;
        if (autoPrice > 0) {
          document.getElementById('itemPrice').value = autoPrice;
        }
      }
    }
  } else {
    if (unitBadge) unitBadge.innerText = '';
    if (batchSelect) batchSelect.innerHTML = `<option value="">-- Choose Batch No --</option>`;
    document.getElementById('itemProductName').value = '';
    document.getElementById('itemBatchNo').value = '';
    document.getElementById('itemExpiryDate').value = '';
    document.getElementById('itemPrice').value = '';
    document.getElementById('itemStockStatus').innerText = 'Select product to check stock';
    document.getElementById('itemStockStatus').className = 'stock-tag';
  }
  calculateItemValue();
}

// Find available batches for a product at a specific outlet
function getAvailableBatches(productCode, outletCode) {
  const map = new Map();
  state.grns.forEach(g => {
    if (!outletCode || outletCode === 'ALL' || g.teaOutletCode === outletCode) {
      const processItem = (pCode, bNo, exp) => {
        if (pCode === productCode) {
          const b = (bNo || '').trim();
          if (b && !map.has(b)) {
            const stock = calculateCurrentStock(productCode, outletCode, b);
            map.set(b, {
              grnNo: g.grnNo || '',
              batchNo: b,
              expiryDate: exp || '',
              stock: stock
            });
          }
        }
      };

      if (Array.isArray(g.items) && g.items.length > 0) {
        g.items.forEach(it => processItem(it.productCode, it.batchNo, it.expiryDate));
      } else if (g.productCode) {
        processItem(g.productCode, g.batchNo, g.expiryDate);
      }
    }
  });
  return Array.from(map.values());
}

// Step 4: Batch No Select -> Auto-fill Expiry Date & Issue Price
function onInvoiceBatchSelect() {
  const select = document.getElementById('itemBatchSelect');
  const selectedOpt = select.options[select.selectedIndex];
  const batchNo = select.value;
  const exp = selectedOpt?.getAttribute('data-exp') || '';
  const grnNo = selectedOpt?.getAttribute('data-grn') || (findGrnByBatchNo(batchNo)?.grn?.grnNo || '');

  document.getElementById('itemBatchNo').value = batchNo;
  document.getElementById('itemExpiryDate').value = exp;

  const code = document.getElementById('itemProductCode').value;
  const currentActive = (state.activeOutlet && state.activeOutlet !== 'ALL') ? state.activeOutlet : (state.outlets[0]?.code || 'SA');
  const outlet = document.getElementById('invOutletCode')?.value || currentActive;
  const prod = state.products.find(p => p.code === code);
  updateInvoiceItemStockBadge(code, outlet, batchNo, prod?.unit);

  const batchPrice = getIssuePrice(grnNo, outlet, code, batchNo) || prod?.issuePrice || 0;
  if (batchPrice > 0) {
    document.getElementById('itemPrice').value = batchPrice;
  }
  calculateItemValue();
}

function onInvoiceBatchCustomInput() {
  const batchNo = document.getElementById('itemBatchNo').value.trim();
  const code = document.getElementById('itemProductCode').value;
  const currentActive = (state.activeOutlet && state.activeOutlet !== 'ALL') ? state.activeOutlet : (state.outlets[0]?.code || 'SA');
  const outlet = document.getElementById('invOutletCode')?.value || currentActive;
  const prod = state.products.find(p => p.code === code);
  updateInvoiceItemStockBadge(code, outlet, batchNo, prod?.unit);
}

function updateInvoiceItemStockBadge(productCode, outletCode, batchNo, unit = 'Units') {
  const tag = document.getElementById('itemStockStatus');
  if (!productCode) {
    tag.innerText = 'Select product to check stock';
    tag.className = 'stock-tag';
    return;
  }

  const stock = calculateCurrentStock(productCode, outletCode, batchNo);
  const batchLabel = batchNo ? ` [Batch: ${batchNo}]` : ' [All Batches]';
  if (stock <= 0) {
    tag.innerText = `Out of Stock: ${stock} ${unit}${batchLabel} (Blocked)`;
    tag.className = 'stock-tag out-stock';
  } else if (stock <= 5) {
    tag.innerText = `Low Stock: ${stock} ${unit}${batchLabel}`;
    tag.className = 'stock-tag low-stock';
  } else {
    tag.innerText = `Available Stock: ${stock} ${unit}${batchLabel}`;
    tag.className = 'stock-tag in-stock';
  }
}

// Step 5 & 6: Calculate Line Item Value & Live Bill Total
function calculateItemValue() {
  const price = parseFloat(document.getElementById('itemPrice').value) || 0;
  const qty = parseFloat(document.getElementById('itemQuantity').value) || 0;
  const discount = parseFloat(document.getElementById('itemDiscountValue').value) || 0;

  const val = Math.max(0, (price * qty) - discount);
  document.getElementById('itemProductValue').value = val.toFixed(2);
  updateLiveBillSummary();
}

// Step 6: Live Bill Total Auto Calculation
function updateLiveBillSummary() {
  let totalDiscount = 0;
  let netTotal = 0;

  if (state.currentInvoiceItems.length > 0) {
    state.currentInvoiceItems.forEach(it => {
      totalDiscount += Number(it.discountValue || 0);
      netTotal += Number(it.productValue || 0);
    });
  } else {
    // If no items in table yet, show live preview from active input fields
    const pCode = document.getElementById('itemProductCode')?.value;
    if (pCode) {
      const lineVal = parseFloat(document.getElementById('itemProductValue')?.value) || 0;
      const lineDisc = parseFloat(document.getElementById('itemDiscountValue')?.value) || 0;
      totalDiscount = lineDisc;
      netTotal = lineVal;
    }
  }

  const discEl = document.getElementById('invoiceTotalDiscount');
  const netEl = document.getElementById('invoiceNetTotal');
  if (discEl) discEl.innerText = `Rs. ${totalDiscount.toFixed(2)}`;
  if (netEl) netEl.innerText = `Rs. ${netTotal.toFixed(2)}`;
}

// Add Item to Current Working Invoice Table
function addItemToInvoiceList() {
  const productCode = document.getElementById('itemProductCode').value;
  const productName = document.getElementById('itemProductName').value || productCode;
  const price = parseFloat(document.getElementById('itemPrice').value) || 0;
  const quantity = parseFloat(document.getElementById('itemQuantity').value) || 0;
  const discountValue = parseFloat(document.getElementById('itemDiscountValue').value) || 0;
  const productValue = parseFloat(document.getElementById('itemProductValue').value) || ((price * quantity) - discountValue);
  const expiryDate = document.getElementById('itemExpiryDate').value;
  const batchNo = document.getElementById('itemBatchNo').value.trim();

  if (!productCode) {
    alert('Please choose a Tea Product!');
    return;
  }
  if (quantity <= 0) {
    alert('Quantity must be greater than 0!');
    return;
  }
  if (!batchNo) {
    alert('Please select or enter a Batch No!');
    return;
  }

  // Check stock specifically for this outlet + product + batchNo
  const currentActive = (state.activeOutlet && state.activeOutlet !== 'ALL') ? state.activeOutlet : (state.outlets[0]?.code || 'SA');
  const outlet = document.getElementById('invOutletCode')?.value || currentActive;
  const batchStock = calculateCurrentStock(productCode, outlet, batchNo);

  // Calculate quantity of this batch already added in current working bill
  const existingInBill = state.currentInvoiceItems
    .filter(it => it.productCode === productCode && String(it.batchNo || '').trim() === batchNo)
    .reduce((acc, it) => acc + (Number(it.quantity) || 0), 0);
  const remainingStock = batchStock - existingInBill;

  // 1. Strict Block if stock is 0 or negative
  if (batchStock <= 0) {
    alert(`❌ Stock Empty (Blocked)!\nBatch "${batchNo}" of ${productCode} has 0 Current Stock.\nSelling out-of-stock items is blocked.`);
    return;
  }

  // 2. Strict Block if requested quantity exceeds available stock
  if (quantity > remainingStock) {
    alert(`❌ Insufficient Stock (Blocked)!\nCurrent available stock for Batch "${batchNo}" of ${productCode} is ${Math.max(0, remainingStock)}.\nYou cannot sell ${quantity} units. Sale is blocked.`);
    return;
  }

  state.currentInvoiceItems.push({
    productCode,
    productName,
    price,
    quantity,
    discountValue,
    productValue,
    expiryDate,
    batchNo
  });

  renderInvoiceItemsTable();

  // Reset line inputs
  document.getElementById('itemProductCode').value = '';
  document.getElementById('itemProductName').value = '';
  const batchSelect = document.getElementById('itemBatchSelect');
  if (batchSelect) batchSelect.innerHTML = '<option value="">-- Choose Batch No --</option>';
  document.getElementById('itemBatchNo').value = '';
  document.getElementById('itemExpiryDate').value = '';
  document.getElementById('itemPrice').value = '';
  document.getElementById('itemQuantity').value = '1';
  document.getElementById('itemDiscountValue').value = '0';
  document.getElementById('itemProductValue').value = '';
  document.getElementById('itemStockStatus').innerText = 'Select product to check stock';
  document.getElementById('itemStockStatus').className = 'stock-tag';
  updateLiveBillSummary();
}

function removeInvoiceItem(index) {
  state.currentInvoiceItems.splice(index, 1);
  renderInvoiceItemsTable();
}

function renderInvoiceItemsTable() {
  const tbody = document.getElementById('invoiceItemsTableBody');
  if (state.currentInvoiceItems.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="inv-empty-msg">No items in bill. Enter product details above to add or complete.</td></tr>`;
    updateLiveBillSummary();
    return;
  }

  tbody.innerHTML = state.currentInvoiceItems.map((item, idx) => {
    return `
      <tr>
        <td><strong>${item.productCode}</strong><br><small style="color:var(--text-muted);">${item.productName}</small></td>
        <td>Rs. ${item.price.toFixed(2)}</td>
        <td><strong>${item.quantity}</strong></td>
        <td>Rs. ${item.discountValue.toFixed(2)}</td>
        <td><strong>Rs. ${item.productValue.toFixed(2)}</strong></td>
        <td><small>${item.batchNo || '-'}<br>${item.expiryDate || '-'}</small></td>
        <td style="text-align: center;"><button type="button" class="btn btn-sm btn-danger" onclick="removeInvoiceItem(${idx})" title="Remove item" style="padding: 2px 7px; font-size: 0.8rem;">🗑️</button></td>
      </tr>
    `;
  }).join('');

  updateLiveBillSummary();
}

// Step 7: Save Invoice with selected payment type
async function saveInvoice(e) {
  e.preventDefault();

  if (state.currentInvoiceItems.length === 0) {
    // If table is empty, auto-add currently entered item in fields
    const productCode = document.getElementById('itemProductCode').value;
    if (productCode) {
      addItemToInvoiceList();
      if (state.currentInvoiceItems.length === 0) {
        return; // Validation prevented item addition
      }
    } else {
      alert('Please add at least one product item to the invoice!');
      return;
    }
  }

  let invoiceNo = document.getElementById('invInvoiceNo')?.value?.trim();
  if (!invoiceNo) {
    generateNextInvoiceNo();
    invoiceNo = document.getElementById('invInvoiceNo')?.value?.trim();
  }
  const yearCode = document.getElementById('invYearCode')?.value?.trim() || new Date().getFullYear().toString();
  const customerCode = document.getElementById('invCustomerCode')?.value?.trim() || 'CUST-001';
  const whatsappNumber = document.getElementById('invWhatsappNumber')?.value?.trim() || '';
  const currentActive = (state.activeOutlet && state.activeOutlet !== 'ALL') ? state.activeOutlet : (state.outlets[0]?.code || 'SA');
  const teaOutletCode = document.getElementById('invOutletCode')?.value || currentActive;
  const paymentType = document.getElementById('invPaymentType')?.value || 'Cash';

  const totalDiscount = state.currentInvoiceItems.reduce((acc, it) => acc + (Number(it.discountValue) || 0), 0);
  const totalAmount = state.currentInvoiceItems.reduce((acc, it) => acc + (Number(it.productValue) || 0), 0);

  const newInvoice = {
    invoiceNo,
    yearCode,
    customerCode,
    whatsappNumber,
    teaOutletCode,
    paymentType,
    items: [...state.currentInvoiceItems],
    totalAmount,
    totalDiscount,
    createdAt: new Date().toISOString()
  };

  const btn = document.getElementById('saveInvoiceBtn');
  btn.disabled = true;
  btn.innerText = 'Saving...';

  try {
    if (state.isServerMode) {
      try {
        const res = await fetch('/api/invoices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newInvoice)
        });
        if (!res.ok && res.status !== 404) {
          const errJson = await res.json().catch(() => ({}));
          console.warn('Server error on save invoice:', errJson.error);
        }
      } catch (srvErr) {
        console.warn('Local API save skipped, syncing to cloud:', srvErr);
      }
    }

    state.invoices.unshift(newInvoice);
    await cloudSync('invoices', state.invoices);
    if (!state.isServerMode) saveLocalState();

    state.lastSavedInvoice = newInvoice;

    // Show Thermal Receipt preview modal
    openReceiptModal(newInvoice);

    // Reset Form
    resetInvoiceForm();
    renderAll();
  } catch (err) {
    alert('Error saving invoice: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.innerText = '💾 Complete & Print Bill';
  }
}

function resetInvoiceForm() {
  state.currentInvoiceItems = [];
  renderInvoiceItemsTable();
  const form = document.getElementById('invoiceForm');
  if (form) form.reset();
  selectPaymentType('Cash');
  const custInput = document.getElementById('invCustomerCode');
  if (custInput) custInput.value = 'CUST-001';
  const phoneInput = document.getElementById('invWhatsappNumber');
  if (phoneInput) phoneInput.value = '';
  const batchSelect = document.getElementById('itemBatchSelect');
  if (batchSelect) batchSelect.innerHTML = '<option value="">-- Choose Batch No --</option>';
  document.getElementById('itemBatchNo').value = '';
  document.getElementById('itemExpiryDate').value = '';
  document.getElementById('itemPrice').value = '';
  document.getElementById('itemQuantity').value = '1';
  document.getElementById('itemDiscountValue').value = '0';
  document.getElementById('itemProductValue').value = '';
  document.getElementById('itemStockStatus').innerText = 'Select product to check stock';
  document.getElementById('itemStockStatus').className = 'stock-tag';
  setupDefaults();
}

// GRN Logic
function onGrnProductSelect() {
  const code = document.getElementById('grnProductCode').value;
  const currentActive = (state.activeOutlet && state.activeOutlet !== 'ALL') ? state.activeOutlet : (state.outlets[0]?.code || 'SA');
  const outlet = document.getElementById('grnOutletCode')?.value || currentActive;
  const product = state.products.find(p => p.code === code);

  const unitBadge = document.getElementById('grnUnitBadge');
  if (product) {
    if (unitBadge) unitBadge.innerText = `(${product.unit || 'Units'})`;
  } else {
    if (unitBadge) unitBadge.innerText = '';
  }

  const stock = calculateCurrentStock(code, outlet);
  document.getElementById('grnCurrentStockHint').innerText = `${stock} ${product ? (product.unit || 'Units') : ''}`;
}

function onGrnOutletChange() {
  generateNextGrnNo();
  onGrnProductSelect();
  renderRecentGrns();
}

function onInvoiceOutletChange() {
  generateNextInvoiceNo();
  onItemProductSelect();
}

// Find if a Batch No exists in any registered GRN (A Batch No must be unique to one GRN)
function findGrnByBatchNo(batchNo, excludeGrnNo = null) {
  if (!batchNo) return null;
  const target = String(batchNo).trim().toLowerCase();
  if (!target) return null;

  for (const g of state.grns) {
    if (excludeGrnNo && g.grnNo === excludeGrnNo) continue;

    // Check multi-line items
    if (Array.isArray(g.items) && g.items.length > 0) {
      for (const it of g.items) {
        if (String(it.batchNo || '').trim().toLowerCase() === target) {
          return { grn: g, item: it };
        }
      }
    }
    // Check flat legacy batchNo
    if (String(g.batchNo || '').trim().toLowerCase() === target) {
      return { grn: g, item: null };
    }
  }
  return null;
}

// Live Validation on Batch No input field
function validateGrnBatchInput() {
  const batchInput = document.getElementById('grnBatchNo');
  const hint = document.getElementById('grnBatchValidationHint');
  if (!batchInput || !hint) return;

  const val = batchInput.value.trim();
  if (!val) {
    hint.innerHTML = '';
    hint.style.display = 'none';
    batchInput.style.borderColor = '';
    return;
  }

  const currentGrnNo = document.getElementById('grnGRNNO')?.value.trim();
  const found = findGrnByBatchNo(val, currentGrnNo);

  if (found) {
    hint.style.display = 'block';
    hint.style.color = '#dc2626';
    hint.style.fontWeight = '600';
    hint.innerHTML = `❌ ⚠️ Batch No "${val}" is already used in <strong>${found.grn.grnNo}</strong> (Outlet: ${found.grn.teaOutletCode})! Each Batch No must be unique per GRN.`;
    batchInput.style.borderColor = '#dc2626';
  } else {
    hint.style.display = 'block';
    hint.style.color = '#16a34a';
    hint.style.fontWeight = '600';
    hint.innerHTML = `✅ Batch No "${val}" is available.`;
    batchInput.style.borderColor = '#16a34a';
  }
}

// Multi-Line GRN Line Item Management
function addGrnItemToList() {
  const code = document.getElementById('grnProductCode')?.value;
  const price = parseFloat(document.getElementById('grnPrice')?.value);
  const qty = parseFloat(document.getElementById('grnQuantity')?.value);
  const batchNo = document.getElementById('grnBatchNo')?.value.trim();
  const expiryDate = document.getElementById('grnExpiryDate')?.value;

  if (!code) {
    alert('Please select a Tea Product!');
    document.getElementById('grnProductCode')?.focus();
    return;
  }
  if (isNaN(price) || price < 0) {
    alert('Please enter a valid Cost Price (Rs.)!');
    document.getElementById('grnPrice')?.focus();
    return;
  }
  if (isNaN(qty) || qty <= 0) {
    alert('Received Quantity must be greater than 0!');
    document.getElementById('grnQuantity')?.focus();
    return;
  }
  if (!batchNo) {
    alert('Please enter Batch No (e.g. 2026/NO/05)!');
    document.getElementById('grnBatchNo')?.focus();
    return;
  }
  if (!expiryDate) {
    alert('Please select an Expiry Date!');
    document.getElementById('grnExpiryDate')?.focus();
    return;
  }

  // 1. Strict Unique Check: Cannot be duplicated across other GRNs
  const currentGrnNo = document.getElementById('grnGRNNO')?.value.trim();
  const foundOther = findGrnByBatchNo(batchNo, currentGrnNo);
  if (foundOther) {
    alert(`❌ Duplicate Batch No!\n\nBatch No "${batchNo}" is already used in another GRN (${foundOther.grn.grnNo} - Outlet: ${foundOther.grn.teaOutletCode}).\n\nEach Batch No must be unique to one GRN. Please enter a different Batch No.`);
    document.getElementById('grnBatchNo')?.focus();
    return;
  }

  // 2. Check within the current in-progress items: Only block if the exact same product is added with the same batch
  const duplicateSameProduct = state.currentGrnItems.find(it => 
    it.productCode === code && String(it.batchNo || '').trim().toLowerCase() === batchNo.toLowerCase()
  );
  if (duplicateSameProduct) {
    alert(`❌ Product "${code}" with Batch No "${batchNo}" is already in this GRN item list!`);
    document.getElementById('grnBatchNo')?.focus();
    return;
  }

  const prod = state.products.find(p => p.code === code);
  const productName = prod ? prod.name : code;
  const unit = prod ? (prod.unit || 'Packet') : 'Units';

  state.currentGrnItems.push({
    productCode: code,
    productName: productName,
    unit: unit,
    price: price,
    quantity: qty,
    totalCost: price * qty,
    batchNo: batchNo,
    expiryDate: expiryDate
  });

  // Reset line item input fields for next entry
  document.getElementById('grnProductCode').value = '';
  document.getElementById('grnPrice').value = '';
  document.getElementById('grnQuantity').value = '10';
  document.getElementById('grnBatchNo').value = '';

  const nextYearDate = new Date();
  nextYearDate.setFullYear(nextYearDate.getFullYear() + 1);
  document.getElementById('grnExpiryDate').value = nextYearDate.toISOString().split('T')[0];

  const unitBadge = document.getElementById('grnUnitBadge');
  if (unitBadge) unitBadge.innerText = '';
  const hint = document.getElementById('grnCurrentStockHint');
  if (hint) hint.innerText = 'Select product to check stock';

  // Clear batch validation indicator
  const batchHint = document.getElementById('grnBatchValidationHint');
  if (batchHint) { batchHint.style.display = 'none'; batchHint.innerHTML = ''; }
  const bInput = document.getElementById('grnBatchNo');
  if (bInput) bInput.style.borderColor = '';

  renderGrnItemsTable();
}

function removeGrnItem(index) {
  state.currentGrnItems.splice(index, 1);
  renderGrnItemsTable();
}

function renderGrnItemsTable() {
  const tbody = document.getElementById('grnItemsTableBody');
  const countEl = document.getElementById('grnTotalItemsCount');
  const costEl = document.getElementById('grnGrandTotalCost');

  if (!tbody) return;

  if (state.currentGrnItems.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; color: var(--text-muted); padding: 1.25rem;">
          No items added to this GRN yet. Please add at least 1 product line item above.
        </td>
      </tr>
    `;
    if (countEl) countEl.innerText = '0 items';
    if (costEl) costEl.innerText = 'Rs. 0.00';
    return;
  }

  let totalCost = 0;
  let totalQty = 0;

  tbody.innerHTML = state.currentGrnItems.map((item, idx) => {
    const lineTotal = item.totalCost || (item.price * item.quantity);
    totalCost += lineTotal;
    totalQty += item.quantity;
    return `
      <tr>
        <td><strong>${item.productCode}</strong><br><small style="color:var(--text-muted);">${item.productName}</small></td>
        <td>Rs. ${item.price.toFixed(2)}</td>
        <td><strong>${item.quantity}</strong> <small style="color:var(--text-muted);">${item.unit}</small></td>
        <td><strong>Rs. ${lineTotal.toFixed(2)}</strong></td>
        <td><strong style="color:#0369a1; font-family:monospace;">${item.batchNo}</strong></td>
        <td><small>${item.expiryDate || '-'}</small></td>
        <td style="text-align: center;">
          <button type="button" class="btn btn-sm btn-danger" onclick="removeGrnItem(${idx})" title="Remove Item">🗑️</button>
        </td>
      </tr>
    `;
  }).join('');

  if (countEl) countEl.innerText = `${state.currentGrnItems.length} product(s) [Total Qty: ${totalQty}]`;
  if (costEl) costEl.innerText = `Rs. ${totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Save GRN
async function saveGrn(e) {
  e.preventDefault();

  const invoiceNo = document.getElementById('grnInvoiceNo')?.value.trim();
  if (!invoiceNo) {
    alert('Please enter Supplier Invoice No / Bill No!');
    document.getElementById('grnInvoiceNo')?.focus();
    return;
  }

  // If table is empty, auto-add currently entered item in fields if valid
  if (state.currentGrnItems.length === 0) {
    const code = document.getElementById('grnProductCode')?.value;
    const qty = parseFloat(document.getElementById('grnQuantity')?.value);
    const batch = document.getElementById('grnBatchNo')?.value.trim();
    const exp = document.getElementById('grnExpiryDate')?.value;
    if (code && !isNaN(qty) && qty > 0 && batch && exp) {
      addGrnItemToList();
    } else {
      alert('Please add at least one product line item to this GRN using the "➕ Add Item To GRN" button!');
      return;
    }
  }

  const now = new Date();
  const autoYear = now.getFullYear().toString();
  const autoDate = now.toISOString().split('T')[0];

  generateNextGrnNo();

  const grnNo = document.getElementById('grnGRNNO')?.value.trim();
  const yearCode = document.getElementById('grnYearCode')?.value.trim() || autoYear;
  const grnDate = document.getElementById('grnDate')?.value.trim() || autoDate;
  const teaOutletCode = document.getElementById('grnOutletCode')?.value || ((state.activeOutlet && state.activeOutlet !== 'ALL') ? state.activeOutlet : (state.outlets[0]?.code || 'SA'));

  // Double check all items to ensure no Batch No exists in other GRNs
  for (const it of state.currentGrnItems) {
    const foundOther = findGrnByBatchNo(it.batchNo, grnNo);
    if (foundOther) {
      alert(`❌ Cannot save GRN!\n\nBatch No "${it.batchNo}" is already used in GRN ${foundOther.grn.grnNo} (Outlet: ${foundOther.grn.teaOutletCode}).\n\nEach Batch No must be unique to one GRN. Please remove or change the duplicate Batch No.`);
      return;
    }
  }

  const totalAmount = state.currentGrnItems.reduce((acc, it) => acc + (it.totalCost || (it.price * it.quantity)), 0);
  const totalQuantity = state.currentGrnItems.reduce((acc, it) => acc + it.quantity, 0);

  const newGrn = {
    grnNo,
    invoiceNo,
    yearCode,
    grnDate,
    teaOutletCode,
    items: [...state.currentGrnItems],
    totalAmount,
    totalQuantity,
    // Flat fields compatibility for 1st item or single-item readers
    productCode: state.currentGrnItems[0].productCode,
    price: state.currentGrnItems[0].price,
    quantity: state.currentGrnItems[0].quantity,
    batchNo: state.currentGrnItems[0].batchNo,
    expiryDate: state.currentGrnItems[0].expiryDate,
    createdAt: now.toISOString()
  };

  const btn = document.getElementById('saveGrnBtn');
  if (btn) {
    btn.disabled = true;
    btn.innerText = 'Saving GRN...';
  }

  try {
    if (state.isServerMode) {
      try {
        const res = await fetch('/api/grns', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newGrn)
        });
        const resData = await res.json().catch(() => ({}));
        if (!res.ok && res.status !== 404) console.warn('Server error on save GRN:', resData.error);
      } catch (srvErr) {
        console.warn('Local API save GRN skipped, syncing to cloud:', srvErr);
      }
    }

    state.grns.unshift(newGrn);
    await cloudSync('grns', state.grns);
    if (!state.isServerMode) saveLocalState();

    alert(`✅ GRN ${grnNo} saved successfully!\nSupplier Inv: ${invoiceNo}\n${state.currentGrnItems.length} product(s) added (${totalQuantity} total units).`);
    resetGrnForm();
    renderAll();
    openGrnPrintModal(grnNo);
  } catch (err) {
    alert('Error saving GRN: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = '📥 Save GRN & Increase Stock';
    }
  }
}

function resetGrnForm() {
  state.currentGrnItems = [];
  renderGrnItemsTable();
  const form = document.getElementById('grnForm');
  if (form) form.reset();

  const batchHint = document.getElementById('grnBatchValidationHint');
  if (batchHint) { batchHint.style.display = 'none'; batchHint.innerHTML = ''; }
  const bInput = document.getElementById('grnBatchNo');
  if (bInput) bInput.style.borderColor = '';

  setupDefaults();
}

// Thermal Receipt Modal & Printing
function openReceiptModal(inv) {
  state.lastSavedInvoice = inv;
  const container = document.getElementById('thermalReceiptContent');

  const shopName = state.settings.shopName || 'CEYLON TEA CENTER';
  const address = state.settings.address || 'Tea Garden Road, Kandy';
  const phone = state.settings.phone || '077-1234567';

  const dateFormatted = new Date(inv.createdAt).toLocaleString();

  let itemsHtml = (inv.items || []).map(it => `
    <tr>
      <td>${it.productName || it.productCode}<br><small style="color:#475569;">${it.quantity} x ${it.price.toFixed(2)}${it.discountValue > 0 ? ' (Disc: '+it.discountValue+')' : ''}</small></td>
      <td class="num">${it.productValue.toFixed(2)}</td>
    </tr>
  `).join('');

  container.innerHTML = `
    <div class="r-header">
      <h2>${shopName}</h2>
      <div>${address}</div>
      <div>Tel: ${phone}</div>
      <div style="margin-top:4px; font-weight:bold;">OUTLET: ${inv.teaOutletCode}</div>
    </div>

    <div class="r-line"><span>Invoice:</span><strong>${inv.invoiceNo}</strong></div>
    <div class="r-line"><span>Date:</span><span>${dateFormatted}</span></div>
    <div class="r-line"><span>Customer:</span><span>${inv.customerCode || 'Walk-in'}</span></div>
    ${inv.whatsappNumber ? `<div class="r-line"><span>WhatsApp:</span><span>${inv.whatsappNumber}</span></div>` : ''}
    <div class="r-line"><span>Payment:</span><strong>${inv.paymentType || 'Cash'}</strong></div>

    <table class="r-table">
      <thead>
        <tr><th>ITEM</th><th class="num">VAL (Rs)</th></tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>

    ${inv.totalDiscount > 0 ? `<div class="r-line"><span>Total Discount:</span><span>Rs. ${inv.totalDiscount.toFixed(2)}</span></div>` : ''}
    <div class="r-line r-total"><span>NET TOTAL:</span><span>Rs. ${inv.totalAmount.toFixed(2)}</span></div>

    <div class="r-footer">
      <div>THANK YOU FOR YOUR PURCHASE!</div>
      <div style="margin-top:2px;">Please Come Again!</div>
    </div>
  `;

  document.getElementById('receiptModal').classList.add('active');
}

function closeReceiptModal() {
  document.getElementById('receiptModal').classList.remove('active');
}

// A4 GRN Print Modal & Logic
function openGrnPrintModal(grnNo) {
  const grn = state.grns.find(g => g.grnNo === grnNo);
  if (!grn) {
    alert('GRN record not found: ' + grnNo);
    return;
  }

  const shopName = state.settings.shopName || 'CEYLON TEA CENTER';
  const address = state.settings.address || 'No. 45, Tea Garden Road, Kandy';
  const phone = state.settings.phone || '077-1234567';

  const outletObj = state.outlets.find(o => o.code === grn.teaOutletCode);
  const outletName = outletObj ? `${grn.teaOutletCode} - ${outletObj.name}` : grn.teaOutletCode;

  const dateFormatted = grn.grnDate || (grn.createdAt ? grn.createdAt.split('T')[0] : grn.yearCode);
  const createdDateTime = grn.createdAt ? new Date(grn.createdAt).toLocaleString() : dateFormatted;

  const items = (Array.isArray(grn.items) && grn.items.length > 0) ? grn.items : [{
    productCode: grn.productCode,
    productName: '',
    price: grn.price,
    quantity: grn.quantity,
    batchNo: grn.batchNo,
    expiryDate: grn.expiryDate
  }];

  let totalQty = 0;
  let grandTotalCost = 0;

  const itemsRowsHtml = items.map((it, idx) => {
    const prod = state.products.find(p => p.code === it.productCode);
    const prodName = it.productName || (prod ? prod.name : it.productCode);
    const unit = it.unit || (prod ? prod.unit || 'Packet' : 'Units');
    const price = Number(it.price || 0);
    const qty = Number(it.quantity || 0);
    const lineTotal = it.totalCost !== undefined ? Number(it.totalCost) : (price * qty);

    totalQty += qty;
    grandTotalCost += lineTotal;

    return `
      <tr>
        <td style="text-align: center;">${idx + 1}</td>
        <td><strong>${it.productCode}</strong></td>
        <td>${prodName}</td>
        <td style="font-family: monospace; font-weight: 700; color: #0369a1;">${it.batchNo || '-'}</td>
        <td>${it.expiryDate || '-'}</td>
        <td style="text-align: center;">${unit}</td>
        <td style="text-align: right; font-weight: 700;">${qty}</td>
        <td style="text-align: right;">Rs. ${price.toFixed(2)}</td>
        <td style="text-align: right; font-weight: 700;">Rs. ${lineTotal.toFixed(2)}</td>
      </tr>
    `;
  }).join('');

  const container = document.getElementById('a4GrnPrintContent');
  container.innerHTML = `
    <div class="a4-grn-document">
      <!-- Top Letterhead -->
      <div class="a4-header">
        <div class="a4-company">
          <h2>🍵 ${shopName}</h2>
          <p>${address}</p>
          <p>Tel: ${phone}</p>
        </div>
        <div class="a4-doc-title">
          <h1>GOODS RECEIVED NOTE</h1>
          <div class="a4-doc-subtitle">Official Goods Received Note (GRN)</div>
          <div class="a4-grn-tag">${grn.grnNo}</div>
        </div>
      </div>

      <hr class="a4-divider">

      <!-- Metadata Box -->
      <div class="a4-meta-grid">
        <div class="a4-meta-card">
          <div class="a4-meta-row"><span>GRN Number:</span><strong>${grn.grnNo}</strong></div>
          <div class="a4-meta-row"><span>Supplier Inv / Bill No:</span><strong>${grn.invoiceNo || 'N/A'}</strong></div>
          <div class="a4-meta-row"><span>GRN Date:</span><span>${dateFormatted}</span></div>
        </div>
        <div class="a4-meta-card">
          <div class="a4-meta-row"><span>Receiving Outlet:</span><strong>${outletName}</strong></div>
          <div class="a4-meta-row"><span>Year Code:</span><span>${grn.yearCode || new Date().getFullYear()}</span></div>
          <div class="a4-meta-row"><span>Recorded Date / Time:</span><span>${createdDateTime}</span></div>
        </div>
      </div>

      <!-- Items Table -->
      <table class="a4-table">
        <thead>
          <tr>
            <th style="width: 35px; text-align: center;">#</th>
            <th style="width: 120px;">Product Code</th>
            <th>Product Name / Grade</th>
            <th style="width: 110px;">Batch No</th>
            <th style="width: 95px;">Expiry Date</th>
            <th style="width: 70px; text-align: center;">Unit</th>
            <th style="width: 80px; text-align: right;">Received Qty</th>
            <th style="width: 100px; text-align: right;">Cost Price (Rs.)</th>
            <th style="width: 115px; text-align: right;">Total Cost (Rs.)</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRowsHtml}
        </tbody>
        <tfoot>
          <tr>
            <th colspan="6" style="text-align: right;">TOTAL:</th>
            <th style="text-align: right; font-size: 0.95rem;">${totalQty}</th>
            <th></th>
            <th style="text-align: right; font-size: 1.05rem; color: #166534;">Rs. ${grandTotalCost.toFixed(2)}</th>
          </tr>
        </tfoot>
      </table>

      <!-- Summary & Notes -->
      <div class="a4-summary-section">
        <div class="a4-notes">
          <strong>Official Note / Goods Acceptance:</strong>
          <p>Certified that the above mentioned tea products have been received in good order and accepted into store inventory.</p>
        </div>
        <div class="a4-grand-box">
          <div class="a4-grand-label">TOTAL GRN COST</div>
          <div class="a4-grand-val">Rs. ${grandTotalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          <div class="a4-grand-sub">${items.length} Product Line(s) | Total Quantity: ${totalQty}</div>
        </div>
      </div>

      <!-- Signatures Section -->
      <div class="a4-signatures">
        <div class="a4-sig-block">
          <div class="a4-sig-line"></div>
          <div>Received By (Storekeeper)</div>
          <small>Signature & Date</small>
        </div>
        <div class="a4-sig-block">
          <div class="a4-sig-line"></div>
          <div>Checked & Verified By</div>
          <small>Signature & Date</small>
        </div>
        <div class="a4-sig-block">
          <div class="a4-sig-line"></div>
          <div>Authorized By (Manager)</div>
          <small>Signature & Date</small>
        </div>
      </div>

      <!-- Footer Stamp -->
      <div class="a4-footer">
        <span>Tea Center Multi-Outlet Inventory System</span>
        <span>Printed: ${new Date().toLocaleString()}</span>
      </div>
    </div>
  `;

  document.getElementById('grnPrintModal').classList.add('active');
}

function printA4Grn() {
  const content = document.getElementById('a4GrnPrintContent');
  if (!content) {
    window.print();
    return;
  }

  // Create or reuse hidden print iframe for 100% clean A4 print
  let iframe = document.getElementById('printIframe');
  if (!iframe) {
    iframe = document.createElement('iframe');
    iframe.id = 'printIframe';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
  }

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>GRN Print</title>
      <style>
        @page {
          size: A4 portrait;
          margin: 10mm 12mm;
        }
        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #0f172a;
          background: #ffffff;
          padding: 0;
          margin: 0;
          font-size: 12px;
          line-height: 1.4;
        }
        .a4-grn-document {
          width: 100%;
          background: #ffffff;
          padding: 0;
        }
        .a4-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 12px;
        }
        .a4-company h2 {
          margin: 0 0 4px 0;
          color: #166534;
          font-size: 18px;
          font-weight: 800;
        }
        .a4-company p {
          margin: 2px 0;
          color: #475569;
          font-size: 11px;
        }
        .a4-doc-title {
          text-align: right;
        }
        .a4-doc-title h1 {
          margin: 0;
          font-size: 18px;
          color: #0f172a;
          font-weight: 800;
          letter-spacing: 0.5px;
        }
        .a4-doc-subtitle {
          font-size: 11px;
          color: #64748b;
          font-weight: 500;
        }
        .a4-grn-tag {
          display: inline-block;
          margin-top: 5px;
          background: #e0f2fe;
          color: #0369a1;
          padding: 3px 8px;
          border-radius: 4px;
          font-weight: 800;
          font-size: 13px;
          font-family: monospace;
          border: 1px solid #bae6fd;
        }
        .a4-divider {
          border: none;
          border-top: 2px solid #e2e8f0;
          margin: 10px 0 14px 0;
        }
        .a4-meta-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
          margin-bottom: 14px;
        }
        .a4-meta-card {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 4px;
          padding: 8px 12px;
          font-size: 11px;
        }
        .a4-meta-row {
          display: flex;
          justify-content: space-between;
          padding: 3px 0;
        }
        .a4-meta-row span {
          color: #64748b;
        }
        .a4-meta-row strong {
          color: #0f172a;
        }
        .a4-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 16px;
          font-size: 11px;
        }
        .a4-table th, .a4-table td {
          border: 1px solid #cbd5e1;
          padding: 6px 8px;
        }
        .a4-table thead th {
          background: #f1f5f9;
          color: #0f172a;
          font-weight: 700;
          text-align: left;
        }
        .a4-table tfoot th {
          background: #f8fafc;
          font-weight: 700;
          border-top: 2px solid #334155;
        }
        .a4-summary-section {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 24px;
          gap: 16px;
        }
        .a4-notes {
          flex: 1;
          background: #f8fafc;
          border: 1px dashed #cbd5e1;
          border-radius: 4px;
          padding: 8px 12px;
          font-size: 11px;
          color: #64748b;
        }
        .a4-notes strong {
          color: #334155;
          display: block;
          margin-bottom: 3px;
        }
        .a4-grand-box {
          min-width: 220px;
          text-align: right;
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          border-radius: 4px;
          padding: 10px 14px;
        }
        .a4-grand-label {
          font-size: 10px;
          font-weight: 700;
          color: #166534;
          letter-spacing: 0.5px;
        }
        .a4-grand-val {
          font-size: 18px;
          font-weight: 800;
          color: #15803d;
          margin: 3px 0;
        }
        .a4-grand-sub {
          font-size: 10px;
          color: #475569;
        }
        .a4-signatures {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 24px;
          margin-top: 32px;
          text-align: center;
          font-size: 11px;
          color: #334155;
        }
        .a4-sig-line {
          border-bottom: 1px dashed #94a3b8;
          margin-bottom: 6px;
          height: 30px;
        }
        .a4-sig-block small {
          color: #64748b;
          font-size: 10px;
          display: block;
          margin-top: 2px;
        }
        .a4-footer {
          display: flex;
          justify-content: space-between;
          border-top: 1px solid #e2e8f0;
          padding-top: 6px;
          margin-top: 20px;
          font-size: 10px;
          color: #94a3b8;
        }
        tr, .a4-signatures {
          page-break-inside: avoid;
        }
      </style>
    </head>
    <body>
      ${content.innerHTML}
    </body>
    </html>
  `);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  }, 250);
}

function closeGrnPrintModal() {
  document.getElementById('grnPrintModal').classList.remove('active');
}

// WhatsApp Bill Sender
function sendReceiptToWhatsApp() {
  if (!state.lastSavedInvoice) return;
  const inv = state.lastSavedInvoice;

  let phone = (inv.whatsappNumber || '').replace(/[^0-9]/g, '');
  if (phone.startsWith('0')) {
    phone = '94' + phone.substring(1);
  }

  if (!phone) {
    const input = prompt('Please enter the customer WhatsApp phone number (e.g. 0771234567):');
    if (!input) return;
    phone = input.replace(/[^0-9]/g, '');
    if (phone.startsWith('0')) phone = '94' + phone.substring(1);
  }

  const shopName = state.settings.shopName || 'CEYLON TEA CENTER';
  let itemsText = (inv.items || []).map((it, idx) => 
    `${idx + 1}. *${it.productName || it.productCode}*\n   Qty: ${it.quantity} x Rs. ${it.price.toFixed(2)} = Rs. ${it.productValue.toFixed(2)}`
  ).join('\n');

  const message = `🍵 *${shopName}*
*Sales Receipt / Invoice*
--------------------------------
*Invoice No:* ${inv.invoiceNo}
*Date:* ${new Date(inv.createdAt).toLocaleString()}
*Outlet:* ${inv.teaOutletCode}
*Customer:* ${inv.customerCode || 'Walk-in'}
--------------------------------
${itemsText}
--------------------------------
${inv.totalDiscount > 0 ? `*Discount:* Rs. ${inv.totalDiscount.toFixed(2)}\n` : ''}*NET TOTAL:* Rs. ${inv.totalAmount.toFixed(2)}
--------------------------------
Thank you for your purchase!
Please Come Again!`;

  const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  window.open(waUrl, '_blank');
}

// ==========================================
// SMART BUSINESS INTELLIGENCE DASHBOARD ENGINE
// ==========================================

// Helper to determine accurate cost price for an item sold in invoice
function findItemCostPrice(outletCode, productCode, batchNo, sellPrice) {
  if (!productCode) return 0;
  const targetBatch = batchNo ? String(batchNo).trim().toLowerCase() : '';

  // 1. Check in GRNs
  for (const g of state.grns) {
    if (outletCode && outletCode !== 'ALL' && g.teaOutletCode !== outletCode) continue;
    if (Array.isArray(g.items)) {
      const match = g.items.find(i => 
        i.productCode === productCode && 
        (!targetBatch || String(i.batchNo || '').trim().toLowerCase() === targetBatch)
      );
      if (match && match.price && Number(match.price) > 0) {
        return getCostPrice(g.grnNo, g.teaOutletCode, productCode, match.batchNo, match.price);
      }
    } else if (g.productCode === productCode) {
      if (!targetBatch || String(g.batchNo || '').trim().toLowerCase() === targetBatch) {
        if (g.price && Number(g.price) > 0) {
          return getCostPrice(g.grnNo, g.teaOutletCode, productCode, g.batchNo, g.price);
        }
      }
    }
  }

  // 2. Check settings lookup
  const grnPrices = (state.settings && state.settings.grnCostPrices) || {};
  for (const [key, val] of Object.entries(grnPrices)) {
    if (key.includes(`___${productCode}___${batchNo}`)) {
      if (Number(val) > 0) return Number(val);
    }
  }

  // 3. Fallback: estimate standard tea cost at 70% of selling price
  return Number(sellPrice || 0) * 0.7;
}

// Compute Today's Financial Metrics (Sales, Profit, Cash, Bank)
function getTodayFinancials(outlet) {
  const todayStr = new Date().toISOString().split('T')[0];

  const todayInvoices = state.invoices.filter(inv => {
    const isToday = (inv.createdAt || '').startsWith(todayStr);
    const matchesOutlet = !outlet || outlet === 'ALL' || inv.teaOutletCode === outlet;
    return isToday && matchesOutlet;
  });

  let totalSales = 0;
  let totalCost = 0;
  let cashSales = 0;
  let bankSales = 0;
  let cardSales = 0;
  let cashBillCount = 0;
  let bankBillCount = 0;
  let cardBillCount = 0;

  todayInvoices.forEach(inv => {
    const invTotal = Number(inv.totalAmount || 0);
    totalSales += invTotal;

    const pType = (inv.paymentType || 'Cash').toLowerCase();
    if (pType.includes('bank') || pType.includes('transfer')) {
      bankSales += invTotal;
      bankBillCount++;
    } else if (pType.includes('card')) {
      cardSales += invTotal;
      cardBillCount++;
    } else {
      cashSales += invTotal;
      cashBillCount++;
    }

    // Calculate COGS
    (inv.items || []).forEach(it => {
      const qty = Number(it.quantity || 0);
      const unitCost = findItemCostPrice(inv.teaOutletCode, it.productCode, it.batchNo, it.price);
      totalCost += unitCost * qty;
    });
  });

  const grossProfit = Math.max(totalSales - totalCost, 0);
  const profitMargin = totalSales > 0 ? (grossProfit / totalSales * 100) : 0;

  return {
    totalSales,
    totalCost,
    grossProfit,
    profitMargin,
    cashSales,
    cashBillCount,
    bankSales,
    bankBillCount,
    cardSales,
    cardBillCount,
    totalInvoicesCount: todayInvoices.length
  };
}

// Compute 7-Day Sales Trend
function get7DaySalesData(outlet) {
  const days = [];
  const today = new Date();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const dayLabel = i === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' });
    const fullDateLabel = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    const dayInvoices = state.invoices.filter(inv => {
      const isDate = (inv.createdAt || '').startsWith(dateStr);
      const matchesOutlet = !outlet || outlet === 'ALL' || inv.teaOutletCode === outlet;
      return isDate && matchesOutlet;
    });

    const totalSales = dayInvoices.reduce((sum, inv) => sum + (Number(inv.totalAmount) || 0), 0);
    const billCount = dayInvoices.length;

    days.push({
      dateStr,
      dayLabel,
      fullDateLabel,
      totalSales,
      billCount,
      isToday: i === 0
    });
  }

  return days;
}

// Render Interactive 7-Day Bar Chart
function renderSmart7DayChart(days) {
  const container = document.getElementById('dashboard7DayChart');
  if (!container) return;

  const total7Days = days.reduce((sum, d) => sum + d.totalSales, 0);
  const badgeEl = document.getElementById('chartTotal7DaysBadge');
  if (badgeEl) {
    badgeEl.innerText = `Rs. ${total7Days.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Total`;
  }

  const maxSales = Math.max(...days.map(d => d.totalSales), 1000);

  container.innerHTML = days.map(d => {
    const heightPct = Math.max(Math.round((d.totalSales / maxSales) * 100), d.totalSales > 0 ? 8 : 4);
    const isTodayClass = d.isToday ? 'today' : '';
    const formattedSales = d.totalSales >= 1000 ? `Rs. ${(d.totalSales / 1000).toFixed(1)}k` : (d.totalSales > 0 ? `Rs. ${d.totalSales}` : '0');

    return `
      <div class="chart-col" title="${d.fullDateLabel} (${d.dayLabel}): Rs. ${d.totalSales.toLocaleString()} (${d.billCount} bills)">
        <div class="chart-val-bubble">${formattedSales}</div>
        <div class="chart-bar-wrap">
          <div class="chart-bar ${isTodayClass}" style="height: ${heightPct}%;"></div>
        </div>
        <div class="chart-day-label ${isTodayClass}">${d.dayLabel}</div>
      </div>
    `;
  }).join('');
}

// Compute Top 5 Best-Selling Tea Varieties
function getTopSellingProducts(outlet) {
  const prodMap = new Map();

  state.invoices.forEach(inv => {
    if (outlet && outlet !== 'ALL' && inv.teaOutletCode !== outlet) return;
    (inv.items || []).forEach(it => {
      const code = it.productCode;
      if (!code) return;
      if (!prodMap.has(code)) {
        const prod = state.products.find(p => p.code === code);
        prodMap.set(code, {
          productCode: code,
          productName: it.productName || (prod ? prod.name : code),
          unit: prod ? prod.unit || 'Packet' : 'Packet',
          totalQty: 0,
          totalRevenue: 0
        });
      }
      const pObj = prodMap.get(code);
      pObj.totalQty += Number(it.quantity || 0);
      pObj.totalRevenue += Number(it.productValue || (Number(it.price || 0) * Number(it.quantity || 0) - Number(it.discountValue || 0)) || 0);
    });
  });

  return Array.from(prodMap.values()).sort((a, b) => b.totalQty - a.totalQty).slice(0, 5);
}

// Render Top 5 Best Sellers Leaderboard
function renderSmartLeaderboard(topSellers) {
  const container = document.getElementById('dashboardTopSellers');
  if (!container) return;

  if (topSellers.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding: 2.5rem 1rem; color: var(--text-muted); font-size: 0.88rem;">No tea sales recorded yet. Completed invoices will show your top tea varieties here!</div>`;
    return;
  }

  const maxQty = Math.max(...topSellers.map(p => p.totalQty), 1);
  const medalIcons = ['🥇', '🥈', '🥉', '4', '5'];
  const medalClasses = ['leader-rank-1', 'leader-rank-2', 'leader-rank-3', 'leader-rank-other', 'leader-rank-other'];

  container.innerHTML = topSellers.map((p, idx) => {
    const widthPct = Math.max(Math.round((p.totalQty / maxQty) * 100), 10);
    return `
      <div class="leader-item">
        <div class="leader-top">
          <div class="leader-name-wrap">
            <span class="leader-rank-badge ${medalClasses[idx]}">${medalIcons[idx]}</span>
            <div>
              <strong>${p.productCode}</strong>
              <small style="color: var(--text-muted); display: block; font-size: 0.78rem;">${p.productName}</small>
            </div>
          </div>
          <div class="leader-stats">
            <div>${p.totalQty} <small style="font-weight:normal; color:var(--text-muted);">${p.unit}</small></div>
            <div style="font-size: 0.78rem; color: #059669;">Rs. ${p.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          </div>
        </div>
        <div class="leader-progress-track">
          <div class="leader-progress-bar" style="width: ${widthPct}%;"></div>
        </div>
      </div>
    `;
  }).join('');
}

// Compute Inventory & Expiry Smart Alerts
function getInventoryAlerts(outlet) {
  const alerts = [];
  const stockEntries = getCurrentStockEntries({ hideZeroStock: false }).entries;

  stockEntries.forEach(item => {
    if (outlet && outlet !== 'ALL' && item.outletCode !== outlet) return;
    const currentStock = Number(item.totalGrn || 0) - Number(item.totalSold || 0);
    const prod = state.products.find(p => p.code === item.productCode);
    const prodName = prod ? prod.name : item.productCode;
    const unit = prod ? prod.unit || 'Packet' : 'Units';

    // 1. Low Stock Alert (Only alert when items are low but still in stock: 0 < currentStock < 10)
    // Batches with 0 remaining stock are completely excluded as requested
    if (currentStock > 0 && currentStock < 10) {
      alerts.push({
        type: 'warning',
        icon: '⚠️',
        title: 'Low Stock Alert',
        detail: `<strong>${item.productCode}</strong> (${prodName}) - Batch: <code>${item.batchNo}</code> [Outlet: ${item.outletCode}] has only <strong>${currentStock} ${unit}</strong> left!`,
        actionText: '📥 Reorder GRN',
        actionTab: 'grn'
      });
    }

    // 2. Expiry Date Alert
    if (item.expiryDate && item.expiryDate !== '-' && currentStock > 0) {
      const expDate = new Date(item.expiryDate);
      const now = new Date();
      const diffTime = expDate - now;
      const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (daysLeft <= 0) {
        alerts.push({
          type: 'danger',
          icon: '🛑',
          title: 'Expired Batch',
          detail: `<strong>${item.productCode}</strong> - Batch: <code>${item.batchNo}</code> EXPIRED on <strong>${item.expiryDate}</strong> (${currentStock} ${unit} in stock).`,
          actionText: '🔍 View Stock',
          actionTab: 'stock'
        });
      } else if (daysLeft <= 60) {
        alerts.push({
          type: 'warning',
          icon: '⏳',
          title: 'Expiring Soon',
          detail: `<strong>${item.productCode}</strong> - Batch: <code>${item.batchNo}</code> expires in <strong>${daysLeft} days</strong> (${item.expiryDate}). Remaining: ${currentStock} ${unit}.`,
          actionText: '🏷️ Create Invoice',
          actionTab: 'invoice'
        });
      }
    }
  });

  return alerts;
}

// Render Smart Alerts Banner Container
function renderSmartAlerts(alerts) {
  const container = document.getElementById('dashboardAlertsContainer');
  if (!container) return;

  if (alerts.length === 0) {
    container.innerHTML = `
      <div class="smart-alert-item healthy">
        <div class="alert-left">
          <span class="alert-icon">✅</span>
          <span><strong>All Inventory Healthy:</strong> All stock items are sufficiently stocked and within safe expiry periods.</span>
        </div>
        <button type="button" class="alert-btn" onclick="switchTab('stock')">Inspect Stock</button>
      </div>
    `;
    return;
  }

  // Display up to 3 most critical alerts with link to view more
  const displayAlerts = alerts.slice(0, 3);
  const remainingCount = alerts.length - displayAlerts.length;

  container.innerHTML = displayAlerts.map(a => `
    <div class="smart-alert-item ${a.type}">
      <div class="alert-left">
        <span class="alert-icon">${a.icon}</span>
        <div>
          <span style="font-weight: 700;">${a.title}:</span> ${a.detail}
        </div>
      </div>
      <button type="button" class="alert-btn" onclick="switchTab('${a.actionTab}')">${a.actionText}</button>
    </div>
  `).join('') + (remainingCount > 0 ? `
    <div style="text-align: right; font-size: 0.8rem; color: var(--text-muted); font-weight: 600;">
      + and ${remainingCount} more stock alerts. <a href="javascript:void(0)" onclick="switchTab('stock')" style="color: var(--primary); text-decoration: underline;">View Full Stock Inventory</a>
    </div>
  ` : '');
}

// Send Formatted Day-End Executive Summary via WhatsApp
function sendWhatsAppDailyReport() {
  const outlet = state.activeOutlet;
  const currentOutletObj = state.outlets.find(o => o.code === outlet);
  const outletName = currentOutletObj ? `${currentOutletObj.code} - ${currentOutletObj.name}` : (outlet === 'ALL' ? 'All Outlets' : outlet);

  const fin = getTodayFinancials(outlet);
  const topSellers = getTopSellingProducts(outlet).slice(0, 3);
  const alerts = getInventoryAlerts(outlet).slice(0, 3);
  const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  let text = `🍵 *CEYLON TEA CENTER - DAY-END REPORT*\n`;
  text += `📅 Date: ${todayStr} | Time: ${timeStr}\n`;
  text += `🏪 Outlet: ${outletName}\n`;
  text += `═════════════════════════\n`;
  text += `💰 *FINANCIAL SUMMARY*\n`;
  text += `• Total Sales: Rs. ${fin.totalSales.toLocaleString(undefined, { minimumFractionDigits: 2 })}\n`;
  text += `• Total Invoices: ${fin.totalInvoicesCount} bills\n`;
  text += `• Est. Gross Profit: Rs. ${fin.grossProfit.toLocaleString(undefined, { minimumFractionDigits: 2 })} (${fin.profitMargin.toFixed(1)}% margin)\n\n`;
  text += `💵 *PAYMENTS & CASH DRAWER*\n`;
  text += `• 💵 Cash in Drawer: Rs. ${fin.cashSales.toLocaleString(undefined, { minimumFractionDigits: 2 })} (${fin.cashBillCount} bills)\n`;
  if (fin.bankSales > 0) {
    text += `• 💳 Bank Transfer: Rs. ${fin.bankSales.toLocaleString(undefined, { minimumFractionDigits: 2 })} (${fin.bankBillCount} bills)\n`;
  }
  if (fin.cardSales > 0) {
    text += `• 💳 Card: Rs. ${fin.cardSales.toLocaleString(undefined, { minimumFractionDigits: 2 })} (${fin.cardBillCount} bills)\n`;
  }

  if (topSellers.length > 0) {
    text += `\n🏆 *TOP SELLING PRODUCTS*\n`;
    topSellers.forEach((p, idx) => {
      text += `${idx + 1}. ${p.productName} (${p.productCode}): ${p.totalQty} ${p.unit} - Rs. ${p.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}\n`;
    });
  }

  if (alerts.length > 0) {
    text += `\n⚠️ *CRITICAL STOCK ALERTS*\n`;
    alerts.forEach(a => {
      text += `• ${a.icon} ${a.detail.replace(/<[^>]+>/g, '')}\n`;
    });
  }

  text += `═════════════════════════\n`;
  text += `_Generated by Ceylon Tea Center Smart POS_`;

  const defaultPhone = (state.settings && state.settings.phone ? state.settings.phone.replace(/[^0-9]/g, '') : '');
  const targetPhone = defaultPhone ? (defaultPhone.startsWith('94') ? defaultPhone : '94' + defaultPhone.replace(/^0/, '')) : '';
  const url = `https://api.whatsapp.com/send?${targetPhone ? 'phone=' + targetPhone + '&' : ''}text=${encodeURIComponent(text)}`;
  window.open(url, '_blank');
}

// Master Render Dashboard
function renderDashboard() {
  const outlet = state.activeOutlet;
  const fin = getTodayFinancials(outlet);

  // 1. Stat cards update
  const salesEl = document.getElementById('statTodaySales');
  if (salesEl) salesEl.innerText = `Rs. ${fin.totalSales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const billsEl = document.getElementById('statTodayBillsCount');
  if (billsEl) billsEl.innerText = `${fin.totalInvoicesCount} invoices generated`;

  const profitEl = document.getElementById('statTodayProfit');
  if (profitEl) profitEl.innerText = `Rs. ${fin.grossProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const marginEl = document.getElementById('statProfitMarginBadge');
  if (marginEl) marginEl.innerText = `${fin.profitMargin.toFixed(1)}%`;

  const cashEl = document.getElementById('statCashInDrawer');
  if (cashEl) cashEl.innerText = `Rs. ${fin.cashSales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const cashCountEl = document.getElementById('statCashCount');
  if (cashCountEl) cashCountEl.innerText = `${fin.cashBillCount} Cash Bills`;

  const bankEl = document.getElementById('statBankTransfer');
  if (bankEl) bankEl.innerText = `Rs. ${fin.bankSales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const bankCountEl = document.getElementById('statBankCount');
  if (bankCountEl) bankCountEl.innerText = `${fin.bankBillCount} Transfers`;

  // Total GRN purchases (Supports multi-line & legacy)
  const relevantGrns = state.grns.filter(g => !outlet || outlet === 'ALL' || g.teaOutletCode === outlet);
  const totalGrnVal = relevantGrns.reduce((acc, g) => {
    if (g.totalAmount !== undefined && !isNaN(g.totalAmount)) return acc + Number(g.totalAmount || 0);
    if (Array.isArray(g.items) && g.items.length > 0) {
      return acc + g.items.reduce((s, it) => s + (Number(it.price || 0) * Number(it.quantity || 0)), 0);
    }
    return acc + (Number(g.price || 0) * Number(g.quantity || 0));
  }, 0);
  const grnEl = document.getElementById('statTotalGrn');
  if (grnEl) grnEl.innerText = `Rs. ${totalGrnVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const grnCountEl = document.getElementById('statGrnCount');
  if (grnCountEl) grnCountEl.innerText = `${relevantGrns.length} GRNs recorded`;

  // Stock inventory valuation
  const stockEntries = getCurrentStockEntries({ hideZeroStock: false }).entries;
  const totalStockValuation = stockEntries.reduce((sum, item) => sum + (Math.max(item.totalGrn - item.totalSold, 0) * Number(item.costPrice || 0)), 0);
  const stockValEl = document.getElementById('statStockItems');
  if (stockValEl) stockValEl.innerText = `Rs. ${totalStockValuation.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const stockSubtitleEl = document.getElementById('statStockValuation');
  if (stockSubtitleEl) stockSubtitleEl.innerText = `${state.products.length} Products | ${stockEntries.length} Batches`;

  // 2. Render Smart Inventory & Expiry Alerts
  const alerts = getInventoryAlerts(outlet);
  renderSmartAlerts(alerts);

  // 3. Render 7-Day Sales Mini Chart
  const sales7Days = get7DaySalesData(outlet);
  renderSmart7DayChart(sales7Days);

  // 4. Render Top 5 Best-Selling Tea Leaderboard
  const topSellers = getTopSellingProducts(outlet);
  renderSmartLeaderboard(topSellers);

  // 5. Recent Invoices Table (Top 5)
  const recentTable = document.getElementById('recentInvoicesBody');
  if (recentTable) {
    const recentList = state.invoices
      .filter(inv => !outlet || outlet === 'ALL' || inv.teaOutletCode === outlet)
      .slice(0, 5);

    if (recentList.length === 0) {
      recentTable.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">No invoices recorded yet. Click 'Create New Invoice' to start!</td></tr>`;
    } else {
      recentTable.innerHTML = recentList.map(inv => {
        const totalQty = (inv.items || []).reduce((acc, it) => acc + it.quantity, 0);
        return `
          <tr>
            <td><strong>${inv.invoiceNo}</strong></td>
            <td>${inv.yearCode}</td>
            <td><span class="badge badge-outlet">${inv.teaOutletCode}</span></td>
            <td>${inv.customerCode || 'Walk-in'}</td>
            <td>${inv.whatsappNumber || '-'}</td>
            <td>${totalQty}</td>
            <td>
              <strong>Rs. ${(inv.totalAmount || 0).toFixed(2)}</strong><br>
              ${getPaymentBadgeHtml(inv.paymentType)}
            </td>
            <td>
              <button class="btn btn-sm btn-outline" onclick='openReceiptModal(${JSON.stringify(inv)})' title="Print Bill">🖨️</button>
            </td>
          </tr>
        `;
      }).join('');
    }
  }

  // Refresh Recent GRN table
  renderRecentGrns();
}

// Standalone Function to Render Recent GRN Records (Multi-Line Supported)
function renderRecentGrns() {
  const grnTable = document.getElementById('recentGrnBody');
  if (!grnTable) return;

  const currentOutlet = document.getElementById('grnOutletCode')?.value || state.activeOutlet;

  // Filter GRNs: show for selected outlet, or all if ALL selected (exclude records without valid GRN NO)
  const list = state.grns.filter(g => {
    if (!isValidGrn(g)) return false;
    if (!currentOutlet || currentOutlet === 'ALL' || state.activeOutlet === 'ALL') return true;
    return g.teaOutletCode === currentOutlet;
  });

  if (list.length === 0) {
    grnTable.innerHTML = `<tr><td colspan="10" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">No GRN records found for this outlet. Add a GRN above to see it here!</td></tr>`;
    return;
  }

  let html = '';
  list.forEach(g => {
    const items = (Array.isArray(g.items) && g.items.length > 0) ? g.items : [{
      productCode: g.productCode,
      productName: '',
      price: g.price,
      quantity: g.quantity,
      batchNo: g.batchNo,
      expiryDate: g.expiryDate
    }];

    const dateDisplay = g.grnDate || (g.createdAt ? g.createdAt.split('T')[0] : g.yearCode);
    const rowCount = items.length;
    const totalCost = g.totalAmount !== undefined && !isNaN(g.totalAmount)
      ? Number(g.totalAmount)
      : items.reduce((sum, it) => sum + (Number(it.price || 0) * Number(it.quantity || 0)), 0);

    items.forEach((it, idx) => {
      const prod = state.products.find(p => p.code === it.productCode);
      const prodName = it.productName || (prod ? prod.name : '');
      const unit = it.unit || (prod ? prod.unit || 'Packet' : 'Units');

      html += '<tr>';

      if (idx === 0) {
        html += `
          <td rowspan="${rowCount}">
            <strong>${g.grnNo}</strong>
            ${rowCount > 1 ? `<br><small style="color:var(--text-muted); font-weight:600;">(${rowCount} items)</small>` : ''}
            <br><small style="color: #166534; font-weight:700;">Rs. ${Number(totalCost).toFixed(2)}</small>
          </td>
          <td rowspan="${rowCount}">
            <span class="badge" style="background:#e0f2fe; color:#0369a1; font-weight:700;">${g.invoiceNo || '-'}</span>
          </td>
          <td rowspan="${rowCount}"><small>${dateDisplay}</small></td>
          <td rowspan="${rowCount}"><span class="badge badge-outlet">${g.teaOutletCode}</span></td>
        `;
      }

      html += `
        <td><strong>${it.productCode}</strong>${prodName ? `<br><small style="color:var(--text-muted);">${prodName}</small>` : ''}</td>
        <td>Rs. ${Number(it.price || 0).toFixed(2)}</td>
        <td><strong>${it.quantity}</strong> <small style="color:var(--text-muted);">${unit}</small></td>
        <td><strong style="color:#0369a1; font-family:monospace;">${it.batchNo || '-'}</strong></td>
        <td><small>${it.expiryDate || '-'}</small></td>
      `;

      if (idx === 0) {
        html += `
          <td rowspan="${rowCount}" style="text-align: center; white-space: nowrap;">
            <button type="button" class="btn btn-sm btn-outline" onclick="openGrnPrintModal('${g.grnNo}')" title="Print A4 GRN" style="margin-right: 4px;">🖨️</button>
            <button type="button" class="btn btn-sm btn-danger" onclick="deleteGrn('${g.grnNo}')" title="Delete GRN">🗑️</button>
          </td>
        `;
      }

      html += '</tr>';
    });
  });

  grnTable.innerHTML = html;
}

// Get Cost Price for a specific GRN, Outlet, Product and Batch
function getCostPrice(grnNo, outletCode, productCode, batchNo, fallbackPrice) {
  if (!productCode) return 0;

  // 1. Check GRN-specific cost price from settings lookup
  const grnPrices = (state.settings && state.settings.grnCostPrices) || {};
  if (grnNo && grnNo !== '-') {
    const grnKey = `${grnNo}___${outletCode}___${productCode}___${batchNo}`;
    if (grnPrices[grnKey] !== undefined && grnPrices[grnKey] !== null && grnPrices[grnKey] !== '') {
      const p = parseFloat(grnPrices[grnKey]);
      if (!isNaN(p) && p >= 0) return p;
    }
  }

  // 2. Fallback price passed from the GRN itself (it.price or g.price)
  if (fallbackPrice !== undefined && fallbackPrice !== null && fallbackPrice !== '') {
    const p = parseFloat(fallbackPrice);
    if (!isNaN(p) && p >= 0) return p;
  }

  // 3. Check directly inside state.grns
  if (grnNo && grnNo !== '-') {
    const grn = (state.grns || []).find(g => g.grnNo === grnNo);
    if (grn) {
      if (Array.isArray(grn.items)) {
        const it = grn.items.find(i => 
          i.productCode === productCode && 
          String(i.batchNo || '').trim().toLowerCase() === String(batchNo || '').trim().toLowerCase()
        );
        if (it && it.price !== undefined && !isNaN(parseFloat(it.price))) {
          return parseFloat(it.price);
        }
      }
      if (grn.productCode === productCode && String(grn.batchNo || '').trim().toLowerCase() === String(batchNo || '').trim().toLowerCase()) {
        if (grn.price !== undefined && !isNaN(parseFloat(grn.price))) {
          return parseFloat(grn.price);
        }
      }
    }
  }

  return 0;
}

// Save Cost Price updated directly from Real-Time Stock Inventory table
async function saveStockCostPrice(grnNo, outletCode, productCode, batchNo, priceVal) {
  const price = parseFloat(priceVal);
  if (isNaN(price) || price < 0) {
    alert('Please enter a valid Cost Price.');
    return;
  }

  const safeKey = `${grnNo}_${outletCode}_${productCode}_${batchNo}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  const btn = document.getElementById(`saveCostPriceBtn_${safeKey}`);
  if (btn) {
    btn.disabled = true;
    btn.innerText = '⏳';
  }

  try {
    // 1. Update in local state.grns
    if (grnNo && grnNo !== '-') {
      const targetGrn = (state.grns || []).find(g => g.grnNo === grnNo);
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

    // 2. Save in settings lookup map: `${grnNo}___${outletCode}___${productCode}___${batchNo}`
    state.settings = state.settings || {};
    state.settings.grnCostPrices = state.settings.grnCostPrices || {};
    const key = `${grnNo}___${outletCode}___${productCode}___${batchNo}`;
    state.settings.grnCostPrices[key] = price;

    // 3. Persist to server & cloud
    if (state.isServerMode) {
      try {
        await fetch('/api/grns/cost-price', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            grnNo,
            outletCode,
            productCode,
            batchNo,
            costPrice: price
          })
        });
      } catch (e) {}
    }
    await cloudSync('grns', state.grns);
    await cloudSync('settings', state.settings);
    saveLocalState();

    if (btn) {
      btn.innerText = '✔️';
      btn.style.background = '#16a34a';
    }

    const prod = state.products.find(p => p.code === productCode);
    const prodName = prod ? prod.name : productCode;
    const grnLabel = grnNo && grnNo !== '-' ? `GRN: ${grnNo} | ` : '';
    const batchLabel = batchNo && batchNo !== '-' ? ` | Batch: ${batchNo}` : '';
    alert(`✅ [${grnLabel}Outlet: ${outletCode} | ${prodName}${batchLabel}]\nCost Price saved successfully as Rs. ${price.toFixed(2)}!`);

    renderStockTable();
  } catch (err) {
    alert('Error saving cost price: ' + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerText = '💾';
    }
  }
}

// Get Issue Price for a specific GRN, Outlet, Product and Batch
function getIssuePrice(grnNo, outletCode, productCode, batchNo) {
  if (!productCode) return 0;

  // 1. Check GRN-specific issue price from settings lookup
  const grnPrices = (state.settings && state.settings.grnIssuePrices) || {};
  if (grnNo && grnNo !== '-') {
    const grnKey = `${grnNo}___${outletCode}___${productCode}___${batchNo}`;
    if (grnPrices[grnKey] !== undefined && grnPrices[grnKey] !== null && grnPrices[grnKey] !== '') {
      const p = parseFloat(grnPrices[grnKey]);
      if (!isNaN(p) && p > 0) return p;
    }
  }

  // 2. Check directly inside state.grns
  if (grnNo && grnNo !== '-') {
    const grn = state.grns.find(g => g.grnNo === grnNo);
    if (grn) {
      if (Array.isArray(grn.items)) {
        const it = grn.items.find(i => 
          i.productCode === productCode && 
          String(i.batchNo || '').trim().toLowerCase() === String(batchNo || '').trim().toLowerCase()
        );
        if (it && it.issuePrice && !isNaN(parseFloat(it.issuePrice))) {
          return parseFloat(it.issuePrice);
        }
      }
      if (grn.productCode === productCode && String(grn.batchNo || '').trim().toLowerCase() === String(batchNo || '').trim().toLowerCase()) {
        if (grn.issuePrice && !isNaN(parseFloat(grn.issuePrice))) {
          return parseFloat(grn.issuePrice);
        }
      }
    }
  }

  // 3. Check batch-specific issue price fallback
  const batchPrices = (state.settings && state.settings.batchIssuePrices) || {};
  if (batchNo && batchNo !== '-') {
    const bKey = `${productCode}___${batchNo}`;
    if (batchPrices[bKey] !== undefined && batchPrices[bKey] !== null && batchPrices[bKey] !== '') {
      const p = parseFloat(batchPrices[bKey]);
      if (!isNaN(p) && p > 0) return p;
    }
  }

  // 4. Default to product master issue price (if any)
  const prod = state.products.find(p => p.code === productCode);
  if (prod && prod.issuePrice !== undefined && prod.issuePrice !== null && prod.issuePrice !== '') {
    const p = parseFloat(prod.issuePrice);
    if (!isNaN(p) && p > 0) return p;
  }

  return 0;
}

// Save Issue Price updated directly from Real-Time Stock Inventory table
async function saveStockIssuePrice(grnNo, outletCode, productCode, batchNo, priceVal) {
  const price = parseFloat(priceVal);
  if (isNaN(price) || price < 0) {
    alert('Please enter a valid Issue Price.');
    return;
  }

  const safeKey = `${grnNo}_${outletCode}_${productCode}_${batchNo}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  const btn = document.getElementById(`savePriceBtn_${safeKey}`);
  if (btn) {
    btn.disabled = true;
    btn.innerText = '⏳';
  }

  try {
    // 1. Update in local state.grns
    if (grnNo && grnNo !== '-') {
      const targetGrn = state.grns.find(g => g.grnNo === grnNo);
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

    // 2. Save in settings lookup map: `${grnNo}___${outletCode}___${productCode}___${batchNo}`
    state.settings = state.settings || {};
    state.settings.grnIssuePrices = state.settings.grnIssuePrices || {};
    const key = `${grnNo}___${outletCode}___${productCode}___${batchNo}`;
    state.settings.grnIssuePrices[key] = price;

    // 3. Persist to server & cloud
    if (state.isServerMode) {
      try {
        await fetch('/api/grns/issue-price', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            grnNo,
            outletCode,
            productCode,
            batchNo,
            issuePrice: price
          })
        });
      } catch (e) {}
    }
    await cloudSync('grns', state.grns);
    await cloudSync('settings', state.settings);
    saveLocalState();

    if (btn) {
      btn.innerText = '✔️';
      btn.style.background = '#16a34a';
    }

    const prod = state.products.find(p => p.code === productCode);
    const prodName = prod ? prod.name : productCode;
    const grnLabel = grnNo && grnNo !== '-' ? `GRN: ${grnNo} | ` : '';
    const batchLabel = batchNo && batchNo !== '-' ? ` | Batch: ${batchNo}` : '';
    alert(`✅ [${grnLabel}Outlet: ${outletCode} | ${prodName}${batchLabel}]\nIssue Price saved successfully as Rs. ${price.toFixed(2)}!`);

    renderStockTable();
  } catch (err) {
    alert('Error saving issue price: ' + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerText = '💾';
    }
  }
}

// Helper to get current computed stock entries with active outlet and search filters applied
function getCurrentStockEntries(options = {}) {
  const query = (document.getElementById('stockSearchInput')?.value || '').toLowerCase();
  const hideZero = (options.hideZeroStock !== undefined)
    ? options.hideZeroStock
    : (document.getElementById('hideZeroStockCheckbox')?.checked || false);
  
  // Master TeaOutletCode: taken directly from the top home bar (activeOutletSelect / state.activeOutlet)
  const homeBarSelect = document.getElementById('activeOutletSelect');
  const activeOutlet = state.activeOutlet || homeBarSelect?.value || 'ALL';
  const filterOutlet = activeOutlet;

  // Key: `${grnNo}___${outletCode}___${productCode}___${batchNo}`
  const batchMap = new Map();

  // 1. Accumulate all GRN In quantities per valid (grnNo, outletCode, productCode, batchNo)
  state.grns.forEach(g => {
    if (!isValidGrn(g)) return; // Skip any records without a valid GRN NO
    const grnNo = String(g.grnNo).trim();
    const outlet = g.teaOutletCode || 'TC-01';

    const processLine = (prod, batchVal, exp, qty, itemCostPrice, itemIssuePrice) => {
      if (!prod) return;
      const batch = (batchVal || 'N/A').trim();
      const key = `${grnNo}___${outlet}___${prod}___${batch}`;

      if (!batchMap.has(key)) {
        const currentCostPrice = getCostPrice(grnNo, outlet, prod, batch, itemCostPrice);
        const currentIssuePrice = itemIssuePrice || getIssuePrice(grnNo, outlet, prod, batch);

        batchMap.set(key, {
          grnNo: grnNo,
          outletCode: outlet,
          productCode: prod,
          batchNo: batch,
          expiryDate: exp || '',
          costPrice: currentCostPrice,
          issuePrice: currentIssuePrice,
          totalGrn: 0,
          totalSold: 0
        });
      }

      const item = batchMap.get(key);
      item.totalGrn += Number(qty || 0);
      if (!item.expiryDate && exp) item.expiryDate = exp;
    };

    if (Array.isArray(g.items) && g.items.length > 0) {
      g.items.forEach(it => processLine(it.productCode, it.batchNo, it.expiryDate, it.quantity, it.price, it.issuePrice));
    } else if (g.productCode) {
      processLine(g.productCode, g.batchNo, g.expiryDate, g.quantity, g.price, g.issuePrice);
    }
  });

  // 2. Accumulate all Invoice Sold Out quantities
  state.invoices.forEach(inv => {
    const outlet = inv.teaOutletCode || 'TC-01';
    (inv.items || []).forEach(it => {
      const prod = it.productCode;
      const batch = (it.batchNo || 'N/A').trim();

      // Find matching batchMap entry (by outlet, prod, and batch)
      let matched = null;
      for (const item of batchMap.values()) {
        if (item.outletCode === outlet && item.productCode === prod && item.batchNo === batch) {
          matched = item;
          break;
        }
      }

      if (matched) {
        matched.totalSold += Number(it.quantity || 0);
      }
    });
  });

  // Filter entries (strictly exclude any entry without valid GRN NO)
  const entries = Array.from(batchMap.values()).filter(item => {
    if (!item.grnNo || item.grnNo === '-' || item.grnNo.toLowerCase() === 'undefined') return false;
    if (filterOutlet !== 'ALL' && item.outletCode !== filterOutlet) return false;

    // Optional: Hide 0 stock remaining batches
    if (hideZero && (Number(item.totalGrn || 0) - Number(item.totalSold || 0)) <= 0) {
      return false;
    }

    if (query) {
      const p = state.products.find(x => x.code === item.productCode);
      const pName = p ? p.name.toLowerCase() : '';
      const match = item.grnNo.toLowerCase().includes(query) ||
                    item.productCode.toLowerCase().includes(query) ||
                    pName.includes(query) ||
                    item.batchNo.toLowerCase().includes(query) ||
                    item.outletCode.toLowerCase().includes(query);
      if (!match) return false;
    }
    return true;
  });

  // Sort by outletCode, productCode, grnNo desc, batchNo
  entries.sort((a, b) => {
    if (a.outletCode !== b.outletCode) return a.outletCode.localeCompare(b.outletCode);
    if (a.productCode !== b.productCode) return a.productCode.localeCompare(b.productCode);
    if (a.grnNo !== b.grnNo) return b.grnNo.localeCompare(a.grnNo);
    return a.batchNo.localeCompare(b.batchNo);
  });

  return { entries, filterOutlet, query };
}

// Render Real-Time Stock Table (Calculated by GRNNO, TeaOutletCode, ProductCode, BatchNo)
function renderStockTable() {
  const tbody = document.getElementById('stockTableBody');
  if (!tbody) return;

  const { entries, filterOutlet, query } = getCurrentStockEntries();

  // Sync hidden input for export or backward compatibility
  const hiddenInput = document.getElementById('stockOutletFilter');
  if (hiddenInput) hiddenInput.value = filterOutlet;

  // Update Stock Outlet Badge in UI to reflect the home bar
  const badge = document.getElementById('stockOutletBadge');
  if (badge) {
    if (filterOutlet === 'ALL') {
      badge.innerHTML = `🏪 Outlet: <strong>All Outlets</strong>`;
      badge.style.background = '#f1f5f9';
      badge.style.color = '#334155';
      badge.style.borderColor = '#cbd5e1';
    } else {
      const oObj = state.outlets.find(o => o.code === filterOutlet);
      const oName = oObj ? oObj.name : filterOutlet;
      badge.innerHTML = `🏪 Active Outlet: <strong>${filterOutlet}${oObj ? ' - ' + oName : ''}</strong>`;
      badge.style.background = '#e0f2fe';
      badge.style.color = '#0369a1';
      badge.style.borderColor = '#bae6fd';
    }
  }

  const rows = entries.map(item => {
    const prod = state.products.find(p => p.code === item.productCode);
    const prodName = prod ? prod.name : item.productCode;
    const unit = prod ? prod.unit || 'Packet' : 'Units';

    const currentStock = item.totalGrn - item.totalSold;
    let statusBadge = '<span class="stock-tag in-stock">In Stock</span>';
    if (currentStock <= 0) {
      statusBadge = '<span class="stock-tag out-stock">Out of Stock</span>';
    } else if (currentStock < 10) {
      statusBadge = '<span class="stock-tag low-stock">Low Stock</span>';
    }

    const costPrice = Number(item.costPrice || 0);
    const issuePriceVal = getIssuePrice(item.grnNo, item.outletCode, item.productCode, item.batchNo);
    const stockVal = currentStock > 0 && costPrice > 0 ? (currentStock * costPrice) : 0;
    const safeKey = `${item.grnNo}_${item.outletCode}_${item.productCode}_${item.batchNo}`.replace(/[^a-zA-Z0-9_-]/g, '_');

    const grnBadge = item.grnNo && item.grnNo !== '-'
      ? `<span class="badge" style="background:#e0f2fe; color:#0369a1; font-weight:700; font-family:monospace;">${item.grnNo}</span>`
      : `<span style="color:var(--text-muted);">-</span>`;

    return `
      <tr>
        <td>${grnBadge}</td>
        <td><span class="badge badge-outlet">${item.outletCode}</span></td>
        <td><strong>${item.productCode}</strong></td>
        <td>${prodName}</td>
        <td><strong style="color: #0369a1; font-family: monospace;">${item.batchNo}</strong></td>
        <td><small>${item.expiryDate || '-'}</small></td>
        <td><span class="badge" style="background:#f1f5f9; color:#475569;">${unit}</span></td>
        <td style="font-weight: 600; color: #475569;">
          ${costPrice > 0 ? 'Rs. ' + costPrice.toFixed(2) : '-'}
        </td>
        <td>
          <div class="issue-price-box">
            <span style="font-size: 0.82rem; font-weight: 700; color: var(--text-muted);">Rs.</span>
            <input type="number" 
                   step="0.01" 
                   min="0" 
                   id="stockPrice_${safeKey}" 
                   class="form-control stock-price-input" 
                   value="${issuePriceVal > 0 ? issuePriceVal : ''}" 
                   placeholder="0.00" 
                   onkeydown="if(event.key==='Enter') saveStockIssuePrice('${item.grnNo}', '${item.outletCode}', '${item.productCode}', '${item.batchNo}', this.value)"
                   title="Type Issue Price and click 💾 Save or press Enter">
            <button type="button" 
                    class="btn btn-sm btn-primary" 
                    id="savePriceBtn_${safeKey}"
                    onclick="saveStockIssuePrice('${item.grnNo}', '${item.outletCode}', '${item.productCode}', '${item.batchNo}', document.getElementById('stockPrice_${safeKey}').value)" 
                    title="Save Issue Price for this GRN batch"
                    style="padding: 0 0.5rem; height: 32px; min-width: 32px; font-size: 0.85rem;">
              💾
            </button>
          </div>
        </td>
        <td>${item.totalGrn}</td>
        <td>${item.totalSold}</td>
        <td style="font-size: 1.15rem; font-weight: 800; color: ${currentStock > 0 ? 'var(--primary)' : 'var(--danger)'};">
          ${currentStock} <small style="font-size:0.8rem; font-weight:normal; color:var(--text-muted);">${unit}</small>
        </td>
        <td style="font-weight: 800; color: #166534;">
          ${stockVal > 0 ? 'Rs. ' + stockVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}
        </td>
        <td>${statusBadge}</td>
      </tr>
    `;
  });

  tbody.innerHTML = rows.length > 0 ? rows.join('') : `<tr><td colspan="14" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">No stock records found matching filters.</td></tr>`;
}

// Open A4 Landscape Stock Inventory Report Modal
function openStockPrintModal() {
  const { entries, filterOutlet, query } = getCurrentStockEntries();
  const printContainer = document.getElementById('a4StockPrintContent');
  if (!printContainer) return;

  const shopName = state.settings.shopName || 'CEYLON TEA CENTER';
  const address = state.settings.address || 'No. 45, Tea Garden Road, Kandy';
  const phone = state.settings.phone || '077-1234567';

  // Outlet label
  let outletLabel = 'All Outlets';
  if (filterOutlet !== 'ALL') {
    const oObj = state.outlets.find(o => o.code === filterOutlet);
    outletLabel = `${filterOutlet}${oObj ? ' - ' + oObj.name : ''}`;
  }

  // Summary totals
  let totalGrnSum = 0;
  let totalSoldSum = 0;
  let totalStockSum = 0;
  let totalStockValueSum = 0;

  entries.forEach(item => {
    const stock = Number(item.totalGrn || 0) - Number(item.totalSold || 0);
    const costPrice = Number(item.costPrice || 0);
    totalGrnSum += Number(item.totalGrn || 0);
    totalSoldSum += Number(item.totalSold || 0);
    totalStockSum += stock;
    if (stock > 0 && costPrice > 0) {
      totalStockValueSum += (stock * costPrice);
    }
  });

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: '2-digit' });
  const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  const tableRowsHtml = entries.map((item, index) => {
    const prod = state.products.find(p => p.code === item.productCode);
    const prodName = prod ? prod.name : item.productCode;
    const unit = prod ? prod.unit || 'Packet' : 'Units';

    const currentStock = Number(item.totalGrn || 0) - Number(item.totalSold || 0);
    const costPrice = Number(item.costPrice || 0);
    const issuePriceVal = getIssuePrice(item.grnNo, item.outletCode, item.productCode, item.batchNo);
    const stockVal = currentStock > 0 && costPrice > 0 ? (currentStock * costPrice) : 0;

    let statusClass = 'stock-in';
    let statusText = 'In Stock';
    if (currentStock <= 0) {
      statusClass = 'stock-out';
      statusText = 'Out of Stock';
    } else if (currentStock < 10) {
      statusClass = 'stock-low';
      statusText = 'Low Stock';
    }

    const grnDisplay = item.grnNo && item.grnNo !== '-' ? item.grnNo : '-';

    return `
      <tr>
        <td class="text-center">${index + 1}</td>
        <td class="mono">${grnDisplay}</td>
        <td class="text-center"><span style="font-weight:700;">${item.outletCode}</span></td>
        <td><strong>${item.productCode}</strong></td>
        <td>${prodName}</td>
        <td class="mono" style="color: #0369a1;">${item.batchNo}</td>
        <td class="text-center">${item.expiryDate || '-'}</td>
        <td class="text-center">${unit}</td>
        <td class="text-right">${costPrice > 0 ? costPrice.toFixed(2) : '-'}</td>
        <td class="text-right">${issuePriceVal > 0 ? issuePriceVal.toFixed(2) : '-'}</td>
        <td class="text-right">${item.totalGrn}</td>
        <td class="text-right">${item.totalSold}</td>
        <td class="text-right" style="font-weight: 800; color: ${currentStock > 0 ? '#166534' : '#dc2626'};">
          ${currentStock} <small style="font-size:8px; font-weight:normal; color:#64748b;">${unit}</small>
        </td>
        <td class="text-right" style="font-weight:700;">
          ${stockVal > 0 ? stockVal.toFixed(2) : '-'}
        </td>
        <td class="text-center">
          <span class="stock-tag-print ${statusClass}">${statusText}</span>
        </td>
      </tr>
    `;
  }).join('');

  printContainer.innerHTML = `
    <div class="a4-landscape-document">
      <!-- Report Header -->
      <div class="a4-header">
        <div class="a4-company">
          <h2>🍵 ${shopName}</h2>
          <p>📍 ${address} | 📞 ${phone}</p>
          <p style="color: #166534; font-weight: 600; margin-top: 3px;">
            🏬 Outlet: <strong>${outletLabel}</strong>
            ${query ? ` | 🔍 Filter: "${query}"` : ''}
          </p>
        </div>
        <div class="a4-doc-title">
          <h1>REAL-TIME STOCK INVENTORY REPORT</h1>
          <div class="a4-doc-subtitle">Comprehensive Stock Valuation & Balance Report</div>
          <p style="font-size: 11px; color: #475569; margin-top: 4px;">
            Generated: <strong>${dateStr} at ${timeStr}</strong>
          </p>
        </div>
      </div>

      <!-- Quick Metrics Strip -->
      <div class="a4-meta-strip">
        <div class="a4-meta-item">
          <span>Total Batches / Lines: </span>
          <strong>${entries.length} items</strong>
        </div>
        <div class="a4-meta-item">
          <span>Total GRN Received: </span>
          <strong>${totalGrnSum} units</strong>
        </div>
        <div class="a4-meta-item">
          <span>Total Invoiced / Sold: </span>
          <strong>${totalSoldSum} units</strong>
        </div>
        <div class="a4-meta-item">
          <span>Current Stock in Hand: </span>
          <strong style="color: #166534; font-size: 12px;">${totalStockSum} units</strong>
        </div>
        <div class="a4-meta-item">
          <span>Total Stock Value (at Cost Price): </span>
          <strong style="color: #166534; font-size: 13px;">Rs. ${totalStockValueSum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
        </div>
      </div>

      <!-- Stock Inventory Table -->
      <table class="a4-stock-table">
        <thead>
          <tr>
            <th style="width: 24px; text-align: center;">#</th>
            <th>GRN NO</th>
            <th style="text-align: center;">Outlet</th>
            <th>Product Code</th>
            <th>Product Name</th>
            <th>Batch No</th>
            <th style="text-align: center;">Expiry Date</th>
            <th style="text-align: center;">Unit</th>
            <th style="text-align: right;">Cost Price (Rs.)</th>
            <th style="text-align: right;">Issue Price (Rs.)</th>
            <th style="text-align: right;">GRN In</th>
            <th style="text-align: right;">Sold Out</th>
            <th style="text-align: right;">Stock In Hand</th>
            <th style="text-align: right;">Stock Value (Rs.)</th>
            <th style="text-align: center;">Status</th>
          </tr>
        </thead>
        <tbody>
          ${entries.length > 0 ? tableRowsHtml : `<tr><td colspan="15" style="text-align:center; padding: 16px; color:#64748b;">No stock inventory records found.</td></tr>`}
        </tbody>
        <tfoot>
          <tr>
            <th colspan="10" style="text-align: right;">Grand Totals:</th>
            <th class="text-right">${totalGrnSum}</th>
            <th class="text-right">${totalSoldSum}</th>
            <th class="text-right" style="color: #166534;">${totalStockSum}</th>
            <th class="text-right" style="color: #166534;">Rs. ${totalStockValueSum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</th>
            <th></th>
          </tr>
        </tfoot>
      </table>

      <!-- Signatures Block -->
      <div class="a4-signatures">
        <div class="a4-sig-block">
          <div class="a4-sig-line"></div>
          <strong>Prepared By</strong>
          <small>Store Executive / Operator</small>
        </div>
        <div class="a4-sig-block">
          <div class="a4-sig-line"></div>
          <strong>Verified & Checked By</strong>
          <small>Stock Controller / Auditor</small>
        </div>
        <div class="a4-sig-block">
          <div class="a4-sig-line"></div>
          <strong>Authorized Signature</strong>
          <small>Branch Manager / Director</small>
        </div>
      </div>

      <!-- Report Footer -->
      <div class="a4-footer">
        <span>System: Ceylon Tea Center Multi-Outlet Inventory & POS</span>
        <span>Confidential & Internal Business Use Only</span>
        <span>Printed: ${dateStr} ${timeStr}</span>
      </div>
    </div>
  `;

  document.getElementById('stockPrintModal').classList.add('active');
}

// Print A4 Landscape Stock Report via isolated iframe
function printA4StockReport() {
  const content = document.getElementById('a4StockPrintContent');
  if (!content) {
    window.print();
    return;
  }

  // Create or reuse hidden print iframe for 100% clean A4 Landscape print
  let iframe = document.getElementById('printIframeStock');
  if (!iframe) {
    iframe = document.createElement('iframe');
    iframe.id = 'printIframeStock';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
  }

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Stock Inventory Report - A4 Landscape</title>
      <style>
        @page {
          size: A4 landscape;
          margin: 8mm 10mm 8mm 10mm;
        }
        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #0f172a;
          background: #ffffff;
          padding: 0;
          margin: 0;
          font-size: 10px;
          line-height: 1.3;
        }
        .a4-landscape-document {
          width: 100%;
          background: #ffffff;
          padding: 0;
        }
        .a4-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 8px;
          border-bottom: 2px solid #166534;
          padding-bottom: 6px;
        }
        .a4-company h2 {
          margin: 0 0 2px 0;
          color: #166534;
          font-size: 18px;
          font-weight: 800;
          letter-spacing: 0.5px;
        }
        .a4-company p {
          margin: 1px 0;
          color: #475569;
          font-size: 10px;
        }
        .a4-doc-title {
          text-align: right;
        }
        .a4-doc-title h1 {
          margin: 0;
          font-size: 16px;
          color: #0f172a;
          font-weight: 800;
        }
        .a4-doc-subtitle {
          font-size: 10px;
          color: #64748b;
          font-weight: 600;
          margin-top: 1px;
        }
        .a4-meta-strip {
          display: flex;
          justify-content: space-between;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 4px;
          padding: 5px 10px;
          margin-bottom: 10px;
          font-size: 10px;
        }
        .a4-meta-item strong {
          color: #0f172a;
        }
        .a4-meta-item span {
          color: #64748b;
        }
        .a4-stock-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 10px;
          font-size: 9px;
          table-layout: auto;
        }
        .a4-stock-table th, .a4-stock-table td {
          border: 1px solid #cbd5e1;
          padding: 3px 5px;
          white-space: nowrap !important;
          font-size: 9px;
          vertical-align: middle;
        }
        .a4-stock-table thead th {
          background: #f1f5f9;
          color: #0f172a;
          font-weight: 700;
          text-align: left;
          font-size: 9px;
          padding: 4px 5px;
          white-space: nowrap !important;
        }
        .a4-stock-table tfoot th {
          background: #f8fafc;
          font-weight: 800;
          border-top: 2px solid #166534;
          font-size: 9.5px;
          padding: 4px 5px;
          white-space: nowrap !important;
        }
        .text-center { text-align: center; }
        .text-right { text-align: right; }
        .mono {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
          font-weight: 600;
          font-size: 8.5px;
          white-space: nowrap !important;
        }
        .stock-tag-print {
          display: inline-block;
          padding: 1px 5px;
          border-radius: 3px;
          font-weight: 700;
          font-size: 8.5px;
          white-space: nowrap !important;
        }
        .stock-in { background: #dcfce7; color: #166534; }
        .stock-low { background: #fef9c3; color: #854d0e; }
        .stock-out { background: #fee2e2; color: #991b1b; }
        .a4-signatures {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 25px;
          margin-top: 18px;
          text-align: center;
          font-size: 10px;
          color: #334155;
          page-break-inside: avoid;
        }
        .a4-sig-line {
          border-bottom: 1px dashed #94a3b8;
          margin-bottom: 4px;
          height: 24px;
        }
        .a4-footer {
          display: flex;
          justify-content: space-between;
          border-top: 1px solid #e2e8f0;
          padding-top: 4px;
          margin-top: 12px;
          font-size: 9px;
          color: #94a3b8;
        }
        tr {
          page-break-inside: avoid;
        }
      </style>
    </head>
    <body>
      ${content.innerHTML}
    </body>
    </html>
  `);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  }, 250);
}

function closeStockPrintModal() {
  document.getElementById('stockPrintModal').classList.remove('active');
}

// Render All Invoices Table in Reports Tab
function renderAllInvoicesTable() {
  const tbody = document.getElementById('allInvoicesTableBody');
  const query = (document.getElementById('invoiceHistorySearch')?.value || '').toLowerCase();

  const filtered = state.invoices.filter(inv => {
    if (!query) return true;
    return (inv.invoiceNo || '').toLowerCase().includes(query) ||
           (inv.customerCode || '').toLowerCase().includes(query) ||
           (inv.whatsappNumber || '').includes(query) ||
           (inv.teaOutletCode || '').toLowerCase().includes(query);
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--text-muted);">No invoices found.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(inv => {
    const itemsSummary = (inv.items || []).map(it => `${it.productCode} (${it.quantity})`).join(', ');
    return `
      <tr>
        <td><strong>${inv.invoiceNo}</strong></td>
        <td>${inv.yearCode}</td>
        <td><span class="badge badge-outlet">${inv.teaOutletCode}</span></td>
        <td>${inv.customerCode || '-'}</td>
        <td>${inv.whatsappNumber || '-'}</td>
        <td><small>${itemsSummary}</small></td>
        <td>
          <strong>Rs. ${(inv.totalAmount || 0).toFixed(2)}</strong><br>
          ${getPaymentBadgeHtml(inv.paymentType)}
        </td>
        <td><small>${new Date(inv.createdAt).toLocaleDateString()}</small></td>
        <td>
          <button class="btn btn-sm btn-outline" onclick='openReceiptModal(${JSON.stringify(inv)})' title="Print Receipt">🖨️</button>
          <button class="btn btn-sm btn-danger" onclick="deleteInvoice('${inv.invoiceNo}')" title="Delete">🗑️</button>
        </td>
      </tr>
    `;
  }).join('');
}

// Delete Invoice
async function deleteInvoice(invoiceNo) {
  if (!confirm(`Are you sure you want to delete Invoice ${invoiceNo}? This will restore stock.`)) return;

  try {
    if (state.isServerMode) {
      try {
        await fetch(`/api/invoices/${encodeURIComponent(invoiceNo)}`, { method: 'DELETE' });
      } catch (e) {}
    }
    state.invoices = state.invoices.filter(i => i.invoiceNo !== invoiceNo);
    await cloudSync('invoices', state.invoices);
    if (!state.isServerMode) saveLocalState();
    renderAll();
  } catch (e) {
    alert('Error deleting invoice: ' + e.message);
  }
}

// Delete GRN
async function deleteGrn(grnNo) {
  if (!confirm(`Are you sure you want to delete GRN ${grnNo}? This will reduce stock.`)) return;

  try {
    if (state.isServerMode) {
      try {
        await fetch(`/api/grns/${encodeURIComponent(grnNo)}`, { method: 'DELETE' });
      } catch (e) {}
    }
    state.grns = state.grns.filter(g => g.grnNo !== grnNo);
    await cloudSync('grns', state.grns);
    if (!state.isServerMode) saveLocalState();
    renderAll();
  } catch (e) {
    alert('Error deleting GRN: ' + e.message);
  }
}

// Excel / CSV Exports
function exportInvoicesCsv() {
  if (state.isServerMode) {
    window.location.href = '/api/export/invoices.csv';
  } else {
    // Client side export
    const headers = ['InvoiceNo', 'YearCode', 'CustomerCode', 'WhatsappNumber', 'PaymentType', 'ProductCode', 'ProductName', 'TeaOutletCode', 'Price', 'Quantity', 'DiscountValue', 'ProductValue', 'ExpiryDate', 'BatchNo'];
    const rows = [headers.join(',')];

    state.invoices.forEach(inv => {
      (inv.items || []).forEach(it => {
        rows.push([
          `"${inv.invoiceNo}"`,
          `"${inv.yearCode}"`,
          `"${inv.customerCode}"`,
          `"${inv.whatsappNumber}"`,
          `"${inv.paymentType || 'Cash'}"`,
          `"${it.productCode}"`,
          `"${it.productName}"`,
          `"${inv.teaOutletCode}"`,
          it.price,
          it.quantity,
          it.discountValue,
          it.productValue,
          `"${it.expiryDate}"`,
          `"${it.batchNo}"`
        ].join(','));
      });
    });

    downloadCsvBlob(rows.join('\r\n'), 'Tea_Invoices_Export.csv');
  }
}

function exportGrnCsv() {
  if (state.isServerMode) {
    window.location.href = '/api/export/grns.csv';
  } else {
    const headers = ['GRNNO', 'InvoiceNo', 'YearCode', 'ProductCode', 'TeaOutletCode', 'Price', 'Quantity', 'ExpiryDate', 'BatchNo'];
    const rows = [headers.join(',')];

    state.grns.forEach(g => {
      const items = (Array.isArray(g.items) && g.items.length > 0) ? g.items : [{
        productCode: g.productCode,
        price: g.price,
        quantity: g.quantity,
        expiryDate: g.expiryDate,
        batchNo: g.batchNo
      }];

      items.forEach(it => {
        rows.push([
          `"${g.grnNo}"`,
          `"${g.invoiceNo || ''}"`,
          `"${g.yearCode}"`,
          `"${it.productCode}"`,
          `"${g.teaOutletCode}"`,
          it.price !== undefined ? it.price : 0,
          it.quantity !== undefined ? it.quantity : 0,
          `"${it.expiryDate || ''}"`,
          `"${it.batchNo || ''}"`
        ].join(','));
      });
    });

    downloadCsvBlob(rows.join('\r\n'), 'Tea_GRN_Export.csv');
  }
}

function downloadCsvBlob(content, filename) {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Settings Forms
function renderSettingsForm() {
  document.getElementById('settingShopName').value = state.settings.shopName || '';
  document.getElementById('settingAddress').value = state.settings.address || '';
  document.getElementById('settingPhone').value = state.settings.phone || '';
  document.getElementById('googleSheetUrlInput').value = state.settings.googleSheetWebhookUrl || '';

  // Render Outlets
  const outletsTbody = document.getElementById('settingsOutletsTableBody');
  if (state.outlets.length === 0) {
    outletsTbody.innerHTML = `<tr><td colspan="3" style="text-align: center; color: var(--text-muted); padding: 1rem;">No outlets registered yet.</td></tr>`;
  } else {
    outletsTbody.innerHTML = state.outlets.map(o => `
      <tr>
        <td><strong>${o.code}</strong></td>
        <td>${o.name}</td>
        <td style="text-align: center;">
          <button type="button" class="btn btn-sm btn-outline" onclick="editOutlet('${o.code}')" title="Edit Outlet">✏️ Edit</button>
          <button type="button" class="btn btn-sm btn-danger" onclick="deleteOutlet('${o.code}')" title="Delete Outlet">🗑️</button>
        </td>
      </tr>
    `).join('');
  }

  // Render Products (Code, Name, Unit, Issue Price + Actions)
  const prodTbody = document.getElementById('settingsProductsTableBody');
  if (state.products.length === 0) {
    prodTbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No products registered yet.</td></tr>`;
  } else {
    prodTbody.innerHTML = state.products.map(p => `
      <tr>
        <td><strong>${p.code}</strong></td>
        <td>${p.name}</td>
        <td><span class="badge badge-outlet">${p.unit || 'Packet'}</span></td>
        <td><strong style="color: var(--primary);">Rs. ${(Number(p.issuePrice) || 0).toFixed(2)}</strong></td>
        <td style="text-align: center;">
          <button type="button" class="btn btn-sm btn-outline" onclick="editProduct('${p.code}')" title="Edit Product">✏️ Edit</button>
          <button type="button" class="btn btn-sm btn-danger" onclick="deleteProduct('${p.code}')" title="Delete Product">🗑️</button>
        </td>
      </tr>
    `).join('');
  }
}

// Add New Outlet
async function addOutlet() {
  const code = document.getElementById('newOutletCode').value.trim().toUpperCase();
  const name = document.getElementById('newOutletName').value.trim();

  if (!code || !name) {
    alert('Please enter both Outlet Code and Name!');
    return;
  }

  // Check if code already exists
  if (state.outlets.some(o => o.code === code)) {
    alert(`Outlet Code "${code}" already exists! Please click 'Edit' to update it or use a different code.`);
    return;
  }

  const newOutlet = { code, name };

  try {
    if (state.isServerMode) {
      try {
        await fetch('/api/outlets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newOutlet)
        });
      } catch (e) {}
    }

    state.outlets.push(newOutlet);
    await cloudSync('outlets', state.outlets);
    if (!state.isServerMode) saveLocalState();

    cancelOutletEdit();
    populateOutletSelectors();
    renderSettingsForm();
    renderAll();
    alert(`✅ Outlet "${code}" added successfully!`);
  } catch (err) {
    alert('Error adding outlet: ' + err.message);
  }
}

// Edit Existing Outlet
function editOutlet(code) {
  const outlet = state.outlets.find(o => o.code === code);
  if (!outlet) return;

  document.getElementById('newOutletCode').value = outlet.code;
  document.getElementById('newOutletCode').readOnly = true;
  document.getElementById('newOutletName').value = outlet.name;

  document.getElementById('outletFormTitle').innerText = `✏️ Update Outlet: ${outlet.code}`;
  document.getElementById('addOutletBtn').style.display = 'none';
  document.getElementById('updateOutletBtn').style.display = 'inline-flex';
  document.getElementById('cancelOutletBtn').style.display = 'inline-flex';

  document.getElementById('outletFormTitle').scrollIntoView({ behavior: 'smooth' });
}

// Update Existing Outlet
async function updateOutlet() {
  const code = document.getElementById('newOutletCode').value.trim().toUpperCase();
  const name = document.getElementById('newOutletName').value.trim();

  if (!code || !name) {
    alert('Please enter both Outlet Code and Name!');
    return;
  }

  const updatedOutlet = { code, name };

  try {
    if (state.isServerMode) {
      try {
        await fetch('/api/outlets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedOutlet)
        });
      } catch (e) {}
    }

    const index = state.outlets.findIndex(o => o.code === code);
    if (index >= 0) {
      state.outlets[index] = updatedOutlet;
    }
    await cloudSync('outlets', state.outlets);
    if (!state.isServerMode) saveLocalState();

    cancelOutletEdit();
    populateOutletSelectors();
    renderSettingsForm();
    renderAll();
    alert(`✅ Outlet "${code}" updated successfully!`);
  } catch (err) {
    alert('Error updating outlet: ' + err.message);
  }
}

// Cancel Outlet Edit Mode
function cancelOutletEdit() {
  document.getElementById('newOutletCode').value = '';
  document.getElementById('newOutletCode').readOnly = false;
  document.getElementById('newOutletName').value = '';

  document.getElementById('outletFormTitle').innerText = '➕ Add New Outlet';
  document.getElementById('addOutletBtn').style.display = 'inline-flex';
  document.getElementById('updateOutletBtn').style.display = 'none';
  document.getElementById('cancelOutletBtn').style.display = 'none';
}

// Delete Outlet
async function deleteOutlet(code) {
  if (!confirm(`Are you sure you want to delete Outlet "${code}"?`)) return;

  try {
    if (state.isServerMode) {
      try {
        await fetch(`/api/outlets/${encodeURIComponent(code)}`, { method: 'DELETE' });
      } catch (e) {}
    }

    state.outlets = state.outlets.filter(o => o.code !== code);
    await cloudSync('outlets', state.outlets);
    if (!state.isServerMode) saveLocalState();

    if (state.activeOutlet === code) {
      state.activeOutlet = state.outlets[0]?.code || 'ALL';
    }

    populateOutletSelectors();
    renderSettingsForm();
    renderAll();
    alert(`Outlet "${code}" deleted successfully.`);
  } catch (err) {
    alert('Error deleting outlet: ' + err.message);
  }
}

// Add New Product
async function addProduct() {
  const code = document.getElementById('newProdCode').value.trim().toUpperCase();
  const name = document.getElementById('newProdName').value.trim();
  const unit = document.getElementById('newProdUnit').value.trim();
  const issuePrice = parseFloat(document.getElementById('newProdPrice')?.value) || 0;

  if (!code || !name || !unit) {
    alert('Please enter Product Code, Product Name, and Unit!');
    return;
  }

  // Check if code already exists
  if (state.products.some(p => p.code === code)) {
    alert(`Product Code "${code}" already exists! Please click 'Edit' to update it, or use a different code.`);
    return;
  }

  const newProd = { code, name, unit, issuePrice };

  try {
    if (state.isServerMode) {
      try {
        await fetch('/api/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newProd)
        });
      } catch (e) {}
    }

    state.products.push(newProd);
    await cloudSync('products', state.products);
    if (!state.isServerMode) saveLocalState();

    cancelProductEdit();
    populateProductSelectors();
    renderSettingsForm();
    renderStockTable();
    alert(`✅ Product "${code}" added successfully!`);
  } catch (err) {
    alert('Error adding product: ' + err.message);
  }
}

// Edit Existing Product (Switch to Update Mode)
function editProduct(code) {
  const product = state.products.find(p => p.code === code);
  if (!product) return;

  document.getElementById('newProdCode').value = product.code;
  document.getElementById('newProdCode').readOnly = true;
  document.getElementById('newProdName').value = product.name;
  document.getElementById('newProdUnit').value = product.unit || 'Packet';
  const priceInput = document.getElementById('newProdPrice');
  if (priceInput) priceInput.value = product.issuePrice || '';

  document.getElementById('productFormTitle').innerText = `✏️ Update Product: ${product.code}`;
  document.getElementById('addProductBtn').style.display = 'none';
  document.getElementById('updateProductBtn').style.display = 'inline-flex';
  document.getElementById('cancelProductBtn').style.display = 'inline-flex';

  document.getElementById('productFormTitle').scrollIntoView({ behavior: 'smooth' });
}

// Update Existing Product
async function updateProduct() {
  const code = document.getElementById('newProdCode').value.trim().toUpperCase();
  const name = document.getElementById('newProdName').value.trim();
  const unit = document.getElementById('newProdUnit').value.trim();
  const issuePrice = parseFloat(document.getElementById('newProdPrice')?.value) || 0;

  if (!code || !name || !unit) {
    alert('Please enter Product Code, Product Name, and Unit!');
    return;
  }

  const updatedProd = { code, name, unit, issuePrice };

  try {
    if (state.isServerMode) {
      try {
        await fetch('/api/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedProd)
        });
      } catch (e) {}
    }

    const index = state.products.findIndex(p => p.code === code);
    if (index >= 0) {
      state.products[index] = updatedProd;
    }
    await cloudSync('products', state.products);
    if (!state.isServerMode) saveLocalState();

    cancelProductEdit();
    populateProductSelectors();
    renderSettingsForm();
    renderStockTable();
    alert(`✅ Product "${code}" updated successfully!`);
  } catch (err) {
    alert('Error updating product: ' + err.message);
  }
}

// Cancel Product Edit
function cancelProductEdit() {
  document.getElementById('newProdCode').value = '';
  document.getElementById('newProdCode').readOnly = false;
  document.getElementById('newProdName').value = '';
  document.getElementById('newProdUnit').value = '';
  const priceInput = document.getElementById('newProdPrice');
  if (priceInput) priceInput.value = '';

  document.getElementById('productFormTitle').innerText = '➕ Add New Product';
  document.getElementById('addProductBtn').style.display = 'inline-flex';
  document.getElementById('updateProductBtn').style.display = 'none';
  document.getElementById('cancelProductBtn').style.display = 'none';
}

// Delete Product
async function deleteProduct(code) {
  if (!confirm(`Are you sure you want to delete Product "${code}"?`)) return;

  try {
    if (state.isServerMode) {
      try {
        await fetch(`/api/products/${encodeURIComponent(code)}`, { method: 'DELETE' });
      } catch (e) {}
    }

    state.products = state.products.filter(p => p.code !== code);
    await cloudSync('products', state.products);
    if (!state.isServerMode) saveLocalState();

    populateProductSelectors();
    renderSettingsForm();
    renderStockTable();
    alert(`Product "${code}" deleted.`);
  } catch (err) {
    alert('Error deleting product: ' + err.message);
  }
}

async function saveGeneralSettings() {
  const shopName = document.getElementById('settingShopName').value.trim();
  const address = document.getElementById('settingAddress').value.trim();
  const phone = document.getElementById('settingPhone').value.trim();

  state.settings = { ...state.settings, shopName, address, phone };

  if (state.isServerMode) {
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state.settings)
      });
    } catch (e) {}
  }
  await cloudSync('settings', state.settings);
  saveLocalState();

  document.getElementById('shopTitle').innerText = shopName || 'CEYLON TEA CENTER';
  alert('Shop details saved successfully!');
}

async function saveGoogleSheetWebhook() {
  const url = document.getElementById('googleSheetUrlInput').value.trim();
  state.settings.googleSheetWebhookUrl = url;

  if (state.isServerMode) {
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state.settings)
      });
    } catch (e) {}
  }
  await cloudSync('settings', state.settings);
  saveLocalState();

  alert('Google Sheets Webhook URL saved! New Invoices and GRNs will sync to your Sheet.');
}

// Mobile Modal
function openMobileModal() {
  const container = document.getElementById('mobileIpList');
  if (state.serverIps && state.serverIps.length > 0) {
    container.innerHTML = state.serverIps.map(ip => `
      <div style="margin: 0.5rem 0;">
        <a href="http://${ip}:${state.port}" target="_blank" style="color: var(--primary); text-decoration: underline;">
          http://${ip}:${state.port}
        </a>
      </div>
    `).join('');
  } else {
    container.innerHTML = `http://localhost:${state.port}`;
  }
  document.getElementById('mobileModal').classList.add('active');
}

function closeMobileModal() {
  document.getElementById('mobileModal').classList.remove('active');
}

// Master Render
function renderAll() {
  renderDashboard();
  renderGrnItemsTable();
  renderRecentGrns();
  renderStockTable();
  renderAllInvoicesTable();
  renderSettingsForm();
}

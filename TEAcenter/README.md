# 🍵 Tea Center - Multi-Outlet POS & GRN Management System

A fast, mobile-friendly Web POS and Inventory system designed specifically for Retail/Wholesale Tea Centers with multi-outlet support and real-time Google Sheets sync.

---

## 🚀 How to Run (භාවිතා කරන ආකාරය)

### ක්‍රමය 1: සරලම ක්‍රමය (One-Click Start)
* මෙම folder එකේ ඇති **`start.bat`** file එක double-click කරන්න.
* Server එක ස්වයංක්‍රීයව ආරම්භ වී ඔබගේ default browser එකෙන් `http://localhost:3000` විවෘත වේ.

### ක්‍රමය 2: Terminal / Command Prompt මගින්
```bash
node server.js
```

---

## 📱 Mobile Phone එකෙන් පාවිච්චි කරන්නේ කෙසේද?

1. පරිගණකය (PC/Laptop) සහ ඔබගේ Mobile Phone එක **එකම Wi-Fi Network එකකට** සම්බන්ධ කරන්න.
2. Web App එකේ ඉහළ දකුණු කෙළවරේ ඇති **"📱 Mobile URL"** button එක click කරන්න.
3. එහි දිස්වන IP ලිපිනය (උදාහරණයක් ලෙස: `http://192.168.10.7:3000`) ඔබගේ Phone එකේ Chrome හෝ Safari browser එකේ Type කර Enter කරන්න.
4. Phone එකේ Browser Menu එකෙන් **"Add to Home Screen"** දුන් විට සාමාන්‍ය Android/iPhone App එකක් මෙන් Screen එක මත App Icon එකක් හැදේ.

---

## 📋 Data Structure & Schema

### 1. Invoice Data (විකුණුම් දත්ත)
* `InvoiceNo`
* `YearCode`
* `CustomerCode`
* `WhatsappNumber`
* `ProductCode`
* `ProductName`
* `TeaOutletCode`
* `Price`
* `Quantity`
* `DiscountValue`
* `ProductValue` (= (Price * Qty) - Discount)
* `ExpiryDate`
* `BatchNo`

### 2. GRN Data (තොග ලැබීම් දත්ත)
* `GRNNO`
* `YearCode`
* `ProductCode`
* `TeaOutletCode`
* `Price` (Cost / Buying price)
* `Quantity`
* `ExpiryDate`
* `BatchNo`

---

## ☁️ Google Sheets / Google Drive Sync කරන්නේ කෙසේද?

1. Google Drive එකට ගොස් අලුත් **Google Sheet** එකක් සාදන්න.
2. එහි **Extensions -> Apps Script** වෙත යන්න.
3. මෙම folder එකේ ඇති **`google_sheets_script.js`** file එකේ ඇති සියලුම Code copy කර එතැන paste කර Save (Ctrl+S) කරන්න.
4. **Deploy -> New deployment -> Web app** තෝරන්න.
   * *Execute as:* **Me**
   * *Who has access:* **Anyone**
5. ලැබෙන **Web App URL** එක Copy කරගන්න.
6. අපගේ Web App එකේ **Settings -> Google Sheets Webhook URL** වෙත ගොස් එම URL එක Save කරන්න.
7. දැන් ඔබ දමන සෑම Invoice එකක්ම සහ GRN එකක්ම ස්වයංක්‍රීයව Google Sheet එකේ Rows ලෙස Update වේ!

---

## 🖨️ Thermal Receipt & WhatsApp Bill
* Invoice එකක් Save කළ සැණින් **58mm / 80mm Thermal Receipt** එක Preview වේ.
* **"Print Receipt"** click කර Bluetooth හෝ USB POS Thermal printer එකකින් Print කළ හැක.
* **"Send WhatsApp"** click කර පාරිභෝගිකයාගේ WhatsApp එකට Receipt එක ක්ෂණිකව යැවිය හැක.

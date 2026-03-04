# vyabar_app
A fully-featured Vyapar-like business management app that runs **entirely in your browser** — no server required. Data is saved in your browser's localStorage and can be synced to **Google Drive** for backup and cross-device access.

# 📊 VyaparLocal — Free Business Billing & Invoice System

> A fully featured, open-source business management suite for retail and wholesale businesses — runs entirely in the browser. No backend. No database. No subscription fees.

> 🤖 **Built with the help of [Claude AI by Anthropic](https://claude.ai)** — from architecture to implementation, debugging, and deployment.

---

## 🚀 Live Demo

Just download and open `index.html` in any browser. That's it.

---

## ✨ Features

### 🧾 Billing & Invoicing
- Create GST-compliant tax invoices with auto calculations
- Subtotal, GST amount, and Grand Total computed automatically
- Support for multiple GST rates (0%, 5%, 12%, 18%, 28%)
- Invoice status tracking — Pending, Paid, Overdue
- Print-ready invoice preview (A4, A5, 2" & 3" Thermal)
- **Smart customer autocomplete** — search existing or add new customer on the fly

### 👥 Customer & Supplier Management
- Full customer profiles with phone, WhatsApp, email, GSTIN, address
- Supplier profiles with contact and GST details
- Total billing history per customer

### 📦 Inventory Management
- Product catalog with HSN code, barcode, GST%, purchase & sale price
- Stock tracking with low stock alerts
- Unit support (pcs, kg, ltr, etc.)

### 🛒 Orders
- Sales Orders and Purchase Orders
- Convert Sales Orders to Invoices in one click
- Order status — Open, Closed, Overdue

### 📊 Reports & Charts
- Monthly Sales vs Expenses bar chart
- Expense breakdown by category (doughnut chart)
- 6-month sales trend (line chart)
- Top 6 products by revenue
- Full Profit & Loss statement
- Balance Sheet

### 📒 Accounting
- Chart of Accounts (Asset, Liability, Income, Expense, Equity)
- Double-entry Ledger with running balance
- P&L Statement with date range filter
- Balance Sheet as of any date
- Auto ledger entries from invoices and expenses

### 🔲 Barcode & QR Code
- Generate barcodes: CODE128, EAN-13, CODE39
- Generate QR codes for any product or text
- Download as SVG/PNG or print directly
- Scan barcodes via webcam (camera access required)
- Scan barcodes from uploaded images

### 💬 Payment Reminders
- WhatsApp reminders with pre-filled message
- SMS reminders
- Email reminders
- Bulk send to all customers with pending dues
- One-click reminder from invoice list

### 📥 Export
- Multi-sheet Excel export (Invoices, Customers, Suppliers, Products, Expenses, Orders)
- Daily export, Monthly export, or All data export
- Full JSON backup and restore
- Ledger, P&L, Balance Sheet individual exports

### ☁️ Google Drive Sync *(optional)*
- Connect your Google account to auto-sync data
- Works across devices with the same Google account
- Auto-sync on every save

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| UI | HTML5 + CSS3 (custom dark theme) |
| Logic | Vanilla JavaScript (ES6+) |
| Charts | Chart.js 4.4 |
| Barcode | JsBarcode + ZXing |
| QR Code | QRCode.js |
| Excel Export | SheetJS (xlsx) |
| Storage | localStorage + optional Google Drive |
| Fonts | Plus Jakarta Sans + JetBrains Mono |

**Zero frameworks. Zero build tools. Zero installation.**

---

## 📂 File Structure

```
VyaparLocal/
├── index.html      # Main app UI and all page layouts
├── app.js          # All business logic and data management
├── styles.css      # Complete dark-theme stylesheet
└── drive.js        # Google Drive sync integration
```

---

## ⚡ Getting Started

### Option 1 — Direct (Simple)
1. Download/clone this repo
2. Double-click `index.html`
3. Click **"Continue (Local Storage Only)"**
4. Start adding your business data!

### Option 2 — Local Server (Recommended for Camera/Barcode)
```bash
# Python (recommended)
cd VyaparLocal
python -m http.server 8080
# Open http://localhost:8080 in Chrome
```

```bash
# Node.js
npx serve .
```

Or use **VS Code Live Server** extension → right-click `index.html` → Open with Live Server.

> ⚠️ Camera-based barcode scanning requires HTTPS or localhost. Use Option 2 for this feature.

---

## 💾 Data Storage

All data is stored in your **browser's localStorage** by default — completely private, no server involved.

Optionally connect **Google Drive** in Settings to sync and backup your data across devices.

---

## 🖨️ Printer Support

Configure in **Settings → Printer Settings**:
- **A4** — Standard laser/inkjet printers
- **A5** — Compact printers
- **2" Thermal** — Small thermal receipt printers
- **3" Thermal** — Standard thermal receipt printers
- Connection: USB / Bluetooth / Network

---

## 🤖 Built with Claude AI

This project was built entirely with the assistance of **[Claude AI by Anthropic](https://claude.ai)**. Claude helped with:
- Application architecture and data modeling
- Feature implementation across all modules
- UI/UX design decisions
- Bug fixes and debugging
- Documentation

A great example of how AI-assisted development can accelerate building real, production-quality tools.

---

## 🙌 Contributing

Contributions, issues and feature requests are welcome!

1. Fork the repo
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

MIT License — free to use, modify, and distribute.

---

## 🙏 Acknowledgements

- [Vyapar App](https://vyaparapp.in/) — Inspiration for features
- [Claude AI by Anthropic](https://claude.ai) — AI coding assistant
- [Chart.js](https://www.chartjs.org/) — Charts
- [JsBarcode](https://github.com/lindell/JsBarcode) — Barcode generation
- [SheetJS](https://sheetjs.com/) — Excel export
- [ZXing](https://github.com/zxing-js/library) — Barcode scanning

---

> ⭐ If this project helped you, please give it a star on GitHub!

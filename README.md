# E-SDS — Electronic Safety Datasheet Management System (MERN Stack)

A full-stack **MERN** (**M**ongoDB, **E**xpress, **R**eact, **N**ode.js) web application for managing chemical inventories, Electronic Safety Datasheets (SDS), QR code access labels, risk assessments, industrial hygiene monitoring, PPE inventory & evaluation, management reporting, and system administration with audit logging.

---

## The 9 Application Menus

1. **Dashboard** — Operational overview switchable between **All Locations Combined** or any specific location. Displays:
   - Chemical Inventory count & availability breakdown
   - SDS Library count & approval breakdown
   - SDS Review queue (files needing review or expired)
   - High-Risk Chemicals count (High & Critical)
   - Charts (chemicals per location, SDS compliance status, risk distribution), air quality status, open exposures, PPE readiness, and recent audit activity.
2. **Chemical Inventory** — Search chemicals by **chemical name** or **CAS number** (plus formula/supplier/code), filter by **location** (or All), **availability** (Available / Low Stock / Out of Stock / Quarantined), and **risk level**. Includes GHS pictograms, full detail view, and CRUD for authorized roles.
3. **SDS Management** — Access the SDS document library, preview key sections, upload real PDF files (up to 15 MB), download PDFs, and run a **Review / Approve** workflow. CRUD and review permissions enforced server-side.
4. **QR Code Access** — Generates scannable QR codes for every chemical in the system. Preview mobile-friendly safety lookup cards (`/qr/:token`), download PNG labels, copy links, batch print labels, and regenerate tokens (for authorized roles).
5. **Risk Assessment** — Interactive **5×5 Risk Matrix** (Likelihood × Severity) with automatic inherent & residual score/level calculation, controls, required PPE tags, and CRUD synced back to each chemical's risk level.
6. **Industrial Hygiene** — Two modules:
   - **Air Quality Monitoring** with source filtering (**Sensor**, **Personal Air Sampling**, **PID**, **Laboratory**), % of OEL chart, automatic Normal / Warning / Exceedance status evaluation.
   - **Exposure Review** to report exposure incidents and track investigation/review status.
7. **PPE Inventory** — Track PPE stock vs reorder thresholds, safety standards, condition, expiration, assigned chemicals, and run formal **Evaluate Inventory** inspections with history.
8. **Reports** — Management Reporting Center with live preview, location filter, **Print / Save PDF**, and **CSV Export** for 8 reports:
   - Chemical Inventory Report
   - SDS Revision & Review Report
   - High Hazard Chemical Report
   - Industrial Hygiene Monitoring Report
   - Chemical PPE Register
   - Chemical Risk Assessment Report
   - Exposure Incident Summary
   - System Audit Trail Report
9. **Administration** — Manage **Users & Access** (CRUD + RBAC roles), **Organizations** (CRUD), **Locations** (CRUD), and view the immutable **Audit Log** of system changes.

---

## Tech Stack

- **Frontend:** React 18, Vite, React Router 7, Tailwind CSS, Recharts, Lucide Icons, `qrcode`, Axios
- **Backend:** Node.js (ESM), Express 4, Mongoose 8, JWT Auth, `bcryptjs`, Multer (PDF uploads), Helmet, Morgan, CORS
- **Database:** MongoDB (supports local MongoDB, MongoDB Atlas, or optional `mongodb-memory-server` fallback for quick demos)

---

## Quick Start

### Prerequisites
- **Node.js LTS** (v18 or v20+) — install on Windows with:
  ```powershell
  winget install OpenJS.NodeJS.LTS
  ```
- **MongoDB** — either:
  - Local MongoDB Community Server (`mongodb://127.0.0.1:27017/esds`),
  - A free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster URI, or
  - In-memory dev mode (`USE_MEMORY_DB=true`, powered by the optional `mongodb-memory-server` package).

### 1. Configure Environment
```powershell
Copy-Item server\.env.example server\.env
```
Edit `server\.env` to set `MONGODB_URI` (or set `USE_MEMORY_DB=true` for zero-setup demo mode) and change `JWT_SECRET`.

### 2. Install Dependencies
```powershell
npm install
npm --prefix server install
npm --prefix client install
```

### 3. Seed Sample Data (optional when `AUTO_SEED_EMPTY=true`)
```powershell
npm run seed
```
To wipe and re-seed:
```powershell
npm --prefix server run seed -- --reset
```

### 4. Run in Development
```powershell
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/health`

---

## Demo Accounts (Seeded)

| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@esds.local` | `Admin@123` | Full access to all 9 menus, including User/Org/Location CRUD & Audit Logs |
| **EHS Manager** | `ehs@esds.local` | `Ehs@12345` | Full CRUD on Chemicals, SDS (including Approve/Review), Risk, Hygiene, Exposure Review, PPE (including Evaluate), Reports |
| **Lab Officer** | `officer@esds.local` | `Officer@123` | Create/Update Chemicals, Upload SDS (Pending Review), Add Risk/Hygiene/PPE records, Submit Exposure Reports |
| **Viewer** | `viewer@esds.local` | `Viewer@123` | Read-only access across modules + ability to submit Exposure Reports |

# EasyCargo / KTC Transport ERP

Full-stack Transport & Logistics ERP (`React + Vite` frontend, `Node.js + Express + MySQL 8` backend, RBAC permissions, Vouchers & Cashbook, and EasyCargo AI Assistant).

## Structure
- `egov frontend/` — React + Vite UI
- `egov backend/` — Express REST API (`src/`) + MySQL schema & seed (`db/`)

## Quick Setup (Office / Home PC)

### 1. Backend & MySQL
```powershell
cd "egov backend"
npm.cmd install
copy .env.example .env
# Edit .env with your MySQL credentials (and optional GEMINI_API_KEY)
npm.cmd run db:setup
npm.cmd run dev
```

### 2. Frontend
```powershell
cd "egov frontend"
npm.cmd install
npm.cmd run dev
```

# Construction-Ops — AI Construction Ops Suite 🏗️🤖

> A production-ready AI-assisted construction operations dashboard for daily progress reporting (DPR), material inventory, and automated reporting.

---

## 1) Project Title

Construction-Ops — AI Construction Ops Suite

## 2) Product Overview

Construction-Ops is an AI-powered SaaS prototype that helps site teams and owners manage daily progress reports (DPR), track material inward/outward, and generate automated AI project reports. It combines a modern React + Vite frontend, Supabase for auth/data, Google Sheets integrations for lightweight data entry, and n8n-like workflow JSON exports for AI automation.

## 3) Problem Solved

- Manual DPR entry and report generation is time-consuming and error-prone.
- Keeping material inventory in sync with on-site activity is difficult.
- Non-technical project owners need simple tools to get insights and actionable reports.

This project automates data capture, material reconciliation, and generates structured AI reports to reduce manual effort and improve accuracy.

## 4) Solution Architecture

Overview diagram (ASCII + link placeholder):

```
[Mobile field app / Web UI] ---> [Frontend (React + Vite)] ---> [Supabase (Auth, Realtime DB)]
                                         |                               
                                         v                               
                                   [Google Apps Script] <-> [Google Sheets]
                                         |
                                         v
                                      [n8n Workflows / AI agents]
                                         |
                                         v
                                    [AI models / Groq / Gemini]
```

Detailed architecture diagram (SVG/PNG):
- Add diagram here: `docs/architecture.png` (suggested)

## 5) Features

- DPR entry UI for field supervisors
- Material inward/outward tracking
- Inventory reconciliation engine (AI-assisted)
- AI project reporting agent (structured JSON output)
- Google Sheets integration + Apps Script webhook for lightweight sites
- Supabase integration for auth and optional backend
- Demo developer credentials (local dev via .env)

## 6) Workflow Explanation

1. Field staff submit DPR via web UI or Apps Script webhook.
2. DPR rows are captured in Google Sheets and optionally synced to Supabase.
3. AI agents (n8n-style workflows in `/Backend/*.json`) read DPR and inventory sheets, estimate material consumption, and output consumption JSON.
4. Inventory Processor reconciles AI-estimated consumption with challan data (inward/outward) and updates balances.
5. AI Project Reporting agent compiles project data and returns a strict JSON report for owners.

See `Backend/` for exported workflow configs and `Frontend/` for app code.

## 7) Tech Stack

- Frontend: React 19, Vite, TypeScript, Tailwind
- Backend / Data: Supabase (optional), Google Sheets + Apps Script
- Automation / AI: n8n workflow JSON exports, Groq/Gemini credentials in workflows
- Libraries: @supabase/supabase-js, @tanstack/react-query, lucide-react, sonner

## 8) Installation Steps

Prereqs: Node 18+, pnpm or npm, Google account for Sheets/Apps Script, Supabase project (optional).

1. Clone the repo

```bash
git clone https://github.com/forher1309-sudo/Construction-Ops.git
cd Construction-Ops/Frontend/ops-builder-buddy-main
```

2. Install dependencies

```bash
npm install
# or
pnpm install
```

3. Copy `.env.example` to `.env` and fill placeholders

```bash
cp .env.example .env
# then edit .env with your values
```

4. Run dev server

```bash
npm run dev
```

5. Deploy Apps Script (if used) and set `VITE_APPS_SCRIPT_URL` in `.env`.

## 9) Environment Variables

Add these to `.env` (see `.env.example`):

- VITE_SUPABASE_URL — your Supabase URL
- VITE_SUPABASE_PUBLISHABLE_KEY — Supabase anon key
- VITE_GOOGLE_SHEETS_API_KEY — Google Sheets API key (if used)
- VITE_SPREADSHEET_ID — Google Sheets spreadsheet id
- VITE_APPS_SCRIPT_URL — Apps Script exec URL
- VITE_N8N_REPORT_WEBHOOK — n8n webhook URL for reporting
- VITE_DEV_OWNER_PASSWORD — local dev owner password
- VITE_DEV_SUPERVISOR_PASSWORD — local dev supervisor password

> Important: Keep `.env` out of source control. `.gitignore` includes `.env`.

## 10) Screenshots

Included screenshots (see `/Screenshots`):

- `Screenshots/Screenshot 2026-06-05 at 7.13.30 PM.png` — Dashboard
- `Screenshots/Screenshot 2026-06-05 at 7.13.44 PM.png` — DPR entry
- `Screenshots/Screenshot 2026-06-05 at 8.17.06 PM.png` — Inventory view

Add GIF demo(s) in `/docs/gifs/demo.gif` (placeholder):

![Demo GIF](docs/gifs/demo.gif)

Project explainer images (root of repo):

![Project Explainery Image 1](Project Explainery Image 1.png)

![Project Explainery image 2](Project Explainery image 2.png)

## 11) Future Roadmap

- Add RBAC and multi-tenant support ✅
- Create full API backend for audit logs and stock history
- Add real-time sync between Sheets and Supabase
- Add secure secret management (Vault integration)
- Add continuous deployment and hosted demo link

## 12) Creator Information

Created by: Miraj
- GitHub: https://github.com/forher1309-sudo
- Email: (add contact email)

## 13) License

This project is released under the MIT License. See `LICENSE`.

---

If you want, I can:
- add actual architecture PNG/SVG and GIF files into `/docs` and reference them, or
- commit and push the README to your repository and create a small `docs/` folder with placeholders.

Would you like me to commit this `README.md` and optionally add a `docs/` folder with architecture diagram and GIF placeholders?

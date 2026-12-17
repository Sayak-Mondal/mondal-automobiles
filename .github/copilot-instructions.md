# Mondal Automobiles — Copilot Instructions

- [x] Verify that the copilot-instructions.md file in the .github directory is created.
- [x] Clarify Project Requirements
- [x] Scaffold the Project
- [x] Customize the Project
- [x] Install Required Extensions
- [x] Compile the Project
- [x] Create and Run Task
- [x] Launch the Project
- [x] Ensure Documentation is Complete

## Project Guidelines

- Angular standalone application in the current workspace root.
- Responsive, accessible garage website with legacy, services and booking content.
- Founded in 1970 by the late Gopinath Mondal; his sons Prabir Mondal (9143277059) and Arup Mondal (6290342589) are the proprietors.
- Service prices are clearly marked as indicative estimates.
- Backend in `api/`: Cloudflare Worker (Hono) with a D1 database. Email-code sign-in, roles `admin` and `vendor`, bookings with status history. Tests: `cd api && npm test`.
- Admin website in `projects/admin/` (Angular, `ng build admin`), served by the Worker at admin.mondalautomobiles.com. It talks to `/v1` on the same origin.
- The API is shared with the future admin and vendor phone apps: keep it versioned (`/v1`), JSON-only, and authenticated with bearer tokens.

# Real Estate CRM: Role-Based App Flow

This document explains the end-to-end app behavior by role:

- `OWNER`
- `ADMIN`
- `MEMBER`
- `VIEWER`

It covers authentication, navigation, and what each role can read/write.

## 1. High-Level Flow

1. User visits `/` and is redirected to `/login`.
2. User authenticates by:
   - Sign up at `/signup` (creates a new organization, first user becomes `OWNER`)
   - Login at `/login`
   - Accept invite at `/invite/accept?token=...`
3. After successful auth, user lands on `/dashboard`.
4. Main sidebar navigation:
   - `Dashboard`
   - `Contacts`
   - `Properties`
   - `Deals`
   - `Activities`
   - `Team`

## 2. Auth and Identity

- Access token contains: `userId`, `organizationId`, `role`.
- Multi-tenancy is enforced on API queries via `organizationId`.
- Frontend keeps `token` and `refreshToken` in local storage.
- On expired access token, frontend attempts `/auth/refresh`.

## 3. Roles

### OWNER
- Full CRM read/write.
- Full team management.
- Can assign `OWNER` role to other members.
- Cannot remove an `OWNER`.
- Cannot change own role.
- Cannot leave organization (must transfer ownership or delete org via future flow).

### ADMIN
- Full CRM read/write.
- Team management with restrictions:
  - Can invite users.
  - Can manage `MEMBER`/`VIEWER`.
  - Cannot assign `OWNER`.
  - Cannot modify/remove `OWNER`.
  - Cannot remove other `ADMIN`.

### MEMBER
- Full CRM read/write.
- Can view team members.
- Cannot manage invitations or roles.
- Can leave organization.

### VIEWER
- Read-only CRM access.
- Read-only team view.
- Cannot create/update/delete CRM data.
- Cannot manage invitations or roles.
- Can leave organization.

## 4. Capability Matrix

| Area | OWNER | ADMIN | MEMBER | VIEWER |
|---|---|---|---|---|
| View Dashboard | Yes | Yes | Yes | Yes |
| Create/Edit/Delete Contacts | Yes | Yes | Yes | No |
| Create/Edit/Delete Properties | Yes | Yes | Yes | No |
| Create/Edit/Delete Deals | Yes | Yes | Yes | No |
| Move Deal Stage | Yes | Yes | Yes | No |
| Create/Edit/Delete Activities | Yes | Yes | Yes | No |
| Complete Activity | Yes | Yes | Yes | No |
| View Team Members | Yes | Yes | Yes | Yes |
| Invite Members | Yes | Yes | No | No |
| Change Roles | Yes | Limited | No | No |
| Remove Members | Yes | Limited | No | No |
| Leave Organization | No | Yes | Yes | Yes |

## 5. API Enforcement

### Authentication

- Protected routes use `onRequest: [fastify.authenticate]`.
- Invalid/missing token returns `401`.

### Role enforcement for CRM writes

- `POST/PATCH/DELETE` on CRM resources (`contacts`, `properties`, `deals`, `activities`) require:
  - `OWNER` or `ADMIN` or `MEMBER`
- Implemented via shared RBAC guard:
  - `apps/api/src/plugins/rbac.ts`

### Team and invitation enforcement

- Invitation create/list/cancel: `OWNER` and `ADMIN` only.
- Role updates/removals:
  - `OWNER` and `ADMIN` only.
  - Admin cannot assign `OWNER`.
  - Admin cannot modify/remove `OWNER`.
  - Admin cannot remove another `ADMIN`.

## 6. Frontend Behavior by Role

Frontend mirrors backend permissions:

- `VIEWER` sees read-only banners on CRM pages.
- Write buttons/forms are hidden for users without write permission.
- Team page hides management controls unless user is `OWNER`/`ADMIN`.
- Owner-only controls (assigning `OWNER`) are shown only to owners.

This avoids confusing UX and still relies on backend RBAC as the source of truth.

## 7. Invite-Based Onboarding Flow

1. `OWNER`/`ADMIN` invites by email from `Team` page.
2. Invitee opens `/invite/accept?token=...`.
3. API validates token.
4. Invitee sets password and profile.
5. User is created in inviter's organization with invited role.
6. Tokens are issued and user is redirected to `/dashboard`.

## 8. Navigation Summary by Role

All roles can navigate to all sidebar pages, but actions differ:

- `OWNER`/`ADMIN`/`MEMBER`: full workflow in CRM pages.
- `VIEWER`: browse/search/read only.
- `OWNER`/`ADMIN`: manage organization users in `Team`.
- `MEMBER`/`VIEWER`: can view team and leave org (except owner).

## 9. Notes

- Authorization is enforced server-side first; frontend is UX alignment.
- If a UI guard is bypassed, API still returns `403` for forbidden writes.
- Any new endpoint should explicitly choose:
  - read access roles
  - write access roles
  and use shared RBAC helpers.

## 10. Invite Email Setup

Invitations now send real emails through SMTP from the API.

Required env vars:

- `SMTP_HOST` (example: `smtp.gmail.com`)
- `SMTP_PORT` (example: `465`)
- `SMTP_SECURE` (`true` for Gmail SSL)
- `SMTP_USER` (your SMTP username/email)
- `SMTP_PASS` (for Gmail, use an App Password)
- `EMAIL_FROM` (example: `Acme CRM <noreply@yourdomain.com>`)
- `APP_URL` (used to build invite links, example: `http://localhost:3000`)
- `CORS_ORIGINS` (comma-separated frontend origins, example: `https://app.example.com,https://www.example.com`)

Flow:

1. Owner/Admin sends invite from Team page.
2. API creates invitation token.
3. API sends email with `/invite/accept?token=...` link.
4. If email sending fails, the invitation is rolled back.

## 11. Production Containers

Production assets are available at repo root:

- `Dockerfile.api`
- `Dockerfile.web`
- `docker-compose.prod.yml`

Quick start:

1. Copy envs: `cp .env.example .env`
2. Build: `docker compose -f docker-compose.prod.yml build`
3. Start DB: `docker compose -f docker-compose.prod.yml up -d db`
4. Run migrations: `docker compose -f docker-compose.prod.yml run --rm migrate`
5. Seed plans/config: `docker compose -f docker-compose.prod.yml run --rm seed`
6. Start app: `docker compose -f docker-compose.prod.yml up -d api web`

AWS deployment runbook:

- `docs/deploy/aws-docker.md`

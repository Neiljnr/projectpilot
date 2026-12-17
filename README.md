# ProjectPilot

ProjectPilot helps students draft and refine final-year project chapters using their department guideline and project documents.

## AI writing setup

Chapter writing, diagram suggestions, and image generation use the Gemini API. Create an API key in [Google AI Studio](https://aistudio.google.com/app/apikey), copy `.env.example` to `.env.local`, set `GEMINI_API_KEY`, and restart the development server. The key is used only by server routes and must not be exposed in client-side variables. Gemini text and image models are configurable; check Google AI Studio for the models and free-tier quota available to your account. Image generation may not be available on every tier.

The app supports text-readable/searchable PDF, DOCX, TXT, and Markdown uploads (up to 8 MB each; 25 MB combined). Image-only scanned PDFs are not supported. New projects require a department/university guideline and up to three project source documents. To continue an existing project, import one document for each of Chapters 1-3 and at least one supporting source document; the department guideline is optional and the selected chapter structure is used when no guideline is provided. For guests, project data and extracted document text remain in browser storage; signed-in project data is saved to the user's Neon account. Visual descriptions and supplied details, and project text for chapter writing or refinement, are sent to Gemini only after the student explicitly checks the consent box and requests generation. Image generation sends the approved image prompt. Gemini API usage is subject to Google's quotas, model availability, and billing terms.

## Accounts and cloud project saves

ProjectPilot uses Neon Managed Better Auth for email/password accounts and Neon Postgres to save each signed-in user's projects. A Neon project named `projectpilot` with Managed Better Auth is provisioned for this app. Copy its Auth URL from Neon Console → Auth settings into `NEON_AUTH_BASE_URL`; add the database connection string from the project dashboard as `DATABASE_URL`. Generate a unique cookie secret of at least 32 characters for `NEON_AUTH_COOKIE_SECRET`, then restart the app. Keep these server-only values out of `NEXT_PUBLIC_*` variables and source control.

The `projectpilot_projects` table is defined in `migrations/0001-projectpilot-projects.sql` and has already been created in the provisioned database. Apply migrations `0001` through `0004` to any other Neon database before running the full app. New accounts are placed on the waitlist and cannot use account-backed projects, document processing, source search, or AI generation until approved by an admin. Existing accounts are added as pending by migration `0004`; admins can grant access from `/admin`. Page visits are counted with an anonymous, first-party visitor cookie and are visible in the admin dashboard. Signed-in users with access can view saved projects, reopen them, and mark them completed. Guests can continue using local browser saves.

## Admin activity dashboard

Set the server-only `ADMIN_EMAILS` variable to a comma-separated allowlist of administrator email addresses. Use the **Admin login** link in the app or visit `/admin/login`; allowlisted accounts and database-backed admin accounts can sign in to the dashboard at `/admin`. Admins can request a five-minute, one-time sign-in link by email; it works only for an existing account and does not create users. The password sign-in option and **Forgot your password?** flow remain available. Password resets revoke the user's existing sessions. To create an admin without emailing an invitation, apply `migrations/0003-projectpilot-admin-setup.sql`, then create a short-lived setup token and share its `/admin/setup#TOKEN` link privately. The token is stored as a SHA-256 hash and can only be used once. The recipient can create a new account or use the current password for an existing account. Keep the existing `ADMIN_EMAILS` access in place until the new account has successfully opened the dashboard; then remove the old allowlist entries. Set `NEXT_PUBLIC_SITE_URL` to the canonical app origin when deploying outside Vercel (Vercel's production URL is used automatically). Apply migrations `0002` and `0004` before deploying the dashboard. The dashboard records account creation/sign-in, successful Gemini requests, project creation/completion events, and project saves as a last-activity signal. It stores request metadata and token totals, never prompts, chapter text, or uploaded-document contents. Activity, page-visit counts, and AI usage start when their migrations are deployed; historical activity cannot be reconstructed.

Gemini cost figures are estimates using published standard paid-tier rates for supported models, based on reported token usage. They are not invoice totals and do not account for free-tier allowances, discounts, or other billing adjustments. Unsupported models or missing usage metadata are shown as unpriced requests. The app does not have a separate credit balance, so the dashboard reports AI request counts and token usage instead of inventing credit totals. Guest browser-only projects are not visible in the dashboard.

The database stores project drafts and extracted text from uploaded documents. Account owners can access their own saved project; treat the contents as private academic work and avoid using shared devices without signing out.

Generated chapters follow the uploaded guideline, use natural academic prose grounded in the student's project details, cite only uploaded sources, flag missing facts/references, and are checked for a minimum of 500 words excluding the reference list. The count includes the chapter title and headings. The Tables & Diagrams Visual Studio can generate editable table drafts or Mermaid flowcharts/diagrams from a description and supplied details, preview them, download tables as CSV or diagrams as SVG, and insert them at the current editor cursor, after a selected section heading, or at the end of a chosen chapter. Missing research values are marked for review rather than invented. Students should review, verify, and take responsibility for generated content, citations, and visuals before submission.

The export options include the preliminary pages by themselves (title page and available declaration, certification, dedication, acknowledgements, abstract, contents, and table/figure lists), the Chapters 1-3 proposal, and the complete final project manuscript. Preliminary-page exports are available as DOCX or printable PDF and do not require completed chapter drafts.

## Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploying to Vercel

1. Push the repository to GitHub and import it at https://vercel.com/new (Framework: Next.js).
2. Add these Environment Variables (Production, Preview): `GEMINI_API_KEY`, `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` (32+ characters), and `ADMIN_EMAILS` for admin dashboard access. Optional: `GEMINI_MODEL`, `GEMINI_IMAGE_MODEL`.
3. Deploy, then add the Vercel domain to Neon Auth's trusted domains.
4. Apply migrations `0001` through `0004` to the production database. Vercel limits each request body to about 4.5 MB, so ProjectPilot sends document files one at a time and caps each file at 4 MB.

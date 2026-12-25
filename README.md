# Christmas Wonderland

An interactive Christmas experience built as a small festive web project. Explore a cinematic winter scene, interact with the Christmas tree and its ornaments, enjoy the music controls, discover surprises, and leave a message in the guestbook.

**Live experience:** [Christmas Wonderland](https://christmas-wonderland.vercel.app)

> If your Vercel project uses a different production domain, replace the link above with the correct URL.

## Features

- Interactive 3D Christmas experience.
- Cinematic intro and loading screen.
- Interactive tree and ornaments.
- Sound controls and music selection.
- Surprise messages.
- Guestbook for visitor messages.
- Admin dashboard for reviewing, approving, and deleting guestbook messages.
- Supabase integration for guestbook data and admin authentication.
- Cloudflare Turnstile integration for the admin login request flow.
- Security response headers configured through Vercel.

## Tech stack

- [Vite](https://vite.dev/) for development and production builds.
- JavaScript (ES modules).
- [Three.js](https://threejs.org/) for 3D graphics.
- [GSAP](https://gsap.com/) for animation.
- [Supabase](https://supabase.com/) for backend services.
- [Cloudflare Turnstile](https://www.cloudflare.com/application-services/products/turnstile/) for bot protection.
- [Vercel](https://vercel.com/) for hosting and deployment.
- [pnpm](https://pnpm.io/) for package management.

## Run locally

### Requirements

- Node.js compatible with the installed Vite version.
- pnpm.

### 1. Clone the repository

```bash
git clone https://github.com/deeptangshu29/christmas-wonderland.git
cd christmas-wonderland
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Configure environment variables

Create a local `.env` file in the project root:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
VITE_TURNSTILE_SITE_KEY=your-cloudflare-turnstile-site-key
```

Use your own project values. The Supabase URL and browser-safe anon/publishable key are used by the frontend. Never put a Supabase service-role key, database password, private API key, or other server secret in a `VITE_*` variable. Vite exposes variables with that prefix to browser code.

The admin page and guestbook also depend on the Supabase database policies and Edge Functions configured for this project. Those backend resources are not provisioned by the frontend install command.

### 4. Start the development server

```bash
pnpm dev
```

Vite will print the local development URL in the terminal.

### 5. Create a production build

```bash
pnpm build
```

To preview the production build locally:

```bash
pnpm preview
```

## Deployment

The project is configured for Vercel. Connect the Git repository to a Vercel project, set the required environment variables in the Vercel project settings, and deploy.

Typical Vite settings:

- **Framework preset:** Vite
- **Build command:** `pnpm build`
- **Output directory:** `dist`
- **Install command:** `pnpm install`

The admin page is built as a separate HTML entry point. Keep the existing Vite configuration and Vercel configuration when changing deployment settings.

## Security notes

- Do not commit local `.env` files or secrets.
- Browser-side Supabase keys are not secret. Protect data with correct Supabase Row Level Security (RLS) policies.
- Never expose the Supabase service-role key in frontend code or public repository files.
- Keep admin authorization and privileged operations enforced by the backend, not only by the UI.
- See [SECURITY.md](SECURITY.md) for reporting security issues.

## Contributing

Suggestions and improvements are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and follow the [Code of Conduct](CODE_OF_CONDUCT.md) before opening a pull request.

## License

This project is shared for personal, educational, and other non-commercial use under the **Christmas Wonderland Non-Commercial License** in [LICENSE](LICENSE).

Commercial use is not permitted without prior written permission from the copyright holder. This is a custom license, not an OSI-approved open-source license. See the full terms in the LICENSE file.

---

Made as a fun Christmas project.

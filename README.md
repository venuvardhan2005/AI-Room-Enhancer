# RoomAI - AI Room Enhancer

RoomAI is a full-stack application for creating a realistic, AI-powered redesign of a room. Users upload a room photo, choose a room type and design style, set a budget, and optionally describe custom ideas. The app generates one redesigned image, provides budget and furniture recommendations, and saves the result for later viewing.

## Features

- Single-image room redesign using Cloudflare Workers AI and FLUX.2 Klein 4B.
- Dynamic design prompts based on room type, style, budget, and custom ideas.
- Before-and-after room image comparison.
- Gemini-powered budget breakdown and furniture recommendations.
- Saved designs, feedback, and ratings.
- Dashboard with redesign history and processing status.
- Django session authentication with CSRF protection.
- Private Supabase Storage for original and generated room images.
- Supabase PostgreSQL persistence.

## Architecture

| Area | Technology |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS, and custom styles |
| Backend API | Django REST Framework |
| Authentication | Django sessions and CSRF |
| Database | Supabase PostgreSQL |
| Image storage | Private Supabase Storage with signed access URLs |
| Image generation | Cloudflare Workers AI, `@cf/black-forest-labs/flux-2-klein-4b` |
| Budget and furniture recommendations | Gemini AI |

New uploads create one design. Previously saved designs with multiple variations remain accessible.

## Project layout

```text
frontend/       React and Vite application
config/         Django settings, URLs, and API views
accounts/       Account and authentication code
redesign/       Uploads, design models, AI services, and tests
dashboard/      Dashboard views
templates/      Django templates
static/         Static assets and the built frontend
manage.py       Django management entry point
```

## Requirements

- Python 3.10 or later
- Node.js 18 or later and npm
- A Supabase project with PostgreSQL and a private Storage bucket
- Cloudflare Workers AI credentials
- A Gemini API key for budget and furniture recommendations

## Configuration

From the project root, copy the example environment file and replace its placeholders in your local `.env` file:

```powershell
Copy-Item .env.example .env
```

On macOS or Linux, use `cp .env.example .env`. Keep `.env` private and never commit it. The committed example files contain placeholders only.

Configure these backend variables in `.env`:

| Variable | Purpose |
| --- | --- |
| `DJANGO_SECRET_KEY` | Django signing key; use a strong private value |
| `DJANGO_DEBUG` | Django debug mode; disable in production |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated backend host names |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | Supabase PostgreSQL connection |
| `DB_SSLMODE` | PostgreSQL TLS mode; use the value required by your Supabase connection |
| `USE_SUPABASE_STORAGE` | Set to `True` to store images in Supabase Storage |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Server-side Supabase Storage configuration |
| `SUPABASE_STORAGE_BUCKET` | Private image bucket name |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Cloudflare Workers AI credentials |
| `CLOUDFLARE_MODEL` | Workers AI model; defaults to `@cf/black-forest-labs/flux-2-klein-4b` |
| `GEMINI_API_KEY` | Gemini access for budget and furniture recommendations |
| `ASYNC_AI_GENERATION` | Enables background AI processing and status polling |

Use the Supabase server-side secret only in the backend environment. Do not expose it or the Cloudflare/Gemini credentials to browser code.

The optional frontend variable `VITE_API_BASE_URL` is documented in [frontend/.env.example](frontend/.env.example). It can remain empty for local development, where Vite proxies `/api` requests to Django.

## Installation and local development

### Backend

From the project root, create and activate a virtual environment, then install the Python dependencies:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

After configuring `.env` and connecting to the Supabase database, apply the checked-in migrations and start Django:

```powershell
python manage.py migrate
python manage.py runserver
```

The API is available at `http://127.0.0.1:8000`.

### Frontend

In a second terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open `http://localhost:3000`. The Vite development server proxies API and media requests to Django on port 8000.

### Build and checks

From the project root:

```powershell
python manage.py check
python manage.py test redesign.tests
cd frontend
npm run build
```

The Vercel production build is written to `frontend/dist/`. A local build outside the Vercel environment continues to write to `static/frontend/` for Django hosting.

## Image generation flow

1. An authenticated user uploads a room image and selects the design options.
2. The backend builds a prompt using the room type, style, budget, and custom ideas.
3. The image is preprocessed and sent in one image-to-image request to Cloudflare Workers AI.
4. The generated image and upload metadata are saved; the new design is stored as variation 1.
5. Budget and furniture recommendations are generated separately with Gemini.
6. The frontend polls the upload status and displays the result with a before-and-after comparison.

Generated and original images use the configured storage backend. In production, configure Supabase Storage with a private bucket so image access remains protected.

## Deployment

Set backend environment variables through the deployment platform's secret/environment settings. Keep the Supabase secret, Cloudflare token, Gemini key, and Django secret key server-side. Configure the frontend and backend origins consistently for session cookies and CSRF protection.

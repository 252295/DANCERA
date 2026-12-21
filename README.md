# DANCERA

The [iOS and Android app](mobile/README.md) is in `mobile/`. It connects to the same backend.

A responsive dance academy for trainees. Phase 1 includes a personalized dashboard, tutorial library, learning room, practice tracking, challenges, and account management.

## Run locally

Requirements are Python 3.11+ and Node.js 20.19+ or 22.12+.

On Windows PowerShell, from the project directory

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm install
npm run build
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000. The first visit opens a seeded guest studio. Use **Sign in** to create an account or sign in.

For frontend development, run the API command above and `npm run dev` in a second terminal. Open http://127.0.0.1:5173. Vite proxies API requests to port 8000. The included lockfile also supports pnpm.

## Project layout

```text
backend/
  main.py          FastAPI routes, authentication and SQLAlchemy models
  catalog.py       Sample lessons, steps and challenges
src/
  main.tsx         Application shell and navigation
  Dashboard.tsx    Personalized studio dashboard
  Pages.tsx        Explore, library, challenges, progress and notices
  Room.tsx         Video player and step practice
  PracticeVideos.tsx Private practice-video uploads and playback
  Auth.tsx         Registration, login and account recovery
  Profile.tsx      Profile, settings and onboarding
  components.tsx   Shared interface components
  styles.css       Responsive design and themes
  api.ts           API client
  types.ts         Shared frontend types
public/
  images/          Sample dance photography
  media/           Licensed sample reference clips
tests/             API integration tests
```

## Technology and database

React, TypeScript, Vite, Tailwind CSS, Lucide, FastAPI, SQLAlchemy and Python power the application. SQLite is the default local database. Set `DATABASE_URL` to a PostgreSQL connection string such as `postgresql+psycopg://user:password@localhost:5432/dancera` to use PostgreSQL.

Tables include users, sessions, action tokens, learning records, saved lessons, collections, daily activity, challenge results and notifications. User passwords are salted and hashed with scrypt. Session tokens are stored as hashes and delivered in HTTP-only cookies.

## Configuration and integrations

- Set `DANCERA_ENV=production` behind HTTPS to enable secure cookies and disable plan previews. Set `DANCERA_PUBLIC_URL` and comma-separated `DANCERA_ORIGINS` to your deployed origin(s).
- Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, `SMTP_USER`, `SMTP_PASSWORD` and optionally `SMTP_TLS` for verification and password-reset email. Development mode exposes a local verification/reset link when SMTP is absent.
- Sample reference footage is available for hip-hop and contemporary. Other styles show a labeled media placeholder. Written steps and reference clips are illustrative and need instructor-produced demonstrations.
- Free and Premium access rules are implemented. The development plan preview is available through `POST /api/plan`. Payment processing and subscription webhooks remain future integrations.
- Notifications are generated in-app when the studio is accessed. Scheduled email or push delivery is not configured.
- My learning includes private practice-video uploads. MP4 and WebM files are limited to 100 MB each, 20 files and 500 MB per account. Set `DANCERA_UPLOAD_DIR` to a persistent private directory outside the public web root. The default is `private_uploads/`. Videos are served through authenticated endpoints and deleted with the account.

## Verification

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
npm run build
```

## Sample media

Photography and reference footage are from Pexels under the [Pexels license](https://www.pexels.com/license/). The image filenames correspond to their Pexels photo IDs. Reference videos are [hip-hop footage by fauxels](https://www.pexels.com/video/a-woman-dancing-hip-hop-outdoors-happily-3044126/) and [contemporary footage by Pavel Danilyuk](https://www.pexels.com/video/contemporary-dancers-rehearsing-in-a-dance-studio-6939876/). Instructor names, ratings and lesson metadata are sample data.

## Next steps

Add instructor-created media, database migrations, production email delivery, distributed rate limiting, monitoring and a subscription provider before a public launch. Instructor and administrator tools are outside Phase 1.

# orbbits job

One codebase, two editions: the UK site (the default) and Mauritius (`VITE_REGION=mu`). What differs
between them is in `src/lib/region.ts`. They are live at <https://jobs.orbbits.io> and
<https://mu.orbbits.io>; `infra/deploy.sh` in the backend repo builds and deploys both.

## Run the Mauritius edition

```bash
npm ci
npm run mauritius
```

This starts the backend on 127.0.0.1:8795 and the site on 127.0.0.1:3001, and opens
<http://localhost:3001>. Use that address: the backend refuses sign-in and saving from any other,
including `127.0.0.1:3001`. Ctrl-C stops both. UK development also uses port 3001, so run one at a
time.

Once, for Google sign-in and Claude replies, make the backend's Python environment:

```bash
cd ~/remotework-backend-mu
python3 -m venv .local/venv
.local/venv/bin/pip install google-auth requests anthropic starlette httpx
```

It needs the Mauritius backend at `~/remotework-backend-mu` and the board file in its
`.local/mu-site-data`.

Refresh the roles (this reads employers' careers sites):

```bash
cd ~/remotework-backend-mu
.local/venv/bin/python -m jobfeed sync --region mu --out .local/mu-site-data
```

`BACKEND` and `DATA` (the folder holding `data/board.json`) point elsewhere; `MU_NO_OPEN=1` leaves the
browser alone. Accounts are held in memory and vanish when it stops.

Run locally, nothing goes to the live agent or to analytics.

### What needs you

- **Google sign-in** works only if Google Cloud allows `http://localhost:3001` as an origin for the
  client ID. That has not been confirmed. "Sign in with a local test account" works without it.
- **Claude replies in the agent** need your own `ANTHROPIC_API_KEY` exported before
  `npm run mauritius`. Without one the agent uses its simple built-in search.

## Tests

```bash
node --test tests/redact.test.mjs tests/skills.test.mjs tests/no-track.test.mjs
npm run build && node --test tests/seo.test.mjs
VITE_REGION=mu npm run build && node --test tests/seo-mu.test.mjs
```

---

# create-svelte

Everything you need to build a Svelte project, powered by [`create-svelte`](https://github.com/sveltejs/kit/tree/master/packages/create-svelte);

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```bash
# create a new project in the current directory
npm init svelte@next

# create a new project in my-app
npm init svelte@next my-app
```

> Note: the `@next` is temporary

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```bash
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

Before creating a production version of your app, install an [adapter](https://kit.svelte.dev/docs#adapters) for your target environment. Then:

```bash
npm run build
```

> You can preview the built app with `npm run preview`, regardless of whether you installed an adapter. This should _not_ be used to serve your app in production.

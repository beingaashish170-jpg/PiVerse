# PiVerse Admin

The panel the PiVerse team uses to run the app. It is a separate React app from the student app (`client/`) and talks to the same API (`server/`), under `/admin`.

## Run it on your computer

From the project root:

```
npm run setup                                  # first time: installs root, server, client and admin
npm run migrate                                # creates the staff tables (003_staff.sql)
npm run admin:invite -- you@example.com        # prints a one-time link for the first admin
npm run dev                                    # API :4000, student app :5173, admin :5174
```

Open the printed link, choose your name and password, and you are in. Invite everyone else from **Team**.
Other roles from the command line: `npm run admin:invite -- teacher@example.com --role editor`.

## Roles

| Role | Can |
|---|---|
| Admin | Everything, including the team |
| Editor | Add and edit content |
| Reviewer | Check content and publish it |

There is no public sign-up and no staff password reset yet: an admin turns the old account off and sends a new invitation.

## Going live

- **API (`server/.env`)**: set `ADMIN_ORIGIN=https://admin.your-domain` (only scheme and host, different from `CLIENT_ORIGIN`). Without it the `/admin` API is switched off. Set `TRUST_PROXY` to the number of proxies in front of the API, so sign-in limits count each person, not the proxy.
- **Admin app**: build with `VITE_API_URL=https://api.your-domain npm run build` and host `dist/`. `vercel.json` sends every path to `index.html` so invitation links (`/invite#…`) and refreshes work; on another host, add the same rewrite.
- **Cookies**: with `COOKIE_SAMESITE=lax`, the admin app and the API must share a domain (for example `admin.piverse.app` and `api.piverse.app`). On different domains use `COOKIE_SAMESITE=none` (https only).

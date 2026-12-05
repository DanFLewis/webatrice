# Running a Private / Invite-Only Server

To prevent random visitors from creating accounts or signing in as guests, lock down both **Servatrice** (server-side enforcement) and **Webatrice** (hide self-registration in the UI).

## 1. Lock down Servatrice

Use [`docker/servatrice/servatrice-private.ini`](../docker/servatrice/servatrice-private.ini) (or apply these settings to your `servatrice.ini`):

```ini
[authentication]
method=sql
regonly=true

[registration]
enabled=false
```

- `method=sql` + `regonly=true` blocks all unregistered / guest logins (`RespRegistrationRequired`).
- `[registration] enabled=false` blocks all self-registration attempts (`RespRegistrationDisabled`).

## 2. Provision accounts for invited players

Generate an SQL statement with Servatrice's salted SHA-512 (1000 rounds) password hash using the included helper script:

```bash
node scripts/create-user-sql.mjs \
  --username alice \
  --password "choose-a-strong-password" \
  --role player
```

Supported `--role` values: `player` (default), `judge`, `mod`, `admin`. Pipe the output directly into MySQL/MariaDB to create the account:

```bash
node scripts/create-user-sql.mjs --username alice --password "..." | \
  mysql -u servatrice -p servatrice
```

## 3. Hide Sign Up in Webatrice

Set `VITE_DISABLE_REGISTRATION=true` in `packages/webatrice/.env` (or in your CI / build environment) when building Webatrice:

```bash
VITE_DISABLE_REGISTRATION=true npm run build
```

When enabled:
- The **Create an account** button and registration dialog are hidden on the Sign In screen.
- Rejected guest logins instruct the user to contact the server administrator rather than create an account.
- Even without the build flag, if a user attempts to register on a server that returns `RespRegistrationDisabled`, Webatrice remembers that registration is closed on that host and hides **Create an account** for it.

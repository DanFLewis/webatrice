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

## 4. Serve custom card art (art packs)

A deployment can serve custom art (proxies, alters) that every player sees, without changing anyone's own cards.

1. Put the images and a Cockatrice card XML next to the app, under `art-packs/`. When the deployment builds webatrice from its checkout, `packages/webatrice/public/art-packs/` is the place: it is git-ignored, so a sync's clean-checkout check doesn't see it, and every build copies it next to the app:

   ```
   art-packs/index.json        {"packs": ["osrs/OSRS.xml"]}
   art-packs/osrs/OSRS.xml
   art-packs/osrs/sol-ring.jpg
   ```

2. In the XML, give each printing a `uuid` that is not a Scryfall id and a `picURL` (relative to the XML file, or absolute):

   ```xml
   <card><name>Sol Ring</name><set picURL="sol-ring.jpg" uuid="osrs-sol-ring">OSRS</set></card>
   ```

3. Players pin that printing in their deck: `<card number="1" name="Sol Ring" setShortName="OSRS" uuid="osrs-sol-ring"/>`.

Servatrice sends each card's `uuid` to everyone at the table. Webatrice loads the packs at startup and draws a card whose printing id is in a pack with the pack image: on the battlefield, in hand, on piles and in every preview. Scryfall ids still come from Scryfall. A pack printing id that no pack here knows (an opponent on another deployment, a pack that failed to load) falls back to the card's Scryfall art by name. Packs never take part in set priority, so nobody else's cards change. The card's text still comes from Scryfall by name. The deck editor's printing picker lists a card's pack printings first, with nothing to import, and a deck banner or commander pinned to a pack printing shows the pack art.

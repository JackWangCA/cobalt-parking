# Cobalt parking

`app/` is a finished static web app with no build step, server code, database or secret. `packaging/` turns it into a `.deb` that serves it over trusted HTTPS with Tailscale, on the owner's tailnet or publicly with Funnel. README.md has the install and release steps.

## Rules
- Service workers need trusted HTTPS. Don't settle for plain HTTP or a self-signed certificate.
- Private is the default. The owner chose Tailscale Funnel for their Pi (`setup --funnel`), so keep that working. Never open router ports.
- The Pi may run other services through Tailscale. Never replace what is already on a port. The default is 8443 because 443 may be another service's, possibly a public one.
- Keep the address the same. A new address counts as a new app, with empty saved details.
- Do not test sign-in or registration. Registering creates a real parking permit.
- Never ask for the owner's apartment passcode. They type it into the app on their phone.
- The repo is public. Never commit names, plates, apartment numbers or passcodes.

## Packaging
- `packaging/cobalt-parking` is the installed command. Tests: `python3 tests/test_cli.py` (uses `tests/fake-tailscale`).
- App files install to `/usr/share/cobalt-parking`. The served port is read back from Tailscale, not stored.
- The phone opens its saved copy first, so an update shows the second time the app is opened while it can reach the Pi.
- If you change a font or icon, also raise the `CACHE` version in `app/sw.js`.

## Editing the app
- All interface and logic is in `app/index.html`. `API` calls go straight from the phone to `api.propertyboss.io`, never through the Pi.
- The Content-Security-Policy tag limits where data can go. Keep it.
- Saved details are in localStorage under `parking.me`, `parking.permits` and `parking.space`. Keep those names so saved data still loads.
- The service refuses the apartment's full permit list (401 or 403). This is expected and handled. Don't try to work around it.
- Registration has only been tested against a simulated service.

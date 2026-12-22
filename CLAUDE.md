# Cobalt parking

`app/` is a finished static web app with no build step, server code, database or secret. `packaging/` turns it into a `.deb` that serves it over trusted HTTPS with Tailscale, on the owner's tailnet or publicly with Funnel. README.md has the install and release steps.

## Rules
- Service workers need trusted HTTPS. Don't settle for plain HTTP or a self-signed certificate.
- Private is the default. The owner chose Tailscale Funnel for their Pi (`setup --funnel`), so keep that working. Never open router ports.
- The Pi may run other services through Tailscale. Never replace what is already on a port. The default is 8443 because 443 may be another service's, possibly a public one.
- Keep the address the same. A new address counts as a new app, with empty saved details.
- Do not test sign-in, registration or cancelling against the real service: they create or end real permits. Use the simulated service in `tests/test_app.mjs`.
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
- Saved details are in localStorage under `parking.me`, `parking.permits`, `parking.guests` and `parking.space`. Keep those names so saved data still loads.
- The service refuses the apartment's full permit list (401 or 403). This is expected and handled. Don't try to work around it.
- Registration has only been tested against a simulated service.
- Guest time is per vehicle: `locations/<id>/vehicles/<plate>/permits/temporary/usage`, the official vehicle page's call. Its real reply hasn't been seen yet.
- Cancelling copies the official page: `PUT permits/<id>/expires` with the permit's email or phone, offered only when the permit is `cancelable` (not started) or `reclaimable` (active) and has no fees. There is no edit call.
- The time picker only offers bookable times. From the service's own policy data (December 2026): guest parking is closed 9 AM to 10 PM every day, EV is 4 hours per calendar day, the shortest stay is 1 hour, and starts can be up to 144 hours ahead.
- The official form only offers whole-hour lengths. The app also sends half hours (`PT7H30M`), which the real service hasn't been seen to accept yet.
- Every car drawn in the garage is the owner's: yellow for their own, white for a guest. Don't add decorative cars.

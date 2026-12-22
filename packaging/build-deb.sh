#!/usr/bin/env bash
# Build dist/cobalt-parking.deb. Usage: packaging/build-deb.sh 1.0.0   (needs dpkg-deb)
set -euo pipefail
VERSION="${1:?usage: build-deb.sh VERSION}"
cd "$(dirname "$0")/.."
ROOT="$(mktemp -d)"; trap 'rm -rf "$ROOT"' EXIT
chmod 755 "$ROOT"
(cd app && find . -type f -exec install -D -m 644 {} "$ROOT/usr/share/cobalt-parking/{}" \;)
install -D -m 755 packaging/cobalt-parking "$ROOT/usr/bin/cobalt-parking"
install -D -m 755 packaging/prerm "$ROOT/DEBIAN/prerm"
cat > "$ROOT/DEBIAN/control" <<CONTROL
Package: cobalt-parking
Version: $VERSION
Architecture: all
Maintainer: JackWangCA <49251722+JackWangCA@users.noreply.github.com>
Depends: python3 (>= 3.9), ca-certificates, curl
Section: web
Priority: optional
Homepage: https://github.com/JackWangCA/cobalt-parking
Description: Cobalt parking web app, served privately over Tailscale
 A static phone app for registering EV and guest parking. The
 cobalt-parking command serves it over HTTPS on your tailnet.
CONTROL
find "$ROOT" -type d -exec chmod 755 {} +
mkdir -p dist
dpkg-deb --root-owner-group -Zxz --build "$ROOT" dist/cobalt-parking.deb

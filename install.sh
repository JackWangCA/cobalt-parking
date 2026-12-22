#!/usr/bin/env bash
# Install Cobalt parking on Raspberry Pi OS / Debian:
#
#   curl -fsSL https://raw.githubusercontent.com/JackWangCA/cobalt-parking/main/install.sh | sudo bash
set -euo pipefail

main() {
  if [ "$(id -u)" != 0 ]; then
    echo "Run it with sudo:  curl -fsSL https://raw.githubusercontent.com/JackWangCA/cobalt-parking/main/install.sh | sudo bash"
    exit 1
  fi
  DIR="$(mktemp -d)"; trap 'rm -rf "$DIR"' EXIT
  chmod 755 "$DIR"
  curl -fsSL -o "$DIR/cobalt-parking.deb" \
    https://github.com/JackWangCA/cobalt-parking/releases/latest/download/cobalt-parking.deb
  apt-get -o DPkg::Lock::Timeout=900 update
  apt-get -o DPkg::Lock::Timeout=900 install -y "$DIR/cobalt-parking.deb"
  # Under "curl | bash" stdin is this script, so setup's questions need the terminal.
  if (: </dev/tty) 2>/dev/null; then
    cobalt-parking setup </dev/tty
  else
    echo "Installed. Next, run:  sudo cobalt-parking setup"
  fi
}
main

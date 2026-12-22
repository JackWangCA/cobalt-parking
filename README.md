# Cobalt parking

A phone app for registering EV and guest parking and seeing the time left. It is a static page: your details stay on your phone, and parking requests go from the phone straight to the parking service, never through the Pi.

It is served over HTTPS on your own [Tailscale](https://tailscale.com) network, so it isn't open to the internet.

## Install on a Raspberry Pi

```
curl -fsSL https://raw.githubusercontent.com/JackWangCA/cobalt-parking/main/install.sh | sudo bash
```

It installs the package, sets up the address and prints it. On your phone, with Tailscale on, open the address and add it to your home screen.

## Commands

| | |
|---|---|
| `cobalt-parking status` | Show the address and check that it works |
| `sudo cobalt-parking update` | Install the latest release |
| `sudo cobalt-parking setup --port 8444` | Use another port (default 8443). The phone treats a new address as a new app with no saved details |
| `sudo apt remove cobalt-parking` | Stop serving and uninstall |

## Release a new version

Push a tag such as `v1.0.1`. GitHub Actions builds the `.deb`, tests installing it and publishes the release.

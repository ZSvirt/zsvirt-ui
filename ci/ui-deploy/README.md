# Install the ZSvirt UI component

This archive contains the complete web UI and its BFF. Use the product release's
component versions to select a compatible management node and Utility installer.
The product installation provides Node.js 22 (at least 22.23.4), Nginx, MySQL, and
Redis. Node dependencies are included in the archive for offline installation.

1. Run `sha256sum -c <archive>.sha256` next to the downloaded archive. Check
   `version.json` against the product release and target architecture.
2. Extract the archive with `tar --no-same-owner -xzf <archive> -C <version-directory>`
   into a versioned directory under `/opt/zsvirt-ui` and point
   `/opt/zsvirt-ui/current` to it. Provision the `zstack` service account.
   Give it access to the package and write access to `bff/src/`, where BFF
   generates its GraphQL schema at startup, and to the runtime paths under
   `bff/public/` used for exports and logs. Store mutable data outside the
   versioned tree and preserve it across upgrades. Keep executable code and
   static assets owned by the installer account.
3. Install `zsvirt-ui-bff.service` and set the Node.js path if the product's
   Node installation differs from `/usr/bin/node`. Create `/etc/zsvirt-ui/bff.env`
   from `bff.env.example` with the installation's management service, MySQL, and
   Redis settings. Set `ZSV_LOCALE_ASSETS_DIR` to the absolute path to the
   packaged `web/i18n/zstack/zsv/locale` directory. Restrict access to the
   environment file. For a fresh BFF database, use the baseline and
   instructions under `bff/db/`.
4. Include `nginx-http.conf` in Nginx's `http` context and `nginx-server.conf`
   in the product UI's `server` context. Set the TLS, listener, and upload size
   for the installation. Keep BFF's loopback port and the Nginx upstream port
   aligned, then validate Nginx and start the service.

Verify login against the management node and open a page that loads a remote
micro-frontend. For upgrades, switch the web and BFF directories together, keep
configuration and database state, and restart the BFF after selecting the new
version.

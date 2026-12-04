# Arhiv

Arhiv is a local-first encrypted personal database for structured documents and
files. It runs without a central server and supports a CLI, local web UI,
Electron desktop wrapper, and Android application.

Document types are compiled into the application. Arhiv stores committed
snapshots in `baza.gz.age` and can synchronize storage through file-sync tools
such as Syncthing, cloud drives, or manual transfer.

When synchronized devices produce multiple storage files, Arhiv preserves their
distinct snapshots and detects concurrent revisions. It prepares a heuristic
staged merge for review; the document remains in conflict until that merge is
committed.

## Privacy and security

- Document data and asset blobs are encrypted at rest with [age](https://age-encryption.org/v1). Filesystem metadata such as names, sizes, timestamps, and directory layout is not concealed.
- The x25519 storage master key is stored in `key.age`, encrypted by a password-derived age key.
- Losing every usable key copy and the passwords needed to decrypt them makes the data unrecoverable. Keep protected key exports together with tested storage backups.
- Assets use individual x25519 keys stored in their encrypted document metadata.
- The Web UI server uses a persistent self-signed HTTPS certificate and a random opaque authentication token generated at startup.
- Desktop and Android pin the certificate delivered through their local startup boundary and establish the authenticated cookie directly.
- Desktop can cache the serialized storage master key in the system keyring. Android protects its cached key with an authentication-gated Android Keystore key.
- Storage remains unlocked in the running server until the application closes or the owner locks it.

See the [system threat model](docs/system-threat-model.md) for the complete
security boundaries and non-guarantees.

## Applications

- **CLI and local web UI:** cross-platform Rust application. Run `arhiv --help` for available commands.
- **Desktop:** Electron wrapper around the local web UI. Local packaging is currently established for Arch Linux.
- **Android:** Java WebView wrapper with a Rust/JNI server. It requires Android 11 or newer and WebView major version 111 or newer.

Arhiv also accepts pasted data produced by the
[Scraper](https://github.com/mbme/scraper) userscript or bookmarklet.

## Installation

CLI and Android builds are available from
[GitHub Releases](https://github.com/mbme/arhiv/releases).

Install the CLI from this checkout with [the development tools](CONTRIBUTING.md#development-environment):

```sh
pnpm install --frozen-lockfile
just cargo-install
```

On Arch Linux, `just arch-install` builds and installs the CLI and desktop
wrapper.

## Synchronization with Syncthing

When devices modify the same storage file concurrently, Syncthing may retain
one version as a `sync-conflict` copy. Arhiv recognizes these conflict filenames
and merges their distinct snapshots on the next open.

Syncthing file versioning is separate from conflict-copy handling. Configure it
according to your recovery needs; Arhiv does not require it to be disabled.

## Documentation

Start with the [documentation index](docs/README.md),
[architecture overview](docs/architecture.md), or
[owner workflows](docs/guides/user-workflows.md). Detailed contracts live in
`docs/specs/`; operational upgrade and recovery steps live in `docs/runbooks/`.

Development setup, checks, packaging, and release details are in
[CONTRIBUTING.md](CONTRIBUTING.md). Android-specific build and debugging
instructions are in [arhiv-android/README.md](arhiv-android/README.md).

Uncommitted ideas and possible improvements are tracked in the
[backlog](BACKLOG.md).

## License

Arhiv is source-available under the [Apache License 2.0 with the Commons Clause
v1.0 condition](LICENSE). Personal and internal business use is permitted under
these terms; selling products or services whose value derives entirely or
substantially from Arhiv's functionality requires a separate license. The
restriction also covers some paid hosting, consulting, and support. For
commercial licensing, [open a GitHub issue](https://github.com/mbme/arhiv/issues).

Third-party dependencies retain their own licenses.
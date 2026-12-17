# Contributing to Arhiv

## Development environment

The local and CI builds use:

- Rust and Cargo;
- Node.js 24 and the pnpm version pinned in the root `package.json`;
- `just` as the command runner;
- LLD as the Rust linker; and
- the DBus development library on Linux for system-keyring support.

Install JavaScript dependencies from the repository root:

```sh
pnpm install --frozen-lockfile
```

## Checks and local development

Run the full local check:

```sh
just check
```

Focused checks are available as `just check-rs` and `just check-ts`.

### UI tests

Prefer a unit or component test when it can catch the regression directly.
Use Playwright when the behavior depends on a real browser or on several parts
of the UI working together. For example, test version comparisons in Node, but
test whether Escape restores focus to the right control in Chromium. Keep
edge cases in the narrower suite rather than repeating them at both levels.

`just check-ts` includes the UI unit and component tests. To run only those:

```sh
pnpm --filter ./arhiv run test
```

The optional browser tests run the built UI in the system Chromium
(`/usr/bin/chromium`) with a mocked API. No Playwright browser download is
needed, and the tests do not start Arhiv or access local records.

```sh
just test-ui
```

Each run rebuilds the production UI into `arhiv/dist/browser-test/`.
Run one browser test invocation at a time per checkout because they share
the bundle directory.

Run the optional desktop shortcut smoke check with:

```sh
just test-desktop-smoke
```

On Linux, this uses the desktop workspace's Electron, `xvfb-run`, and `xauth`.
It builds the UI into `arhiv/dist/desktop-smoke/`, opens a temporary Electron
profile with mocked records, and verifies that `Ctrl+O` opens **Open cards**
and focuses the filter. It does not start Arhiv, access local records, or test
the packaged launcher or certificate handling. It is not part of `just check`.

### Local development

Start the development server and UI watchers with:

```sh
just run
```

This recipe uses `tmux`. Start the Electron wrapper with `just desktop`.
It rebuilds the UI as you edit; press `Ctrl+R` in the window to load the changes.
Restart `just desktop` after changing Rust or Electron main-process code.

The `production-mode` Cargo feature separates production data and credentials
from development state. Production builds receive their displayed version
through the `ARHIV_VERSION` environment variable.

## Building and installing

Install a production CLI build locally:

```sh
just cargo-install
```

On Arch Linux, build and install the CLI and Electron package with:

```sh
just arch-install
```

Desktop packaging outside Arch Linux is not currently established.

### Cross-compiling the CLI for Windows

Install the Rust target and a MinGW-w64 toolchain, then run the build recipe:

```sh
rustup target add x86_64-pc-windows-gnu
just prod-build-windows
```

The executable is written to
`target/x86_64-pc-windows-gnu/release/arhiv.exe`.

### Android

See [arhiv-android/README.md](arhiv-android/README.md) for Android SDK, signing,
build, installation, and WebView debugging instructions.

## Release process

Releases use plain numeric Git tags. `just bump-version` creates and pushes the
next tag after confirmation.

A pushed tag runs `.github/workflows/release.yml`, which publishes:

- the Linux CLI binary;
- the signed Android APK; and
- the combined license text (also bundled in the APK).

The Android APK is distributed for sideloading. The Windows CLI can be built
locally using the recipe above. The release workflow does not publish the
Windows CLI or the Electron desktop wrapper.

## Optional development tools

The project occasionally uses `cargo-outdated`, `cargo-upgrades`,
`cargo-machete`, `cargo-insta`, and `cargo-flamegraph` for dependency review,
snapshot management, and profiling. They are not required for the normal check
or build recipes.
# vim: set ft=make :

home := env("HOME")
root := home + "/temp/arhiv"
server_port := "8443"
debug_log_level := "debug,h2=info,rustls=info,i18n_embed=warn,arhiv::support::http_server=info,hyper=info,axum::rejection=trace,keyring=info"

# WARN: the --platform MUST match minSdk from build.gradle
android_platform_version := "30"

ui_browser_out := justfile_directory() / "arhiv/dist/browser-test"
ui_desktop_smoke_out := justfile_directory() / "arhiv/dist/desktop-smoke"

alias c := check

arhiv *PARAMS:
  pnpm --filter ./arhiv run build
  DEV_ARHIV_ROOT="{{root}}" SERVER_PORT={{server_port}} cargo run -p arhiv-cli --bin arhiv {{PARAMS}}

run:
  cd arhiv; pnpm run clean; tmux new-session -s arhiv \
     'DEV_ARHIV_ROOT={{root}} SERVER_PORT={{server_port}} RUST_LOG={{debug_log_level}} BROWSER=chromium cargo run -p arhiv-cli --bin arhiv server --browser' \; \
     split-window -h 'pnpm run watch:js' \; \
     split-window 'pnpm run watch:css' \; \
     select-pane -t 0

[positional-arguments]
[env("DEV_ARHIV_ROOT", root)]
[env("SERVER_PORT", server_port)]
[env("RUST_LOG", debug_log_level)]
desktop *ARGS:
  bash arhiv-desktop/scripts/dev-session.sh "$@"

print-version:
  @echo $(git describe --abbrev=0 --tags --always)

_print-long-version:
  @echo $(git describe --tags --always)

bump-version:
  #!/usr/bin/env bash
  CURRENT_VERSION=$(just print-version)
  NEXT_VERSION=$(($CURRENT_VERSION + 1))

  echo "Current version is $CURRENT_VERSION"
  echo "Next version is $NEXT_VERSION"

  read -p "Are you sure you want to create new tag $NEXT_VERSION? (y)" -n 1 -r
  echo    # (optional) move to a new line
  if [[ $REPLY =~ ^[Yy]$ ]]
  then
    git tag $NEXT_VERSION
    git push
    git push --tags
  else
    echo "Cancelled"
  fi

arch-install:
  cp PKGBUILD.template PKGBUILD
  makepkg -efi || true
  rm -rf pkg
  rm -f *.pkg.tar.zst
  rm PKGBUILD

_prod-ui-build out_dir=env("ARHIV_UI_OUT_DIR", ""):
  ARHIV_UI_OUT_DIR="{{out_dir}}" pnpm --filter ./arhiv run prod:build

prod-build: _prod-ui-build
  ARHIV_VERSION=$(just _print-long-version) \
  CARGO_TARGET_X86_64_UNKNOWN_LINUX_GNU_RUSTFLAGS="-Ctarget-cpu=${ARHIV_LINUX_TARGET_CPU:-x86-64-v3} -Clink-arg=-fuse-ld=lld" \
  cargo build --frozen --release --target x86_64-unknown-linux-gnu --features production-mode -p arhiv-cli --bin arhiv

prod-build-windows: _prod-ui-build
  ARHIV_VERSION=$(just _print-long-version) \
  cargo build --frozen --release --target x86_64-pc-windows-gnu --features production-mode -p arhiv-cli --bin arhiv

prod-build-desktop:
  pnpm --filter ./arhiv-desktop run prod:build

# install the Arhiv CLI locally using Cargo
cargo-install: _prod-ui-build
  ARHIV_VERSION=$(just _print-long-version) \
  RUSTFLAGS="-Ctarget-cpu=native -Clink-arg=-fuse-ld=lld" \
  cargo install --path arhiv-cli --bin arhiv --features production-mode

check-rs:
  cargo fmt --check
  cargo clippy --all-targets --all-features -- -D warnings
  cargo test

check-ts:
  pnpm run check

# Run browser tests, optionally filtered by file name.
[positional-arguments]
test-ui *ARGS: (_prod-ui-build ui_browser_out)
  ARHIV_UI_OUT_DIR="{{ui_browser_out}}" pnpm --filter ./arhiv exec playwright test "$@"

# Smoke-test desktop keyboard input in Electron with mocked records.
test-desktop-smoke: (_prod-ui-build ui_desktop_smoke_out)
  ARHIV_UI_OUT_DIR="{{ui_desktop_smoke_out}}" pnpm --filter ./arhiv exec xvfb-run -a node --import tsx scripts/check-desktop-smoke.ts

check: check-rs check-ts

fmt:
  cargo fmt
  pnpm run fmt

clean-all:
  cargo clean
  cargo clean --release
  rm -rf .log

_prepare_to_building_android_libs: _prod-ui-build
  rm -rf arhiv-android/app/src/main/jniLibs
  mkdir arhiv-android/app/src/main/jniLibs

build-android-libs: _prepare_to_building_android_libs
  cd arhiv-android; \
  cargo ndk \
  -t arm64-v8a \
  --platform {{android_platform_version}} \
  -o ./app/src/main/jniLibs \
  build \
  --release

build-android-emulator-libs: _prepare_to_building_android_libs
  cd arhiv-android; \
  cargo ndk \
  -t x86_64 \
  --platform {{android_platform_version}} \
  -o ./app/src/main/jniLibs \
  build \
  --release

prod-build-android-libs: _prepare_to_building_android_libs
  cd arhiv-android; \
  ARHIV_VERSION=$(just _print-long-version) \
  cargo ndk -t arm64-v8a --platform {{android_platform_version}} -o ./app/src/main/jniLibs build --frozen --release --features production-mode

build-android-app:
  cd arhiv-android; ./gradlew assembleDebug

test-android-app:
  cargo test -p arhiv-android
  cd arhiv-android; ./gradlew testDebugUnitTest

prod-build-android-app:
  cd arhiv-android; \
  VERSION_CODE=$(just print-version) \
  ARHIV_VERSION=$(just _print-long-version) \
  ./gradlew assembleRelease --no-daemon
  mv ./arhiv-android/app/build/outputs/apk/release/app-release.apk arhiv.apk

install-android-app:
  cd arhiv-android; ./gradlew installDebug

install-prod-android-app:
  adb install -r arhiv.apk

# ----------------------------------------------------

bench *PARAMS:
  cd baza-storage; cargo bench -- {{PARAMS}}

profile-benchmark:
  cargo flamegraph --dev --root --bench container_benchmark -- --bench

build-timings:
  cd {{invocation_directory()}}; cargo +nightly build -Ztimings

clear-timings:
  cd {{invocation_directory()}}; rm cargo-timing*

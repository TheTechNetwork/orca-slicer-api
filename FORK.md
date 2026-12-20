# TheTechNetwork fork of orca-slicer-api

Slicer sidecar for our Bambuddy fork. Forked from
[AFKFelix/orca-slicer-api](https://github.com/AFKFelix/orca-slicer-api); `main` is
[maziggy/orca-slicer-api](https://github.com/maziggy/orca-slicer-api)'s
`bambuddy/profile-resolver` branch (the patches Bambuddy's slicing needs) plus the changes below.
AFKFelix's newer `main` is not merged: the two have diverged across the slicing code.

## Changes from maziggy's branch

- **AppImage checksums**: both Dockerfiles check the downloaded OrcaSlicer / Bambu Studio AppImage
  against the SHA-256 GitHub publishes for the release asset (matched by file name), or a pinned
  `ORCA_SHA256` / `BAMBU_SHA256` build arg, before unpacking it.
- **Stored-profile names** in slice requests (`printer`, `preset`, `filament`, `filaments`) must be
  letters and digits, the same rule the profile routes use when saving. Before this, `../` in a
  slice request could read any `.json` file the process could see.
- **Non-root**: the images run as `slicer` (uid 10001) and create `/app/data`, so `/health` passes
  without a volume. Mount a volume at `/app/data` to keep profiles and bundles.
- **Dependencies**: archiver 8 (the `ZipArchive` class), readdir-glob 4 via `overrides`, current
  typescript-eslint. `npm audit` reports 0 vulnerabilities.
- **Images**: `.github/workflows/fork-images.yml` builds `ghcr.io/thetechnetwork/orca-slicer-api`
  and `ghcr.io/thetechnetwork/bambu-studio-api` on every push to `main` and smoke-tests `/health`.
- **Renovate**: `renovate.json` extends the shared `github>unabandoned/renovate-config` preset.

## Security review (2026-12-20)

- No telemetry and no outbound calls at runtime. Build time only: the slicer AppImages, OrcaSlicer's
  profile repo (tagged release), the NodeSource apt repo, npm.
- **No authentication, and CORS allows any origin.** Run it on `127.0.0.1` only, next to Bambuddy.
- The slicer runs with `spawn` and an argument list, never a shell. Zip bundle import has a
  path-traversal guard. Multer strips directories from upload filenames.
- Open, low priority behind localhost: no cap on the uncompressed size of an imported bundle, and no
  limit on concurrent slices.

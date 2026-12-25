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
- **Bundled CPython**: OrcaSlicer 2.5.3 ships CPython 3.12.13, linked into the slicer, with critical
  and high CVEs. The image replaces it with python-build-standalone 3.12.16 (same ABI, checked
  against the release's `SHA256SUMS`, tcl/tk dropped). The minor version is read from the AppImage and
  the patch version from `SHA256SUMS`, so `PBS_TAG` is the only pin. Verified by slicing the test cube before and
  after: identical output size and print estimate.
- **Bambu Studio web pages**: `resources/web` (GUI-only setup guide and plugin UI, with two vendored
  copies of swiper 7.2.0, GHSA-hmx5-qpq5-p643) is removed; the CLI never loads it.
- **Stored-profile names** in slice requests (`printer`, `preset`, `filament`, `filaments`) must be
  letters and digits, the same rule the profile routes use when saving. Before this, `../` in a
  slice request could read any `.json` file the process could see.
- **Image conventions** (home-operations/containers): rootless as `nobody:nogroup` (65534), one
  config volume at `/config` (profiles and bundles), `catatonit` as init, runs with a read-only root
  filesystem given a writable `/tmp`. Tags are the wrapped slicer's version (`2.5.3`, `2.5`, `2`) plus
  `rolling`; pin the digest. Each image carries build provenance and an SBOM attestation
  (`gh attestation verify --repo TheTechNetwork/orca-slicer-api oci://ghcr.io/thetechnetwork/orca-slicer-api:rolling`)
  and is scanned with grype.
- **Dependencies**: archiver 8 (the `ZipArchive` class), readdir-glob 4 via `overrides`, current
  typescript-eslint. `npm audit` reports 0 vulnerabilities.
- **Images**: `.github/workflows/fork-images.yml` builds `ghcr.io/thetechnetwork/orca-slicer-api`
  and `ghcr.io/thetechnetwork/bambu-studio-api` (linux/amd64; neither slicer ships an official arm64
  build) on every push to `main` smoke-tests `/health` read-only and rootless, then slices `tests/files/input/Cube.stl` with real
  profiles and checks the response carries G-code and a print-time estimate. The whole
  `tests/e2e` suite then runs inside each image (`test_e2e.sh`). Pull requests run the same steps
  without publishing.
- **Renovate**: `renovate.json` extends the shared `github>unabandoned/renovate-config` preset.

## Slicer updates

`ARG ORCA_VERSION` (Dockerfile) and `ARG BAMBU_VERSION` (Dockerfile.bambu-studio) are the only
places a slicer version is set. Nothing needs doing for a normal release:

1. Renovate sees the new stable release and opens a pull request that bumps the `ARG`.
2. CI builds the image, slices a cube and runs the e2e suite against it.
3. Green: Renovate merges it, and the push to `main` publishes the new version and `rolling`.
4. Red, or a new major version: the pull request stays open for a person. The failing step says what
   the release broke.

Upstream's daily job that opened a "New OrcaSlicer Release" issue is removed, and so are the separate
test images and their manual workflow (`tests/docker`, `e2e-test.yaml`).

## Security review (2026-12-20)

- No telemetry and no outbound calls at runtime. Build time only: the slicer AppImages, OrcaSlicer's
  profile repo (tagged release), the NodeSource apt repo, npm.
- **No authentication.** Run it on `127.0.0.1` only, next to Bambuddy. CORS is off unless
  `CORS_ORIGINS` lists origins (upstream allowed any origin).
- The slicer runs with `spawn` and an argument list, never a shell. Zip bundle import has a
  path-traversal guard. Every file-system path built from request data goes through
  `resolveWithin` (src/utils/safe-path.ts), and upload names are reduced to a plain file name.
- `/slice` and `/slice-async` are rate-limited per client (`SLICE_RATE_LIMIT`, requests per minute,
  default 120, `0` turns it off).
- Open, low priority behind localhost: no cap on the uncompressed size of an imported bundle, and no
  limit on concurrent slices.

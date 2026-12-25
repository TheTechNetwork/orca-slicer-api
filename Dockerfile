FROM node:26-trixie@sha256:92161bd46fb90ae229ff170d73c37f231bb152f52d2264b72b8ac5d00c760f21 AS build

# renovate: datasource=github-releases depName=OrcaSlicer/OrcaSlicer extractVersion=^v(?<version>.+)$
ARG ORCA_VERSION=2.5.4
ARG TARGETARCH
# fork: optional pinned SHA-256 of the AppImage; empty = use the digest GitHub publishes for the release asset
ARG ORCA_SHA256=""

WORKDIR /app

# Download OrcaSlicer based on architecture
# AMD64: Use official AppImage from SoftFever/OrcaSlicer
# ARM64: Use custom-built AppImage from kldzj/orca-slicer-arm64
# set -e: a failed download or extraction stops this step instead of
# surfacing later as missing presets. curl -f: an HTTP error page is an
# error, not a file saved as the AppImage. GitHub's release downloads answer
# 504 at times, for minutes; the retries ride that out.
# The AppImages since OrcaSlicer 2.5.0 / BambuStudio 02.09 unpack with 700
# directories; chmod opens them so the image also runs as a non-root user
# (bambuddy#3524), and the check stops a build that would not.
RUN set -e; \
	if [ "$TARGETARCH" = "arm64" ]; then \
	echo "Downloading ARM64 AppImage from kldzj/orca-slicer-arm64..."; \
	URL="https://github.com/kldzj/orca-slicer-arm64/releases/download/v${ORCA_VERSION}-arm64/OrcaSlicer-${ORCA_VERSION}-arm64-linux.AppImage"; \
	else \
	echo "Downloading AMD64 AppImage from SoftFever/OrcaSlicer..."; \
	URL="https://github.com/SoftFever/OrcaSlicer/releases/download/v${ORCA_VERSION}/OrcaSlicer_Linux_AppImage_Ubuntu2404_V${ORCA_VERSION}.AppImage"; \
	fi; \
	curl -fL --retry 10 --retry-all-errors --retry-delay 30 -o orca.AppImage "$URL"; \
	SRC_URL="$URL"; \
	API_URL="https://api.github.com/repos/$( [ "$TARGETARCH" = "arm64" ] && echo kldzj/orca-slicer-arm64 || echo SoftFever/OrcaSlicer )/releases/tags/$( [ "$TARGETARCH" = "arm64" ] && echo v${ORCA_VERSION}-arm64 || echo v${ORCA_VERSION} )"; \
	PUBLISHED=$(curl -fsSL --retry 10 --retry-all-errors --retry-delay 30 "$API_URL" | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{const a=(JSON.parse(d).assets||[]).find(x=>x.name===process.argv[1].split("/").pop());process.stdout.write(((a&&a.digest)||"").replace(/^sha256:/,""))})' "$SRC_URL"); \
	EXPECTED="${ORCA_SHA256:-$PUBLISHED}"; \
	if [ -z "$EXPECTED" ]; then echo "ERROR: no SHA-256 for $SRC_URL: GitHub publishes none, and ORCA_SHA256 is unset" >&2; exit 1; fi; \
	echo "$EXPECTED  orca.AppImage" | sha256sum -c -; \
	chmod +x orca.AppImage; \
	./orca.AppImage --appimage-extract > /dev/null; \
	rm orca.AppImage; \
	chmod -R a+rX squashfs-root; \
	if [ -n "$(find squashfs-root -type d ! -perm -o=rx)" ]; then \
	echo "ERROR: squashfs-root has directories other users cannot enter" >&2; \
	exit 1; \
	fi; \
	if [ ! -f squashfs-root/resources/profiles/BBL.json ] && [ ! -f squashfs-root/resources/profiles/BBL.opc ]; then \
	echo "ERROR: the extracted AppImage has no resources/profiles/BBL.json or BBL.opc" >&2; \
	exit 1; \
	fi

# fork: OrcaSlicer bundles CPython (3.12.13 in 2.5.3), which links into the
# slicer (bin/orca-slicer -> lib/python/lib/libpython3.12.so.1.0) and carries
# critical and high CVEs fixed in later patch releases. Replace it with a
# python-build-standalone build of the same minor version, checked against the
# release's SHA256SUMS. Same ABI, so the slicer loads it unchanged; tcl/tk are
# dropped because nothing here uses tkinter. The minor version is read from the
# AppImage and the patch version from SHA256SUMS, so PBS_TAG is the only thing
# to bump.
# renovate: datasource=github-releases depName=astral-sh/python-build-standalone
ARG PBS_TAG=20261215
RUN set -e; \
	if [ "$TARGETARCH" = "arm64" ]; then PBS_ARCH=aarch64; else PBS_ARCH=x86_64; fi; \
	PY=$(ls squashfs-root/lib/python/lib | sed -n 's/^libpython\(3\.[0-9][0-9]*\)\.so\.1\.0$/\1/p'); \
	if [ "$(echo "$PY" | grep -c .)" != 1 ]; then echo "ERROR: expected one bundled libpython3.x.so.1.0, found: '$PY'" >&2; exit 1; fi; \
	BASE="https://github.com/astral-sh/python-build-standalone/releases/download/${PBS_TAG}"; \
	curl -fsSL --retry 10 --retry-all-errors --retry-delay 30 -o SHA256SUMS "$BASE/SHA256SUMS"; \
	ASSET=$(awk -v p="cpython-$PY." -v s="+${PBS_TAG}-${PBS_ARCH}-unknown-linux-gnu-install_only.tar.gz" \
		'index($2, p) == 1 && substr($2, length($2) - length(s) + 1) == s { print $2 }' SHA256SUMS); \
	if [ "$(echo "$ASSET" | grep -c .)" != 1 ]; then echo "ERROR: expected one CPython $PY build in SHA256SUMS of $PBS_TAG, found: '$ASSET'" >&2; exit 1; fi; \
	PYTHON_VERSION=${ASSET#cpython-}; PYTHON_VERSION=${PYTHON_VERSION%%+*}; \
	echo "Replacing the bundled CPython $PY with $PYTHON_VERSION"; \
	curl -fsSL --retry 10 --retry-all-errors --retry-delay 30 -o pbs.tar.gz "$BASE/$(echo "$ASSET" | sed 's/+/%2B/')"; \
	EXPECTED=$(awk -v a="$ASSET" '$2 == a { print $1 }' SHA256SUMS); \
	echo "$EXPECTED  pbs.tar.gz" | sha256sum -c -; \
	mkdir pbs && tar -xzf pbs.tar.gz -C pbs; \
	rm -rf pbs/python/lib/tcl* pbs/python/lib/tk* pbs/python/lib/itcl* pbs/python/lib/thread* \
		pbs/python/lib/libtcl* pbs/python/lib/python$PY/tkinter pbs/python/lib/python$PY/lib-dynload/_tkinter*; \
	rm -rf squashfs-root/lib/python; \
	mv pbs/python squashfs-root/lib/python; \
	test -f squashfs-root/lib/python/lib/libpython$PY.so.1.0; \
	if [ -f squashfs-root/lib/orca-runtime/libpython$PY.so.1.0 ]; then \
	cp -f squashfs-root/lib/python/lib/libpython$PY.so.1.0 squashfs-root/lib/orca-runtime/libpython$PY.so.1.0; \
	fi; \
	rm -rf pbs pbs.tar.gz SHA256SUMS; \
	chmod -R a+rX squashfs-root/lib/python; \
	squashfs-root/lib/python/bin/python3 --version | grep -qx "Python ${PYTHON_VERSION}"

# The profile resolver's JSON tree (OrcaSlicer 2.5.0+ ships binary preset
# caches only; see the script).
COPY scripts/fetch-bundled-profiles.sh /tmp/
RUN /tmp/fetch-bundled-profiles.sh /app/squashfs-root "${ORCA_VERSION}" /app/bundled-profiles

COPY package*.json ./

RUN npm ci

COPY . .

RUN npm run build

# The runtime stage copies node_modules as it is, so drop the build, lint
# and test toolchain (tsc, eslint, vitest, vite) first: the API runs on the
# production dependencies alone (bambuddy#3530).
RUN npm prune --omit=dev

FROM ubuntu:26.04@sha256:a8417def3fc37c2d8cf513fe69ef871d415a45a27847779fae461c5047710edd
ARG ORCA_VERSION

# NodeSource's nodejs package bundles npm and corepack. The image runs only
# "node app/dist/index.js", so they come out: less to scan and to patch
# (bambuddy#3530). test_e2e.sh starts vitest with node for the same reason.
RUN apt-get update \
	&& apt-get upgrade -y \
	&& apt-get install -y --no-install-recommends \
	curl ca-certificates gnupg \
	&& mkdir -p /etc/apt/keyrings \
	&& curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg \
	&& echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_26.x nodistro main" | tee /etc/apt/sources.list.d/nodesource.list \
	&& apt-get update \
	&& apt-get install -y --no-install-recommends \
	nodejs catatonit \
	libgl1 libgl1-mesa-dri libegl1 libopengl0 libglu1-mesa \
	libsm6 libice6 libmspack0t64 \
	libgtk-3-0 \
	libgstreamer1.0-0 libgstreamer-plugins-base1.0-0 \
	libwebkit2gtk-4.1-0 \
	&& update-ca-certificates \
	&& rm -rf /usr/lib/node_modules/npm /usr/lib/node_modules/corepack \
		/usr/bin/npm /usr/bin/npx /usr/bin/corepack \
	&& rm -rf /var/lib/apt/lists/*


COPY --from=build /app/dist/src /app/dist
COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/squashfs-root /app/squashfs-root
COPY --from=build /app/bundled-profiles /app/bundled-profiles

ENV PORT=3000
ENV ORCASLICER_PATH=/app/squashfs-root/AppRun
ENV BUNDLED_PROFILES_PATH=/app/bundled-profiles/BBL
ENV ORCASLICER_VERSION=${ORCA_VERSION}
ENV ORCASLICER_RESOURCES_PATH=/app/squashfs-root/resources
ENV SYSTEM_PROFILE_PATH=/config/system-profiles
ENV DATA_PATH=/config
ENV NODE_ENV=production
# Which slicer this image wraps. The wrapper itself is slicer-agnostic;
# tests use this to skip coverage that only applies to one of them.
ENV SLICER_FLAVOR=orca

# fork: home-operations/containers conventions. Rootless as nobody:nogroup
# (65534), one config volume at /config, catatonit as init. Runs with a
# read-only root filesystem given a writable /tmp.
# fork: fail the build, not the first slice, when the slicer is missing a
# shared library from the system (BambuStudio 02.09 needs libtiff.so.5, which
# nothing pulled in). Libraries the AppImage bundles (FFmpeg 7 under
# lib/orca-runtime, for one) are added to the search path by its launcher, so
# every bundled library folder is searched here too.
RUN libs=$(find /app/squashfs-root -name '*.so*' -printf '%h\n' | sort -u | paste -sd:); \
    missing=$(LD_LIBRARY_PATH="$libs" ldd /app/squashfs-root/bin/orca-slicer | grep 'not found' || true); \
    if [ -n "$missing" ]; then echo "ERROR: slicer libraries missing from the system:" >&2; echo "$missing" >&2; exit 1; fi

RUN mkdir -p /config && chown nobody:nogroup /config
ENV HOME=/config
USER nobody:nogroup
WORKDIR /config
VOLUME ["/config"]

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
	CMD curl -f http://localhost:3000/health || exit 1

ENTRYPOINT ["/usr/bin/catatonit", "--"]
CMD ["node", "/app/dist/index.js"]
#!/usr/bin/env bash
# Checks that every packaging file carries the version in build/config.yml,
# and, given a tag, that the tag is that version with a "v" in front.
#
# The version is written by hand in each file, not by `wails3 update
# build-assets`: that command also rewrites the Linux desktop file, the
# package's licence and the Windows manifest, and adds an iOS folder.
#
# Each system takes the version in its own form:
#   config.yml, Linux package, Windows text fields   0.2.0-beta.1 (as written)
#   macOS bundle                                      0.2.0        (integers only)
#   Windows fixed version, manifests                  0.2.0.0      (four numbers)
#
# Usage: .github/scripts/check-version.sh [tag]
set -euo pipefail

cd "$(dirname "$0")/../.."

version=$(sed -n 's/^  version: "\([^"]*\)".*/\1/p' build/config.yml)
if [[ ! $version =~ ^([0-9]+\.[0-9]+\.[0-9]+)(-[0-9A-Za-z.]+)?$ ]]; then
    echo "build/config.yml: the version \"$version\" is not like 1.2.3 or 1.2.3-beta.1" >&2
    exit 1
fi
numbers=${BASH_REMATCH[1]}
windows="$numbers.0"

failed=0

# expect FILE TEXT: FILE must hold TEXT, as a fixed string.
expect() {
    if ! grep -qF -- "$2" "$1"; then
        echo "$1: expected $2" >&2
        failed=1
    fi
}

for plist in build/darwin/Info.plist build/darwin/Info.dev.plist; do
    # the key and its value are on separate lines
    for key in CFBundleShortVersionString CFBundleVersion; do
        value=$(grep -A1 "<key>$key</key>" "$plist" | sed -n 's/.*<string>\(.*\)<\/string>.*/\1/p')
        if [[ $value != "$numbers" ]]; then
            echo "$plist: expected $key $numbers, found \"$value\"" >&2
            failed=1
        fi
    done
done
expect build/linux/nfpm/nfpm.yaml "version: \"$version\""
expect build/windows/info.json "\"file_version\": \"$windows\""
expect build/windows/info.json "\"product_version\": \"$windows\""
expect build/windows/info.json "\"FileVersion\": \"$version\""
expect build/windows/info.json "\"ProductVersion\": \"$version\""
expect build/windows/wails.exe.manifest "name=\"com.wayfare.app\" version=\"$windows\""
expect build/windows/nsis/wails_tools.nsh "!define INFO_PRODUCTVERSION \"$version\""
expect build/windows/msix/app_manifest.xml "Version=\"$windows\""
expect build/windows/msix/template.xml "Version=\"$windows\""

if [[ $# -gt 0 && $1 != "v$version" ]]; then
    echo "the tag $1 does not match build/config.yml's version: tag v$version, or change the version" >&2
    failed=1
fi

if [[ $failed -ne 0 ]]; then
    exit 1
fi
echo "version $version is the same in every packaging file"

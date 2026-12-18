"""Fail a release build before an emulator can select an incomplete native ABI."""

import argparse
import struct
import sys
import zipfile


MACHINES = {"arm64-v8a": 183, "x86_64": 62}
REQUIRED_LIBRARIES = ("libreactnative.so", "libhermesvm.so")
PAGE_SIZE = 16 * 1024


def verify_elf(contents: bytes, machine: int) -> None:
    if len(contents) < 64 or contents[:6] != b"\x7fELF\x02\x01":
        raise ValueError("not a 64-bit little-endian ELF library")
    if struct.unpack_from("<H", contents, 18)[0] != machine:
        raise ValueError("ELF machine does not match the APK ABI directory")
    table_offset = struct.unpack_from("<Q", contents, 32)[0]
    entry_size, count = struct.unpack_from("<HH", contents, 54)
    if entry_size != 56 or not count or table_offset + entry_size * count > len(contents):
        raise ValueError("invalid ELF program header table")
    load_segments = 0
    for i in range(count):
        kind, _, offset, addr, _, _, _, alignment = struct.unpack_from(
            "<IIQQQQQQ", contents, table_offset + i * entry_size
        )
        if kind == 1:  # PT_LOAD
            load_segments += 1
            if alignment < PAGE_SIZE or (offset - addr) % PAGE_SIZE != 0:
                raise ValueError(f"load segment {i} doesn't support 16 KB pages (align {alignment:#x})")
    if not load_segments:
        raise ValueError("ELF has no loadable segments")


def verify_apk(apk: zipfile.ZipFile) -> None:
    entries = [
        item for item in apk.infolist()
        if item.filename.startswith("lib/") and item.filename.endswith(".so")
    ]
    names = {item.filename for item in entries}
    if len(names) != len(entries):
        raise ValueError("duplicate native library paths")
    abis = {item.filename.split("/")[1] for item in entries}
    if abis != MACHINES.keys():
        raise ValueError(f"expected exactly {sorted(MACHINES)}, found {sorted(abis)}")
    for abi in MACHINES:
        for lib in REQUIRED_LIBRARIES:
            if f"lib/{abi}/{lib}" not in names:
                raise ValueError(f"missing {lib} for {abi}")
    if apk.getinfo("assets/index.android.bundle").file_size == 0:
        raise ValueError("standalone JavaScript bundle is empty")
    for entry in entries:
        abi = entry.filename.split("/")[1]
        if entry.compress_type != zipfile.ZIP_STORED:
            raise ValueError(f"{entry.filename}: expected an uncompressed native library")
        try:
            verify_elf(apk.read(entry), MACHINES[abi])
        except ValueError as exc:
            raise ValueError(f"{entry.filename}: {exc}") from exc
    print(f"Verified the embedded JS plus {len(entries)} native ELF libraries across both 64-bit ABIs")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("apk")
    try:
        with zipfile.ZipFile(parser.parse_args().apk) as apk:
            verify_apk(apk)
    except (OSError, ValueError, KeyError, zipfile.BadZipFile) as exc:
        print(f"Android APK check failed: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())

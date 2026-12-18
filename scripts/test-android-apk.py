"""Synthetic ZIP and ELF fixtures; real artifact checks also run after Gradle."""

from importlib.util import module_from_spec, spec_from_file_location
from io import BytesIO
from pathlib import Path
import struct
import unittest
import zipfile


SPEC = spec_from_file_location("apk_check", Path(__file__).with_name("check-android-apk.py"))
CHECK = module_from_spec(SPEC)
SPEC.loader.exec_module(CHECK)


def elf(machine: int, alignment: int) -> bytes:
    contents = bytearray(120)
    contents[:6] = b"\x7fELF\x02\x01"
    struct.pack_into("<H", contents, 18, machine)
    struct.pack_into("<Q", contents, 32, 64)
    struct.pack_into("<HH", contents, 54, 56, 1)
    struct.pack_into("<IIQQQQQQ", contents, 64, 1, 4, 0, 0, 0, 120, 120, alignment)
    return bytes(contents)


def fixture(
    omit: str = "",
    wrong_machine: str = "",
    small_page: str = "",
    bundle: bytes = b"packaged JavaScript",
) -> zipfile.ZipFile:
    stream = BytesIO()
    with zipfile.ZipFile(stream, "w") as apk:
        apk.writestr("assets/index.android.bundle", bundle)
        for abi, machine in CHECK.MACHINES.items():
            for lib in CHECK.REQUIRED_LIBRARIES:
                name = f"lib/{abi}/{lib}"
                if name != omit:
                    apk.writestr(
                        name,
                        elf(42 if name == wrong_machine else machine, 4096 if name == small_page else 16384),
                    )
    return zipfile.ZipFile(stream)


class TestReleaseApk(unittest.TestCase):
    def test_complete_dual_abi(self):
        with fixture() as apk:
            CHECK.verify_apk(apk)

    def test_prior_crash_x86_directory_but_no_react_native(self):
        with fixture(omit="lib/x86_64/libreactnative.so") as apk:
            with self.assertRaisesRegex(ValueError, "missing libreactnative.so for x86_64"):
                CHECK.verify_apk(apk)

    def test_native_directory_does_not_prove_machine(self):
        with fixture(wrong_machine="lib/x86_64/libreactnative.so") as apk:
            with self.assertRaisesRegex(ValueError, "ELF machine does not match"):
                CHECK.verify_apk(apk)

    def test_reports_specific_arm64_library_with_4kb_loads(self):
        with fixture(small_page="lib/arm64-v8a/libhermesvm.so") as apk:
            with self.assertRaisesRegex(ValueError, "lib/arm64-v8a/libhermesvm.so: .*16 KB"):
                CHECK.verify_apk(apk)

    def test_empty_bundle_does_not_pass(self):
        with fixture(bundle=b"") as apk:
            with self.assertRaisesRegex(ValueError, "bundle is empty"):
                CHECK.verify_apk(apk)


if __name__ == "__main__":
    unittest.main(verbosity=2)

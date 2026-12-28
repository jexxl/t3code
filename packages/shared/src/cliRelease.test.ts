import { describe, expect, it } from "vite-plus/test";

import {
  acceptsTrackSwitchRelease,
  cliArchiveTarCommand,
  meetsReleaseFloor,
  newestCliReleaseVersion,
  parseChecksums,
} from "./cliRelease.ts";

describe("cliRelease", () => {
  it("parses sha256sum output including binary-mode markers", () => {
    const checksums = parseChecksums(
      [
        `${"a".repeat(64)}  t3-1.2.3-linux-x64.tar.gz`,
        `${"B".repeat(64)} *t3-1.2.3-win32-x64.zip`,
        "not a checksum line",
        "",
      ].join("\n"),
    );
    expect(checksums.get("t3-1.2.3-linux-x64.tar.gz")).toBe("a".repeat(64));
    expect(checksums.get("t3-1.2.3-win32-x64.zip")).toBe("b".repeat(64));
    expect(checksums.size).toBe(2);
  });

  it("extracts with the System32 bsdtar on Windows and plain tar elsewhere", () => {
    expect(cliArchiveTarCommand("linux", {})).toBe("tar");
    expect(cliArchiveTarCommand("win32", { SystemRoot: "D:\\Win" })).toBe(
      "D:\\Win\\System32\\tar.exe",
    );
    expect(cliArchiveTarCommand("win32", {})).toBe("C:\\Windows\\System32\\tar.exe");
  });

  it("picks the newest non-draft release on the requested channel", () => {
    const releases = [
      { tag_name: "v1.2.4-preview.20260912.9", draft: true },
      { tag_name: "v1.2.4-preview.20260912.8" },
      { tag_name: "v1.2.4-nightly.20260912.7" },
      { tag_name: "desktop-preview" },
      { tag_name: "v1.2.3" },
      { tag_name: "v1.2.3-nightly.20260911.2" },
    ];
    expect(newestCliReleaseVersion(releases, "preview")).toBe("1.2.4-preview.20260912.8");
    expect(newestCliReleaseVersion(releases, "preview", { includeDrafts: true })).toBe(
      "1.2.4-preview.20260912.9",
    );
    expect(newestCliReleaseVersion(releases, "nightly")).toBe("1.2.4-nightly.20260912.7");
    expect(newestCliReleaseVersion(releases, "stable")).toBe("1.2.3");
    expect(newestCliReleaseVersion([{ tag_name: "v1.2.3" }], "preview")).toBeUndefined();
  });

  it("treats -fork.N stable builds as meeting their base X.Y.Z track-switch floor", () => {
    expect(meetsReleaseFloor("0.1.19-fork.1", "0.1.19")).toBe(true);
    expect(meetsReleaseFloor("0.1.18-fork.2", "0.1.19")).toBe(false);
    expect(meetsReleaseFloor("0.1.19-fork.1", "0.1.19-fork.2")).toBe(false);
    expect(acceptsTrackSwitchRelease("0.1.19-fork.1", "latest", "0.1.19")).toBe(true);
    expect(acceptsTrackSwitchRelease("0.1.18-fork.2", "latest", "0.1.19")).toBe(false);
    expect(
      acceptsTrackSwitchRelease(
        "0.1.19-nightly.20261228.691101",
        "nightly",
        "0.1.19-nightly.20261228.6911",
      ),
    ).toBe(true);
  });
});

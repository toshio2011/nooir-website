export type DeviceId = "x3" | "x4" | "x4pro" | "x4classic" | "picco";

export type DeviceProfile = {
  id: DeviceId;
  name: string;
  platform: string;
  width: number;
  height: number;
  ppi?: number;
  formats: readonly string[];
  confirmedHardware: readonly string[];
  installerStatus: "candidate" | "experimental";
  installNote: string;
  transferNote: string;
};

/**
 * Output profiles and firmware installation are separate contracts.
 * Dimensions/formats follow MihonNooir's current NooirDeviceProfiles.kt and
 * docs/DEVICE_PROFILES.md (source commit is recorded in docs/DEVICE-CATALOG.md).
 */
export const deviceProfiles: readonly DeviceProfile[] = [
  {
    id: "x3",
    name: "XTEINK X3",
    platform: "ESP32-C3",
    width: 528,
    height: 792,
    formats: ["XTC", "XTCH", "EPUB 2", "EPUB 3", "CBZ"],
    confirmedHardware: ["E Ink display", "physical page controls", "tilt gestures with compatible firmware"],
    installerStatus: "candidate",
    installNote: "Folio Nooir install plan and public acceptance are pending. The website does not treat an OTA BIN as a first-install image.",
    transferNote: "Direct Wi-Fi requires compatible Folio Nooir or CrossPoint firmware and its local transfer server. Firmware and device transfer are separate.",
  },
  {
    id: "x4",
    name: "Original XTEINK X4",
    platform: "ESP32-C3",
    width: 480,
    height: 800,
    formats: ["XTC", "XTCH", "EPUB 2", "EPUB 3", "CBZ"],
    confirmedHardware: ["E Ink display", "physical page controls"],
    installerStatus: "candidate",
    installNote: "Folio Nooir install plan and public acceptance are pending. The website does not treat an OTA BIN as a first-install image.",
    transferNote: "Direct Wi-Fi requires compatible Folio Nooir or CrossPoint firmware and its local transfer server.",
  },
  {
    id: "x4pro",
    name: "XTEINK X4 Pro",
    platform: "ESP32-S3",
    width: 480,
    height: 800,
    formats: ["XTC / XTCH / EPUB 2 / EPUB 3 / CBZ · compatible firmware profile"],
    confirmedHardware: ["E Ink display", "touch input", "frontlight"],
    installerStatus: "experimental",
    installNote: "Custom firmware profile is experimental. Stock firmware compatibility and browser installation are not approved.",
    transferNote: "Hub output formats do not imply stock compatibility. XTC/XTCH and direct Wi-Fi require compatible firmware.",
  },
  {
    id: "x4classic",
    name: "XTEINK X4 Classic",
    platform: "ESP32-S3",
    width: 480,
    height: 800,
    formats: ["EPUB 2 / EPUB 3 · stock profile", "XTC / XTCH · experimental CrossPoint profile"],
    confirmedHardware: ["E Ink display", "physical page controls"],
    installerStatus: "experimental",
    installNote: "Experimental firmware profile; browser installation is disabled. Generic EPUB output does not confirm stock behavior on every file.",
    transferNote: "No accepted custom-firmware transfer route. Save output and use the method described by device-specific instructions.",
  },
  {
    id: "picco",
    name: "BOOX Picco",
    platform: "ESP32-S3 profile",
    width: 480,
    height: 800,
    ppi: 235,
    formats: ["EPUB 2 / EPUB 3 · stock profile", "XTC / XTCH · experimental CrossPoint profile"],
    confirmedHardware: ["E Ink display", "tilt sensor", "function switch"],
    installerStatus: "experimental",
    installNote: "Experimental CrossPoint firmware profile; browser installation is disabled. First-install and recovery paths are not approved.",
    transferNote: "For the stock profile, save EPUB and use BOOX Tiles or supported USB/SD transfer. Experimental CrossPoint transfer is not public.",
  },
];

export function deviceCanvasLabel(profile: DeviceProfile): string {
  return `${profile.width} × ${profile.height} px${profile.ppi ? ` · ${profile.ppi} PPI` : ""}`;
}

export const releaseFilenameByDevice: Record<DeviceId, string> = {
  x3: "firmware.bin",
  x4: "firmware.bin",
  x4pro: "firmware-x4pro.bin",
  x4classic: "firmware-x4c.bin",
  picco: "firmware-picco.bin",
};

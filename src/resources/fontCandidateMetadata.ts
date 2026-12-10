/** Review metadata only: no Lexend Deca CPFONT payload is included or installable. */
export const lexendDecaCoverage = {
  familyId: "lexend-deca",
  source: {
    repository: "google/fonts",
    commit: "1179807583d55291a13604e30b6affd988d08bb4",
    path: "ofl/lexenddeca/LexendDeca[wght].ttf",
    gitBlob: "e200445d9b2ca77e07d4ac09c5d41f71946b5a02",
  },
  license: {
    identifier: "OFL-1.1",
    path: "ofl/lexenddeca/OFL.txt",
    sha256: "5da8505887d0fa7fe963445fd58852707fda34adfeb65af25c99d152bab285bd",
    reservedFontName: "RevReading Lexend",
  },
  sourceFace: {
    uprightVariable: true,
    italicFace: false,
    weightAxis: { tag: "wght", minimum: 100, default: 400, maximum: 900 },
    namedUprightWeights: { regular: 400, bold: 700 },
  },
  cpfFontV4: {
    generatedPayloadIncluded: false,
    availableMaterializedStyles: [] as const,
    italicAvailable: false,
    syntheticStylesClaimed: false,
    status: "Awaiting C3-generated output and validation",
  },
} as const;

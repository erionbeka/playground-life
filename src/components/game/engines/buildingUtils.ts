const buildPieces: Record<string, string[]> = {
  house: ["[]", "/\\", "[]", "||"],
  garden: ["[]", "[]", "o", "Y"],
  spaceship: ["[]", "/\\", "||", "*"],
  castle: ["[]", "[]", "[]", "^"],
  farm: ["[]", "Y", "o", "||"],
  city: ["[]", "[]", "=", "||"],
  "ocean scene": ["~", "><>", "o", "^"],
  forest: ["Y", "Y", "[]", "*"],
  "vehicle puzzle": ["o", "[]", "[]", "->"],
  hospital: ["[]", "+", "[]", "||"],
  "fire station": ["[]", "[]", "T", "||"],
  classroom: ["[]", "[]", "=", "A"],
  kitchen: ["[]", "[]", "o", "+"],
  default: ["[]", "/\\", "[]", "*"],
};

export interface ShapeBuildConfig {
  scene?: string;
  template?: string[];
  pieceOptions?: string[];
  objective?: string;
  modelLabel?: string;
  supportLevel?: "high" | "moderate" | "light";
  constructionMode?: "model" | "open";
}

type Cell = { row: number; column: number };

export function getBuildTemplate(config: ShapeBuildConfig) {
  return config.template || buildPieces[String(config.scene || "default")] || buildPieces.default;
}

export function getBuildPieceOptions(config: ShapeBuildConfig, template: string[]) {
  const defaults = Array.from(new Set([...template, "[]", "/\\", "o", "=", "||", "*", "<>"]));
  return config.pieceOptions || defaults.slice(0, Math.max(defaults.length, template.length + 2));
}

export function getBuildLayout(length: number): Cell[] {
  if (length === 3) return [{ row: 0, column: 1 }, { row: 1, column: 0 }, { row: 1, column: 2 }];
  if (length === 4) return [{ row: 0, column: 0 }, { row: 0, column: 2 }, { row: 2, column: 0 }, { row: 2, column: 2 }];
  if (length === 5) return [{ row: 1, column: 1 }, { row: 0, column: 1 }, { row: 1, column: 2 }, { row: 2, column: 1 }, { row: 1, column: 0 }];
  if (length === 6) return [{ row: 1, column: 0 }, { row: 1, column: 1 }, { row: 1, column: 2 }, { row: 0, column: 0 }, { row: 0, column: 2 }, { row: 2, column: 1 }];
  return Array.from({ length }, (_, index) => ({ row: Math.floor(index / 4), column: index % 4 }));
}

export function getBuildGridDimensions(layout: Cell[]) {
  return {
    rows: Math.max(1, ...layout.map((cell) => cell.row + 1)),
    columns: Math.max(1, ...layout.map((cell) => cell.column + 1)),
  };
}

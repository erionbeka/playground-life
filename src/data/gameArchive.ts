export interface ArchiveInfo {
  archived: true;
  archiveReason: string;
  replacementId?: string;
}

const ARCHIVED_GAMES: Record<string, Omit<ArchiveInfo, "archived">> = {
  "game-054": { archiveReason: "Duplicate tap-and-catch target already covered by Tap Bubbles.", replacementId: "game-052" },
  "game-055": { archiveReason: "Duplicate tap-and-catch target already covered by Tap Butterflies.", replacementId: "game-051" },
  "game-057": { archiveReason: "Duplicate tap-and-catch target already covered by Tap Butterflies.", replacementId: "game-051" },
  "game-058": { archiveReason: "Duplicate tap-and-catch target already covered by Tap Butterflies.", replacementId: "game-051" },
  "game-059": { archiveReason: "Duplicate tap-and-catch target already covered by Tap Bubbles.", replacementId: "game-052" },
  "game-061": { archiveReason: "Duplicate tap-and-catch target already covered by Tap Butterflies.", replacementId: "game-051" },
  "game-062": { archiveReason: "Duplicate tap-and-catch target already covered by Tap Butterflies.", replacementId: "game-051" },
  "game-063": { archiveReason: "Duplicate tap-and-catch target already covered by Tap Bubbles.", replacementId: "game-052" },
  "game-064": { archiveReason: "Duplicate tap-and-catch target already covered by Tap Butterflies.", replacementId: "game-051" },
  "game-065": { archiveReason: "Duplicate tap-and-catch target already covered by Tap Butterflies.", replacementId: "game-051" },
  "game-165": { archiveReason: "Duplicate fine-motor tapping target; Tap & Aim covers the same response.", replacementId: "game-166" },
  "game-169": { archiveReason: "Duplicate fine-motor tapping target; Tap & Aim covers the same response.", replacementId: "game-166" },
  "game-170": { archiveReason: "Duplicate fine-motor tapping target; Tap & Aim covers the same response.", replacementId: "game-166" },
  "game-174": { archiveReason: "Duplicate fine-motor aiming target; Tap & Aim covers the same response.", replacementId: "game-166" },
  "game-187": { archiveReason: "Duplicate counting set already covered by Count Stars.", replacementId: "game-118" },
  "game-188": { archiveReason: "Duplicate color-matching content already covered by Match Colors.", replacementId: "game-017" },
  "game-195": { archiveReason: "Duplicate bubble tapping content already covered by Tap Bubbles.", replacementId: "game-052" },
  
  "game-205": { archiveReason: "Duplicate sorting content already covered by Sort: Fruits vs Vegetables.", replacementId: "game-050" },
  "game-206": { archiveReason: "Duplicate shadow-matching content already covered by Match Shapes.", replacementId: "game-014" },
  "game-209": { archiveReason: "Duplicate counting response with a different picture set.", replacementId: "game-117" },
  "game-210": { archiveReason: "Duplicate counting response with a different picture set.", replacementId: "game-117" },
  "game-211": { archiveReason: "Duplicate counting response with a different picture set.", replacementId: "game-118" },
  "game-212": { archiveReason: "Duplicate counting response with a different picture set.", replacementId: "game-118" },
  "game-213": { archiveReason: "Duplicate counting response with a different picture set.", replacementId: "game-118" },
  "game-214": { archiveReason: "Duplicate counting response with a different picture set.", replacementId: "game-118" },
  "game-157": { archiveReason: "Superseded by the dedicated Grammar: Sentence Builder activity.", replacementId: "game-235" },
  "game-158": { archiveReason: "Duplicate pattern-continuation content already covered by Next: Color Trios.", replacementId: "game-196" },
  "game-068": { archiveReason: "Generic text-only social template does not teach the named skill; remove until authored visual scenarios are available." },
  "game-069": { archiveReason: "Generic text-only social template does not teach the named skill; remove until authored visual scenarios are available." },
  "game-070": { archiveReason: "Generic text-only social template does not teach the named skill; remove until authored visual scenarios are available." },
  "game-071": { archiveReason: "Generic text-only social template does not teach the named skill; remove until authored visual scenarios are available." },
  "game-072": { archiveReason: "Generic text-only social template does not teach the named skill; remove until authored visual scenarios are available." },
  "game-073": { archiveReason: "Generic text-only social template does not teach the named skill; remove until authored visual scenarios are available." },
  "game-074": { archiveReason: "Generic text-only social template does not teach the named skill; remove until authored visual scenarios are available." },
  "game-075": { archiveReason: "Generic text-only social template does not teach the named skill; remove until authored visual scenarios are available." },
  "game-076": { archiveReason: "Generic text-only social template does not teach the named skill; remove until authored visual scenarios are available." },
  "game-077": { archiveReason: "Generic text-only social template does not teach the named skill; remove until authored visual scenarios are available." },
  "game-078": { archiveReason: "Generic text-only social template does not teach the named skill; remove until authored visual scenarios are available." },
  "game-079": { archiveReason: "Generic text-only social template does not teach the named skill; remove until authored visual scenarios are available." },
  "game-080": { archiveReason: "Generic text-only social template does not teach the named skill; remove until authored visual scenarios are available." },
  "game-081": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-082": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-083": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-084": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-085": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-086": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-087": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-088": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-089": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-090": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-091": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-092": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-093": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-094": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-095": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-096": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-097": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-098": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-099": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-100": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-101": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-102": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-103": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-104": { archiveReason: "Block-building activity was reported as visually weak and without a clear learning purpose; remove pending redesign." },
  "game-139": { archiveReason: "Generic text-only emotion activity does not teach the named skill with meaningful visual examples; remove pending redesign." },
  "game-140": { archiveReason: "Generic text-only emotion activity does not teach the named skill with meaningful visual examples; remove pending redesign." },
  "game-141": { archiveReason: "Generic text-only emotion activity does not teach the named skill with meaningful visual examples; remove pending redesign." },
  "game-142": { archiveReason: "Generic text-only emotion activity does not teach the named skill with meaningful visual examples; remove pending redesign." },
  "game-143": { archiveReason: "Generic text-only emotion activity does not teach the named skill with meaningful visual examples; remove pending redesign." },
  "game-144": { archiveReason: "Generic text-only emotion activity does not teach the named skill with meaningful visual examples; remove pending redesign." },
  "game-145": { archiveReason: "Generic text-only emotion activity does not teach the named skill with meaningful visual examples; remove pending redesign." },
  "game-146": { archiveReason: "Generic text-only emotion activity does not teach the named skill with meaningful visual examples; remove pending redesign." },
  "game-147": { archiveReason: "Generic text-only emotion activity does not teach the named skill with meaningful visual examples; remove pending redesign." },
  "game-148": { archiveReason: "Generic text-only emotion activity does not teach the named skill with meaningful visual examples; remove pending redesign." },
  "game-149": { archiveReason: "Generic text-only emotion activity does not teach the named skill with meaningful visual examples; remove pending redesign." },
  "game-150": { archiveReason: "Generic text-only emotion activity does not teach the named skill with meaningful visual examples; remove pending redesign." },
  "game-151": { archiveReason: "Redundant language activity duplicates a stronger communication task; remove from the active catalog." },
  "game-152": { archiveReason: "Redundant language activity duplicates a stronger communication task; remove from the active catalog." },
  "game-153": { archiveReason: "Redundant language activity duplicates a stronger communication task; remove from the active catalog." },
  "game-154": { archiveReason: "Redundant language activity duplicates a stronger communication task; remove from the active catalog." },
  "game-159": { archiveReason: "Picture Naming currently falls back to a generic single-target recognition task, not picture naming." },
  "game-160": { archiveReason: "Category Names currently falls back to generic recognition content rather than authored category teaching." },
  "game-185": { archiveReason: "Duplicate waiting/turn-taking social activity with generic text-only scenarios." },
  "game-186": { archiveReason: "Duplicate sharing activity; the supported Sharing activity is retained as the canonical version.", replacementId: "game-067" },
  "game-191": { archiveReason: "Vehicle puzzle uses the same visually weak generic block-building interaction; remove pending redesign." },
  
  "game-228": { archiveReason: "Flexible-thinking activity was reported as having confusing prompts and mismatched answers; remove pending content redesign." },
  "game-229": { archiveReason: "Flexible-thinking activity was reported as having confusing prompts and mismatched answers; remove pending content redesign." },
  "game-230": { archiveReason: "Flexible-thinking activity was reported as having confusing prompts and mismatched answers; remove pending content redesign." },
  "game-231": { archiveReason: "Flexible-thinking activity was reported as having confusing prompts and mismatched answers; remove pending content redesign." },
  "game-232": { archiveReason: "Flexible-thinking activity was reported as having confusing prompts and mismatched answers; remove pending content redesign." },
  "game-238": { archiveReason: "Group instruction activity duplicates the stronger Following Directions activity." },
  "game-239": { archiveReason: "Action Words activity duplicates the stronger receptive-direction language activity and lacks distinct evidence of motor imitation." },
  "game-240": { archiveReason: "AAC symbol-selection activity duplicates existing functional request activities; remove pending a distinct visual symbol set." },
  "game-241": { archiveReason: "AAC scanning activity was not useful in the tester review; remove pending a dedicated, validated switch-scanning interaction." },
  "game-242": { archiveReason: "AAC commenting activity duplicates the retained open-ended Conversation Starter activity." },
};

export function archiveInfoFor(id: string): ArchiveInfo | Record<string, never> {
  const info = ARCHIVED_GAMES[id];
  return info ? { archived: true, ...info } : {};
}

export function isArchivedGame(id: string): boolean {
  return Boolean(ARCHIVED_GAMES[id]);
}

export function archivedGameIds(): string[] {
  return Object.keys(ARCHIVED_GAMES);
}

export function archivedGameRecord(): Readonly<Record<string, Omit<ArchiveInfo, "archived">>> {
  return ARCHIVED_GAMES;
}

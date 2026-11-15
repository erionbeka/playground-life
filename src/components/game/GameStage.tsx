import type { ReactNode } from "react";
import { useSensory } from "@/lib/sensory";

interface Props {
  label: string;
  children: ReactNode;
}

/**
 * Shared visual stage for every game engine.
 *
 * Keeps game-specific mechanics inside the engine while giving each activity
 * the same calm, spacious play surface. Sensory settings remain user-controlled.
 */
export default function GameStage({ label, children }: Props) {
  const { calmMode } = useSensory();

  return (
    <main
      aria-label={label}
      className={`game-stage ${calmMode ? "game-stage--calm" : ""}`}
      data-calm-mode={calmMode ? "true" : "false"}
    >
      <div className="game-stage__content">{children}</div>
    </main>
  );
}

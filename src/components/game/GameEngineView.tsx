import { ComponentType } from "react";
import { GameConfig, GameEngine } from "@/data/games";
import type { GameCompletionMetrics } from "./gameCompletion";
import { useLanguage } from "@/context/LanguageContext";
import MatchingEngine from "./engines/MatchingEngine";
import SequenceEngine from "./engines/SequenceEngine";
import SortingEngine from "./engines/SortingEngine";
import TappingEngine from "./engines/TappingEngine";
import ActionImitationActivity from "./engines/ActionImitationActivity";
import SocialEngine from "./engines/SocialEngine";
import RecognitionEngine from "./engines/RecognitionEngine";
import CountingEngine from "./engines/CountingEngine";
import MemoryEngine from "./engines/MemoryEngine";
import BuildingEngine from "./engines/BuildingEngine";
import MagicToysEngine from "./engines/MagicToysEngine";
import PatternNextEngine from "./engines/PatternNextEngine";
import OddOneOutEngine from "./engines/OddOneOutEngine";
import FaceBuilderEngine from "./engines/FaceBuilderEngine";
import WhatsMissingEngine from "./engines/WhatsMissingEngine";
import SituationFeelingsEngine from "./engines/SituationFeelingsEngine";
import SoundMemoryEngine from "./engines/SoundMemoryEngine";
import ListenEngine from "./engines/ListenEngine";
import IntraverbalEngine from "./engines/IntraverbalEngine";
import SentenceBuilderEngine from "./engines/SentenceBuilderEngine";
import CommentEngine from "./engines/CommentEngine";
import EchoicEngine from "./engines/EchoicEngine";
import ChoiceRequestEngine from "./engines/ChoiceRequestEngine";
import RegulationEngine from "./engines/RegulationEngine";
import FlexibleThinkingEngine from "./engines/FlexibleThinkingEngine";
import TracingEngine from "./engines/TracingEngine";
import SocialStoryEngine from "./engines/SocialStoryEngine";
import PlaygroundEngine from "./engines/PlaygroundEngine";

export interface GameEngineProps {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

export const ENGINE_COMPONENTS: Record<GameEngine, ComponentType<GameEngineProps>> = {
  sandbox: PlaygroundEngine,
  slide: PlaygroundEngine,
  bench: PlaygroundEngine,
  matching: MatchingEngine,
  sequence: SequenceEngine,
  sorting: SortingEngine,
  tapping: TappingEngine,
  "action-imitation": ActionImitationActivity,
  social: SocialEngine,
  building: BuildingEngine,
  recognition: RecognitionEngine,
  counting: CountingEngine,
  memory: MemoryEngine,
  "magic-toys": MagicToysEngine,
  "odd-one-out": OddOneOutEngine,
  "pattern-next": PatternNextEngine,
  "face-builder": FaceBuilderEngine,
  "whats-missing": WhatsMissingEngine,
  "situation-feelings": SituationFeelingsEngine,
  "sound-memory": SoundMemoryEngine,
  listen: ListenEngine,
  intraverbal: IntraverbalEngine,
  "sentence-builder": SentenceBuilderEngine,
  comment: CommentEngine,
  echoic: EchoicEngine,
  "choice-request": ChoiceRequestEngine,
  regulation: RegulationEngine,
  flexible: FlexibleThinkingEngine,
  tracing: TracingEngine,
  "social-story": SocialStoryEngine,
};

export function hasEngineComponent(engine: string): boolean {
  return Object.prototype.hasOwnProperty.call(ENGINE_COMPONENTS, engine);
}

function UnsupportedGameEngine({ game, engineKey, lang }: { game: GameConfig; engineKey: string; lang: "en" | "sq" }) {
  return (
    <section
      role="alert"
      data-testid="unsupported-game-engine"
      data-engine-key={engineKey}
      className="mx-auto max-w-xl rounded-2xl border border-border bg-muted/40 p-6 text-center"
    >
      <h2 className="mb-2 text-lg font-semibold text-foreground">
        {lang === "sq" ? "Kjo lojë nuk është ende e disponueshme" : "This game is temporarily unavailable"}
      </h2>
      <p className="text-sm text-muted-foreground">
        {lang === "sq"
          ? "Nuk mund ta hapim këtë aktivitet për momentin. Zgjidh një lojë tjetër ose kërko ndihmë nga terapisti."
          : "We can’t open this activity right now. Choose another game or ask your therapist for help."}
      </p>
      <p className="mt-3 text-xs text-muted-foreground">
        {lang === "sq" ? "Aktiviteti:" : "Activity:"} {game.name} · {lang === "sq" ? "Kodi:" : "Code:"} {engineKey}
      </p>
    </section>
  );
}

export default function GameEngineView(props: GameEngineProps) {
  const { lang } = useLanguage();
  const engineKey = String(props.game.engine);
  const Engine = ENGINE_COMPONENTS[engineKey as GameEngine];

  if (!Engine) {
    return <UnsupportedGameEngine game={props.game} engineKey={engineKey} lang={lang} />;
  }

  return <Engine {...props} />;
}

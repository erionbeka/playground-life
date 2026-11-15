import { Volume2, VolumeX, Waves, Wind, MessageCircle, MessageSquareOff, Settings2 } from "lucide-react";
import { updateSensory, useSensory } from "@/lib/sensory";
import { isVoiceEnabled, setVoiceEnabled, speak } from "@/lib/speech";
import { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import InputModeSettings from "@/components/input/InputModeSettings";

// eslint-disable-next-line react-refresh/only-export-components -- Intentional shared utility export; keep the existing module API stable.
export function useVoiceToggle() {
  const { lang } = useLanguage();
  const [voiceOn, setVoiceOn] = useState(() => isVoiceEnabled());
  const toggle = () => {
    setVoiceOn((current) => {
      const next = !current;
      setVoiceEnabled(next);
      if (next) speak(lang === "sq" ? "Zëri është aktiv." : "Voice is on.");
      return next;
    });
  };
  return { voiceOn, toggleVoice: toggle };
}

function Pill({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`touch-target grid h-9 w-9 place-items-center rounded-full transition ${
        active ? "bg-primary/12 text-primary ring-1 ring-primary/25" : "bg-muted text-muted-foreground"
      }`}
    >
      {children}
    </button>
  );
}

export default function SensoryControls({
  onBreathingBreak,
  onRegulationEvent,
}: {
  onBreathingBreak?: () => void;
  onRegulationEvent?: (type: "calm" | "voice" | "sound", enabled: boolean) => void;
}) {
  const { soundOn, calmMode } = useSensory();
  const { lang } = useLanguage();
  const { voiceOn, toggleVoice } = useVoiceToggle();
  const [showAccess, setShowAccess] = useState(false);

  const report = (type: "calm" | "voice" | "sound", enabled: boolean) => {
    onRegulationEvent?.(type, enabled);
  };

  return (
    <div className="relative flex items-center gap-1.5 rounded-full border border-border bg-card/90 px-2 py-1 shadow-sm">
      <Pill
        active={soundOn}
        label={soundOn ? (lang === "sq" ? "Çaktivizo efektet zanore" : "Turn sound effects off") : (lang === "sq" ? "Aktivizo efektet zanore" : "Turn sound effects on")}
        onClick={() => {
          updateSensory({ soundOn: !soundOn });
          report("sound", !soundOn);
        }}
      >
        {soundOn ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
      </Pill>

      <Pill active={voiceOn} label={voiceOn ? (lang === "sq" ? "Çaktivizo zërin e folur" : "Turn spoken voice off") : (lang === "sq" ? "Aktivizo zërin e folur" : "Turn spoken voice on")} onClick={() => { toggleVoice(); report("voice", !voiceOn); }}>
        {voiceOn ? <MessageCircle className="h-4 w-4" aria-hidden="true" /> : <MessageSquareOff className="h-4 w-4" aria-hidden="true" />}
      </Pill>

      <Pill
        active={calmMode}
        label={calmMode ? (lang === "sq" ? "Modaliteti i qetë është aktiv: më pak animacione, pa kohëmatës" : "Calm mode is on: fewer animations, no timers") : (lang === "sq" ? "Aktivizo modalitetin e qetë" : "Turn on calm mode")}
        onClick={() => {
          updateSensory({ calmMode: !calmMode });
          if (!calmMode) speak(lang === "sq" ? "Modaliteti i qetë është aktiv. Merr kohën që të duhet." : "Calm mode is on. Take your time.");
          report("calm", !calmMode);
        }}
      >
        <Waves className="h-4 w-4" aria-hidden="true" />
      </Pill>

      {onBreathingBreak ? (
        <Pill active={false} label={lang === "sq" ? "Bëj një pushim për frymëmarrje të qetë" : "Take a calming breath break"} onClick={onBreathingBreak}>
          <Wind className="h-4 w-4" aria-hidden="true" />
        </Pill>
      ) : null}

      <Pill active={showAccess} label={lang === "sq" ? "Cilësimet e mënyrës së përdorimit" : "Input access settings"} onClick={() => setShowAccess((current) => !current)}>
        <Settings2 className="h-4 w-4" aria-hidden="true" />
      </Pill>

      {showAccess ? (
        <div className="absolute right-0 top-full z-50 mt-2 w-80" data-input-ignore>
          <InputModeSettings />
        </div>
      ) : null}
    </div>
  );
}

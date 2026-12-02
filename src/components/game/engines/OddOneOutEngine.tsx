import { useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { speak } from "@/lib/speech";
import LearningLabel from "../LearningLabel";
import { GameCompletionMetrics, withTrace } from "../gameCompletion";
import { createSessionRecorder } from "@/lib/gameAnalytics";



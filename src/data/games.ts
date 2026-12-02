import { archiveInfoFor } from "./gameArchive.js";

export type GameCategory =
  | "playground"
  | "matching"
  | "sequences"
  | "sorting"
  | "tapping"
  | "social"
  | "building"
  | "colors-shapes"
  | "counting"
  | "memory"
  | "emotions"
  | "language"
  | "motor"
  | "motor-skills"
  | "daily-living";

export type GameEngine =
  | "sandbox"
  | "slide"
  | "bench"
  | "matching"
  | "sequence"
  | "sorting"
  | "tapping"
  | "social"
  | "building"
  | "recognition"
  | "counting"
  | "memory"
  | "magic-toys"
  | "odd-one-out"
  | "pattern-next"
  | "face-builder"
  | "whats-missing"
  | "situation-feelings"
  | "sound-memory"
  | "listen"
  | "intraverbal"
  | "sentence-builder"
  | "comment"
  | "echoic"
  | "choice-request"
  | "regulation"
  | "flexible"
  | "tracing"
  | "social-story"
  | "action-imitation";

export type Difficulty = "easy" | "medium" | "hard";

export type SupportLevel = "high" | "moderate" | "light";

export type ReadinessStage = "stabilize" | "build" | "generalize" | "stretch";

export const DEFAULT_CONTENT_VERSION = "v1.0.0";

export interface GameConfig {
  id: string;
  name: string;
  emoji: string;
  category: GameCategory;
  engine: GameEngine;
  description: string;
  skills: string[];
  difficulty: Difficulty;
  estimatedMinutes: number;
  supportsShared: boolean;
  supportsMultiplayer: boolean;
  ageRange?: { min: number; max: number };
  contentVersion?: string;
  learningGoal?: string;
  adultPrompt?: string;
  autismSupports?: string[];
  successCriteria?: string[];
  config: Record<string, unknown>;
  source?: "builtin" | "therapist";
  archived?: boolean;
  archiveReason?: string;
  replacementId?: string;
}

const categoryMeta: Record<GameCategory, { label: string; emoji: string; color: string }> = {
  playground: { label: "Playground", emoji: "🏖️", color: "sky" },
  matching: { label: "Matching", emoji: "🧩", color: "lavender" },
  sequences: { label: "Sequences", emoji: "🔢", color: "coral" },
  sorting: { label: "Sorting", emoji: "📦", color: "mint" },
  tapping: { label: "Tapping", emoji: "👆", color: "sunshine" },
  social: { label: "Social", emoji: "🤝", color: "coral" },
  building: { label: "Building", emoji: "🏗️", color: "sky" },
  "colors-shapes": { label: "Colors & Shapes", emoji: "🎨", color: "lavender" },
  counting: { label: "Counting", emoji: "🔢", color: "mint" },
  memory: { label: "Memory", emoji: "🧠", color: "sunshine" },
  emotions: { label: "Emotions", emoji: "😊", color: "coral" },
  language: { label: "Language", emoji: "💬", color: "sky" },
  motor: { label: "Motor Skills", emoji: "✋", color: "mint" },
  "motor-skills": { label: "Motor Skills", emoji: "✋", color: "mint" },
  "daily-living": { label: "Daily Living", emoji: "🏠", color: "lavender" },
};

export { categoryMeta };const categoryLearningTargets: Record<GameCategory, { goal: string; prompt: string; supports: string[]; success: string[] }> = {
  playground: {
    goal: "Practice shared play, imitation, turn-taking, and safe body movement through predictable play routines.",
    prompt: "Model the action first, use a short phrase, then wait quietly for the child to copy or choose.",
    supports: ["first-then routine", "co-regulation pause", "turn-taking language", "movement break"],
    success: ["Completes the play routine", "Accepts a turn or transition", "Uses a gesture, word, or action to participate"],
  },
  matching: {
    goal: "Build visual discrimination, object recognition, joint attention, and working memory.",
    prompt: "Name one card, point to its match, and give the child time to scan before helping.",
    supports: ["reduced visual field", "matching by sameness", "errorless prompting option", "clear finish point"],
    success: ["Finds matching pairs", "Scans choices before tapping", "Completes the board with decreasing prompts"],
  },
  sequences: {
    goal: "Explore and create personal arrangements of visual steps, objects, and ideas.",
    prompt: "Invite the child to choose and arrange any available steps. Accept revisions, partial arrangements, and stopping; do not impose one correct order.",
    supports: ["persistent visual choices", "child-controlled ordering", "move and remove controls", "clear finish and stop options"],
    success: ["Chooses one or more steps if they wish", "Revises an arrangement or leaves it as first created", "Chooses when to finish or stop"],
  },
  sorting: {
    goal: "Develop category learning, receptive language, flexible thinking, and comparison skills.",
    prompt: "Say the category names out loud and gesture to each side before the child chooses.",
    supports: ["two-choice sorting", "category labels", "consistent button positions", "low-language response"],
    success: ["Sorts items into categories", "Responds to category labels", "Maintains attention across multiple items"],
  },
  tapping: {
    goal: "Explore themed visual targets through optional, child-paced selections.",
    prompt: "Offer the targets without rushing. Accept any number of selections, a pause, or stopping.",
    supports: ["large persistent targets", "no response timer", "no decoys or penalties", "keyboard and switch-friendly buttons"],
    success: ["Explores one or more targets if they choose", "Uses the available pause or finish options", "Communicates a preference through any supported input"],
  },
  social: {
    goal: "Practice social understanding, turn-taking, help-seeking, flexible choices, and kind communication.",
    prompt: "Read the situation slowly, act out the choices, and accept pointing or gestures as answers.",
    supports: ["social story format", "safe choice practice", "emotion-neutral feedback", "adult co-play"],
    success: ["Chooses a prosocial response", "Practices a communication action", "Stays engaged through multiple scenarios"],
  },
  building: {
    goal: "Strengthen planning, imitation from model, spatial reasoning, and visual-motor coordination.",
    prompt: "Show the model, name the next piece, and let the child place one piece at a time.",
    supports: ["build-from-model", "one-step-at-a-time", "visible template", "concrete shape pieces"],
    success: ["Places pieces in order", "Uses the model to guide action", "Completes the structure"],
  },
  "colors-shapes": {
    goal: "Learn early concepts including colors, shapes, visual attention, and receptive vocabulary.",
    prompt: "Name the target, point once, then wait for the child to select.",
    supports: ["clear visual targets", "small choice set", "label repetition", "gesture-friendly response"],
    success: ["Identifies target items", "Responds to color/shape labels", "Completes the visual search"],
  },
  counting: {
    goal: "Build early numeracy, one-to-one correspondence, attention, and quantity recognition.",
    prompt: "Point and count together slowly, then ask the child to choose the number.",
    supports: ["visible count set", "small number range", "answer choices", "shared counting"],
    success: ["Counts items with support", "Chooses the matching number", "Completes a counting trial"],
  },
  memory: {
    goal: "Practice recall, visual attention, sequencing memory, and listening/looking skills.",
    prompt: "Preview the items, use a calm countdown, then ask which item appeared in the named position.",
    supports: ["brief memory set", "predictable delay", "small answer set", "support-level timing"],
    success: ["Watches the memory set", "Chooses a recalled item", "Maintains focus through the delay"],
  },
  emotions: {
    goal: "Develop emotion recognition, self-regulation language, and body-state awareness.",
    prompt: "Label the feeling gently and connect it to a simple regulation choice.",
    supports: ["emotion labeling", "calm feedback", "safe pretend scenarios", "co-regulation option"],
    success: ["Identifies or practices a feeling", "Chooses a regulation-friendly response", "Uses gesture, word, or selection"],
  },
  language: {
    goal: "Support receptive and expressive communication, vocabulary, sentence starts, and conversation practice.",
    prompt: "Offer a model phrase and accept pointing, single words, AAC, or short phrases.",
    supports: ["short language models", "choice-based response", "AAC-friendly prompts", "wait time"],
    success: ["Responds to a language prompt", "Practices a word, gesture, or sentence", "Completes multiple communication turns"],
  },
  motor: {
    goal: "Explore visual paths through optional drawing or accessible checkpoint selection.",
    prompt: "Show the path and let the child draw, select checkpoints, restart, or finish in their own time.",
    supports: ["large keyboard-accessible checkpoints", "freehand pointer exploration", "no response timer", "restart and stop at any time"],
    success: ["Explores any part of the path if they choose", "Uses drawing or checkpoint buttons", "Chooses whether to restart or finish"],
  },
  "motor-skills": {
    goal: "Explore visual paths through optional drawing or accessible checkpoint selection.",
    prompt: "Show the path and let the child draw, select checkpoints, restart, or finish in their own time.",
    supports: ["large keyboard-accessible checkpoints", "freehand pointer exploration", "no response timer", "restart and stop at any time"],
    success: ["Explores any part of the path if they choose", "Uses drawing or checkpoint buttons", "Chooses whether to restart or finish"],
  },
  "daily-living": {
    goal: "Practice independence routines, transition readiness, self-care sequencing, and functional communication.",
    prompt: "Use the same words as the real routine and connect the game steps to daily life.",
    supports: ["routine sequence", "first-next-last cues", "functional vocabulary", "caregiver co-practice"],
    success: ["Orders routine steps", "Recognizes daily-living vocabulary", "Practices a real-life transition"],
  },
};

function enhanceGameForAutisticLearners(game: GameConfig): GameConfig {
  const target = categoryLearningTargets[game.category];
  const configOverride = game.config || {};
  const learningGoal =
    typeof configOverride.learningGoal === "string" ? configOverride.learningGoal : target.goal;
  const adultPrompt =
    typeof configOverride.adultPrompt === "string" ? configOverride.adultPrompt : target.prompt;
  const autismSupports = Array.isArray(configOverride.autismSupports)
    ? (configOverride.autismSupports as string[])
    : target.supports;
  const successCriteria = Array.isArray(configOverride.successCriteria)
    ? (configOverride.successCriteria as string[])
    : target.success;
  return {
    ...game,
    contentVersion: game.contentVersion || DEFAULT_CONTENT_VERSION,
    learningGoal,
    adultPrompt,
    autismSupports,
    successCriteria,
    estimatedMinutes: Math.min(game.estimatedMinutes, game.difficulty === "easy" ? 4 : game.difficulty === "medium" ? 5 : 6),
    config: {
      ...game.config,
      learningGoal,
      adultPrompt,
      autismSupports,
      successCriteria,
    },
  };
}

function makeGames(): GameConfig[] {
  const games: GameConfig[] = [];
  let id = 1;
  const gid = () => `game-${String(id++).padStart(3, "0")}`;

  games.push(
    { id: gid(), name: "Sandy Shapes", emoji: "🏖️", category: "playground", engine: "sandbox", description: "Place colorful shapes in the sandbox", skills: ["creativity", "motor"], difficulty: "easy", estimatedMinutes: 5, supportsShared: true, supportsMultiplayer: true, config: { theme: "beach" } },
    { id: gid(), name: "Slide Fun", emoji: "🛝", category: "playground", engine: "slide", description: "Take turns going down the slide", skills: ["turn-taking", "patience"], difficulty: "easy", estimatedMinutes: 3, supportsShared: true, supportsMultiplayer: true, config: { speed: "slow" } },
    { id: gid(), name: "Bench Buddies", emoji: "🪑", category: "playground", engine: "bench", description: "Practice social choices at the park bench", skills: ["social", "choices"], difficulty: "easy", estimatedMinutes: 4, supportsShared: true, supportsMultiplayer: true, config: { scenarios: 5 } },
    { id: gid(), name: "Swing Together", emoji: "🎠", category: "playground", engine: "sandbox", description: "Coordinate swinging rhythms together", skills: ["coordination", "rhythm"], difficulty: "medium", estimatedMinutes: 4, supportsShared: true, supportsMultiplayer: true, config: { theme: "swings" } },
    { id: gid(), name: "See-Saw Balance", emoji: "⚖️", category: "playground", engine: "sandbox", description: "Balance the see-saw with a friend", skills: ["cooperation", "physics"], difficulty: "medium", estimatedMinutes: 5, supportsShared: true, supportsMultiplayer: true, config: { theme: "seesaw" } },
  );

  const matchThemes = ["Animals", "Food", "Vehicles", "Emotions", "Nature", "Clothes", "Tools", "Music", "Shapes", "Letters", "Numbers", "Colors", "Textures", "Seasons", "Body Parts"];
  matchThemes.forEach((theme, index) => {
    games.push({
      id: gid(),
      name: `Match ${theme}`,
      emoji: "🧩",
      category: "matching",
      engine: "matching",
      description: `Find matching pairs of ${theme.toLowerCase()}`,
      skills: ["memory", "attention"],
      difficulty: index < 5 ? "easy" : index < 10 ? "medium" : "hard",
      estimatedMinutes: 4,
      supportsShared: true,
      supportsMultiplayer: true,
      config: { theme: theme.toLowerCase(), pairs: index < 5 ? 4 : index < 10 ? 6 : 8 },
    });
  });

  const seqThemes = ["Colors", "Shapes", "Sounds", "Animals", "Numbers", "Patterns", "Dance Moves", "Musical Notes", "Emotions", "Actions", "Vehicles", "Foods", "Seasons", "Daily Routine", "Story Order"];
  seqThemes.forEach((theme, index) => {
    games.push({
      id: gid(),
      name: `${theme} Sequence`,
      emoji: "🔢",
      category: "sequences",
      engine: "sequence",
      description: `Explore and arrange the ${theme.toLowerCase()} symbols in an order you choose`,
      skills: ["choice-making", "visual exploration", "sequencing play"],
      difficulty: index < 5 ? "easy" : index < 10 ? "medium" : "hard",
      estimatedMinutes: 5,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: theme.toLowerCase(), length: index < 5 ? 3 : index < 10 ? 4 : 5 },
    });
  });

  const sortThemes = ["Farm vs City", "Hot vs Cold", "Big vs Small", "Living vs Non-living", "Day vs Night", "Healthy vs Unhealthy", "Land vs Water", "Loud vs Quiet", "Soft vs Hard", "Fast vs Slow", "Indoor vs Outdoor", "Happy vs Sad", "Sink vs Float", "Wild vs Domestic", "Fruits vs Vegetables"];
  sortThemes.forEach((theme, index) => {
    games.push({
      id: gid(),
      name: index === 0 ? "Make Your Own Playroom Collections" : `Sort: ${theme}`,
      emoji: "📦",
      category: "sorting",
      engine: "sorting",
      description: index === 0
        ? "Create your own playroom collections. Decide where each toy or tool belongs, and change your mind whenever you like."
        : `Sort items into ${theme} categories`,
      skills: ["categorization", "cognitive", "flexible play"],
      difficulty: index < 5 ? "easy" : index < 10 ? "medium" : "hard",
      estimatedMinutes: 5,
      supportsShared: true,
      supportsMultiplayer: true,
      config: index === 0
        ? {
            sortingMode: "open",
            itemsByCategory: {
              toys: ["🧸", "🪁", "🎲", "🪀"],
              tools: ["🔨", "🪛", "🪚", "🧰"],
            },
          }
        : { categories: theme.split(" vs "), items: 8 },
    });
  });

  const tapThemes = ["Butterflies", "Bubbles", "Stars", "Fish", "Balloons", "Fireflies", "Leaves", "Snowflakes", "Raindrops", "Birds", "Ladybugs", "Flowers", "Jellyfish", "Rockets", "Clouds"];
  tapThemes.forEach((theme, index) => {
    games.push({
      id: gid(),
      name: `Tap ${theme}`,
      emoji: "👆",
      category: "tapping",
      engine: "tapping",
      description: `Explore ${theme.toLowerCase()} by selecting visual targets at your own pace`,
      skills: ["visual exploration", "choice-making"],
      difficulty: index < 5 ? "easy" : index < 10 ? "medium" : "hard",
      estimatedMinutes: 3,
      supportsShared: false,
      supportsMultiplayer: true,
      config: { theme: theme.toLowerCase(), speed: index < 5 ? "slow" : index < 10 ? "medium" : "fast" },
    });
  });

  const socialThemes = ["Greetings", "Sharing", "Asking for Help", "Taking Turns", "Saying Please", "Saying Sorry", "Compliments", "Listening", "Eye Contact", "Personal Space", "Joining Play", "Expressing Feelings", "Waiting Patiently", "Reading Body Language", "Cooperative Problem Solving"];
  socialThemes.forEach((theme, index) => {
    games.push({
      id: gid(),
      name: theme,
      emoji: "🤝",
      category: "social",
      engine: "social",
      description: `Practice ${theme.toLowerCase()} in social scenarios`,
      skills: ["social", "communication"],
      difficulty: index < 5 ? "easy" : index < 10 ? "medium" : "hard",
      estimatedMinutes: 5,
      supportsShared: true,
      supportsMultiplayer: true,
      config: { scenarios: 4, theme: theme.toLowerCase() },
    });
  });

  const openBuildActivities: Record<string, { name: string; description: string; objective: string; pieceOptions: string[] }> = {
    Garden: {
      name: "Make a Garden",
      description: "Design a garden with plants, paths, water, and places for visitors.",
      objective: "Create a garden. Add plants, paths, water, or anything else you imagine.",
      pieceOptions: ["Y", "T", "o", "X", "~", "*", "[]"],
    },
    City: {
      name: "Design a City",
      description: "Create a city with buildings, roads, green spaces, and places to visit.",
      objective: "Make a city. Place buildings, roads, trees, and places people might visit.",
      pieceOptions: ["[]", "=", "||", "+", "->", "Y", "T", "X", "*"],
    },
    "Ocean Scene": {
      name: "Create an Ocean World",
      description: "Make an underwater world with sea life, coral, rocks, and open water.",
      objective: "Create an underwater world. Add sea life, coral, rocks, or anything you imagine.",
      pieceOptions: ["~", "><>", "o", "T", "X", "*", "^"],
    },
  };
  const buildThemes = ["House", "Garden", "Spaceship", "Castle", "Farm", "City", "Ocean Scene", "Forest", "Kitchen", "Classroom", "Hospital", "Fire Station"];
  buildThemes.forEach((theme, index) => {
    const openActivity = openBuildActivities[theme];
    games.push({
      id: gid(),
      name: openActivity?.name || `Build a ${theme}`,
      emoji: "🏗️",
      category: "building",
      engine: "building",
      description: openActivity?.description || `Place items to build a ${theme.toLowerCase()}`,
      skills: ["creativity", "planning"],
      difficulty: index < 4 ? "easy" : index < 8 ? "medium" : "hard",
      estimatedMinutes: 6,
      supportsShared: true,
      supportsMultiplayer: true,
      config: {
        scene: theme.toLowerCase(),
        pieces: 10,
        ...(openActivity ? {
          constructionMode: "open",
          objective: openActivity.objective,
          pieceOptions: openActivity.pieceOptions,
        } : {}),
      },
    });
  });

  const froebelBuilds = [
    {
      name: "Build a Triangle",
      description: "Choose the right pieces to build a triangle shape",
      difficulty: "easy" as Difficulty,
      estimatedMinutes: 4,
      objective: "Build a triangle with three matching edges",
      template: ["/\\", "[]", "/\\"],
      pieceOptions: ["/\\", "[]", "o", "="],
      skills: ["geometry", "spatial reasoning", "planning"],
    },
    {
      name: "Build a Square",
      description: "Place equal pieces to complete a square",
      difficulty: "easy" as Difficulty,
      estimatedMinutes: 4,
      objective: "Build a square using four equal sides",
      template: ["[]", "[]", "[]", "[]"],
      pieceOptions: ["[]", "/\\", "o", "||"],
      skills: ["geometry", "visual-motor", "planning"],
    },
    {
      name: "Build a Rectangle",
      description: "Notice the long and short sides while building a rectangle",
      difficulty: "medium" as Difficulty,
      estimatedMinutes: 5,
      objective: "Build a rectangle with matching opposite sides",
      template: ["[]", "=", "[]", "="],
      pieceOptions: ["[]", "=", "/\\", "o"],
      skills: ["geometry", "spatial reasoning", "sequencing"],
    },
    {
      name: "Build a Diamond",
      description: "Rotate and place angled pieces to build a diamond",
      difficulty: "medium" as Difficulty,
      estimatedMinutes: 5,
      objective: "Build a diamond from angled pieces",
      template: ["/\\", "<>", "\\/", "<>"],
      pieceOptions: ["/\\", "<>", "\\/", "[]"],
      skills: ["geometry", "planning", "visual discrimination"],
    },
    {
      name: "Pattern Block Flower",
      description: "Build a flower from repeated shape pieces",
      difficulty: "medium" as Difficulty,
      estimatedMinutes: 5,
      objective: "Repeat the same shape pattern around the center",
      template: ["o", "/\\", "/\\", "/\\", "/\\"],
      pieceOptions: ["o", "/\\", "[]", "="],
      skills: ["patterns", "spatial reasoning", "attention"],
    },
    {
      name: "Build a Block Bridge",
      description: "Use simple block pieces to build a bridge shape",
      difficulty: "hard" as Difficulty,
      estimatedMinutes: 6,
      objective: "Build a bridge with two supports and a top beam",
      template: ["||", "=", "||", "[]"],
      pieceOptions: ["||", "=", "[]", "/\\"],
      skills: ["planning", "spatial reasoning", "problem solving"],
    },
  ];

  froebelBuilds.forEach((game) => {
    games.push({
      id: gid(),
      name: game.name,
      emoji: "[]",
      category: "building",
      engine: "building",
      description: game.description,
      skills: game.skills,
      difficulty: game.difficulty,
      estimatedMinutes: game.estimatedMinutes,
      supportsShared: true,
      supportsMultiplayer: false,
      config: {
        objective: game.objective,
        template: game.template,
        pieceOptions: game.pieceOptions,
        source: "Froebel-inspired",
      },
    });
  });

  const physicalPlayBuilds = [
    {
      name: "Symmetry Board",
      objective: "Copy the left side so both sides match",
      modelLabel: "Mirror board",
      template: ["[]", "/\\", "/\\", "[]"],
      pieceOptions: ["[]", "/\\", "o", "="],
      difficulty: "easy" as Difficulty,
      skills: ["symmetry", "spatial reasoning", "attention"],
    },
    {
      name: "Copy the Pattern",
      objective: "Copy the repeating shape pattern from the model",
      modelLabel: "ABAB pattern",
      template: ["[]", "o", "[]", "o"],
      pieceOptions: ["[]", "o", "/\\", "="],
      difficulty: "easy" as Difficulty,
      skills: ["patterns", "sequencing", "visual-motor"],
    },
    {
      name: "Block Tower",
      objective: "Stack the tower from bottom to top",
      modelLabel: "Tall tower",
      template: ["[]", "[]", "[]", "/\\"],
      pieceOptions: ["[]", "/\\", "o", "||"],
      difficulty: "medium" as Difficulty,
      skills: ["planning", "motor", "spatial reasoning"],
    },
    {
      name: "Bridge From Model",
      objective: "Build the bridge to match the model",
      modelLabel: "Bridge with two supports",
      template: ["||", "=", "||", "[]"],
      pieceOptions: ["||", "=", "[]", "/\\"],
      difficulty: "medium" as Difficulty,
      skills: ["problem solving", "planning", "spatial reasoning"],
    },
    {
      name: "Stair Step Builder",
      objective: "Build the steps in the right order",
      modelLabel: "Three-step stair",
      template: ["[]", "[]", "=", "="],
      pieceOptions: ["[]", "=", "/\\", "o"],
      difficulty: "medium" as Difficulty,
      skills: ["sequencing", "spatial reasoning", "planning"],
    },
    {
      name: "Shape Mirror Bridge",
      objective: "Place matching pieces on both sides of the center",
      modelLabel: "Mirror bridge",
      template: ["/\\", "[]", "[]", "/\\"],
      pieceOptions: ["/\\", "[]", "o", "T"],
      difficulty: "hard" as Difficulty,
      skills: ["symmetry", "attention", "planning"],
    },
  ];

  physicalPlayBuilds.forEach((game) => {
    games.push({
      id: gid(),
      name: game.name,
      emoji: "[]",
      category: "building",
      engine: "building",
      description: game.objective,
      skills: game.skills,
      difficulty: game.difficulty,
      estimatedMinutes: 5,
      supportsShared: true,
      supportsMultiplayer: false,
      config: {
        objective: game.objective,
        modelLabel: game.modelLabel,
        template: game.template,
        pieceOptions: game.pieceOptions,
        source: "physical-play-inspired",
      },
    });
  });

  const colorShapeThemes = ["Red Things", "Blue Things", "Round Objects", "Square Objects", "Rainbow Sort", "Shape Shadows", "Color Mixing", "Pattern Fill", "Shape Puzzle", "Color Match", "Triangle Hunt", "Symmetry Mirror"];
  colorShapeThemes.forEach((theme, index) => {
    games.push({
      id: gid(),
      name: theme,
      emoji: "🎨",
      category: "colors-shapes",
      engine: "recognition",
      description: `Identify and select ${theme.toLowerCase()}`,
      skills: ["visual", "recognition"],
      difficulty: index < 4 ? "easy" : index < 8 ? "medium" : "hard",
      estimatedMinutes: 4,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: theme.toLowerCase(), items: 8 },
    });
  });

  const countThemes = ["Apples", "Stars", "Fish", "Blocks", "Fingers", "Coins", "Birds", "Flowers", "Cars", "Dots", "Butterflies", "Marbles"];
  countThemes.forEach((theme, index) => {
    games.push({
      id: gid(),
      name: `Count ${theme}`,
      emoji: "🔢",
      category: "counting",
      engine: "counting",
      description: `Count the ${theme.toLowerCase()} on screen`,
      skills: ["numeracy", "attention"],
      difficulty: index < 4 ? "easy" : index < 8 ? "medium" : "hard",
      estimatedMinutes: 4,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: theme.toLowerCase(), max: index < 4 ? 5 : index < 8 ? 10 : 20 },
    });
  });

  const memoryThemes = ["Faces", "Objects", "Words", "Music Symbols", "Positions", "Stories", "Sequences", "Colors", "Shapes", "Animals"];
  memoryThemes.forEach((theme, index) => {
    games.push({
      id: gid(),
      name: `Remember ${theme}`,
      emoji: "🧠",
      category: "memory",
      engine: "memory",
      description: `Explore ${theme.toLowerCase()} picture recall at your own pace; replay the board or stop whenever you like`,
      skills: ["visual recall", "choice-making"],
      difficulty: index < 3 ? "easy" : index < 7 ? "medium" : "hard",
      estimatedMinutes: 5,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: theme.toLowerCase(), items: index < 3 ? 4 : index < 7 ? 6 : 8, learningGoal: "Play a simple visual recall game with a child-controlled preview and optional replay.", adultPrompt: "Let the child choose when to hide or replay the pictures. Treat each selection as an in-game response only; do not interpret one short activity as a measure of memory ability or clinical progress.", autismSupports: ["predictable visual set", "child-controlled hide action", "replay the picture board at any time", "no pressure timer", "stop at any time"], successCriteria: ["Explores the picture set", "Chooses whether to hide or replay the set", "Makes a picture selection or stops when ready"] },
    });
  });

  const emotionThemes = ["Make a Face", "Sad Face", "Angry Face", "Scared Face", "Surprised Face", "Calm Breathing", "Feeling Thermometer", "Emotion Charades", "Mood Match", "Feeling Stories", "Emotion Detective", "Calm Down Corner"];
  emotionThemes.forEach((theme, index) => {
    const engine: GameEngine = index === 0 ? "face-builder" : index === 9 ? "situation-feelings" : "social";
    const isFaceCreation = engine === "face-builder";
    const isSituationExploration = engine === "situation-feelings";
    games.push({
      id: gid(),
      name: theme,
      emoji: isFaceCreation ? "🎨" : "😊",
      category: "emotions",
      engine,
      description: isFaceCreation
        ? "Create a face by choosing and changing visual mouth shapes; no emotion label is assigned."
        : isSituationExploration
          ? "Explore different ways someone might feel in everyday situations; no answer is scored."
          : `Explore ${theme.toLowerCase()} through flexible, supported story choices`,
      skills: isFaceCreation
        ? ["creative-choice", "visual-exploration"]
        : isSituationExploration
          ? ["perspective-exploration", "choice-making"]
          : ["emotional-awareness", "self-regulation"],
      difficulty: index < 4 ? "easy" : index < 8 ? "medium" : "hard",
      estimatedMinutes: 5,
      supportsShared: true,
      supportsMultiplayer: false,
      config: isFaceCreation
        ? {
            theme: "open-face-creation",
            learningGoal: "Explore visual composition by choosing and revising a face's mouth shape.",
            adultPrompt: "Offer the mouth shapes and accept any choice, including changing or leaving the face unfinished. Do not label the face with an emotion or infer the child's internal state.",
            autismSupports: ["unlimited choice time", "change or clear a choice", "no right or wrong face", "stop at any time"],
            successCriteria: ["Explores, changes, or declines a visual shape at the child's own pace"],
          }
        : isSituationExploration
          ? {
              theme: "open-situation-exploration",
              learningGoal: "Explore that different people may have different feelings in the same everyday situation.",
              adultPrompt: "Offer every response as a possibility. Accept something else, not sure, revisions, or stopping. Never identify a correct feeling or infer the child's actual emotional state.",
              autismSupports: ["multiple possible responses", "something else and not sure choices", "change a response", "no time limit", "stop at any time"],
              successCriteria: ["Explores any possible response, including something else or not sure"],
            }
          : { theme: theme.toLowerCase(), scenarios: 4 },
    });
  });

  const languageThemes: Array<{ name: string; engine: GameEngine; theme: string }> = [
    { name: "First Words", engine: "listen", theme: "first words" },
    { name: "Action Words", engine: "listen", theme: "action words" },
    { name: "Describing Words", engine: "comment", theme: "describing words" },
    { name: "Question Starters", engine: "intraverbal", theme: "question starters" },
    { name: "Story Starters", engine: "sentence-builder", theme: "story starters" },
    { name: "Rhyming Fun", engine: "intraverbal", theme: "rhyming fun" },
    { name: "Sentence Builder", engine: "sentence-builder", theme: "sentence builder" },
    { name: "What Comes Next", engine: "pattern-next", theme: "colors" },
    { name: "Picture Naming", engine: "recognition", theme: "picture naming" },
    { name: "Category Names", engine: "recognition", theme: "category names" },
    { name: "Following Directions", engine: "listen", theme: "following directions" },
    { name: "Conversation Starter", engine: "comment", theme: "conversation" },
  ];
  languageThemes.forEach((theme, index) => {
    games.push({
      id: gid(),
      name: theme.name,
      emoji: "💬",
      category: "language",
      engine: theme.engine,
      description: theme.engine === "intraverbal"
        ? "Explore question words and rhyming phrases through visible word choices and optional audio playback."
        : theme.engine === "listen"
          ? "Explore words and follow visual directions, with optional audio playback."
          : `Practice ${theme.name.toLowerCase()} skills`,
      skills: theme.engine === "intraverbal"
        ? ["phrase-completion", "word-awareness", "choice-making"]
        : theme.engine === "listen" ? ["direction-following", "word-recognition", "choice-making"] : ["language", "communication", "vocabulary"],
      difficulty: index < 4 ? "easy" : index < 8 ? "medium" : "hard",
      estimatedMinutes: 5,
      supportsShared: true,
      supportsMultiplayer: false,
      config: {
        theme: theme.theme,
        prompts: 6,
        ...(theme.theme === "story starters" ? { rounds: 6 } : {}),
        ...(theme.engine === "intraverbal" ? {
          learningGoal: "Explore how words can complete familiar phrases using visible choices.",
          adultPrompt: "Offer the phrase without requiring speech. Accept the child's chosen access method, allow extra time, and treat spoken responses as unverified unless a caregiver separately records an observation.",
          autismSupports: ["visible phrase and word choices", "optional audio replay", "no forced spoken response", "no correctness or mastery score", "child-paced transitions"],
          successCriteria: ["Explores phrase options", "Chooses whether to replay the phrase", "Completes or pauses the activity at their own pace"],
          responseMode: "visual-choice",
        } : {}),
        ...(theme.engine === "listen" ? {
          learningGoal: "Explore familiar words and follow directions with words and pictures visible.",
          adultPrompt: "Give time to look at the displayed direction and choices. Audio is optional; do not interpret a correct selection as proof of auditory comprehension.",
          autismSupports: ["visible written direction", "visible picture choices", "optional audio replay", "one-step directions at higher support", "no timed response requirement"],
          successCriteria: ["Explores the word or direction", "Selects a visible symbol for a step", "Requests audio replay or partner support when useful"],
          responseMode: "multimodal-visual-choice",
        } : {}),
      },
    });
  });

  const motorThemes: Array<{ name: string; engine: GameEngine; theme: string }> = [
    { name: "Trace Lines", engine: "tracing", theme: "trace lines" },
    { name: "Connect Dots", engine: "tracing", theme: "connect dots" },
    { name: "Tap & Pop", engine: "tapping", theme: "tap & pop" },
    { name: "Tap & Aim", engine: "tapping", theme: "target aim" },
    { name: "Swipe Patterns", engine: "tracing", theme: "swipe patterns" },
    { name: "Follow the Path", engine: "tracing", theme: "follow the path" },
    { name: "Catch the Ball", engine: "tapping", theme: "catch the ball" },
    { name: "Pop & Hold", engine: "tapping", theme: "pop & hold" },
    { name: "Slow Drag", engine: "tracing", theme: "slow drag" },
    { name: "Circle Draw", engine: "tracing", theme: "circle draw" },
    { name: "Zig-Zag Trace", engine: "tracing", theme: "zig-zag trace" },
    { name: "Target Aim", engine: "tapping", theme: "target aim" },
  ];
  motorThemes.forEach((theme, index) => {
    games.push({
      id: gid(),
      name: theme.name,
      emoji: "✋",
      category: "motor",
      engine: theme.engine,
      description: theme.engine === "tapping"
        ? `Explore ${theme.name.toLowerCase()} by selecting visual targets at your own pace`
        : `Explore the ${theme.name.toLowerCase()} path by drawing or selecting checkpoints at your own pace`,
      skills: ["visual exploration", "choice-making"],
      difficulty: index < 4 ? "easy" : index < 8 ? "medium" : "hard",
      estimatedMinutes: 4,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: theme.theme, targets: 8 },
    });
  });

  const dailyThemes = ["Morning Routine", "Getting Dressed", "Brushing Teeth", "Eating Meals", "Washing Hands", "Bedtime Steps", "Packing a Bag", "Setting the Table", "Tidying Up", "Going Shopping"];
  dailyThemes.forEach((theme, index) => {
    games.push({
      id: gid(),
      name: theme,
      emoji: "🏠",
      category: "daily-living",
      engine: "sequence",
      description: `Arrange picture steps for ${theme.toLowerCase()} in an order that makes sense to you`,
      skills: ["daily-living exploration", "choice-making", "visual sequencing"],
      difficulty: index < 3 ? "easy" : index < 7 ? "medium" : "hard",
      estimatedMinutes: 5,
      supportsShared: true,
      supportsMultiplayer: false,
      config: { theme: theme.toLowerCase(), steps: 4 },
    });
  });

  games.push(
    { id: gid(), name: "Waiting For Turn", emoji: "⏳", category: "social", engine: "social", description: "Practice staying calm and waiting for your turn in common social moments", skills: ["turn-taking", "patience", "self-regulation"], difficulty: "easy", estimatedMinutes: 4, supportsShared: true, supportsMultiplayer: true, config: { theme: "waiting for turn", source: "Otsimo-inspired" } },
    { id: gid(), name: "Sharing Toys", emoji: "🧸", category: "social", engine: "social", description: "Practice friendly sharing choices while playing together", skills: ["sharing", "cooperation", "communication"], difficulty: "easy", estimatedMinutes: 4, supportsShared: true, supportsMultiplayer: true, config: { theme: "sharing toys", source: "Otsimo-inspired" } },
    { id: gid(), name: "Count Along", emoji: "🔢", category: "counting", engine: "counting", description: "Count along with bright stars as they appear on screen", skills: ["counting", "attention", "numeracy"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "stars", max: 8, source: "Otsimo-inspired" } },
    { id: gid(), name: "Bright Color Match", emoji: "🎨", category: "matching", engine: "matching", description: "Find matching pairs of bright colors", skills: ["memory", "visual discrimination"], difficulty: "easy", estimatedMinutes: 4, supportsShared: true, supportsMultiplayer: true, config: { theme: "colors", pairs: 4, source: "Otsimo-inspired" } },
    { id: gid(), name: "Learn Animals", emoji: "🐾", category: "colors-shapes", engine: "recognition", description: "Tap the animal pictures and learn to recognize them", skills: ["recognition", "vocabulary", "attention"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "learn animals", source: "Otsimo-inspired" } },
    { id: gid(), name: "Face Picture Search", emoji: "😊", category: "emotions", engine: "recognition", description: "Find and select face pictures; the activity does not identify or assess anyone’s emotions", skills: ["visual-discrimination", "recognition"], difficulty: "easy", estimatedMinutes: 4, supportsShared: true, supportsMultiplayer: false, config: { theme: "learn emotions", source: "Otsimo-inspired" } },
    { id: gid(), name: "Vehicle Puzzle", emoji: "🚗", category: "building", engine: "building", description: "Place the vehicle pieces in order to complete the puzzle", skills: ["planning", "sequencing", "visual-motor"], difficulty: "easy", estimatedMinutes: 5, supportsShared: true, supportsMultiplayer: true, config: { scene: "vehicle puzzle", source: "Otsimo-inspired" } },
    { id: gid(), name: "Animal Memory Cards", emoji: "🧠", category: "memory", engine: "memory", description: "Explore animal picture recall; hide or replay the cards when ready", skills: ["visual recall", "choice-making"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "animals", items: 4, source: "Otsimo-inspired", adultPrompt: "Allow the child to hide or replay the animal cards at their own pace. A game selection is not a measure of memory ability.", learningGoal: "Explore a simple visual recall game with child-controlled preview.", autismSupports: ["visible picture set", "child-controlled hide action", "replay when wanted", "stop at any time"], successCriteria: ["Explores the animal cards", "Chooses when to hide or replay", "Makes a selection or stops"] } }
  );

  games.push(
    { id: gid(), name: "Forest Magic", emoji: "🌳", category: "playground", engine: "magic-toys", description: "Tap the forest treasures as they are named", skills: ["attention", "vocabulary", "cause-effect"], difficulty: "easy", estimatedMinutes: 4, supportsShared: true, supportsMultiplayer: true, config: { theme: "forest" } },
    { id: gid(), name: "Dinosaur Magic", emoji: "🦖", category: "playground", engine: "magic-toys", description: "Tap the dinosaur treasures as they are named", skills: ["attention", "vocabulary", "cause-effect"], difficulty: "easy", estimatedMinutes: 4, supportsShared: true, supportsMultiplayer: true, config: { theme: "dinosaurs" } },
    { id: gid(), name: "Magic Bubbles", emoji: "🫧", category: "tapping", engine: "tapping", description: "Explore bubble targets that stay visible until selected", skills: ["visual exploration", "choice-making"], difficulty: "easy", estimatedMinutes: 3, supportsShared: false, supportsMultiplayer: false, config: { theme: "bubbles", speed: "slow" } },
    { id: gid(), name: "Next: Color Trios", emoji: "🔴", category: "sequences", engine: "pattern-next", description: "Continue the repeating three-color pattern", skills: ["patterns", "sequencing"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "colorsTrio" } },
    { id: gid(), name: "Next: Animal Trios", emoji: "🐶", category: "sequences", engine: "pattern-next", description: "Continue the repeating three-animal pattern", skills: ["patterns", "sequencing"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "animalsTrio" } },
    { id: gid(), name: "Odd One Out: Expert Animals", emoji: "🦜", category: "language", engine: "odd-one-out", description: "Find the one that does not belong in each animal group", skills: ["reasoning", "language"], difficulty: "hard", estimatedMinutes: 5, supportsShared: false, supportsMultiplayer: false, config: { theme: "expertAnimals" } },
    { id: gid(), name: "Odd One Out: Expert Foods", emoji: "🍽️", category: "language", engine: "odd-one-out", description: "Find the one that does not belong in each food group", skills: ["reasoning", "language"], difficulty: "hard", estimatedMinutes: 5, supportsShared: false, supportsMultiplayer: false, config: { theme: "expertFood" } },
    { id: gid(), name: "Category Match: Farm & City", emoji: "🚜", category: "matching", engine: "matching", description: "Place each picture in the right category", skills: ["categorization", "vocabulary"], difficulty: "easy", estimatedMinutes: 4, supportsShared: true, supportsMultiplayer: true, config: { matchStyle: "category", categories: ["Farm", "City"], categoryItems: { Farm: ["Cow", "Pig", "Tractor"], City: ["Bus", "Train"] } } },
    { id: gid(), name: "Category Match: Animals & Food", emoji: "🐾", category: "matching", engine: "matching", description: "Place each picture in the right category", skills: ["categorization", "vocabulary"], difficulty: "easy", estimatedMinutes: 4, supportsShared: true, supportsMultiplayer: true, config: { matchStyle: "category", categories: ["Animals", "Food"], categoryItems: { Animals: ["Cat", "Dog", "Bird"], Food: ["Apple", "Bread", "Milk"] } } },
    { id: gid(), name: "Sort Wet vs Dry", emoji: "💧", category: "sorting", engine: "sorting", description: "Sort items into wet and dry groups", skills: ["categorization", "cognitive"], difficulty: "easy", estimatedMinutes: 4, supportsShared: true, supportsMultiplayer: true, config: { categories: ["Wet", "Dry"] } },
    { id: gid(), name: "Sort Toys vs Tools", emoji: "🧸", category: "sorting", engine: "sorting", description: "Sort toys and tools into their groups", skills: ["categorization", "cognitive"], difficulty: "easy", estimatedMinutes: 4, supportsShared: true, supportsMultiplayer: true, config: { categories: ["Toys", "Tools"] } },
    { id: gid(), name: "Sort Sky Land Water", emoji: "🌈", category: "sorting", engine: "sorting", description: "Sort things into sky, land, and water", skills: ["categorization", "cognitive"], difficulty: "medium", estimatedMinutes: 5, supportsShared: true, supportsMultiplayer: true, config: { categories: ["Sky", "Land", "Water"] } },
    { id: gid(), name: "Sort Fruits Veggies Sweets", emoji: "🍎", category: "sorting", engine: "sorting", description: "Sort foods into fruits, vegetables, and sweets", skills: ["categorization", "cognitive"], difficulty: "medium", estimatedMinutes: 5, supportsShared: true, supportsMultiplayer: true, config: { categories: ["Fruits", "Vegetables", "Sweets"] } },
    { id: gid(), name: "Froebel Shadow Forms", emoji: "🌓", category: "matching", engine: "matching", description: "Match each shape to its shadow", skills: ["visual-discrimination", "attention"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "shapes", variant: "shadow", pairs: 4 } },
    { id: gid(), name: "Count Penguins", emoji: "🐧", category: "counting", engine: "counting", description: "Count the penguins on screen", skills: ["numeracy", "attention"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "penguins", max: 6 } },
    { id: gid(), name: "Count Monkeys", emoji: "🐒", category: "counting", engine: "counting", description: "Count the monkeys on screen", skills: ["numeracy", "attention"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "monkeys", max: 8 } },
    { id: gid(), name: "Count Donuts", emoji: "🍩", category: "counting", engine: "counting", description: "Count the donuts on screen", skills: ["numeracy", "attention"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "donuts", max: 6 } },
    { id: gid(), name: "Count Cupcakes", emoji: "🧁", category: "counting", engine: "counting", description: "Count the cupcakes on screen", skills: ["numeracy", "attention"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "cupcakes", max: 8 } },
    { id: gid(), name: "Count Presents", emoji: "🎁", category: "counting", engine: "counting", description: "Count the presents on screen", skills: ["numeracy", "attention"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "presents", max: 8 } },
    { id: gid(), name: "Count Candles", emoji: "🕯️", category: "counting", engine: "counting", description: "Count the candles on screen", skills: ["numeracy", "attention"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "candles", max: 8 } },
    { id: gid(), name: "Count Bees", emoji: "🐝", category: "counting", engine: "counting", description: "Count the bees on screen", skills: ["numeracy", "attention"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "bees", max: 8 } },
    { id: gid(), name: "Count Starfish", emoji: "🌟", category: "counting", engine: "counting", description: "Count the starfish on screen", skills: ["numeracy", "attention"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "starfish", max: 8 } },
    { id: gid(), name: "Count Jellyfish", emoji: "🪼", category: "counting", engine: "counting", description: "Count the jellyfish on screen", skills: ["numeracy", "attention"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "jellyfish", max: 8 } },
  );

  const choiceRequestPacks: Array<[string, string]> = [
    ["Choose A Snack", "snack"],
    ["Ask For Help", "help"],
    ["Ask For More", "more"],
    ["All Done", "all done"],
    ["I Need A Break", "break"],
    ["Pick Your Favorite", "favorite"],
  ];
  choiceRequestPacks.forEach(([name, theme]) => {
    games.push({
      id: gid(),
      name,
      emoji: "🗣️",
      category: "language",
      engine: "choice-request",
      description: `Practice requesting ${theme} with words, pictures, or AAC`,
      skills: ["communication", "self-advocacy"],
      difficulty: "easy",
      estimatedMinutes: 4,
      supportsShared: true,
      supportsMultiplayer: false,
      config: { theme },
    });
  });

  const regulationPacks: Array<[string, string]> = [
    ["First Snack Then Play", "first-then"],
    ["Getting Ready First", "getting-ready"],
    ["Body Check-In", "body-check"],
    ["Choose A Calm Strategy", "calm-strategy"],
    ["Asking For A Break", "break"],
    ["Settling Down", "default"],
  ];
  regulationPacks.forEach(([name, theme]) => {
    games.push({
      id: gid(),
      name,
      emoji: "🌿",
      category: "emotions",
      engine: "regulation",
      description: `Practice ${theme} regulation steps`,
      skills: ["self-regulation", "emotional-awareness"],
      difficulty: "easy",
      estimatedMinutes: 4,
      supportsShared: true,
      supportsMultiplayer: false,
      config: { theme },
    });
  });

  const flexiblePacks: Array<[string, string]> = [
    ["Plan B Practice", "plan-b"],
    ["Change of Plans", "change"],
    ["A New Way To Do It", "new-way"],
    ["When Things Change", "when-change"],
    ["Try A Different Way", "different-way"],
  ];
  flexiblePacks.forEach(([name, theme]) => {
    games.push({
      id: gid(),
      name,
      emoji: "🔀",
      category: "social",
      engine: "flexible",
      description: `Practice flexible thinking for ${theme}`,
      skills: ["flexibility", "problem-solving"],
      difficulty: "easy",
      estimatedMinutes: 4,
      supportsShared: true,
      supportsMultiplayer: false,
      config: { theme },
    });
  });

  games.push(
    {
      id: gid(),
      name: "Intraverbals: Fill In",
      emoji: "💬",
      category: "language",
      engine: "intraverbal",
      description: "Complete a familiar phrase by choosing the missing word or picture",
      skills: ["intraverbals", "word retrieval", "communication"],
      difficulty: "easy",
      estimatedMinutes: 4,
      supportsShared: true,
      supportsMultiplayer: false,
      config: {
        theme: "intraverbals",
        rounds: 4,
        learningGoal: "Practice filling in a familiar phrase after hearing the first part.",
        adultPrompt: "Say the first part of the phrase, pause, and let the child choose or say the missing word.",
        autismSupports: ["spoken model", "picture choices", "wait time", "no time limit"],
        successCriteria: ["Chooses or says a word that completes the phrase", "Uses the picture choices to respond"],
        prompts: [
          { prompt: "Twinkle, twinkle, little ___", answer: "star", options: [{ label: "star", emoji: "⭐" }, { label: "car", emoji: "🚗" }, { label: "cup", emoji: "🥤" }] },
          { prompt: "The itsy bitsy ___ climbed up the water spout", answer: "spider", options: [{ label: "spider", emoji: "🕷️" }, { label: "dog", emoji: "🐶" }, { label: "ball", emoji: "⚽" }] },
          { prompt: "Old MacDonald had a ___", answer: "farm", options: [{ label: "farm", emoji: "🚜" }, { label: "school", emoji: "🏫" }, { label: "store", emoji: "🏪" }] },
          { prompt: "If you're happy and you know it, ___ your hands", answer: "clap", options: [{ label: "clap", emoji: "👏" }, { label: "wash", emoji: "🧼" }, { label: "hide", emoji: "🙈" }] },
          { prompt: "The wheels on the bus go round and ___", answer: "round", options: [{ label: "round", emoji: "🔁" }, { label: "fast", emoji: "⚡" }, { label: "quiet", emoji: "🤫" }] },
          { prompt: "Head, shoulders, knees, and ___", answer: "toes", options: [{ label: "toes", emoji: "🦶" }, { label: "hands", emoji: "👐" }, { label: "ears", emoji: "👂" }] },
        ],
      },
    },
    {
      id: gid(),
      name: "Echoics: Sound Explorer",
      emoji: "🗣️",
      category: "language",
      engine: "echoic",
      description: "Explore speech sounds and simple words at your own pace, with optional listening, trying, and caregiver support",
      skills: ["speech-sound exploration", "listening", "communication"],
      difficulty: "easy",
      estimatedMinutes: 3,
      supportsShared: true,
      supportsMultiplayer: false,
      config: {
        theme: "echoics",
        learningGoal: "Offer a self-paced opportunity to explore speech sounds and simple words.",
        adultPrompt: "Offer one sound model at a time. Follow the child’s choice to listen, try, ask for another model, take a break, or finish. Do not require or correct a vocal response.",
        autismSupports: ["one model at a time", "spoken and picture cues", "self-paced", "no microphone required", "listening-only participation is valid"],
        successCriteria: ["Chooses a sound to explore", "Can choose listening, trying, or caregiver support", "Can pause or finish at any time"],
        models: [
          { label: "ah", say: "ah", emoji: "👄" },
          { label: "mama", say: "mama", emoji: "👩" },
          { label: "ba", say: "ba", emoji: "🫧" },
          { label: "ball", say: "ball", emoji: "⚽" },
          { label: "up", say: "up", emoji: "⬆️" },
          { label: "more", say: "more", emoji: "➕" },
        ],
      },
    },
    {
      id: gid(),
      name: "Grammar: Sentence Builder",
      emoji: "🧱",
      category: "language",
      engine: "sentence-builder",
      description: "Build a short sentence with core words and a picture symbol",
      skills: ["syntax", "sentence building", "AAC"],
      difficulty: "easy",
      estimatedMinutes: 4,
      supportsShared: true,
      supportsMultiplayer: false,
      config: {
        theme: "grammar",
        rounds: 3,
        learningGoal: "Build a short spoken sentence using a sentence strip and symbol choices.",
        adultPrompt: "Read the sentence strip together, choose one symbol, then say the whole sentence.",
        autismSupports: ["core word strip", "symbol choices", "spoken model", "wait time"],
        successCriteria: ["Chooses a symbol to complete the sentence", "Hears or says the full sentence"],
        frames: [
          { lead: "I want", trail: "please", answer: "an apple", options: [{ label: "an apple", emoji: "🍎" }, { label: "a ball", emoji: "⚽" }, { label: "some juice", emoji: "🧃" }, { label: "a book", emoji: "📘" }] },
          { lead: "More", trail: "please", answer: "juice", options: [{ label: "juice", emoji: "🧃" }, { label: "time", emoji: "⏰" }, { label: "music", emoji: "🎵" }, { label: "play", emoji: "🧸" }] },
          { lead: "I want", trail: "", answer: "the ball", options: [{ label: "the ball", emoji: "⚽" }, { label: "the apple", emoji: "🍎" }, { label: "the juice", emoji: "🧃" }, { label: "the book", emoji: "📘" }] },
          { lead: "I see", trail: "", answer: "a dog", options: [{ label: "a dog", emoji: "🐶" }, { label: "a cat", emoji: "🐱" }, { label: "a fish", emoji: "🐟" }, { label: "a bird", emoji: "🐦" }] },
        ],
      },
    },
    {
      id: gid(),
      name: "Reading: Letter Match",
      emoji: "🔤",
      category: "matching",
      engine: "matching",
      description: "Match uppercase and lowercase letters",
      skills: ["letter recognition", "reading", "visual discrimination"],
      difficulty: "easy",
      estimatedMinutes: 4,
      supportsShared: false,
      supportsMultiplayer: false,
      config: {
        theme: "letters",
        cardsVisible: 8,
        pairGroups: [["A", "a"], ["B", "b"], ["C", "c"], ["D", "d"]],
        learningGoal: "Match each uppercase letter to its lowercase partner.",
        adultPrompt: "Name each letter as the child turns it over: 'big A, little a'.",
        successCriteria: ["Matches uppercase and lowercase letters", "Names or points to letters with support"],
      },
    },
    {
      id: gid(),
      name: "Writing: Trace Letters",
      emoji: "✍️",
      category: "motor",
      engine: "tracing",
      description: "Trace a letter shape with a finger or pointer",
      skills: ["letter formation", "fine motor", "writing"],
      difficulty: "easy",
      estimatedMinutes: 4,
      supportsShared: false,
      supportsMultiplayer: false,
      config: {
        theme: "letter c",
        learningGoal: "Trace the letter shape from start to finish.",
        adultPrompt: "Model the stroke in the air first, then guide the child's hand only if needed.",
        successCriteria: ["Follows the letter path", "Completes the stroke with decreasing help"],
      },
    },
    {
      id: gid(),
      name: "Group Instruction: Follow Along",
      emoji: "👂",
      category: "language",
      engine: "listen",
      description: "Listen to a one- or two-step direction and choose the matching symbols",
      skills: ["receptive language", "group instruction", "listening"],
      difficulty: "easy",
      estimatedMinutes: 4,
      supportsShared: true,
      supportsMultiplayer: false,
      config: {
        theme: "group-instruction",
        rounds: 3,
        learningGoal: "Follow a spoken direction by selecting the named symbols in order.",
        adultPrompt: "Give the direction once, wait, and repeat it only if the child needs a second model.",
        autismSupports: ["one direction at a time", "visual choices", "repeat button", "wait time"],
        successCriteria: ["Follows a one-step direction", "Follows a two-step direction with support"],
        directions: [
          { say: "Touch the ball", steps: ["ball"], options: [{ label: "ball", emoji: "⚽" }, { label: "cup", emoji: "🥤" }, { label: "shoe", emoji: "👟" }] },
          { say: "Touch the cup, then the shoe", steps: ["cup", "shoe"], options: [{ label: "cup", emoji: "🥤" }, { label: "shoe", emoji: "👟" }, { label: "ball", emoji: "⚽" }] },
          { say: "Touch the book, then the apple", steps: ["book", "apple"], options: [{ label: "book", emoji: "📘" }, { label: "apple", emoji: "🍎" }, { label: "cup", emoji: "🥤" }] },
          { say: "Touch the dog, then the cat", steps: ["dog", "cat"], options: [{ label: "dog", emoji: "🐶" }, { label: "cat", emoji: "🐱" }, { label: "fish", emoji: "🐟" }] },
        ],
      },
    },
    {
      id: gid(),
      name: "Action Words: Move & Copy",
      emoji: "🤸",
      category: "motor",
      engine: "action-imitation",
      description: "Choose a simple movement, watch a model, and decide how to join in",
      skills: ["action words", "modeled movement play", "shared participation"],
      difficulty: "easy",
      estimatedMinutes: 4,
      supportsShared: true,
      supportsMultiplayer: false,
      config: {
        actions: ["wave", "clap", "reach", "tap-knees", "shoulders", "open-close"],
        learningGoal: "Offer a child-chosen movement to explore after a visual and caregiver model.",
        adultPrompt: "Choose one movement the child accepts. Model it once, offer the seated alternative, then wait. Accept watching, a gesture, a partial attempt, refusal, or a break. Never guide the child's body or insist on copying.",
        autismSupports: ["one action at a time", "caregiver model", "seated alternatives", "child choice and opt-out", "no time limit"],
        successCriteria: ["Chooses an action to explore or watch", "Can request another model, help, a different action, or finish"],
      },
    },
    {
      id: gid(),
      name: "AAC: Symbol Selection",
      emoji: "🟦",
      category: "language",
      engine: "choice-request",
      description: "Choose a symbol to ask for something in a four-symbol field",
      skills: ["AAC", "symbol selection", "requesting"],
      difficulty: "easy",
      estimatedMinutes: 4,
      supportsShared: true,
      supportsMultiplayer: false,
      config: {
        theme: "symbol-selection",
        rounds: 3,
        optionLimit: 4,
        learningGoal: "Practice finding and selecting a communication symbol in a small field.",
        adultPrompt: "Model the symbol with your finger, then wait. Accept any symbol the child chooses and say what it means.",
        autismSupports: ["stable symbol positions", "four-symbol field", "spoken model", "no time limit"],
        successCriteria: ["Selects a symbol from the field", "Uses the same symbol to request across rounds"],
        scenarios: [
          {
            situation: "You want a turn with the tablet.",
            request: "ask for a turn",
            emoji: "📱",
            options: [
              { label: "my turn", emoji: "🙋", strategy: "card", modality: "visual" },
              { label: "help", emoji: "🆘", strategy: "card", modality: "visual" },
              { label: "stop", emoji: "✋", strategy: "card", modality: "visual" },
              { label: "break", emoji: "⏸️", strategy: "card", modality: "visual" },
            ],
          },
          {
            situation: "You want a drink.",
            request: "ask for a drink",
            emoji: "🧃",
            options: [
              { label: "juice", emoji: "🧃", strategy: "card", modality: "visual" },
              { label: "apple", emoji: "🍎", strategy: "card", modality: "visual" },
              { label: "ball", emoji: "⚽", strategy: "card", modality: "visual" },
              { label: "book", emoji: "📘", strategy: "card", modality: "visual" },
            ],
          },
          {
            situation: "The jar is stuck and you want it open.",
            request: "ask for help",
            emoji: "🫙",
            options: [
              { label: "help", emoji: "🆘", strategy: "card", modality: "visual" },
              { label: "more", emoji: "➕", strategy: "card", modality: "visual" },
              { label: "all done", emoji: "✅", strategy: "card", modality: "visual" },
              { label: "my turn", emoji: "🙋", strategy: "card", modality: "visual" },
            ],
          },
        ],
      },
    },
    {
      id: gid(),
      name: "AAC: Scanning Choice",
      emoji: "🔲",
      category: "language",
      engine: "choice-request",
      description: "Use switch scanning to choose a two-symbol request",
      skills: ["AAC", "switch access", "requesting"],
      difficulty: "easy",
      estimatedMinutes: 4,
      supportsShared: true,
      supportsMultiplayer: false,
      config: {
        theme: "scanning",
        rounds: 2,
        optionLimit: 2,
        forceAccess: "switch",
        learningGoal: "Practice choosing a request symbol with switch scanning.",
        adultPrompt: "Let the scan move, then press the switch when the wanted symbol is highlighted. Give the child time.",
        autismSupports: ["two-symbol field", "slow scanning", "pause button", "spoken model"],
        successCriteria: ["Waits for the scan", "Activates the switch to choose a symbol"],
        scenarios: [
          {
            situation: "You want more bubbles.",
            request: "ask for more bubbles",
            emoji: "🫧",
            options: [
              { label: "more", emoji: "➕", strategy: "card", modality: "visual" },
              { label: "all done", emoji: "✅", strategy: "card", modality: "visual" },
            ],
          },
          {
            situation: "You want a break from the noise.",
            request: "ask for a break",
            emoji: "🤫",
            options: [
              { label: "break", emoji: "⏸️", strategy: "card", modality: "visual" },
              { label: "more", emoji: "➕", strategy: "card", modality: "visual" },
            ],
          },
        ],
      },
    },
    {
      id: gid(),
      name: "AAC: Commenting",
      emoji: "💭",
      category: "language",
      engine: "comment",
      description: "Look at a picture and choose a comment symbol",
      skills: ["AAC", "commenting", "social communication"],
      difficulty: "easy",
      estimatedMinutes: 4,
      supportsShared: true,
      supportsMultiplayer: false,
      config: {
        theme: "commenting",
        rounds: 4,
        learningGoal: "Practice sharing a comment about a picture, not just requesting.",
        adultPrompt: "Look at the picture together, choose a comment, and expand it: 'Pizza! Yummy pizza.' Any comment is okay.",
        autismSupports: ["one picture at a time", "comment symbol choices", "spoken expansion", "no wrong answers"],
        successCriteria: ["Chooses a comment symbol", "Hears or repeats the expanded comment"],
        scenes: [
          { scene: "🍕", label: "Pizza", comments: [{ label: "yummy", emoji: "😋" }, { label: "I like it", emoji: "❤️" }, { label: "wow", emoji: "😮" }, { label: "no thank you", emoji: "🙅" }] },
          { scene: "🐶", label: "Puppy", comments: [{ label: "cute", emoji: "🥰" }, { label: "I like it", emoji: "❤️" }, { label: "wow", emoji: "😮" }, { label: "look", emoji: "👀" }] },
          { scene: "🌧️", label: "Rain", comments: [{ label: "wet", emoji: "💧" }, { label: "I don't like it", emoji: "🙅" }, { label: "look", emoji: "👀" }, { label: "wow", emoji: "😮" }] },
          { scene: "🎈", label: "Balloon", comments: [{ label: "pretty", emoji: "✨" }, { label: "I like it", emoji: "❤️" }, { label: "up", emoji: "⬆️" }, { label: "wow", emoji: "😮" }] },
        ],
      },
    }
  );

  games.push({ id: gid(), name: "Rainbow Bell Echo", emoji: "🔔", category: "memory", engine: "sound-memory", description: "Listen to a short bell pattern, replay it when you like, then play it back", skills: ["sound pattern play", "sequencing"], difficulty: "easy", estimatedMinutes: 4, supportsShared: false, supportsMultiplayer: false, config: { theme: "rainbow", startLevel: "easy", learningGoal: "Explore and replay short digital tone patterns.", adultPrompt: "Keep volume comfortable and let the child request replay or stop. The activity records interaction with synthetic tones, not hearing, auditory processing, or memory ability.", autismSupports: ["short predictable tone patterns", "optional replay", "large high-contrast bell controls", "no punitive feedback", "stop at any time"], successCriteria: ["Listens to or replays a tone pattern", "Explores the bell controls", "Completes or stops at their own pace"] } });

  return games;
}

export const allGames = makeGames()
  .map(enhanceGameForAutisticLearners)
  .map((game) => ({ ...game, ...archiveInfoFor(game.id) }));

export function getGamesByCategory(category: GameCategory): GameConfig[] {
  return allGames.filter((game) => game.category === category && !game.archived);
}

export function getGameById(id: string): GameConfig | undefined {
  return allGames.find((game) => game.id === id);
}

export const activeGames = allGames.filter((game) => !game.archived);

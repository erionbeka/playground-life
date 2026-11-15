import type { GameConfig } from "@/data/games";
import type { AppLanguage } from "@/context/LanguageContext";

const THEMES: Record<string, string> = {
  Animals: "Kafshët", Food: "Ushqimet", Vehicles: "Mjetet", Emotions: "Emocionet", Nature: "Natyra", Clothes: "Rrobat", Tools: "Mjetet e punës", Music: "Muzika", Shapes: "Format", Letters: "Shkronjat", Numbers: "Numrat", Colors: "Ngjyrat", Textures: "Teksturat", Seasons: "Stinët", "Body Parts": "Pjesët e trupit",
  Sounds: "Tingujt", Patterns: "Modelet", "Dance Moves": "Lëvizjet e vallëzimit", "Musical Notes": "Notat muzikore", Actions: "Veprimet", "Daily Routine": "Rutina e përditshme", "Story Order": "Renditja e tregimit",
  "Farm vs City": "Fshati dhe qyteti", "Hot vs Cold": "E nxehtë dhe e ftohtë", "Big vs Small": "E madhe dhe e vogël", "Living vs Non-living": "E gjallë dhe jo e gjallë", "Day vs Night": "Dita dhe nata", "Healthy vs Unhealthy": "E shëndetshme dhe jo e shëndetshme", "Land vs Water": "Toka dhe uji", "Loud vs Quiet": "E zhurmshme dhe e qetë", "Soft vs Hard": "E butë dhe e fortë", "Fast vs Slow": "Shpejt dhe ngadalë", "Indoor vs Outdoor": "Brenda dhe jashtë", "Happy vs Sad": "I/e lumtur dhe i/e mërzitur", "Sink vs Float": "Fundoset dhe noton", "Wild vs Domestic": "E egër dhe shtëpiake", "Fruits vs Vegetables": "Frutat dhe perimet",
  Butterflies: "Fluturat", Bubbles: "Flluskat", Stars: "Yjet", Fish: "Peshqit", Balloons: "Balonat", Fireflies: "Xixëllonjat", Leaves: "Gjethet", Snowflakes: "Flokët e borës", Raindrops: "Pikat e shiut", Birds: "Zogjtë", Ladybugs: "Mollëkuqet", Flowers: "Lulet", Jellyfish: "Meduzat", Rockets: "Raketat", Clouds: "Retë",
  Greetings: "Përshëndetjet", Sharing: "Ndarja me të tjerët", "Asking for Help": "Kërkimi i ndihmës", "Taking Turns": "Radha e secilit", "Saying Please": "Të luturit", "Saying Sorry": "Kërkimi i faljes", Compliments: "Komplimentet", Listening: "Dëgjimi", "Eye Contact": "Kontakti me sy", "Personal Space": "Hapësira personale", "Joining Play": "Bashkimi në lojë", "Expressing Feelings": "Shprehja e ndjenjave", "Waiting Patiently": "Pritja me durim", "Reading Body Language": "Kuptimi i gjuhës së trupit", "Cooperative Problem Solving": "Zgjidhja e problemeve së bashku",
  House: "Shtëpi", Garden: "Kopsht", Spaceship: "Anije kozmike", Castle: "Kështjellë", Farm: "Fermë", City: "Qytet", "Ocean Scene": "Pamje e oqeanit", Forest: "Pyll", Kitchen: "Kuzhinë", Classroom: "Klasë", Hospital: "Spital", "Fire Station": "Stacion zjarrfikësish",
  Apples: "Mollët", Blocks: "Kubet", Fingers: "Gishtat", Coins: "Monedhat", Cars: "Makinat", Dots: "Pikat", Marbles: "Rruazat", Faces: "Fytyrat", Objects: "Objektet", Words: "Fjalët", Positions: "Pozicionet", Stories: "Tregimet",
};

const EXACT: Record<string, string> = {
  "Sandy Shapes": "Format në rërë", "Slide Fun": "Rrëshqitje argëtuese", "Bench Buddies": "Miqtë në bankë", "Swing Together": "Lëkundemi së bashku", "See-Saw Balance": "Balancimi i luhatëses",
  "Build a Triangle": "Ndërto një trekëndësh", "Build a Square": "Ndërto një katror", "Build a Rectangle": "Ndërto një drejtkëndësh", "Build a Diamond": "Ndërto një romb", "Pattern Block Flower": "Lule me forma të përsëritura", "Build a Block Bridge": "Ndërto një urë me kuba",
  "Symmetry Board": "Pllaka e simetrisë", "Copy the Pattern": "Kopjo modelin", "Block Tower": "Kulla me kuba", "Bridge From Model": "Ndërto urën sipas modelit", "Stair Step Builder": "Ndërto shkallët", "Shape Mirror Bridge": "Ura simetrike",
  "Red Things": "Gjërat e kuqe", "Blue Things": "Gjërat e kaltra", "Round Objects": "Objektet e rrumbullakëta", "Square Objects": "Objektet katrore", "Rainbow Sort": "Renditja e ylberit", "Shape Shadows": "Hijet e formave", "Color Mixing": "Përzierja e ngjyrave", "Pattern Fill": "Plotëso modelin", "Shape Puzzle": "Puzzle me forma", "Color Match": "Përputh ngjyrat", "Triangle Hunt": "Gjej trekëndëshat", "Symmetry Mirror": "Pasqyra e simetrisë",
};

const CATEGORY_COPY: Partial<Record<GameConfig["category"], { goal: string; prompt: string; supports: string[]; success: string[] }>> = {
  playground: { goal: "Ushtro lojën e përbashkët, imitimin, pritjen e radhës dhe lëvizjen e sigurt përmes rutinave të parashikueshme të lojës.", prompt: "Tregoje veprimin fillimisht, përdor një fjali të shkurtër dhe prit qetë që fëmija ta imitojë ose të zgjedhë.", supports: ["rutinë fillimisht-pastaj", "pauzë për rregullim të përbashkët", "gjuhë për ndërrimin e radhës", "pushim me lëvizje"], success: ["E përfundon rutinën e lojës", "E pranon radhën ose kalimin në aktivitetin tjetër", "Merr pjesë me gjest, fjalë ose veprim"] },
  matching: { goal: "Zhvillo dallimin pamor, njohjen e objekteve, vëmendjen e përbashkët dhe kujtesën e punës.", prompt: "Emërto një kartë, trego çiftin që përputhet dhe jepi fëmijës kohë të shikojë para se ta ndihmosh.", supports: ["më pak alternativa pamore", "përputhje sipas ngjashmërisë", "mundësi për ndihmë pa gabime", "pikë e qartë për përfundim"], success: ["Gjen çiftet që përputhen", "I shqyrton alternativat para se të prekë", "E përfundon tabelën me gjithnjë e më pak ndihmë"] },
  sequences: { goal: "Mëso renditjen, imitimin, rutinat e përditshme dhe aftësitë e hershme të funksioneve ekzekutive.", prompt: "Thuaj “shiko fillimisht, pastaj radha jote” dhe preke secilin hap ngadalë derisa fëmija shikon.", supports: ["strukturë shiko-përsërit", "renditje e parashikueshme", "shenja pamore për hapa", "rifillim pas gabimeve"], success: ["E përsërit renditjen", "Ndan hapat në fillim, pastaj dhe në fund", "Rikthehet pas gabimeve me mbështetje"] },
  sorting: { goal: "Zhvillo të mësuarit e kategorive, gjuhën receptive, fleksibilitetin në të menduar dhe krahasimin.", prompt: "Thuaji emrat e kategorive me zë dhe trego secilën anë para se fëmija të zgjedhë.", supports: ["renditje mes dy alternativave", "etiketa për kategori", "pozicione të qëndrueshme të butonave", "përgjigje me pak fjalë"], success: ["I rendit sendet në kategori", "Reagon ndaj emrave të kategorive", "E ruan vëmendjen gjatë disa sendeve"] },
  social: { goal: "Ushtro kuptimin shoqëror, ndërrimin e radhës, kërkimin e ndihmës, zgjedhjet fleksibile dhe komunikimin e sjellshëm.", prompt: "Modeloje një mënyrë të shkurtër dhe të sjellshme komunikimi dhe prano fjalë, gjeste ose simbole AAC.", supports: ["modelim i shkurtër i gjuhës", "zgjedhje të qarta", "kohë për përgjigje", "praktikë me të rriturin"], success: ["Provon një mënyrë komunikimi", "E pret ose e ndan radhën", "Kërkon ndihmë ose shpreh një zgjedhje"] },
  emotions: { goal: "Zhvillo njohjen e emocioneve, gjuhën për vetërregullim dhe vetëdijen për gjendjen e trupit.", prompt: "Emërtoje ndjenjën me qetësi dhe lidhe me një zgjedhje të thjeshtë që ndihmon në rregullim.", supports: ["emërtimi i emocioneve", "reagim qetësues", "situata të sigurta imagjinare", "rregullim i përbashkët"], success: ["E identifikon ose e praktikon një ndjenjë", "Zgjedh një reagim që ndihmon në qetësim", "Përgjigjet me gjest, fjalë ose zgjedhje"] },
  language: { goal: "Mbështet komunikimin receptiv dhe ekspresiv, fjalorin, fillimin e fjalive dhe bisedën.", prompt: "Ofro një shembull të shkurtër dhe prano tregimin me gisht, fjalët e vetme, AAC ose fjali të shkurtra.", supports: ["modele të shkurtra gjuhësore", "përgjigje përmes zgjedhjes", "udhëzime të përshtatshme për AAC", "kohë për përgjigje"], success: ["I përgjigjet një udhëzimi gjuhësor", "Praktikon fjalë, gjest ose fjali", "Përfundon disa shkëmbime komunikimi"] },
  "daily-living": { goal: "Ushtro rutinat e pavarësisë, gatishmërinë për kalime, renditjen e kujdesit për veten dhe komunikimin funksional.", prompt: "Përdor të njëjtat fjalë si në rutinën reale dhe lidhi hapat e lojës me jetën e përditshme.", supports: ["renditje e rutinës", "shenja fillim-pastaj-fund", "fjalor funksional", "praktikë e përbashkët me familjarin"], success: ["I rendit hapat e rutinës", "I njeh fjalët që lidhen me jetën e përditshme", "Praktikon një kalim në situatë reale"] },
};

function localizeTheme(theme: string): string {
  const exact = THEMES[theme];
  if (exact) return exact;
  const lower = theme.toLowerCase();
  const found = Object.entries(THEMES).find(([key]) => key.toLowerCase() === lower);
  return found?.[1] ?? theme;
}

function localizeName(name: string): string {
  if (EXACT[name]) return EXACT[name];
  const patterns: Array<[RegExp, (theme: string) => string]> = [
    [/^Match (.+)$/, (v) => `Përputh ${localizeTheme(v)}`],
    [/^(.+) Sequence$/, (v) => `Renditja: ${localizeTheme(v)}`],
    [/^Sort: (.+)$/, (v) => `Rendit: ${localizeTheme(v)}`],
    [/^Tap (.+)$/, (v) => `Prek ${localizeTheme(v)}`],
    [/^Build a (.+)$/, (v) => `Ndërto: ${localizeTheme(v)}`],
    [/^Count (.+)$/, (v) => `Numëro ${localizeTheme(v)}`],
  ];
  for (const [pattern, render] of patterns) {
    const match = name.match(pattern);
    if (match) return render(match[1]);
  }
  return localizeTheme(name);
}

function localizeDescription(description: string): string {
  const patterns: Array<[RegExp, (theme: string) => string]> = [
    [/^Find matching pairs of (.+)$/i, (v) => `Gjej çiftet që përputhen të: ${localizeTheme(v)}`],
    [/^Watch and repeat the (.+) pattern$/i, (v) => `Shiko dhe përsërite modelin me ${localizeTheme(v).toLowerCase()}`],
    [/^Sort items into (.+) categories$/i, (v) => `Renditi sendet sipas kategorive: ${localizeTheme(v)}`],
    [/^Tap the (.+) as they appear$/i, (v) => `Preki ${localizeTheme(v).toLowerCase()} kur shfaqen`],
    [/^Practice (.+) in social scenarios$/i, (v) => `Praktiko ${localizeTheme(v).toLowerCase()} në situata shoqërore`],
    [/^Place items to build a (.+)$/i, (v) => `Vendosi sendet për të ndërtuar: ${localizeTheme(v)}`],
    [/^Count the (.+) on screen$/i, (v) => `Numëro ${localizeTheme(v).toLowerCase()} në ekran`],
    [/^Identify and select (.+)$/i, (v) => `Gjeje dhe përzgjidhe: ${localizeTheme(v)}`],
  ];
  for (const [pattern, render] of patterns) {
    const match = description.match(pattern);
    if (match) return render(match[1]);
  }
  return description;
}

export function localizeGameConfig(game: GameConfig, lang: AppLanguage): GameConfig {
  if (lang !== "sq") return game;
  const categoryCopy = CATEGORY_COPY[game.category];
  return {
    ...game,
    name: localizeName(game.name),
    description: localizeDescription(game.description),
    learningGoal: categoryCopy?.goal ?? game.learningGoal,
    adultPrompt: categoryCopy?.prompt ?? game.adultPrompt,
    autismSupports: categoryCopy?.supports ?? game.autismSupports,
    successCriteria: categoryCopy?.success ?? game.successCriteria,
  };
}

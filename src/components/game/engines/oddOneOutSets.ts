interface OddRow { group: string[]; odd: string; reason: string; }

export export const ODD_SETS: Record<string, OddRow[]> = {
  animals: [
    { group: ["🐕", "🐈", "🐇"], odd: "🚗", reason: "a car is not an animal" },
    { group: ["🐸", "🐟", "🦆"], odd: "🍕", reason: "pizza is not an animal" },
    { group: ["🐘", "🦒", "🐄"], odd: "🪑", reason: "a chair is not an animal" },
    { group: ["🦁", "🐯", "🐻"], odd: "🎈", reason: "a balloon is not an animal" },
  ],
  food: [
    { group: ["🍎", "🍌", "🍇"], odd: "🚲", reason: "a bike is not food" },
    { group: ["🥕", "🌽", "🥦"], odd: "🐶", reason: "a dog is not a vegetable" },
    { group: ["🍞", "🧇", "🥐"], odd: "🚀", reason: "a rocket is not food" },
    { group: ["🧀", "🥛", "🍳"], odd: "🌳", reason: "a tree is not food" },
  ],
  vehicles: [
    { group: ["🚗", "🚌", "🚕"], odd: "🍌", reason: "a banana is not a vehicle" },
    { group: ["✈️", "🚁", "🎈"], odd: "🐸", reason: "a frog does not fly with people inside" },
    { group: ["🚂", "🚲", "🛵"], odd: "🏠", reason: "a house is not a vehicle" },
    { group: ["⛵", "🛶", "🚤"], odd: "🎸", reason: "a guitar is not a vehicle" },
  ],
  shapes: [
    { group: ["⭕", "🟠", "⚪"], odd: "🔺", reason: "the triangle has corners; the others are round" },
    { group: ["🟦", "🔲", "🟨"], odd: "🔵", reason: "the circle has no corners; the others have four sides" },
    { group: ["🔺", "🔻", "⛰️"], odd: "⭕", reason: "the circle is not pointy like the others" },
    { group: ["⭐", "🌟", "✨"], odd: "🧊", reason: "the ice cube is not a star shape" },
  ],
  colors: [
    { group: ["🔴", "🌹", "🍓"], odd: "🔵", reason: "the blue circle is not red" },
    { group: ["🔵", "💧", "🫐"], odd: "🟡", reason: "the yellow circle is not blue" },
    { group: ["🟢", "🥝", "🌲"], odd: "🟣", reason: "the purple circle is not green" },
    { group: ["🟡", "🍋", "🌻"], odd: "🍎", reason: "the apple is not yellow" },
  ],
  letters: [
    { group: ["A", "B", "C"], odd: "7", reason: "seven is a number, not a letter" },
    { group: ["1", "2", "3"], odd: "E", reason: "E is a letter, not a number" },
    { group: ["D", "E", "F"], odd: "🍎", reason: "an apple is not a letter" },
    { group: ["4", "5", "6"], odd: "🚗", reason: "a car is not a number" },
  ],
  bodyparts: [
    { group: ["✋", "🦶", "👂"], odd: "🍌", reason: "a banana is not a body part" },
    { group: ["👁️", "👃", "👄"], odd: "🚗", reason: "a car is not a body part" },
    { group: ["💪", "🦵", "🦷"], odd: "🍕", reason: "pizza is not a body part" },
    { group: ["🖐️", "🦻", "👅"], odd: "🎈", reason: "a balloon is not a body part" },
  ],
  music: [
    { group: ["🎸", "🎹", "🥁"], odd: "🍎", reason: "an apple is not an instrument" },
    { group: ["🎺", "🎻", "🔔"], odd: "🐸", reason: "a frog is not an instrument" },
    { group: ["🎤", "🎧", "🪈"], odd: "🧦", reason: "a sock is not an instrument" },
    { group: ["🪘", "🎷", "🪗"], odd: "📚", reason: "a book is not an instrument" },
  ],
  nature: [
    { group: ["🌳", "🌸", "🌿"], odd: "🚂", reason: "a train is not part of nature" },
    { group: ["☀️", "🌙", "⭐"], odd: "🍔", reason: "a burger is not in the sky" },
    { group: ["🍄", "🍂", "🌊"], odd: "👟", reason: "a shoe is not part of nature" },
    { group: ["🌈", "☁️", "❄️"], odd: "🪑", reason: "a chair is not weather" },
  ],
  weather: [
    { group: ["☀️", "🌤️", "🌞"], odd: "⛄", reason: "the snowman is not a sun thing" },
    { group: ["🌧️", "💧", "🌊"], odd: "🔥", reason: "fire is not wet weather" },
    { group: ["❄️", "⛄", "🧤"], odd: "🏖️", reason: "the beach is not cold weather" },
    { group: ["⚡", "🌩️", "⛈️"], odd: "🌈", reason: "the rainbow comes after storms, not during" },
  ],
  instruments: [
    { group: ["🎸", "🎹", "🥁"], odd: "🚗", reason: "a car is not an instrument" },
    { group: ["🎤", "🎻", "🔔"], odd: "🍕", reason: "pizza is not an instrument" },
    { group: ["🎺", "🪈", "🪗"], odd: "🧸", reason: "a teddy is not an instrument" },
    { group: ["🪘", "🎷", "🎧"], odd: "🌳", reason: "a tree is not an instrument" },
  ],
  toys: [
    { group: ["🧸", "🪁", "🎲"], odd: "🥕", reason: "a carrot is not a toy" },
    { group: ["⚽", "🏀", "🏈"], odd: "🧦", reason: "a sock is not a toy ball" },
    { group: ["🎨", "🪄", "🧩"], odd: "🐘", reason: "an elephant is not a toy" },
  ],
sea: [
    { group: ["🐠", "🐟", "🐡"], odd: "🐘", reason: "an elephant does not live in the sea" },
    { group: ["🐙", "🦑", "🦀"], odd: "🐦", reason: "a bird is not a sea creature" },
    { group: ["🐬", "🐳", "🦈"], odd: "🐄", reason: "a cow is not a sea animal" },
    { group: ["🐚", "🪸", "🐢"], odd: "🐝", reason: "a bee is not a sea creature" },
  ],
  expertAnimals: [
    { group: ["🐕", "🐈", "🐇"], odd: "🦜", reason: "a parrot is a bird — the other three are furry pets" },
    { group: ["🐶", "🐕", "🐩"], odd: "🐱", reason: "a cat is not a dog — the others are all dogs" },
    { group: ["🐘", "🦒", "🐄"], odd: "🐳", reason: "a whale lives in the sea; the others are land animals" },
    { group: ["🐔", "🦆", "🐤"], odd: "🐴", reason: "a horse does not lay eggs; the others are farm birds" },
    { group: ["🦈", "🐬", "🐳"], odd: "🐢", reason: "a turtle has a shell; the others are smooth swimmers" },
    { group: ["🐝", "🐜", "🦋"], odd: "🐌", reason: "a snail has no wings; the others are flying insects" },
  ],
  expertFood: [
    { group: ["🍎", "🍌", "🍇"], odd: "🥕", reason: "a carrot is a vegetable; the others are fruit" },
    { group: ["🥕", "🥦", "🍅"], odd: "🍦", reason: "ice cream is a sweet treat; the others are healthy vegetables" },
    { group: ["🥐", "🍞", "🧇"], odd: "🍕", reason: "pizza is dinner food; the others are breakfast breads" },
    { group: ["🍪", "🍰", "🧁"], odd: "🍎", reason: "an apple is nature's snack; the others are baked sweets" },
    { group: ["🥛", "🧀", "🍦"], odd: "🥤", reason: "a soda is fizzy; the others are made from milk" },
    { group: ["🍇", "🍊", "🍉"], odd: "🌽", reason: "corn is a vegetable, not a fruit" },
  ],
};

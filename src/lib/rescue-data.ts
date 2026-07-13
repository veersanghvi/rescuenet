export const SPECIES = [
  "Dog", "Cat", "Cow", "Bird", "Reptile", "Wildlife", "Livestock", "Other",
] as const;

export type FirstAidEntry = {
  species: string;
  slug: string;
  summary: string;
  urgent: string[];
  avoid: string[];
  supplies: string[];
  emergency: string[];
};

export const FIRST_AID: FirstAidEntry[] = [
  {
    species: "Dog",
    slug: "dog",
    summary: "Injured, hit-by-vehicle, or heat-stressed dogs.",
    urgent: [
      "Keep distance if the dog is frightened; use a cloth as a visual barrier.",
      "Move traffic away and create a quiet perimeter around the animal.",
      "If bleeding, apply gentle pressure with clean cloth for 5–10 minutes.",
      "For heatstroke: move to shade, wet with cool (not cold) water, offer sips.",
      "Slide onto a flat board to move — support the spine.",
    ],
    avoid: [
      "Never give human painkillers (paracetamol, ibuprofen are toxic).",
      "Don't pull out embedded objects — stabilize instead.",
      "Don't lift by legs or neck. Don't crowd with people.",
      "Don't muzzle if vomiting or struggling to breathe.",
    ],
    supplies: ["Clean cloth or gauze", "Bottle of water", "Cardboard box or blanket", "Phone torch at night"],
    emergency: ["Unconscious", "Uncontrolled bleeding", "Seizures", "Bloated abdomen", "Blue gums"],
  },
  {
    species: "Cat",
    slug: "cat",
    summary: "Injured, poisoned, or trapped cats and kittens.",
    urgent: [
      "Approach slowly and speak softly to reduce panic.",
      "Wrap in a thick towel with head exposed before moving.",
      "Place in a ventilated carrier or covered box, kept warm.",
      "Note any suspected toxin (plant, chemical) to tell the vet.",
    ],
    avoid: [
      "Don't chase a hiding cat into unsafe areas.",
      "Don't force water/food into an unconscious cat.",
      "Don't bathe an injured cat — hypothermia risk.",
      "Don't try to reset a broken limb.",
    ],
    supplies: ["Large towel", "Ventilated carton", "Drinking water", "Flashlight"],
    emergency: ["Labored breathing", "Bleeding from mouth", "Paralysis", "Toxin ingestion"],
  },
  {
    species: "Bird",
    slug: "bird",
    summary: "Fallen fledglings, window strikes, oil-soaked birds.",
    urgent: [
      "Place in a small ventilated box lined with soft cloth.",
      "Keep dark, warm (~28°C), and quiet — reduces shock.",
      "Fledglings on the ground with feathers usually don't need rescue — watch for parents first.",
      "Note wires, fans, or glass risks for responders.",
    ],
    avoid: [
      "No water, milk, or bread — aspiration risk.",
      "Don't handle raptors or large birds without gloves and eye protection.",
      "Don't release a stunned bird immediately.",
    ],
    supplies: ["Small box with holes", "Soft cloth", "Safe corner indoors", "Responder contact ready"],
    emergency: ["Wing dragging", "Head tilt after impact", "Oil coating", "Blood on beak"],
  },
  {
    species: "Cow / Livestock",
    slug: "livestock",
    summary: "Stray or injured cattle, buffalo, goats on roads.",
    urgent: [
      "Warn oncoming traffic — set hazards from a safe distance.",
      "Call a large-animal rescue NGO — do not attempt to move alone.",
      "Provide water if the animal is standing and calm.",
    ],
    avoid: [
      "Never approach the head of a cow or bull.",
      "Don't attempt to lift a downed animal — internal injuries likely.",
    ],
    supplies: ["Hazard triangle / high-vis cloth", "Water bucket", "Phone with helpline saved"],
    emergency: ["Unable to stand", "Compound fracture", "Severe bloating", "Prolapse"],
  },
  {
    species: "Wildlife",
    slug: "wildlife",
    summary: "Snakes, monkeys, deer, and other wild animals.",
    urgent: [
      "Maintain maximum distance (10m+) and keep onlookers away.",
      "Secure pets and children immediately.",
      "Contain the area, note species and behavior, call a licensed wildlife rescuer.",
      "For snakes: identify from a distance if possible; do not attempt capture.",
    ],
    avoid: [
      "Don't attempt rescue without trained handlers.",
      "Don't provoke, corner, or trap the animal. No sticks, no loud sounds.",
      "Don't feed, pet, or take selfies. Don't kill snakes — most are protected.",
    ],
    supplies: ["Safe distance marker", "Phone camera zoom", "Area isolation support", "Local wildlife helpline"],
    emergency: ["Rabies-symptomatic behavior", "Snake bite", "Venomous encounter"],
  },
  {
    species: "Reptile",
    slug: "reptile",
    summary: "Turtles, lizards, and non-venomous snakes in distress.",
    urgent: [
      "For turtles crossing roads, move in the direction they were heading.",
      "Handle cold reptiles gently and warm slowly in indirect sun.",
      "Place in a ventilated container with a shallow water dish.",
    ],
    avoid: [
      "Don't flip a turtle upside down for long periods.",
      "Don't release exotic reptiles into the wild — call a rescuer.",
    ],
    supplies: ["Ventilated container", "Shallow dish of water", "Soft cloth", "Gloves"],
    emergency: ["Shell fractures", "Prolapse", "Suspected venomous snake"],
  },
];

export const SPECIES = [
  "Dog", "Cat", "Cow", "Bird", "Reptile", "Wildlife", "Livestock", "Other",
] as const;

export const FIRST_AID: {
  species: string;
  slug: string;
  summary: string;
  do: string[];
  dont: string[];
  emergency: string[];
}[] = [
  {
    species: "Dog",
    slug: "dog",
    summary: "Injured, hit-by-vehicle, or heat-stressed dogs.",
    do: [
      "Approach calmly from the side, avoid direct eye contact.",
      "If bleeding, apply firm pressure with clean cloth for 5 minutes.",
      "Slide the dog onto a flat board or blanket to move — support the spine.",
      "For heatstroke: move to shade, wet with cool (not cold) water, offer sips of water.",
    ],
    dont: [
      "Do NOT give human painkillers (paracetamol, ibuprofen are toxic).",
      "Do NOT pull out embedded objects — stabilize instead.",
      "Do NOT muzzle if vomiting or struggling to breathe.",
    ],
    emergency: ["Unconscious", "Uncontrolled bleeding", "Seizures", "Bloated abdomen", "Blue gums"],
  },
  {
    species: "Cat",
    slug: "cat",
    summary: "Injured, poisoned, or trapped cats and kittens.",
    do: [
      "Wrap in a thick towel with head exposed to reduce stress.",
      "Place in a ventilated carrier or covered box.",
      "Keep in a dim, quiet space until help arrives.",
      "Note any suspected toxin (plant, chemical) to tell the vet.",
    ],
    dont: [
      "Do NOT force water or food into an unconscious cat.",
      "Do NOT bathe an injured cat — hypothermia risk.",
      "Do NOT try to reset a broken limb.",
    ],
    emergency: ["Labored breathing", "Bleeding from mouth", "Paralysis", "Toxin ingestion"],
  },
  {
    species: "Bird",
    slug: "bird",
    summary: "Fallen fledglings, window strikes, oil-soaked birds.",
    do: [
      "Place in a small ventilated box lined with soft cloth.",
      "Keep dark, warm (~28°C), and quiet — this reduces shock.",
      "Fledglings on the ground with feathers usually don't need rescue — watch from a distance for parents first.",
    ],
    dont: [
      "Do NOT give water — aspiration risk. No bread or milk.",
      "Do NOT handle raptors, herons, or large birds without gloves and eye protection.",
    ],
    emergency: ["Wing dragging", "Head tilt after impact", "Oil coating", "Blood on beak"],
  },
  {
    species: "Cow / Livestock",
    slug: "livestock",
    summary: "Stray or injured cattle, buffalo, goats on roads.",
    do: [
      "Warn oncoming traffic — set up hazards from a safe distance.",
      "Call a large-animal rescue NGO — do not attempt to move alone.",
      "Provide water if the animal is standing and calm.",
    ],
    dont: [
      "Do NOT approach the head of a cow or bull.",
      "Do NOT attempt to lift a downed animal — internal injuries likely.",
    ],
    emergency: ["Unable to stand", "Compound fracture", "Severe bloating", "Prolapse"],
  },
  {
    species: "Wildlife",
    slug: "wildlife",
    summary: "Snakes, monkeys, deer, and other wild animals.",
    do: [
      "Keep people and pets away — maintain 10m distance.",
      "Contain the area, note species and behavior, then call a licensed wildlife rescuer.",
      "For snakes: identify from a distance if possible; do not attempt capture.",
    ],
    dont: [
      "Do NOT try to feed, pet, or take selfies with wildlife.",
      "Do NOT kill snakes — most are non-venomous and legally protected.",
    ],
    emergency: ["Rabies-symptomatic behavior", "Snake bite", "Venomous encounter"],
  },
  {
    species: "Reptile",
    slug: "reptile",
    summary: "Turtles, lizards, and non-venomous snakes in distress.",
    do: [
      "For turtles crossing roads, move in the direction they were heading.",
      "Handle cold reptiles gently and warm them slowly in indirect sun.",
      "Place in a ventilated container with a shallow water dish.",
    ],
    dont: [
      "Do NOT flip a turtle upside down for extended periods.",
      "Do NOT release exotic reptiles into the wild — call a rescuer.",
    ],
    emergency: ["Shell fractures", "Prolapse", "Suspected venomous snake"],
  },
];

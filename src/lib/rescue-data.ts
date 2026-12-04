export const SPECIES = [
  "Dog",
  "Cat",
  "Cow",
  "Bird",
  "Reptile",
  "Wildlife",
  "Livestock",
  "Other",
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
    supplies: [
      "Clean cloth or gauze",
      "Bottle of water",
      "Cardboard box or blanket",
      "Phone torch at night",
    ],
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
    species: "Cow",
    slug: "cow",
    summary: "Injured, downed, or heat-stressed cows and calves on roads.",
    urgent: [
      "Warn oncoming traffic — set hazards or reflectors from a safe distance.",
      "Call a large-animal rescue NGO immediately — never attempt to lift alone.",
      "Provide shade and a bucket of cool water if the animal is upright and calm.",
      "Keep stray dogs and onlookers back to reduce panic.",
    ],
    avoid: [
      "Never approach the head or horns of a stressed cow or bull.",
      "Don't force a downed animal to stand — spinal or pelvic injuries are common.",
      "Don't feed bread, plastic-wrapped scraps, or unfamiliar medications.",
    ],
    supplies: [
      "High-vis cloth or hazard triangle",
      "Water bucket",
      "Shade cloth or umbrella",
      "Large-animal helpline",
    ],
    emergency: [
      "Unable to stand",
      "Compound fracture",
      "Severe bloating",
      "Plastic ingestion distress",
      "Prolapse",
    ],
  },
  {
    species: "Bird",
    slug: "bird",
    summary: "Fallen fledglings, window strikes, kite-string injuries, or oil-soaked birds.",
    urgent: [
      "Place in a small ventilated box lined with soft cloth.",
      "Keep dark, warm (~28°C), and quiet — reduces shock.",
      "Fledglings on the ground with feathers usually don't need rescue — watch for parents first.",
      "For manja/kite-string entanglement, do not yank — support the wing and call a bird rescuer.",
    ],
    avoid: [
      "No water, milk, or bread — aspiration risk is fatal.",
      "Don't handle raptors or large birds without thick gloves and eye protection.",
      "Don't release a stunned bird immediately; wait until alert and balanced.",
    ],
    supplies: [
      "Small box with air holes",
      "Soft lint-free cloth",
      "Scissors (for loose string only)",
      "Responder contact",
    ],
    emergency: ["Wing dragging", "Head tilt after impact", "Visible string cuts", "Blood on beak"],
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
      "Don't handle any snake unless positively identified as harmless by a pro.",
    ],
    supplies: ["Ventilated container", "Shallow dish of water", "Soft cloth", "Thick gloves"],
    emergency: ["Shell fractures", "Prolapse", "Suspected venomous snake"],
  },
  {
    species: "Wildlife",
    slug: "wildlife",
    summary: "Snakes, monkeys, deer, civets, and other wild animals.",
    urgent: [
      "Maintain maximum distance (10m+) and keep onlookers away.",
      "Secure pets and children indoors immediately.",
      "Contain the area, note species and behavior, and call a licensed wildlife rescuer.",
      "For snakes: keep visual track from afar without blocking escape routes.",
    ],
    avoid: [
      "Don't attempt capture without trained wildlife handlers.",
      "Don't provoke, corner, or throw objects. No loud noises or flash photography.",
      "Don't feed, pet, or kill snakes — most species are legally protected.",
    ],
    supplies: [
      "Safe distance marker",
      "Phone camera zoom",
      "Room/gate closure",
      "Local wildlife helpline",
    ],
    emergency: [
      "Rabies-symptomatic behavior",
      "Snake bite",
      "Venomous encounter",
      "Trapped in netting",
    ],
  },
  {
    species: "Livestock",
    slug: "livestock",
    summary: "Injured buffalo, goats, sheep, donkeys, and horses.",
    urgent: [
      "Secure traffic and keep a calm, quiet perimeter.",
      "Check for visible bleeding and apply clean cloth pressure if safe to approach.",
      "Offer fresh water only if the animal is alert and standing.",
      "Call an equine/large-animal NGO with exact GPS landmarks.",
    ],
    avoid: [
      "Don't stand directly behind donkeys, horses, or buffalo (kick zone).",
      "Don't drag a downed animal over concrete or asphalt.",
      "Don't give human painkillers or unprescribed injections.",
    ],
    supplies: ["Clean towels", "Water bucket", "Hazard marker", "Large-animal transport contact"],
    emergency: ["Downed on roadway", "Deep laceration", "Heat exhaustion", "Hoof or leg fracture"],
  },
  {
    species: "Other",
    slug: "other",
    summary: "Rabbits, squirrels, hedgehogs, bats, or unidentified small animals.",
    urgent: [
      "Minimize handling — small animals go into fatal shock from stress.",
      "Place gently in a dark, quiet, ventilated cardboard box with a soft cloth.",
      "Keep away from pets, direct AC drafts, and bright lights while waiting for help.",
    ],
    avoid: [
      "Never touch bats with bare hands (rabies precaution — use thick gloves or a box).",
      "Don't feed cow's milk to baby squirrels or rabbits.",
      "Don't keep wild small mammals as pets.",
    ],
    supplies: [
      "Small ventilated carton",
      "Warm soft cloth",
      "Thick gloves",
      "Nearby vet/NGO phone",
    ],
    emergency: [
      "Cat-bite wounds (even tiny punctures)",
      "Unresponsive",
      "Bleeding",
      "Orphaned infant",
    ],
  },
];

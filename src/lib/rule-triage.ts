import { FIRST_AID, SPECIES } from "./rescue-data";

export type TriageSeverity = "low" | "medium" | "high" | "critical";

export type RuleTriageOutput = {
  species: string;
  severity: TriageSeverity;
  condition_summary: string;
  suggested_actions: string[];
  recommended_ngo_types: string[];
  engine: "rule-based" | "gemini" | "openrouter" | "lovable" | "pollinations";
};

export type RuleAbuseOutput = {
  is_abuse_likely: boolean;
  severity: TriageSeverity;
  indicators: string[];
  ai_confidence: number;
  summary: string;
};

const SPECIES_KEYWORDS: Array<[RegExp, (typeof SPECIES)[number]]> = [
  [/\b(dog|puppy|puppies|pup|stray dog|street dog|canine|hound)\b/i, "Dog"],
  [/\b(cat|kitten|kittens|feline|kitty)\b/i, "Cat"],
  [/\b(cow|calf|calves|bull|ox|cattle)\b/i, "Cow"],
  [
    /\b(bird|pigeon|crow|sparrow|eagle|kite|owl|parrot|parakeet|peacock|duck|fledgling|chick)\b/i,
    "Bird",
  ],
  [/\b(snake|cobra|python|viper|turtle|tortoise|lizard|iguana|gecko|monitor)\b/i, "Reptile"],
  [
    /\b(monkey|macaque|langur|deer|nilgai|fox|jackal|leopard|bat|squirrel|mongoose|peafowl|wild)\b/i,
    "Wildlife",
  ],
  [/\b(buffalo|goat|sheep|lamb|donkey|horse|mare|pony|pig)\b/i, "Livestock"],
];

const SEVERITY_RULES: Array<{ pattern: RegExp; severity: TriageSeverity; label: string }> = [
  {
    pattern: /\b(bleeding|blood|hemorrhage|unconscious|unresponsive|not breathing|collapsed)\b/i,
    severity: "critical",
    label: "active bleeding or unresponsiveness",
  },
  {
    pattern: /\b(hit by|run over|accident|vehicle|car hit|bike hit|truck|train)\b/i,
    severity: "critical",
    label: "road traffic trauma",
  },
  {
    pattern: /\b(seizure|convulsion|poison|toxic|rat kill|electrocution|shock|burn|acid)\b/i,
    severity: "critical",
    label: "acute poisoning, shock, or neurological distress",
  },
  {
    pattern: /\b(snake bite|rabies|foaming|bloated)\b/i,
    severity: "critical",
    label: "life-threatening emergency",
  },
  {
    pattern:
      /\b(fracture|broken leg|broken wing|limping|unable to walk|unable to stand|paralyzed|maggot|deep wound|cut|kite string|manja|trapped|stuck|entangled)\b/i,
    severity: "high",
    label: "mobility injury, entrapment, or open wound",
  },
  {
    pattern:
      /\b(attacked|bitten|bite|scared|dehydrated|heatstroke|vomiting|diarrhea|fever|swollen|blind)\b/i,
    severity: "high",
    label: "visible distress or illness needing same-day care",
  },
  {
    pattern: /\b(stranded|orphaned|abandoned|hungry|starving|weak|crying|alone)\b/i,
    severity: "medium",
    label: "stranded or weakened animal",
  },
  {
    pattern: /\b(lost|collar|wandering|friendly|missing|healthy)\b/i,
    severity: "low",
    label: "non-critical / lost animal",
  },
];

const NGO_TAGS_BY_SPECIES: Record<string, string[]> = {
  Dog: ["street_dog", "general_vet"],
  Cat: ["cat_rescue", "general_vet"],
  Cow: ["large_animal", "general_vet"],
  Bird: ["birds", "wildlife"],
  Reptile: ["reptile", "wildlife"],
  Wildlife: ["wildlife"],
  Livestock: ["large_animal", "general_vet"],
  Other: ["general_vet"],
};

export function ruleBasedTriage(notes: string = "", hintSpecies?: string): RuleTriageOutput {
  const text = notes.trim();
  let detectedSpecies: string =
    hintSpecies && (SPECIES as readonly string[]).includes(hintSpecies) ? hintSpecies : "Other";

  if (!hintSpecies || hintSpecies === "Other") {
    for (const [re, sp] of SPECIES_KEYWORDS) {
      if (re.test(text)) {
        detectedSpecies = sp;
        break;
      }
    }
  }

  let severity: TriageSeverity = "medium";
  let matchedReason = "needs evaluation by a nearby rescuer";
  const rank: Record<TriageSeverity, number> = { low: 0, medium: 1, high: 2, critical: 3 };

  for (const rule of SEVERITY_RULES) {
    if (rule.pattern.test(text) && rank[rule.severity] >= rank[severity]) {
      severity = rule.severity;
      matchedReason = rule.label;
      if (severity === "critical") break;
    }
  }

  const guide =
    FIRST_AID.find((g) => g.species === detectedSpecies) ?? FIRST_AID[FIRST_AID.length - 1];
  const suggested_actions = (guide?.urgent ?? []).slice(0, 3);
  const summary =
    text.length > 0
      ? `${detectedSpecies} — ${matchedReason} (${severity} priority).`
      : `${detectedSpecies} reported — awaiting responder triage.`;

  return {
    species: detectedSpecies,
    severity,
    condition_summary: summary.slice(0, 140),
    suggested_actions,
    recommended_ngo_types: NGO_TAGS_BY_SPECIES[detectedSpecies] ?? ["general_vet"],
    engine: "rule-based",
  };
}

const ABUSE_INDICATORS: Array<{ pattern: RegExp; tag: string; weight: number }> = [
  {
    pattern: /\b(beat|beating|beaten|hit|hitting|kick|kicked|stone|stoned|stick|rod|thrash)\b/i,
    tag: "Physical assault / blunt trauma",
    weight: 0.25,
  },
  {
    pattern: /\b(acid|burn|burning|fire|boiling|hot water|scald)\b/i,
    tag: "Thermal or chemical harm",
    weight: 0.3,
  },
  {
    pattern: /\b(poison|poisoning|toxic|rat kill|pesticide)\b/i,
    tag: "Suspected intentional poisoning",
    weight: 0.28,
  },
  {
    pattern: /\b(chain|chained|tied|tether|rope|wire|neck wound|collar embedded)\b/i,
    tag: "Severe tethering / restraint injury",
    weight: 0.2,
  },
  {
    pattern: /\b(starv|malnourish|skeleton|ribs showing|no food|no water|dehydrat)\b/i,
    tag: "Severe neglect / starvation",
    weight: 0.2,
  },
  {
    pattern: /\b(cage|caged|locked|balcony|dark room|hoarding|confined)\b/i,
    tag: "Illegal or inhumane confinement",
    weight: 0.18,
  },
  {
    pattern: /\b(blood|bleeding|wound|injured|limp|fracture|cry|scream|pain)\b/i,
    tag: "Visible injury or distress",
    weight: 0.15,
  },
  { pattern: /\b(abandon|dumped|thrown|abandoned)\b/i, tag: "Abandonment", weight: 0.15 },
  {
    pattern: /\b(daily|every day|months|weeks|repeatedly|owner|neighbor)\b/i,
    tag: "Recurring pattern / identifiable offender",
    weight: 0.12,
  },
];

export function analyzeAbuseRuleBased(
  description: string,
  hasPhoto: boolean = false,
): RuleAbuseOutput {
  const indicators: string[] = [];
  let score = hasPhoto ? 0.2 : 0.1;

  for (const item of ABUSE_INDICATORS) {
    if (item.pattern.test(description)) {
      indicators.push(item.tag);
      score += item.weight;
    }
  }

  if (indicators.length === 0) {
    indicators.push("Manual volunteer review recommended");
  }

  const confidence = Number(Math.min(0.95, Math.max(0.25, score)).toFixed(2));
  const severity: TriageSeverity =
    confidence >= 0.75
      ? "critical"
      : confidence >= 0.55
        ? "high"
        : confidence >= 0.38
          ? "medium"
          : "low";
  const is_abuse_likely = confidence >= 0.4;

  const summary = is_abuse_likely
    ? `Detected ${indicators.length} cruelty/neglect signal(s): ${indicators.slice(0, 3).join("; ")}.`
    : "No explicit cruelty keywords matched; flagged for human peer review.";

  return {
    is_abuse_likely,
    severity,
    indicators,
    ai_confidence: confidence,
    summary,
  };
}

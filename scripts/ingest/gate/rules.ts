import type { Category, PassItOn } from "../../../lib/types";
import { findCountryInText } from "../../../lib/countries";

/** Words that signal real-world good. A rules-judged story needs at least one. */
const POSITIVE: [RegExp, Category][] = [
  [/\b(volunteer\w*|donat\w+|kindness|good samaritan|neighbou?rs?|strangers? (help|paid|gave)|gift\w*|free meals?|food bank|fundrais\w+)\b/i, "kindness"],
  [/\b(rescued|rescue|reintroduc\w*|adopted|sanctuary|wildlife|species|turtles?|whales?|birds?|bees|elephants?|rhinos?|tigers?|wolves|otters?|coral)\b/i, "animals"],
  [/\b(reforest\w*|planted|trees?|restor\w+|rewild\w*|clean-?up|cleaned|solar|renewable|wind power|emissions? (fell|drop|cut)|protected area|marine reserve|recycl\w+|conservation)\b/i, "environment"],
  [/\b(cure[sd]?|vaccine\w*|treatment|eradicat\w+|malaria|recovered|life-?saving|survival rate|clinic|hospital opens|mental health|healthier)\b/i, "health"],
  [/\b(discover\w*|new species|first new|breakthrough|scientists?|researchers?|study finds|astronom\w+|fossil|telescope)\b/i, "science"],
  [/\b(invent\w*|prototype|engineer\w*|startup|new technology|3d-?print\w*|desalinat\w+|low-?cost device)\b/i, "innovation"],
  [/\b(record|celebrat\w*|first ever|first-ever|milestone|graduat\w+|won|wins|award\w*|champion\w*|achiev\w+)\b/i, "achievement"],
  [/\b(community|village|town|residents|library|garden|school|students|teachers|refugees? welcomed|mutual aid|co-?op)\b/i, "community"],
];

/** Words that make a rules-only judge refuse (it cannot read tone, so it stays conservative). */
const NEGATIVE =
  /\b(dead|death|deaths|dies|died|kill\w*|murder\w*|war|attack\w*|bomb\w*|shoot\w*|crash\w*|disaster|crisis|fraud|scam|arrest\w*|lawsuit|sued|threat\w*|warn\w*|fear\w*|collapse\w*|extinct|outbreak|flood\w*|wildfire|earthquake|abuse\w*|victim\w*|controvers\w*|trump|election|sponsored|partner content|deal|sale|% off|discount|buy now|alarm\w*|wary|worr\w*|concern\w*|risk\w*|swallow\w*|losing|loss|lost|memoriam|declin\w*|aging|ageing|dementia|pollut\w*|seized|traffick\w*|constraint\w*|struggl\w*|decoded|guide|tips|recipe|gift ideas|gift shopping|record low|falls?|linked to|odds|despite|lobbying|horoscope|astrology|illegal|cancer|deadly|toxin|escaped|disorder|lawmakers?|protest\w*|damage|deforestation|plastic pollution|fossil fuel\w*|fireball|penis|supplement|more good news|best .* (gifts|books|products))\b/i;

/** Explainers, opinion and speculation are not events: the rules judge can't tell, so it refuses. */
const NOT_AN_EVENT = /^(how|why|what|when|where|these|this is|here['’]s|here are|is |are |can |should |do |does |opinion|op-ed|good news in history|in memoriam)\b|\?$|\b(may|might|could|would)\b/i;

export interface RulesVerdict {
  pass: boolean;
  reason?: string;
  category?: Category;
  country?: string | null;
}

export function rulesJudge(title: string, snippet = ""): RulesVerdict {
  const text = `${title} ${snippet}`;
  if (NEGATIVE.test(title)) return { pass: false, reason: "rules: negative or commercial keyword" };
  if (NOT_AN_EVENT.test(title.trim())) return { pass: false, reason: "rules: explainer, opinion or speculation" };
  const hit = POSITIVE.find(([re]) => re.test(title)) ?? POSITIVE.find(([re]) => re.test(text));
  if (!hit) return { pass: false, reason: "rules: no positive keyword" };
  return { pass: true, category: hit[1], country: findCountryInText(title) ?? findCountryInText(snippet) };
}

const DEFAULT_ACTIONS: Record<Category, PassItOn> = {
  kindness: { title: "Do one quiet kind thing today", description: "Do something kind for a neighbor or a local helper today, like carrying groceries or writing a thank-you note. pics or it didn't happen" },
  science: { title: "Share a discovery with someone", description: "Explain a new discovery to a friend or family member in your own words over coffee. pics or it didn't happen" },
  health: { title: "Thank a local health worker", description: "Write and deliver a thank-you card to a nurse, pharmacist or clinic team near you. pics or it didn't happen" },
  environment: { title: "Clean up a small patch of your street", description: "Pick up litter along one block or a park path near you and sort what is recyclable. pics or it didn't happen" },
  animals: { title: "Help a local animal shelter", description: "Donate food or blankets to a local animal shelter or spend an hour volunteering there. pics or it didn't happen" },
  community: { title: "Make your block a little better", description: "Organize or join a small community activity: a book swap, a tidy-up, or a shared meal. pics or it didn't happen" },
  achievement: { title: "Celebrate someone's win", description: "Find someone in your community who achieved something and tell them publicly you're proud. pics or it didn't happen" },
  innovation: { title: "Fix something instead of tossing it", description: "Repair a broken item at home or help a neighbor fix theirs rather than replacing it. pics or it didn't happen" },
};

export function defaultPassItOn(category: Category): PassItOn {
  return DEFAULT_ACTIONS[category];
}

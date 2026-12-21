const BAIT_PATTERNS: [RegExp, string][] = [
  [/you won['’]?t believe/i, "you won't believe"],
  [/will make you (cry|smile|tear up|weep)/i, "will make you cry"],
  [/internet is (losing it|going wild|obsessed|melting)/i, "internet is losing it"],
  [/goes viral|went viral|going viral/i, "goes viral"],
  [/\b\d+\s+(things|reasons|ways|times|photos|pictures|tips|facts|signs|stories)\b/i, "listicle"],
  [/what happens next/i, "what happens next"],
  [/(jaw-?dropping|mind-?blowing|heart-?melting|faith in humanity)/i, "hype phrase"],
  [/\b(shocking|insane|epic)\b/i, "hype word"],
];

/** Returns the bait reason, or null when the headline is clean. */
export function baitReason(title: string): string | null {
  for (const [re, why] of BAIT_PATTERNS) if (re.test(title)) return `bait: ${why}`;
  if ((title.match(/!/g) || []).length >= 2) return "bait: 2+ exclamation marks";
  const letters = title.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 12) {
    // ignore short acronyms (NASA, UN, WHO) by counting caps only inside words of 4+ letters
    const words = title.match(/[A-Za-z]{4,}/g) || [];
    const capsLetters = words.filter((w) => w === w.toUpperCase()).join("").length;
    if (capsLetters / letters.length > 0.3) return "bait: ALL-CAPS headline";
  }
  return null;
}

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASIC_KANA = [
  "あ",
  "い",
  "う",
  "え",
  "お",
  "か",
  "き",
  "く",
  "け",
  "こ",
  "さ",
  "し",
  "す",
  "せ",
  "そ",
  "た",
  "ち",
  "つ",
  "て",
  "と",
  "な",
  "に",
  "ぬ",
  "ね",
  "の",
  "は",
  "ひ",
  "ふ",
  "へ",
  "ほ",
  "ま",
  "み",
  "む",
  "め",
  "も",
  "や",
  "ゆ",
  "よ",
  "ら",
  "り",
  "る",
  "れ",
  "ろ",
  "わ",
  "を",
  "ん",
];

const BASIC_KANA_SET = new Set(BASIC_KANA);
const TARGET_COUNT = 1000;
const MIN_LENGTH = 2;
const MAX_LENGTH = 8;
const MAX_RANK = Number.MAX_SAFE_INTEGER;
const MIN_KIND_COUNTS = {
  noun: 700,
  verb: 140,
  adjective: 160,
};
const HINGSTON_URL =
  "https://raw.githubusercontent.com/hingston/japanese/master/44998-japanese-words.txt";
const JMDICT_RELEASE_API =
  "https://api.github.com/repos/scriptin/jmdict-simplified/releases/latest";
const LOCAL_JMDICT_CACHE =
  process.env.GOJUON_JMDICT_CACHE ?? "/tmp/jmdict-common.json";
const LOCAL_CORPUS_CACHE =
  process.env.GOJUON_CORPUS_CACHE ?? "/tmp/gojuon-44998.txt";

const BLOCKED_MISC = new Set(["arch", "obs", "rare", "X", "derog", "vulg"]);
const BLOCKED_KANA_TAGS = new Set(["ok"]);

const LOW_SIGNAL_WORDS = new Set([
  "ない",
  "ます",
  "こと",
  "から",
  "よう",
  "その",
  "あり",
  "さん",
  "ため",
  "そう",
  "たい",
  "なら",
  "なり",
  "また",
  "わけ",
  "おり",
  "たち",
  "ところ",
  "とき",
  "かも",
  "よく",
  "くれ",
  "なん",
  "しか",
  "そこ",
  "あれ",
  "くらい",
  "いろいろ",
  "うち",
  "かなり",
  "しまい",
  "いけ",
  "あと",
  "らしい",
  "ふう",
  "こう",
  "いつも",
  "ほう",
  "まま",
  "あまり",
  "かけ",
  "みたい",
  "たく",
  "いま",
  "つい",
  "つつ",
  "わたし",
  "もん",
  "あたり",
  "なれ",
  "つもり",
  "なか",
  "ほしい",
  "もと",
  "おい",
  "とおり",
  "おく",
  "いわ",
  "せい",
  "まとめ",
  "なに",
  "くん",
  "かつ",
  "さま",
  "つき",
  "ころ",
  "やつ",
  "はい",
  "かな",
  "かしら",
  "こん",
  "たん",
  "みな",
  "よし",
  "かい",
  "とこ",
  "ろう",
  "した",
  "とい",
  "くせ",
  "わり",
  "さい",
  "とう",
  "さし",
  "りん",
  "とく",
  "きい",
  "めん",
  "はや",
  "ちん",
  "めい",
  "きん",
  "ふた",
  "わか",
  "はん",
  "せん",
  "いん",
  "おん",
  "るい",
  "すう",
  "ふん",
  "ねん",
  "おまえ",
  "かれ",
  "きみ",
  "みなさん",
  "みなさま",
  "かも",
  "そのまま",
  "そのもの",
  "そのうえ",
  "そのほか",
  "なんとか",
  "きちんと",
  "ようやく",
  "いくら",
  "たとえ",
  "あんまり",
  "うん",
  "いつか",
  "しよう",
  "およそ",
  "やたら",
  "みせ",
  "おう",
  "ほら",
  "いちいち",
  "はて",
  "かわいそう",
  "まんま",
  "おや",
  "おもし",
  "うんこ",
  "てき",
  "ようする",
  "わくわく",
  "くるくる",
  "さらさら",
  "うきうき",
  "にやにや",
  "ゆらゆら",
  "ちらちら",
  "こそこそ",
  "いそいそ",
  "ついている",
  "ついてる",
  "ふらふら",
  "ふわふわ",
  "つるつる",
  "せる",
  "ゆう",
  "ゆうする",
  "おる",
  "まあまあ",
  "しつてき",
  "ひはんてき",
  "たもくてき",
  "せいてき",
  "たんてき",
  "こうてき",
  "ほうてき",
  "こゆう",
  "とくゆう",
  "おんけん",
  "ようするに",
  "うんぬん",
]);

const PREFERRED_WORDS = [
  "おかし",
  "すいか",
  "みかん",
  "つくえ",
  "はさみ",
  "とけい",
  "くるま",
  "さかな",
  "さくら",
  "たぬき",
  "かえる",
  "こころ",
  "てんき",
  "にほん",
  "せかい",
  "おんせん",
  "ひこうき",
  "せんせい",
  "おとうと",
  "はんかち",
  "おまつり",
  "ひまわり",
  "まいにち",
  "おひさま",
  "たのしい",
  "うれしい",
  "かなしい",
  "やさしい",
  "おいしい",
  "ものさし",
  "えんそく",
  "ちいさい",
  "あたらしい",
  "うつくしい",
  "さようなら",
  "こんにちは",
  "おかあさん",
  "おとうさん",
  "おねえさん",
  "おもしろい",
  "やわらかい",
  "いぬ",
  "ねこ",
  "やま",
  "かわ",
  "うみ",
  "そら",
  "はな",
  "ほし",
  "つき",
  "ゆき",
  "こえ",
  "ひかり",
  "あかり",
  "ゆめ",
  "くすり",
  "くるみ",
  "こたつ",
  "しいたけ",
  "にんにく",
  "きつね",
  "ふね",
  "むし",
  "かさ",
  "くつ",
  "あめ",
  "もり",
  "くも",
  "ひよこ",
  "さとう",
  "ろうそく",
  "まくら",
  "ふとん",
  "いなか",
  "にわとり",
  "かもめ",
  "きもの",
  "とうもろこし",
  "さかな",
  "せき",
  "あさ",
  "よる",
  "いのち",
  "なつ",
  "あした",
  "けさ",
  "きのこ",
  "たべる",
  "のむ",
  "あそぶ",
  "はしる",
  "あるく",
  "よむ",
  "かく",
  "きく",
  "つくる",
  "あらう",
  "およぐ",
  "うたう",
  "わらう",
  "なく",
  "まつ",
  "よぶ",
  "えらぶ",
  "つかう",
  "まなぶ",
  "しらべる",
  "かんがえる",
  "ひらく",
  "あける",
  "しめる",
  "すわる",
  "たつ",
  "とぶ",
  "のぼる",
  "おりる",
  "あう",
  "いう",
  "こたえる",
  "つよい",
  "かたい",
  "やかましい",
  "くやしい",
  "せつない",
  "さみしい",
  "つよい",
  "すくない",
  "たやすい",
  "むなしい",
  "せまい",
  "つめたい",
  "はやい",
  "たぬき",
];

const FORCED_EXTRA_WORDS = [
  { text: "きをつける", kind: "verb" },
];

const KIND_ORDER = {
  noun: 0,
  adjective: 1,
  verb: 2,
};

function isBasicKanaOnly(text) {
  return Array.from(text).every((char) => BASIC_KANA_SET.has(char));
}

function getLength(text) {
  return Array.from(text).length;
}

function posToKind(pos) {
  if (/^(vs|vs-i|vs-s|vs-c|v1|v5[a-z-]*|vk|vz|v-unspec|vn)$/.test(pos)) {
    return "verb";
  }

  if (/^(adj-i|adj-ix|adj-na)$/.test(pos)) {
    return "adjective";
  }

  if (/^(n|n-adv|n-t)$/.test(pos)) {
    return "noun";
  }

  return null;
}

function compareKinds(left, right) {
  return KIND_ORDER[left] - KIND_ORDER[right];
}

function curlText(url, headers = []) {
  return execFileSync("curl", ["-sS", ...headers.flatMap((header) => ["-H", header]), url], {
    encoding: "utf8",
    maxBuffer: 1024 * 1024 * 32,
  });
}

function fetchJson(url) {
  return JSON.parse(
    curlText(url, [
      "User-Agent: gojuon-word-bank-builder",
      "Accept: application/json",
    ]),
  );
}

function fetchText(url) {
  return curlText(url, ["User-Agent: gojuon-word-bank-builder"]);
}

function downloadBinary(url, outputPath) {
  execFileSync("curl", ["-sS", "-L", "-o", outputPath, url], {
    maxBuffer: 1024 * 1024 * 32,
  });
}

function readJsonFromZip(zipPath) {
  const jsonText = execFileSync("unzip", ["-p", zipPath], {
    encoding: "utf8",
    maxBuffer: 1024 * 1024 * 128,
  });

  return JSON.parse(jsonText);
}

function loadJmdict() {
  if (existsSync(LOCAL_JMDICT_CACHE)) {
    return JSON.parse(readFileSync(LOCAL_JMDICT_CACHE, "utf8"));
  }

  const release = fetchJson(JMDICT_RELEASE_API);
  const asset = release.assets.find((entry) =>
    /^jmdict-eng-common-.*\.json\.zip$/.test(entry.name),
  );

  if (!asset) {
    throw new Error("Could not find jmdict-eng-common asset.");
  }

  const workspace = mkdtempSync(join(tmpdir(), "gojuon-word-bank-"));
  const zipPath = join(workspace, asset.name);
  downloadBinary(asset.browser_download_url, zipPath);
  const json = readJsonFromZip(zipPath);
  rmSync(workspace, { recursive: true, force: true });
  return json;
}

function buildFrequencyRank(corpusText) {
  const rankMap = new Map();
  const words = corpusText.split(/\r?\n/).filter(Boolean);

  for (const [index, word] of words.entries()) {
    if (!rankMap.has(word)) {
      rankMap.set(word, index + 1);
    }
  }

  return rankMap;
}

function getEntryRank(entry, frequencyRank) {
  const forms = [
    ...(entry.kana || []).map((kana) => kana.text),
    ...(entry.kanji || []).map((kanji) => kanji.text),
  ];

  return forms.reduce(
    (bestRank, form) => Math.min(bestRank, frequencyRank.get(form) ?? MAX_RANK),
    MAX_RANK,
  );
}

function getPreferredKanaForms(entry) {
  const commonKana = entry.kana.filter((kana) => kana.common);
  return commonKana.length > 0 ? commonKana : entry.kana;
}

function createCandidate(text) {
  return {
    text,
    kinds: new Set(),
    kindRanks: {
      noun: MAX_RANK,
      adjective: MAX_RANK,
      verb: MAX_RANK,
    },
    rank: MAX_RANK,
  };
}

function pickPrimaryKind(candidate) {
  return [...candidate.kinds].sort(
    (left, right) =>
      candidate.kindRanks[left] - candidate.kindRanks[right] || compareKinds(left, right),
  )[0];
}

function buildCandidates(jmdict, frequencyRank) {
  const candidates = new Map();

  for (const entry of jmdict.words) {
    const miscSet = new Set(entry.sense.flatMap((sense) => sense.misc || []));

    if ([...miscSet].some((tag) => BLOCKED_MISC.has(tag))) {
      continue;
    }

    const kinds = new Set(
      entry.sense
        .flatMap((sense) => sense.partOfSpeech || [])
        .map(posToKind)
        .filter(Boolean),
    );

    if (kinds.size === 0) {
      continue;
    }

    const entryRank = getEntryRank(entry, frequencyRank);

    for (const kana of getPreferredKanaForms(entry)) {
      const text = kana.text;

      if (getLength(text) < MIN_LENGTH || getLength(text) > MAX_LENGTH) {
        continue;
      }

      if (!isBasicKanaOnly(text)) {
        continue;
      }

      if ((kana.tags || []).some((tag) => BLOCKED_KANA_TAGS.has(tag))) {
        continue;
      }

      const existing = candidates.get(text) ?? createCandidate(text);

      for (const kind of kinds) {
        existing.kinds.add(kind);
        existing.kindRanks[kind] = Math.min(existing.kindRanks[kind], entryRank);
      }

      existing.rank = Math.min(existing.rank, entryRank, frequencyRank.get(text) ?? MAX_RANK);
      candidates.set(text, existing);
    }
  }

  for (const customWord of FORCED_EXTRA_WORDS) {
    const existing = candidates.get(customWord.text) ?? createCandidate(customWord.text);

    existing.kinds.add(customWord.kind);
    existing.kindRanks[customWord.kind] = Math.min(
      existing.kindRanks[customWord.kind],
      frequencyRank.get(customWord.text) ?? MAX_RANK,
    );
    existing.rank = Math.min(existing.rank, frequencyRank.get(customWord.text) ?? MAX_RANK);
    candidates.set(customWord.text, existing);
  }

  return new Map(
    [...candidates.entries()].map(([text, candidate]) => [
      text,
      {
        text: candidate.text,
        kind: pickPrimaryKind(candidate),
        kinds: [...candidate.kinds].sort(compareKinds),
        rank: candidate.rank,
      },
    ]),
  );
}

function computeCoverage(words) {
  const counts = Object.fromEntries(BASIC_KANA.map((kana) => [kana, 0]));

  for (const word of words) {
    for (const char of word.text) {
      counts[char] += 1;
    }
  }

  return counts;
}

function buildMetadata(words) {
  const countsByKind = {
    noun: 0,
    verb: 0,
    adjective: 0,
  };
  const countsByLength = {};

  for (const word of words) {
    countsByKind[word.kind] += 1;
    const length = getLength(word.text);
    countsByLength[length] = (countsByLength[length] ?? 0) + 1;
  }

  const coverage = computeCoverage(words);

  return {
    count: words.length,
    countsByKind,
    countsByLength,
    coverage: {
      generatedAt: new Date().toISOString().slice(0, 10),
      missingKana: Object.entries(coverage)
        .filter(([, count]) => count === 0)
        .map(([kana]) => kana),
      counts: coverage,
    },
  };
}

function removeTailWord(selection, protectedWords) {
  const coverage = computeCoverage(selection);

  for (let index = selection.length - 1; index >= 0; index -= 1) {
    const candidate = selection[index];

    if (protectedWords.has(candidate.text)) {
      continue;
    }

    let safeToRemove = true;

    for (const char of candidate.text) {
      if (coverage[char] <= 1) {
        safeToRemove = false;
        break;
      }
    }

    if (!safeToRemove) {
      continue;
    }

    selection.splice(index, 1);
    return true;
  }

  return false;
}

function selectWords(candidateMap) {
  const finiteRanked = [...candidateMap.values()]
    .filter((candidate) => candidate.rank < MAX_RANK)
    .sort((left, right) => left.rank - right.rank || left.text.localeCompare(right.text, "ja"));
  const fallbackRanked = [...candidateMap.values()]
    .filter((candidate) => candidate.rank === MAX_RANK)
    .sort((left, right) => left.text.localeCompare(right.text, "ja"));
  const sorted = [...finiteRanked, ...fallbackRanked];
  const selected = [];
  const used = new Set();
  const protectedWords = new Set([...PREFERRED_WORDS, ...FORCED_EXTRA_WORDS.map((word) => word.text)]);
  const countsByKind = {
    noun: 0,
    verb: 0,
    adjective: 0,
  };

  const addWord = (text) => {
    const candidate = candidateMap.get(text);

    if (!candidate || used.has(candidate.text) || LOW_SIGNAL_WORDS.has(candidate.text)) {
      return false;
    }

    used.add(candidate.text);
    selected.push({
      text: candidate.text,
      kind: candidate.kind,
      kinds: candidate.kinds,
    });
    countsByKind[candidate.kind] += 1;
    return true;
  };

  for (const text of PREFERRED_WORDS) {
    addWord(text);
  }

  for (const { text } of FORCED_EXTRA_WORDS) {
    addWord(text);
  }

  for (const [kind, targetCount] of Object.entries(MIN_KIND_COUNTS)) {
    for (const candidate of sorted) {
      if (selected.length >= TARGET_COUNT || countsByKind[kind] >= targetCount) {
        break;
      }

      if (candidate.kind !== kind) {
        continue;
      }

      addWord(candidate.text);
    }
  }

  for (const candidate of sorted) {
    if (selected.length >= TARGET_COUNT) {
      break;
    }

    addWord(candidate.text);
  }

  const metadataBeforeTrim = buildMetadata(selected);

  for (const missingKana of metadataBeforeTrim.coverage.missingKana) {
    const fallback = sorted.find(
      (candidate) => !used.has(candidate.text) && !LOW_SIGNAL_WORDS.has(candidate.text) && candidate.text.includes(missingKana),
    );

    if (fallback) {
      addWord(fallback.text);
    }
  }

  while (selected.length > TARGET_COUNT) {
    if (!removeTailWord(selected, protectedWords)) {
      selected.pop();
    }
  }

  return selected;
}

function writeWordBank(words) {
  const metadata = buildMetadata(words);

  if (metadata.coverage.missingKana.length > 0) {
    throw new Error(`Missing kana coverage: ${metadata.coverage.missingKana.join(", ")}`);
  }

  if (words.length < 950) {
    throw new Error(`Word bank is too small: ${words.length}`);
  }

  const output = [
    "window.WORD_BANK = ",
    JSON.stringify(words, null, 2),
    ";",
    "",
    "window.WORD_BANK_META = ",
    JSON.stringify(metadata, null, 2),
    ";",
    "",
  ].join("\n");

  writeFileSync(join(process.cwd(), "public", "words.js"), output);

  console.log(
    JSON.stringify(
      {
        count: metadata.count,
        countsByKind: metadata.countsByKind,
        countsByLength: metadata.countsByLength,
        missingKana: metadata.coverage.missingKana,
      },
      null,
      2,
    ),
  );
}

async function main() {
  const [jmdict, corpusText] = [
    loadJmdict(),
    existsSync(LOCAL_CORPUS_CACHE) ? readFileSync(LOCAL_CORPUS_CACHE, "utf8") : fetchText(HINGSTON_URL),
  ];
  const frequencyRank = buildFrequencyRank(corpusText);
  const candidates = buildCandidates(jmdict, frequencyRank);
  const selection = selectWords(candidates);
  writeWordBank(selection);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

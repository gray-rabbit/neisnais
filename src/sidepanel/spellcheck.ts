import { loadModule, type Hunspell, type HunspellFactory } from "hunspell-asm";

export type SpellIssueCategory =
  | "사전 오타"
  | "맞춤법"
  | "띄어쓰기"
  | "문장부호"
  | "생기부 문체"
  | "오타 의심";

export interface SpellIssue {
  id: string;
  start: number;
  end: number;
  original: string;
  suggestion: string;
  suggestions?: string[];
  category: SpellIssueCategory;
  reason: string;
}

let hunspellFactory: HunspellFactory | null = null;
let hunspellInstance: Hunspell | null = null;
let initPromise: Promise<boolean> | null = null;
let initErrorMessage = "";

export function isDictionaryReady(): boolean {
  return hunspellInstance !== null;
}

export function getDictionaryError(): string {
  return initErrorMessage;
}

/**
 * 확장 프로그램 내부 public/dict/ko.aff, ko.dic를 로컬에서 로드해
 * Hunspell WASM 한국어 사전 엔진을 초기화합니다. (외부 통신 0%)
 */
export async function initKoreanDictionary(): Promise<boolean> {
  if (hunspellInstance) return true;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      initErrorMessage = "";
      const getAssetUrl = (path: string) =>
        typeof chrome !== "undefined" && chrome.runtime?.getURL
          ? chrome.runtime.getURL(path)
          : `/${path}`;

      const [factory, affRes, dicRes] = await Promise.all([
        loadModule(),
        fetch(getAssetUrl("dict/ko.aff")),
        fetch(getAssetUrl("dict/ko.dic")),
      ]);

      if (!affRes.ok || !dicRes.ok) {
        throw new Error(`사전 파일 로드 실패 (${affRes.status}, ${dicRes.status})`);
      }

      const [affBuf, dicBuf] = await Promise.all([
        affRes.arrayBuffer(),
        dicRes.arrayBuffer(),
      ]);

      hunspellFactory = factory;
      const affPath = factory.mountBuffer(new Uint8Array(affBuf), "ko.aff");
      const dicPath = factory.mountBuffer(new Uint8Array(dicBuf), "ko.dic");
      hunspellInstance = factory.create(affPath, dicPath);
      return true;
    } catch (e) {
      initErrorMessage = e instanceof Error ? e.message : String(e);
      initPromise = null;
      return false;
    }
  })();

  return initPromise;
}

interface PatternRule {
  pattern: RegExp;
  replace: string | ((match: string, ...args: string[]) => string);
  category: SpellIssueCategory;
  reason: string;
}

const RULES: PatternRule[] = [
  // 1. 고빈도 한글 맞춤법 오류
  { pattern: /몇일/g, replace: "며칠", category: "맞춤법", reason: "'몇일'은 '며칠'이 표준 표기입니다." },
  { pattern: /어떻해/g, replace: "어떡해", category: "맞춤법", reason: "'어떻게 해'의 준말은 '어떡해'입니다." },
  { pattern: /어떻개/g, replace: "어떻게", category: "맞춤법", reason: "'어떻게'가 올바른 표기입니다." },
  { pattern: /되요/g, replace: "돼요", category: "맞춤법", reason: "'되어요'의 준말은 '돼요'입니다." },
  { pattern: /됬/g, replace: "됐", category: "맞춤법", reason: "'되었'의 준말은 '됐'입니다." },
  { pattern: /안되(?=[.,\s!?]|$)/g, replace: "안 돼", category: "맞춤법", reason: "'안 되어'의 준말은 '안 돼'입니다." },
  { pattern: /안돼(?=(는|니|면|서|야|고|지|어))/g, replace: "안 되", category: "맞춤법", reason: "어미 앞에서는 '되-'를 써야 합니다." },
  { pattern: /할께/g, replace: "할게", category: "맞춤법", reason: "어미 '-ㄹ게'가 올바른 표기입니다." },
  { pattern: /갈께/g, replace: "갈게", category: "맞춤법", reason: "어미 '-ㄹ게'가 올바른 표기입니다." },
  { pattern: /볼께/g, replace: "볼게", category: "맞춤법", reason: "어미 '-ㄹ게'가 올바른 표기입니다." },
  { pattern: /금새/g, replace: "금세", category: "맞춤법", reason: "'금시에'의 준말은 '금세'입니다." },
  { pattern: /어의없/g, replace: "어이없", category: "맞춤법", reason: "'어이없다'가 올바른 표기입니다." },
  { pattern: /설레임/g, replace: "설렘", category: "맞춤법", reason: "'설레다'의 명사형은 '설렘'입니다." },
  { pattern: /바램/g, replace: "바람", category: "맞춤법", reason: "'바라다'의 명사형은 '바람'입니다." },
  { pattern: /문안하/g, replace: "무난하", category: "맞춤법", reason: "별 어려움 없다는 뜻은 '무난하다'입니다." },
  { pattern: /일찍히/g, replace: "일찍이", category: "맞춤법", reason: "'일찍이'가 올바른 표기입니다." },
  { pattern: /오랫만/g, replace: "오랜만", category: "맞춤법", reason: "'오래간만'의 준말은 '오랜만'입니다." },
  { pattern: /구지/g, replace: "굳이", category: "맞춤법", reason: "'굳이'가 올바른 표기입니다." },
  { pattern: /왠일/g, replace: "웬일", category: "맞춤법", reason: "'어찌 된 일'은 '웬일'로 적습니다." },
  { pattern: /웬지/g, replace: "왠지", category: "맞춤법", reason: "'왜인지'의 준말은 '왠지'입니다." },
  { pattern: /갯수/g, replace: "개수", category: "맞춤법", reason: "한자어에는 사이시옷을 적지 않아 '개수'가 맞습니다." },
  { pattern: /댓가/g, replace: "대가", category: "맞춤법", reason: "한자어 '대가'에는 사이시옷을 적지 않습니다." },
  { pattern: /촛점/g, replace: "초점", category: "맞춤법", reason: "한자어 '초점'에는 사이시옷을 적지 않습니다." },
  { pattern: /역활/g, replace: "역할", category: "맞춤법", reason: "'역할'이 올바른 표기입니다." },
  { pattern: /통털어/g, replace: "통틀어", category: "맞춤법", reason: "'통틀다'의 활용형은 '통틀어'입니다." },
  { pattern: /부딛히/g, replace: "부딪히", category: "맞춤법", reason: "'부딪히다'가 올바른 표기입니다." },
  { pattern: /부딪쳐/g, replace: "부딪혀", category: "맞춤법", reason: "피동 표현은 '부딪혀'가 자연스럽습니다(능동은 '부딪쳐')." },
  { pattern: /희안하/g, replace: "희한하", category: "맞춤법", reason: "'희한하다'가 올바른 표기입니다." },
  { pattern: /깨긋하/g, replace: "깨끗하", category: "맞춤법", reason: "'깨끗하다'가 올바른 표기입니다." },
  { pattern: /틀리다(?=\s*점|\s*부분)/g, replace: "다르다", category: "맞춤법", reason: "비교·차이를 나타낼 때는 '다르다'가 적절합니다." },
  { pattern: /낳았(?=\s*(?:음|다|으며|고))/g, replace: "나았", category: "맞춤법", reason: "병이나 상태가 호전됨은 '낫다(나았-)'입니다." },
  { pattern: /어쨋든/g, replace: "어쨌든", category: "맞춤법", reason: "'어쨌든'이 올바른 표기입니다." },
  { pattern: /암튼/g, replace: "아무튼", category: "맞춤법", reason: "표준어는 '아무튼'입니다." },
  { pattern: /왠만하/g, replace: "웬만하", category: "맞춤법", reason: "'웬만하다'가 올바른 표기입니다." },
  { pattern: /몇몇이/g, replace: "몇몇이", category: "맞춤법", reason: "" }, // placeholder skipped if same
  { pattern: /있슴/g, replace: "있음", category: "맞춤법", reason: "명사형 어미는 '-음'('있음')이 맞습니다." },
  { pattern: /없슴/g, replace: "없음", category: "맞춤법", reason: "명사형 어미는 '-음'('없음')이 맞습니다." },
  { pattern: /하겠슴/g, replace: "하겠음", category: "맞춤법", reason: "명사형 어미는 '-음'이 맞습니다." },
  { pattern: /했슴/g, replace: "했음", category: "맞춤법", reason: "명사형 어미는 '-음'이 맞습니다." },
  { pattern: /않하/g, replace: "안 하", category: "맞춤법", reason: "부정 부사 '안'과 동사 '하다'는 '안 하-'로 씁니다." },
  { pattern: /않되/g, replace: "안 되", category: "맞춤법", reason: "부정 부사 '안'을 써서 '안 되-'로 적습니다." },
  { pattern: /않돼/g, replace: "안 돼", category: "맞춤법", reason: "부정 부사 '안'을 써서 '안 돼'로 적습니다." },
  { pattern: /가르키/g, replace: "가리키", category: "맞춤법", reason: "손가락 등으로 지시함은 '가리키다', 배움을 줌은 '가르치다'입니다." },
  { pattern: /마추/g, replace: "맞추", category: "맞춤법", reason: "'맞추다'가 올바른 표기입니다." },
  { pattern: /맞히(?=\s*기|\s*는)/g, replace: "맞추", category: "맞춤법", reason: "정답을 맞히는 경우가 아니라면 '맞추다'를 확인해 보세요." },
  { pattern: /움직이(?=\s*여)/g, replace: "움직여", category: "맞춤법", reason: "'움직여'로 줄여 쓰는 것이 자연스럽습니다." },
  { pattern: /띄여/g, replace: "뛰어", category: "맞춤법", reason: "'뛰어' 또는 '띄어' 표기를 확인해 주세요." },
  { pattern: /뒷바라지/g, replace: "뒷바라지", category: "맞춤법", reason: "" },
  { pattern: /오뚜기/g, replace: "오뚝이", category: "맞춤법", reason: "표준 표기는 '오뚝이'입니다." },
  { pattern: /떡볶기/g, replace: "떡볶이", category: "맞춤법", reason: "표준 표기는 '떡볶이'입니다." },
  { pattern: /김치찌게/g, replace: "김치찌개", category: "맞춤법", reason: "'찌개'가 올바른 표기입니다." },
  { pattern: /된장찌게/g, replace: "된장찌개", category: "맞춤법", reason: "'찌개'가 올바른 표기입니다." },
  { pattern: /육계장/g, replace: "육개장", category: "맞춤법", reason: "'육개장'이 올바른 표기입니다." },
  { pattern: /희생정신/g, replace: "희생정신", category: "맞춤법", reason: "" },
  { pattern: /성실히\s+임함/g, replace: "성실히 임함", category: "맞춤법", reason: "" },
  { pattern: /적극적이게/g, replace: "적극적으로", category: "맞춤법", reason: "'적극적으로'가 자연스러운 표현입니다." },
  { pattern: /열심히\s+참여함/g, replace: "열심히 참여함", category: "맞춤법", reason: "" },

  // 2. 고빈도 띄어쓰기 오류
  { pattern: /할수있/g, replace: "할 수 있", category: "띄어쓰기", reason: "의존명사 '수'는 앞말과 띄어 씁니다." },
  { pattern: /할수없/g, replace: "할 수 없", category: "띄어쓰기", reason: "의존명사 '수'는 앞말과 띄어 씁니다." },
  { pattern: /할수\s+있/g, replace: "할 수 있", category: "띄어쓰기", reason: "의존명사 '수'는 앞말과 띄어 씁니다." },
  { pattern: /할수\s+없/g, replace: "할 수 없", category: "띄어쓰기", reason: "의존명사 '수'는 앞말과 띄어 씁니다." },
  { pattern: /([가-힣][을를은는ㄹ])수\s*(있|없)/g, replace: "$1 수 $2", category: "띄어쓰기", reason: "의존명사 '수'는 앞뒤로 띄어 씁니다." },
  { pattern: /([가-힣])수있/g, replace: "$1 수 있", category: "띄어쓰기", reason: "의존명사 '수'는 앞뒤로 띄어 씁니다." },
  { pattern: /([가-힣])수없/g, replace: "$1 수 없", category: "띄어쓰기", reason: "의존명사 '수'는 앞뒤로 띄어 씁니다." },
  { pattern: /것같/g, replace: "것 같", category: "띄어쓰기", reason: "'것'과 '같다'는 띄어 씁니다." },
  { pattern: /줄알/g, replace: "줄 알", category: "띄어쓰기", reason: "의존명사 '줄'과 '알다'는 띄어 씁니다." },
  { pattern: /줄모르/g, replace: "줄 모르", category: "띄어쓰기", reason: "의존명사 '줄'과 '모르다'는 띄어 씁니다." },
  { pattern: /할줄/g, replace: "할 줄", category: "띄어쓰기", reason: "의존명사 '줄'은 앞말과 띄어 씁니다." },
  { pattern: /할때/g, replace: "할 때", category: "띄어쓰기", reason: "의존명사 '때'는 앞말과 띄어 씁니다." },
  { pattern: /있을때/g, replace: "있을 때", category: "띄어쓰기", reason: "의존명사 '때'는 앞말과 띄어 씁니다." },
  { pattern: /없을때/g, replace: "없을 때", category: "띄어쓰기", reason: "의존명사 '때'는 앞말과 띄어 씁니다." },
  { pattern: /하는것/g, replace: "하는 것", category: "띄어쓰기", reason: "의존명사 '것'은 앞말과 띄어 씁니다." },
  { pattern: /한것/g, replace: "한 것", category: "띄어쓰기", reason: "의존명사 '것'은 앞말과 띄어 씁니다." },
  { pattern: /할것/g, replace: "할 것", category: "띄어쓰기", reason: "의존명사 '것'은 앞말과 띄어 씁니다." },
  { pattern: /수업시간/g, replace: "수업 시간", category: "띄어쓰기", reason: "'수업 시간'은 띄어 쓰는 것이 원칙입니다." },
  { pattern: /발표할때/g, replace: "발표할 때", category: "띄어쓰기", reason: "의존명사 '때'는 앞말과 띄어 씁니다." },
  { pattern: /모둠활동/g, replace: "모둠 활동", category: "띄어쓰기", reason: "'모둠 활동'은 띄어 씁니다." },
  { pattern: /학습태도/g, replace: "학습 태도", category: "띄어쓰기", reason: "'학습 태도'는 띄어 씁니다." },
  { pattern: /교우관계/g, replace: "교우 관계", category: "띄어쓰기", reason: "'교우 관계'는 띄어 씁니다." },
  { pattern: /기본생활습관/g, replace: "기본 생활 습관", category: "띄어쓰기", reason: "띄어쓰기를 확인해 주세요." },
  { pattern: /자기주도적/g, replace: "자기 주도적", category: "띄어쓰기", reason: "'자기 주도적'은 띄어 쓰는 것이 원칙입니다." },
  { pattern: /안하/g, replace: "안 하", category: "띄어쓰기", reason: "부정 부사 '안'은 뒷말과 띄어 씁니다." },
  { pattern: /잘하(?=\s*며|\s*고|\s*는|\s*여|\s*여|\s*음)/g, replace: "잘 하", category: "띄어쓰기", reason: "부사 '잘'과 동사 '하다'는 문맥에 따라 띄어 씁니다(능숙함의 '잘하다'는 붙여 씀)." },

  // 3. 문장부호 / 공백 오류
  { pattern: / {2,}/g, replace: " ", category: "문장부호", reason: "연속된 공백을 한 칸으로 줄여 주세요." },
  { pattern: /\s+([.,!?])/g, replace: "$1", category: "문장부호", reason: "문장부호 앞의 불필요한 공백을 제거해 주세요." },
  { pattern: /,([^\s\d])/g, replace: ", $1", category: "문장부호", reason: "쉼표(,) 뒤에는 한 칸 띄어 씁니다." },
  { pattern: /\.{2}(?!\.)/g, replace: ".", category: "문장부호", reason: "마침표가 두 번 중복되었습니다." },

  // 4. 완성되지 않은 한글 자모 (오타 의심)
  { pattern: /[ㄱ-ㅎㅏ-ㅣ]+/g, replace: "", category: "오타 의심", reason: "완성되지 않은 한글 자모가 포함되어 있습니다." },

  // 5. 동일 단어 중복
  { pattern: /\b([가-힣]{2,})\s+\1\b/g, replace: "$1", category: "오타 의심", reason: "같은 단어가 연속으로 중복되었습니다." },
];

/**
 * 완전 로컬(외부 전송 없음) 한글 맞춤법·띄어쓰기·생기부 문체 점검 함수
 */
export function checkKoreanSpelling(text: string): SpellIssue[] {
  if (!text.trim()) return [];

  const issues: SpellIssue[] = [];
  const seen = new Set<string>();

  for (const rule of RULES) {
    if (!rule.reason) continue;
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const original = match[0];
      const suggestion =
        typeof rule.replace === "function"
          ? original.replace(new RegExp(rule.pattern.source), rule.replace)
          : original.replace(new RegExp(rule.pattern.source), rule.replace);

      if (original === suggestion && rule.category !== "오타 의심") {
        if (regex.lastIndex === match.index) regex.lastIndex++;
        continue;
      }

      const start = match.index;
      const end = start + original.length;
      const key = `${start}_${end}_${original}`;
      if (!seen.has(key)) {
        seen.add(key);
        issues.push({
          id: `${key}_${issues.length}`,
          start,
          end,
          original,
          suggestion,
          category: rule.category,
          reason: rule.reason,
        });
      }

      if (regex.lastIndex === match.index) {
        regex.lastIndex++;
      }
    }
  }

  // 생기부/성적 평어 종결어미 혼용 점검 (~함/~음 vs ~습니다/~한다/~했다)
  const politeEndings = [...text.matchAll(/[가-힣]+(?:습니다|ㅂ니다|해요|어요|아요|한다|했다|이다)\./g)];
  const nounEndings = [...text.matchAll(/[가-힣]+(?:함|음|임|됨|봄|줌)\./g)];
  if (politeEndings.length > 0 && nounEndings.length > 0) {
    for (const m of politeEndings) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      const key = `${start}_${end}_${m[0]}`;
      if (!seen.has(key)) {
        seen.add(key);
        issues.push({
          id: `${key}_${issues.length}`,
          start,
          end,
          original: m[0],
          suggestion: m[0],
          category: "생기부 문체",
          reason: "명사형 종결어미('~함.', '~음.')와 서술형 종결어미가 혼용되어 있습니다.",
        });
      }
    }
  }

  // 2단계: 로컬 Hunspell 한국어 사전 기반 일반 오타 검사
  if (hunspellInstance) {
    const wordRegex = /[가-힣]{2,}/g;
    let wordMatch: RegExpExecArray | null;
    const isCovered = (start: number, end: number) =>
      issues.some((existing) => start < existing.end && end > existing.start);

    while ((wordMatch = wordRegex.exec(text)) !== null) {
      const word = wordMatch[0];
      const start = wordMatch.index;
      const end = start + word.length;

      // 이미 규칙 엔진에서 잡은 구간은 중복 보고하지 않음
      if (isCovered(start, end)) continue;

      if (!hunspellInstance.spell(word)) {
        const suggestions = hunspellInstance.suggest(word).slice(0, 4);
        const key = `${start}_${end}_${word}`;
        if (!seen.has(key)) {
          seen.add(key);
          issues.push({
            id: `${key}_${issues.length}`,
            start,
            end,
            original: word,
            suggestion: suggestions[0] ?? word,
            suggestions,
            category: "사전 오타",
            reason:
              suggestions.length > 0
                ? "한국어 사전에 없는 단어입니다. 아래 추천 단어를 눌러 교체할 수 있습니다."
                : "한국어 사전에 없는 단어입니다. 오타 여부를 확인해 주세요.",
          });
        }
      }
    }
  }

  return issues.sort((a, b) => a.start - b.start);
}

export function applyAllSuggestions(text: string, issues: SpellIssue[]): string {
  const applicable = issues
    .filter(
      (i) =>
        i.category !== "생기부 문체" &&
        i.category !== "사전 오타" &&
        i.suggestion !== i.original
    )
    .sort((a, b) => b.start - a.start);

  let result = text;
  let lastStart = Infinity;
  for (const issue of applicable) {
    // 겹치는 범위는 건너뛰어 문자열 깨짐 방지
    if (issue.end > lastStart) continue;
    result = result.slice(0, issue.start) + issue.suggestion + result.slice(issue.end);
    lastStart = issue.start;
  }
  return result;
}

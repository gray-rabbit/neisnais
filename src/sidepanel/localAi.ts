import {
  createDirectoryCache,
  MODEL_CATALOG,
  type LocalModelSpec,
} from "./modelFolderStore";

export type AiEngineTier = "chrome-builtin" | "transformers-local" | "dictionary-only";

export type BuiltInAvailability =
  | "available"
  | "downloadable"
  | "downloading"
  | "unavailable"
  | "skipped-by-spec";

export interface DeviceCapabilities {
  cpuCores: number;
  deviceMemoryGb: number | null;
  hasWebGPU: boolean;
  storageFreeGb: number | null;
  chromeBuiltInStatus: BuiltInAvailability;
  tier1SkippedBySpec: boolean;
  tier1Reason: string;
  recommendedTier: AiEngineTier;
  summary: string;
}

export interface AiProgress {
  engine: "chrome-builtin" | "transformers-local";
  stage: "checking" | "downloading" | "loading" | "generating";
  percent: number | null;
  detail: string;
}

export interface AiProofreadResult {
  engineUsed: "chrome-builtin" | "transformers-local";
  deviceBackend: string;
  correctedText: string;
  notes: string[];
  fallbackNotice?: string;
}

const DEFAULT_MODEL_GPU = MODEL_CATALOG[0].id; // Gemma 3 1B (빠른 시작)
const DEFAULT_MODEL_CPU = MODEL_CATALOG[1].id; // Qwen 2.5 0.5B (초경량)

function findModelSpec(modelId: string): LocalModelSpec {
  return (
    MODEL_CATALOG.find((m) => m.id === modelId) ?? {
      id: modelId,
      label: modelId.split("/").pop() || modelId,
      sizeHint: "",
      gpuDtype: "q4f16",
      cpuDtype: "q4",
      recommendedFor: "",
    }
  );
}

type GenericLanguageModelApi = {
  availability?: (options?: Record<string, unknown>) => Promise<string>;
  capabilities?: () => Promise<{ available?: string }>;
  create: (options?: Record<string, unknown>) => Promise<{
    prompt: (input: string) => Promise<string>;
    destroy?: () => void;
  }>;
};

function getChromeLanguageModelApi(): GenericLanguageModelApi | null {
  const g = globalThis as unknown as {
    LanguageModel?: GenericLanguageModelApi;
    ai?: { languageModel?: GenericLanguageModelApi };
  };
  if (g.LanguageModel && typeof g.LanguageModel.create === "function") {
    return g.LanguageModel;
  }
  if (g.ai?.languageModel && typeof g.ai.languageModel.create === "function") {
    return g.ai.languageModel;
  }
  return null;
}

function normalizeBuiltInStatus(raw: string | undefined): BuiltInAvailability {
  const val = (raw ?? "").toLowerCase();
  if (val === "available" || val === "readily") return "available";
  if (val === "downloadable" || val === "after-download") return "downloadable";
  if (val === "downloading") return "downloading";
  return "unavailable";
}

/**
 * PC 사양(CPU 코어, 메모리, WebGPU, 디스크 여유 공간)과 Chrome 내장 AI 지원 여부를
 * 사전 감지하여 1순위(Chrome 내장 AI) / 2순위(다운로드형 로컬 AI) / 기본(사전)을 결정합니다.
 */
export async function detectDeviceCapabilities(): Promise<DeviceCapabilities> {
  const cpuCores = navigator.hardwareConcurrency || 0;
  const deviceMemoryGb =
    typeof (navigator as unknown as { deviceMemory?: number }).deviceMemory === "number"
      ? (navigator as unknown as { deviceMemory: number }).deviceMemory
      : null;

  let hasWebGPU = false;
  try {
    const gpu = (navigator as unknown as { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu;
    if (gpu && typeof gpu.requestAdapter === "function") {
      const adapter = await gpu.requestAdapter();
      hasWebGPU = Boolean(adapter);
    }
  } catch {
    hasWebGPU = false;
  }

  let storageFreeGb: number | null = null;
  try {
    if (navigator.storage && typeof navigator.storage.estimate === "function") {
      const est = await navigator.storage.estimate();
      if (typeof est.quota === "number" && typeof est.usage === "number") {
        storageFreeGb = Math.max(0, (est.quota - est.usage) / 1e9);
      }
    }
  } catch {
    storageFreeGb = null;
  }

  // 1순위(Chrome 내장 AI)는 4코어+ / 4GB+ RAM(또는 4GB+ VRAM)이 필요하므로
  // 기준 미달 PC는 1순위를 시도조차 하지 않고 바로 2순위로 넘깁니다.
  let tier1SkippedBySpec = false;
  let tier1Reason = "";
  let chromeBuiltInStatus: BuiltInAvailability = "unavailable";

  if ((cpuCores > 0 && cpuCores < 4) || (deviceMemoryGb !== null && deviceMemoryGb < 4)) {
    tier1SkippedBySpec = true;
    chromeBuiltInStatus = "skipped-by-spec";
    tier1Reason = `저사양 PC 감지(CPU ${cpuCores || "?"}코어, RAM ${deviceMemoryGb ?? "?"}GB) → Chrome 내장 AI 생략`;
  } else {
    const api = getChromeLanguageModelApi();
    if (!api) {
      chromeBuiltInStatus = "unavailable";
      tier1Reason = "이 Chrome 버전에서 내장 AI(LanguageModel) API가 비활성 상태입니다.";
    } else {
      try {
        let rawStatus: string | undefined;
        if (typeof api.availability === "function") {
          rawStatus = await api.availability({
            expectedInputs: [{ type: "text", languages: ["en"] }],
            expectedOutputs: [{ type: "text", languages: ["en"] }],
          });
        } else if (typeof api.capabilities === "function") {
          const cap = await api.capabilities();
          rawStatus = cap?.available;
        }
        chromeBuiltInStatus = normalizeBuiltInStatus(rawStatus);
        if (chromeBuiltInStatus === "unavailable") {
          tier1Reason = "Chrome 내장 AI 하드웨어/디스크 조건 미충족 또는 미지원";
        } else if (chromeBuiltInStatus === "downloadable") {
          tier1Reason = "Chrome 내장 AI 지원 가능 (첫 실행 시 Chrome이 자동 다운로드)";
        } else if (chromeBuiltInStatus === "downloading") {
          tier1Reason = "Chrome 내장 AI 모델 다운로드 진행 중";
        } else {
          tier1Reason = "Chrome 내장 AI(Gemini Nano) 즉시 사용 가능";
        }
      } catch (e) {
        chromeBuiltInStatus = "unavailable";
        tier1Reason = `Chrome 내장 AI 확인 실패: ${e instanceof Error ? e.message : String(e)}`;
      }
    }
  }

  let recommendedTier: AiEngineTier;
  if (
    !tier1SkippedBySpec &&
    (chromeBuiltInStatus === "available" ||
      chromeBuiltInStatus === "downloadable" ||
      chromeBuiltInStatus === "downloading")
  ) {
    recommendedTier = "chrome-builtin";
  } else if (hasWebGPU || cpuCores === 0 || cpuCores >= 4) {
    recommendedTier = "transformers-local";
  } else {
    recommendedTier = "dictionary-only";
  }

  const parts: string[] = [];
  if (cpuCores > 0) parts.push(`CPU ${cpuCores}코어`);
  if (deviceMemoryGb !== null) parts.push(`RAM ${deviceMemoryGb}GB+`);
  parts.push(hasWebGPU ? "WebGPU 지원" : "CPU(WASM) 모드");

  return {
    cpuCores,
    deviceMemoryGb,
    hasWebGPU,
    storageFreeGb,
    chromeBuiltInStatus,
    tier1SkippedBySpec,
    tier1Reason,
    recommendedTier,
    summary: parts.join(" · "),
  };
}

export const DEFAULT_AI_SYSTEM_PROMPT = `당신은 대한민국 학교생활기록부(생기부) 전용 한국어 맞춤법·띄어쓰기 교정기입니다.
[필수 규칙]
1. 오직 맞춤법, 띄어쓰기, 문맥상 잘못 쓰인 단어(예: 낳는/낫는, 되/돼, 안/않, 조사 오류)만 최소한으로 교정하세요.
2. 반드시 명사형 종결어미('~함.', '~음.', '~임.')를 유지하세요. 절대로 '~합니다.', '~습니다.', '~입니다.'로 바꾸지 마세요.
3. 원문의 사실, 활동 내용, 고유명사를 임의로 추가·삭제·각색하지 마세요.
4. 설명, 인사말, 따옴표 없이 교정된 한 문장만 그대로 출력하세요.
[예시]
입력: 수업시간에 맡은 역활을 성실히 수행하엿음.
출력: 수업 시간에 맡은 역할을 성실히 수행하였음.`;

const CHROME_BUILTIN_JSON_SUFFIX = `\n반드시 아래 JSON 형식으로만 응답하세요.\n{"corrected":"교정된 전체 문장","notes":["수정한 이유 1"]}`;

function parseAiOutput(raw: string, originalText: string): { correctedText: string; notes: string[] } {
  const trimmed = raw.trim();

  // Try extracting JSON block first
  const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]) as {
        corrected?: unknown;
        notes?: unknown;
      };
      if (typeof parsed.corrected === "string" && parsed.corrected.trim().length > 0) {
        const notes = Array.isArray(parsed.notes)
          ? parsed.notes.filter((n): n is string => typeof n === "string" && n.trim().length > 0)
          : [];
        return {
          correctedText: parsed.corrected.trim(),
          notes,
        };
      }
    } catch {
      // fall through to plain text cleanup
    }
  }

  // Fallback: strip markdown fences or label prefixes if the small model answered in plain text
  const cleaned = trimmed
    .replace(/^```(?:json|text)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .replace(/^(?:교정문|수정문|교정 결과)\s*[:：]\s*/i, "")
    .trim();

  return {
    correctedText: cleaned || originalText,
    notes: cleaned && cleaned !== originalText.trim() ? ["문맥·맞춤법을 반영해 교정했습니다."] : [],
  };
}

/**
 * 1순위: Chrome 내장 AI (Gemini Nano) 실행
 */
async function runChromeBuiltInProofread(
  text: string,
  systemPrompt?: string,
  onProgress?: (p: AiProgress) => void
): Promise<AiProofreadResult> {
  const api = getChromeLanguageModelApi();
  if (!api) {
    throw new Error("Chrome 내장 AI API를 찾을 수 없습니다.");
  }

  const promptText = (systemPrompt?.trim() || DEFAULT_AI_SYSTEM_PROMPT) + CHROME_BUILTIN_JSON_SUFFIX;

  onProgress?.({
    engine: "chrome-builtin",
    stage: "loading",
    percent: null,
    detail: "Chrome 내장 AI(Gemini Nano) 세션 준비 중...",
  });

  const monitor = (m: EventTarget) => {
    m.addEventListener("downloadprogress", (ev: Event) => {
      const e = ev as unknown as { loaded?: number; total?: number };
      const pct =
        typeof e.loaded === "number"
          ? e.total && e.total > 1
            ? Math.round((e.loaded / e.total) * 100)
            : Math.round(e.loaded * 100)
          : null;
      onProgress?.({
        engine: "chrome-builtin",
        stage: "downloading",
        percent: pct,
        detail: `Chrome 내장 AI 다운로드 중...${pct !== null ? ` (${pct}%)` : ""}`,
      });
    });
  };

  let session: { prompt: (input: string) => Promise<string>; destroy?: () => void };
  try {
    session = await api.create({
      initialPrompts: [{ role: "system", content: promptText }],
      expectedInputs: [{ type: "text", languages: ["en"] }],
      expectedOutputs: [{ type: "text", languages: ["en"] }],
      monitor,
    });
  } catch {
    session = await api.create({
      systemPrompt: promptText,
      monitor,
    });
  }

  try {
    onProgress?.({
      engine: "chrome-builtin",
      stage: "generating",
      percent: null,
      detail: "Chrome 내장 AI로 문맥·맞춤법 분석 중...",
    });

    const response = await session.prompt(`다음 한국어 문장을 교정해 주세요:\n\n${text}`);
    const parsed = parseAiOutput(response, text);

    return {
      engineUsed: "chrome-builtin",
      deviceBackend: "Chrome 내장 AI (Gemini Nano)",
      correctedText: parsed.correctedText,
      notes: parsed.notes,
    };
  } finally {
    session.destroy?.();
  }
}

// 2순위(Transformers.js) 싱글톤 캐시
type TextGenPipeline = ((
  messages: Array<{ role: string; content: string }>,
  options: Record<string, unknown>
) => Promise<Array<{ generated_text?: Array<{ role?: string; content?: string }> | string }>>) & {
  dispose?: () => Promise<void>;
};

let cachedGenerator: TextGenPipeline | null = null;
let cachedModelId = "";
let cachedBackendLabel = "";

export function isTransformersModelLoaded(): boolean {
  return cachedGenerator !== null;
}

export function getLoadedModelId(): string {
  return cachedModelId;
}

export function getLoadedBackendLabel(): string {
  return cachedBackendLabel;
}

export function getDefaultModelId(hasWebGPU = false): string {
  return hasWebGPU ? DEFAULT_MODEL_GPU : DEFAULT_MODEL_CPU;
}

export interface LocalModelLoadOptions {
  modelId?: string;
  directoryHandle?: FileSystemDirectoryHandle | null;
  localOnly?: boolean;
  forceCpu?: boolean;
  systemPrompt?: string;
  onProgress?: (p: AiProgress) => void;
}

/**
 * 선택한 모델을 내 PC 폴더(또는 브라우저 캐시)에 다운로드하거나
 * 이미 내 PC 폴더에 저장된 모델 파일을 바로 메모리로 로드합니다.
 */
export async function prepareLocalModel(
  hasWebGPU: boolean,
  options?: LocalModelLoadOptions
): Promise<{ modelId: string; backendLabel: string }> {
  const { backendLabel, modelId } = await ensureTransformersGenerator(hasWebGPU, options);
  return { modelId, backendLabel };
}

/**
 * 2순위: 브라우저 내 로컬 LLM (@huggingface/transformers)
 * directoryHandle이 주어지면 내 PC 폴더에 직접 저장하고,
 * 이미 폴더에 파일이 있으면 네트워크 없이 디스크에서 즉시 로드합니다.
 */
async function ensureTransformersGenerator(
  hasWebGPU: boolean,
  options?: LocalModelLoadOptions
): Promise<{ generator: TextGenPipeline; backendLabel: string; modelId: string }> {
  const targetModelId = options?.modelId || getDefaultModelId(hasWebGPU);
  const directoryHandle = options?.directoryHandle ?? null;
  const localOnly = Boolean(options?.localOnly);
  const forceCpu = Boolean(options?.forceCpu);
  const onProgress = options?.onProgress;

  if (
    cachedGenerator &&
    cachedModelId === targetModelId &&
    (!forceCpu || cachedBackendLabel.includes("CPU/WASM"))
  ) {
    return {
      generator: cachedGenerator,
      backendLabel: cachedBackendLabel,
      modelId: cachedModelId,
    };
  }

  // 다른 모델로 전환하는 경우 기존 파이프라인 메모리 해제
  if (cachedGenerator) {
    try {
      await cachedGenerator.dispose?.();
    } catch {
      // ignore
    }
    cachedGenerator = null;
    cachedModelId = "";
    cachedBackendLabel = "";
  }

  const spec = findModelSpec(targetModelId);

  onProgress?.({
    engine: "transformers-local",
    stage: "loading",
    percent: 0,
    detail: localOnly
      ? `내 폴더에서 ${spec.label} 불러오는 중...`
      : `로컬 AI 런타임 초기화 중 (${spec.label})...`,
  });

  const { env, pipeline } = await import("@huggingface/transformers");

  env.allowLocalModels = false;
  env.allowRemoteModels = true;

  if (directoryHandle) {
    env.useCustomCache = true;
    env.customCache = createDirectoryCache(directoryHandle);
    env.useBrowserCache = false;
  } else {
    env.useCustomCache = false;
    env.customCache = null;
    env.useBrowserCache = true;
  }

  if (env.backends?.onnx?.wasm) {
    const wasmDir =
      typeof chrome !== "undefined" && chrome.runtime?.getURL
        ? chrome.runtime.getURL("transformers/")
        : "/transformers/";
    env.backends.onnx.wasm.wasmPaths = wasmDir;
    // MV3 확장 페이지는 COOP/COEP(SharedArrayBuffer)가 없으므로 단일 스레드로 안전 실행
    env.backends.onnx.wasm.numThreads = 1;
  }

  const progressCallback = (info: {
    status?: string;
    file?: string;
    progress?: number;
  }) => {
    if (info.status === "progress" && typeof info.progress === "number") {
      const pct = Math.min(100, Math.max(0, Math.round(info.progress)));
      const fileLabel = info.file ? info.file.split("/").pop() : "모델 파일";
      const targetDest = directoryHandle ? "내 폴더에 저장 중" : "다운로드 중";
      onProgress?.({
        engine: "transformers-local",
        stage: "downloading",
        percent: pct,
        detail: `${spec.label} ${targetDest} (${fileLabel}: ${pct}%)`,
      });
    } else if (info.status === "initiate" || info.status === "download") {
      const fileLabel = info.file ? info.file.split("/").pop() : "모델 파일";
      onProgress?.({
        engine: "transformers-local",
        stage: "downloading",
        percent: null,
        detail: localOnly
          ? `내 폴더에서 읽는 중 (${fileLabel})...`
          : `모델 준비 중 (${fileLabel})...`,
      });
    } else if (info.status === "ready") {
      onProgress?.({
        engine: "transformers-local",
        stage: "loading",
        percent: 100,
        detail: `${spec.label} 로드 완료!`,
      });
    }
  };

  const tryLoad = async (modelId: string, device: "webgpu" | "wasm", dtype: "q4f16" | "q4") => {
    const gen = await pipeline("text-generation", modelId, {
      device,
      dtype,
      local_files_only: localOnly,
      progress_callback: progressCallback,
    });
    return gen as unknown as TextGenPipeline;
  };

  const shortName = targetModelId.split("/").pop() || targetModelId;

  if (hasWebGPU && !forceCpu) {
    try {
      cachedGenerator = await tryLoad(targetModelId, "webgpu", spec.gpuDtype);
      cachedModelId = targetModelId;
      cachedBackendLabel = `${shortName} (로컬 WebGPU · q4)`;
      return {
        generator: cachedGenerator,
        backendLabel: cachedBackendLabel,
        modelId: cachedModelId,
      };
    } catch (gpuErr) {
      // WebGPU 초기화 실패 시 CPU(WASM)로 자동 폴백
      void gpuErr;
    }
  }

  cachedGenerator = await tryLoad(targetModelId, "wasm", spec.cpuDtype);
  cachedModelId = targetModelId;
  cachedBackendLabel = `${shortName} (로컬 CPU/WASM)`;
  return {
    generator: cachedGenerator,
    backendLabel: cachedBackendLabel,
    modelId: cachedModelId,
  };
}

function isDegenerateOutput(output: string): boolean {
  const s = output.trim();
  if (!s) return true;
  // WebGPU FP16/shader NaN 버그로 느낌표('!')나 동일 기호만 반복 출력되는 경우 감지
  const stripped = s.replace(/\s+/g, "");
  if (stripped.length >= 4 && /^([!?.~*#@\-_])\1+$/.test(stripped)) {
    return true;
  }
  const bangCount = (stripped.match(/!/g) || []).length;
  if (stripped.length >= 6 && bangCount / stripped.length >= 0.7) {
    return true;
  }
  return false;
}

interface SentenceChunk {
  sentence: string;
  separator: string;
}

/**
 * 문단을 문장 단위로 분할하면서 원래의 공백·줄바꿈 구분자를 그대로 보존합니다.
 */
function splitSentencesPreservingSeparators(text: string): SentenceChunk[] {
  const chunks: SentenceChunk[] = [];
  // 마침표/물음표/느낌표 뒤 공백 또는 줄바꿈 기준으로 문장 분리
  const regex = /([^\n.!?]+(?:[.!?]+|$))(\s*)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const sentence = match[1];
    const separator = match[2] ?? "";
    if (!sentence && !separator) break;
    chunks.push({ sentence, separator });
  }
  return chunks.length > 0 ? chunks : [{ sentence: text, separator: "" }];
}

/**
 * 문장이 생기부 명사형 종결어미(받침 ㅁ: '~함.', '~음.', '~임.', '~됨.' 등)로 끝나는지 확인합니다.
 */
function hasNominalEnding(sentence: string): boolean {
  const trimmed = sentence.trim().replace(/[.!?]+$/, "");
  if (!trimmed) return false;
  const lastCode = trimmed.charCodeAt(trimmed.length - 1);
  if (lastCode < 0xac00 || lastCode > 0xd7a3) return false;
  return (lastCode - 0xac00) % 28 === 16; // 종성 ㅁ = 16
}

/**
 * 소형 모델이 생기부 명사형('~함.', '~음.')을 서술형('~합니다.', '~습니다.', '~입니다.')으로
 * 임의 변환한 경우 원래의 명사형 종결어미로 안전하게 복원합니다.
 */
function restoreNominalEndingIfNeeded(original: string, corrected: string): string {
  const origTrim = original.trim();
  const corrTrim = corrected.trim();
  if (!origTrim || !corrTrim) return corrected;

  // 원문이 명사형 종결어미가 아니었으면 그대로 둠
  if (!hasNominalEnding(origTrim)) {
    return corrTrim;
  }

  // 이미 명사형이면 그대로 반환
  if (hasNominalEnding(corrTrim)) {
    return corrTrim;
  }

  // 1) '~습니다.' / '~습니다' -> '~음.' (예: 했습니다. -> 했음., 있습니다. -> 있음., 높습니다. -> 높음.)
  const seumnidaMatch = corrTrim.match(/^(.*)습니다([.!?]*)$/);
  if (seumnidaMatch) {
    const stem = seumnidaMatch[1];
    const punct = seumnidaMatch[2] || (origTrim.endsWith(".") ? "." : "");
    return `${stem}음${punct}`;
  }

  // 2) '<받침 ㅂ>니다.' -> '<받침 ㅁ>.' (예: 합니다. -> 함., 입니다. -> 임., 됩니다. -> 됨., 보입니다. -> 보임.)
  const nidaMatch = corrTrim.match(/^(.*)([가-힣])니다([.!?]*)$/);
  if (nidaMatch) {
    const prefix = nidaMatch[1];
    const syl = nidaMatch[2];
    const punct = nidaMatch[3] || (origTrim.endsWith(".") ? "." : "");
    const code = syl.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 === 17) {
      // 종성 ㅂ(17) -> 종성 ㅁ(16)
      const nominalSyl = String.fromCharCode(code - 1);
      return `${prefix}${nominalSyl}${punct}`;
    }
  }

  // 3) '~해요.' / '~어요.' / '~아요.' / '~예요.' / '~이에요.'
  const politeYoRules: Array<[RegExp, string]> = [
    [/했어요([.!?]*)$/, "했음$1"],
    [/하였어요([.!?]*)$/, "하였음$1"],
    [/해요([.!?]*)$/, "함$1"],
    [/이에요([.!?]*)$/, "임$1"],
    [/예요([.!?]*)$/, "임$1"],
    [/돼요([.!?]*)$/, "됨$1"],
    [/되요([.!?]*)$/, "됨$1"],
    [/있어요([.!?]*)$/, "있음$1"],
    [/없어요([.!?]*)$/, "없음$1"],
  ];
  for (const [pattern, repl] of politeYoRules) {
    if (pattern.test(corrTrim)) {
      return corrTrim.replace(pattern, repl);
    }
  }

  return corrTrim;
}

async function runTransformersProofread(
  text: string,
  hasWebGPU: boolean,
  options?: LocalModelLoadOptions
): Promise<AiProofreadResult> {
  const chunks = splitSentencesPreservingSeparators(text);
  const nonEmptyCount = chunks.filter((c) => c.sentence.trim().length > 0).length;

  const runSentence = async (
    generator: TextGenPipeline,
    sentence: string,
    activeSystemPrompt: string
  ): Promise<string> => {
    const messages = [
      {
        role: "system",
        content: activeSystemPrompt,
      },
      {
        role: "user",
        content: `입력: ${sentence}\n출력:`,
      },
    ];

    const output = await generator(messages, {
      max_new_tokens: Math.min(180, Math.max(48, Math.ceil(sentence.length * 1.8))),
      do_sample: false,
      repetition_penalty: 1.15,
    });

    let assistantText = "";
    const first = output?.[0]?.generated_text;
    if (Array.isArray(first)) {
      const last = first[first.length - 1];
      assistantText = typeof last?.content === "string" ? last.content : "";
    } else if (typeof first === "string") {
      assistantText = first;
    }

    return assistantText;
  };

  const executeAllSentences = async (forceCpu: boolean) => {
    const { generator, backendLabel } = await ensureTransformersGenerator(hasWebGPU, {
      ...options,
      forceCpu,
    });

    const activeSystemPrompt = options?.systemPrompt?.trim() || DEFAULT_AI_SYSTEM_PROMPT;
    const correctedChunks: string[] = [];
    let processed = 0;

    for (const chunk of chunks) {
      const trimmed = chunk.sentence.trim();
      if (!trimmed) {
        correctedChunks.push(chunk.sentence + chunk.separator);
        continue;
      }

      processed++;
      options?.onProgress?.({
        engine: "transformers-local",
        stage: "generating",
        percent: nonEmptyCount > 1 ? Math.round((processed / nonEmptyCount) * 100) : null,
        detail: `${backendLabel} 문장 교정 중 (${processed}/${nonEmptyCount})...`,
      });

      const raw = await runSentence(generator, trimmed, activeSystemPrompt);
      if (isDegenerateOutput(raw)) {
        return { degenerate: true as const, text: "", backendLabel };
      }

      const parsed = parseAiOutput(raw, trimmed);
      // 출력 앞에 붙을 수 있는 "출력:" 접두사 및 불필요한 따옴표 정리
      const cleanedLine = parsed.correctedText
        .replace(/^(?:출력|교정|수정)\s*[:：]\s*/i, "")
        .replace(/^["'「『]|["'」』]$/g, "")
        .split(/\r?\n/)[0]
        .trim();

      const finalSentence = restoreNominalEndingIfNeeded(
        trimmed,
        cleanedLine || trimmed
      );

      // 원문 앞 공백 보존
      const leadingSpace = chunk.sentence.match(/^\s*/)?.[0] ?? "";
      correctedChunks.push(leadingSpace + finalSentence + chunk.separator);
    }

    return {
      degenerate: false as const,
      text: correctedChunks.join(""),
      backendLabel,
    };
  };

  let res = await executeAllSentences(Boolean(options?.forceCpu));
  let fallbackNotice: string | undefined;

  // WebGPU 드라이버 정밀도 오류('!!!!' 반복 등) 감지 시 CPU(WASM)로 자동 재시도
  if (hasWebGPU && !options?.forceCpu && res.degenerate) {
    options?.onProgress?.({
      engine: "transformers-local",
      stage: "loading",
      percent: null,
      detail: "WebGPU 출력 이상 감지 → CPU(WASM) 안전 모드로 자동 재실행 중...",
    });
    res = await executeAllSentences(true);
    fallbackNotice =
      "WebGPU 연산 이상('!' 반복)이 감지되어 CPU(WASM) 안전 모드로 자동 전환해 교정했습니다.";
  }

  const finalText = res.degenerate ? text : res.text;
  return {
    engineUsed: "transformers-local",
    deviceBackend: res.backendLabel,
    correctedText: finalText,
    notes:
      finalText !== text
        ? [`문장 단위(${nonEmptyCount}문장)로 맞춤법을 교정하고 생기부 명사형 어미를 유지했습니다.`]
        : [],
    fallbackNotice,
  };
}

/**
 * 사양 기반 자동 분기 + 1순위 실패 시 2순위 자동 폴백 실행기
 */
export async function runLocalAiProofread(
  text: string,
  capabilities: DeviceCapabilities,
  options?: {
    modelId?: string;
    directoryHandle?: FileSystemDirectoryHandle | null;
    localOnly?: boolean;
    forceTransformers?: boolean;
    systemPrompt?: string;
    onProgress?: (p: AiProgress) => void;
  }
): Promise<AiProofreadResult> {
  const forceTransformers = Boolean(options?.forceTransformers);
  const onProgress = options?.onProgress;

  // 1순위: 사양 충족 + Chrome 내장 AI 지원 시 우선 시도 (단, 사용자가 로컬 폴더 모델을 명시 로드한 경우 제외)
  if (
    !forceTransformers &&
    !options?.directoryHandle &&
    capabilities.recommendedTier === "chrome-builtin"
  ) {
    try {
      return await runChromeBuiltInProofread(text, options?.systemPrompt, onProgress);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      const fallbackResult = await runTransformersProofread(text, capabilities.hasWebGPU, options);
      return {
        ...fallbackResult,
        fallbackNotice: `Chrome 내장 AI 실행 실패(${reason}) → 2순위 로컬 AI로 자동 전환되었습니다.`,
      };
    }
  }

  // 2순위: 사양 미달로 1순위를 스킵했거나, Chrome 내장 AI 미지원 또는 로컬 폴더 선택 시 2순위 실행
  const result = await runTransformersProofread(text, capabilities.hasWebGPU, options);
  if (capabilities.tier1SkippedBySpec) {
    return {
      ...result,
      fallbackNotice: capabilities.tier1Reason,
    };
  }
  return result;
}

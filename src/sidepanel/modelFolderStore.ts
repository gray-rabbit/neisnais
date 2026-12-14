export interface LocalModelSpec {
  id: string;
  label: string;
  sizeHint: string;
  gpuDtype: "q4f16" | "q4";
  cpuDtype: "q4" | "q4f16";
  recommendedFor: string;
}

export const MODEL_CATALOG: LocalModelSpec[] = [
  {
    id: "onnx-community/gemma-3-1b-it-ONNX",
    label: "Gemma 3 1B (구글 경량 · 빠른 시작 추천)",
    sizeHint: "약 700 MB",
    gpuDtype: "q4",
    cpuDtype: "q4",
    recommendedFor: "빠른 다운로드 · 균형",
  },
  {
    id: "onnx-community/Qwen2.5-0.5B-Instruct",
    label: "Qwen 2.5 0.5B (초경량 · 가장 빠름)",
    sizeHint: "약 350 MB",
    gpuDtype: "q4",
    cpuDtype: "q4",
    recommendedFor: "저사양 · 초고속 테스트",
  },
  {
    id: "onnx-community/Qwen2.5-1.5B-Instruct",
    label: "Qwen 2.5 1.5B (중간형)",
    sizeHint: "약 1.0 GB",
    gpuDtype: "q4",
    cpuDtype: "q4",
    recommendedFor: "중급 PC",
  },
  {
    id: "onnx-community/EXAONE-3.5-2.4B-Instruct",
    label: "EXAONE 3.5 2.4B (한국어 특화 · 대용량)",
    sizeHint: "약 1.5 GB+",
    gpuDtype: "q4",
    cpuDtype: "q4",
    recommendedFor: "고사양 WebGPU PC",
  },
];

export interface FolderModelStatus {
  downloaded: boolean;
  sizeBytes: number;
  fileCount: number;
}

type PermissionMode = "read" | "readwrite";

interface DirectoryHandleWithPermissions extends FileSystemDirectoryHandle {
  queryPermission?: (desc: { mode: PermissionMode }) => Promise<PermissionState>;
  requestPermission?: (desc: { mode: PermissionMode }) => Promise<PermissionState>;
  values: () => AsyncIterableIterator<FileSystemHandle>;
}

const DB_NAME = "neisnais-local-ai-db";
const STORE_NAME = "handles";
const DIR_KEY = "model-root-dir";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function isDirectoryPickerSupported(): boolean {
  return typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === "function";
}

export async function saveModelDirectoryHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(handle, DIR_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getSavedModelDirectoryHandle(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(DIR_KEY);
      req.onsuccess = () => resolve((req.result as FileSystemDirectoryHandle) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function clearSavedModelDirectoryHandle(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(DIR_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function pickModelDirectory(): Promise<FileSystemDirectoryHandle> {
  const picker = (
    window as unknown as {
      showDirectoryPicker: (options?: {
        id?: string;
        mode?: PermissionMode;
      }) => Promise<FileSystemDirectoryHandle>;
    }
  ).showDirectoryPicker;

  const handle = await picker({ id: "neisnais-models", mode: "readwrite" });
  await saveModelDirectoryHandle(handle);
  return handle;
}

export async function queryDirectoryPermission(
  handle: FileSystemDirectoryHandle,
  mode: PermissionMode = "readwrite"
): Promise<boolean> {
  const h = handle as DirectoryHandleWithPermissions;
  if (typeof h.queryPermission !== "function") return true;
  try {
    return (await h.queryPermission({ mode })) === "granted";
  } catch {
    return false;
  }
}

export async function ensureDirectoryPermission(
  handle: FileSystemDirectoryHandle,
  mode: PermissionMode = "readwrite"
): Promise<boolean> {
  const h = handle as DirectoryHandleWithPermissions;
  if (typeof h.queryPermission === "function") {
    const current = await h.queryPermission({ mode });
    if (current === "granted") return true;
  }
  if (typeof h.requestPermission === "function") {
    const next = await h.requestPermission({ mode });
    return next === "granted";
  }
  return true;
}

/**
 * Hugging Face URL 또는 상대 캐시 키를 로컬 폴더 상대 경로 배열로 변환합니다.
 * 예: https://huggingface.co/onnx-community/EXAONE-3.5-2.4B-Instruct/resolve/main/onnx/model_q4f16.onnx
 *  -> ["onnx-community", "EXAONE-3.5-2.4B-Instruct", "onnx", "model_q4f16.onnx"]
 */
function requestToRelativeSegments(request: string): string[] | null {
  if (!request) return null;

  // chrome-extension:// WASM 파일 등은 로컬 모델 폴더 대상이 아님
  if (request.startsWith("chrome-extension://") || request.startsWith("blob:")) {
    return null;
  }

  let path = request;
  try {
    if (request.startsWith("http://") || request.startsWith("https://")) {
      const url = new URL(request);
      path = decodeURIComponent(url.pathname);
    }
  } catch {
    // keep original
  }

  const rawSegments = path.split("/").filter(Boolean);
  if (rawSegments.length === 0) return null;

  // Hugging Face /<org>/<repo>/resolve/<rev>/<filepath...> 정규화
  const resolveIdx = rawSegments.indexOf("resolve");
  if (resolveIdx >= 2 && resolveIdx + 2 < rawSegments.length) {
    const orgAndRepo = rawSegments.slice(0, resolveIdx);
    const fileParts = rawSegments.slice(resolveIdx + 2);
    return sanitizeSegments([...orgAndRepo, ...fileParts]);
  }

  // /models/<org>/<repo>/<filepath...> 형태
  if (rawSegments[0] === "models" && rawSegments.length > 1) {
    return sanitizeSegments(rawSegments.slice(1));
  }

  return sanitizeSegments(rawSegments);
}

function sanitizeSegments(segments: string[]): string[] {
  return segments
    .map((s) => s.replace(/[<>:"|?*]/g, "_").trim())
    .filter((s) => s.length > 0 && s !== "." && s !== "..");
}

async function getFileHandleByPath(
  root: FileSystemDirectoryHandle,
  segments: string[],
  create: boolean
): Promise<FileSystemFileHandle | null> {
  if (segments.length === 0) return null;
  let dir = root;
  try {
    for (let i = 0; i < segments.length - 1; i++) {
      dir = await dir.getDirectoryHandle(segments[i], { create });
    }
    return await dir.getFileHandle(segments[segments.length - 1], { create });
  } catch {
    return null;
  }
}

async function getSubDirectory(
  root: FileSystemDirectoryHandle,
  segments: string[]
): Promise<FileSystemDirectoryHandle | null> {
  let dir = root;
  try {
    for (const seg of segments) {
      dir = await dir.getDirectoryHandle(seg, { create: false });
    }
    return dir;
  } catch {
    return null;
  }
}

async function sumDirectoryStats(
  dir: FileSystemDirectoryHandle
): Promise<{ sizeBytes: number; fileCount: number; hasConfig: boolean; hasOnnx: boolean }> {
  let sizeBytes = 0;
  let fileCount = 0;
  let hasConfig = false;
  let hasOnnx = false;

  const iterDir = dir as DirectoryHandleWithPermissions;
  for await (const entry of iterDir.values()) {
    if (entry.kind === "file") {
      const file = await (entry as FileSystemFileHandle).getFile();
      sizeBytes += file.size;
      fileCount += 1;
      if (entry.name === "config.json") hasConfig = true;
      if (entry.name.endsWith(".onnx") || entry.name.endsWith(".onnx_data")) hasOnnx = true;
    } else if (entry.kind === "directory") {
      const sub = await sumDirectoryStats(entry as FileSystemDirectoryHandle);
      sizeBytes += sub.sizeBytes;
      fileCount += sub.fileCount;
      if (sub.hasConfig) hasConfig = true;
      if (sub.hasOnnx) hasOnnx = true;
    }
  }
  return { sizeBytes, fileCount, hasConfig, hasOnnx };
}

/**
 * 선택한 PC 폴더 안에 어떤 모델들이 이미 다운로드되어 있는지 스캔합니다.
 */
export async function scanDownloadedModels(
  rootHandle: FileSystemDirectoryHandle
): Promise<Record<string, FolderModelStatus>> {
  const result: Record<string, FolderModelStatus> = {};

  for (const model of MODEL_CATALOG) {
    const [org, repo] = model.id.split("/");
    // 1) <root>/<org>/<repo> 확인, 2) <root>/<repo> 확인
    const dir =
      (await getSubDirectory(rootHandle, [org, repo])) ??
      (await getSubDirectory(rootHandle, [repo]));

    if (!dir) {
      result[model.id] = { downloaded: false, sizeBytes: 0, fileCount: 0 };
      continue;
    }

    try {
      const stats = await sumDirectoryStats(dir);
      result[model.id] = {
        downloaded: stats.hasConfig && stats.hasOnnx,
        sizeBytes: stats.sizeBytes,
        fileCount: stats.fileCount,
      };
    } catch {
      result[model.id] = { downloaded: false, sizeBytes: 0, fileCount: 0 };
    }
  }

  return result;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 MB";
  const gb = bytes / 1e9;
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  return `${Math.round(bytes / 1e6)} MB`;
}

function guessContentType(filename: string): string {
  if (filename.endsWith(".json")) return "application/json";
  if (filename.endsWith(".txt")) return "text/plain";
  return "application/octet-stream";
}

/**
 * Transformers.js의 env.customCache에 연결되는 로컬 폴더 캐시 어댑터입니다.
 * - match(): 내 PC 폴더에 파일이 있으면 네트워크 없이 디스크에서 즉시 반환
 * - put(): 다운로드된 모델 파일을 내 PC 폴더에 스트리밍 저장
 */
export function createDirectoryCache(rootHandle: FileSystemDirectoryHandle) {
  return {
    async match(request: string): Promise<Response | undefined> {
      const segments = requestToRelativeSegments(request);
      if (!segments) return undefined;

      // 1) <root>/<org>/<repo>/<file...>
      let fileHandle = await getFileHandleByPath(rootHandle, segments, false);

      // 2) 사용자가 <repo> 폴더를 직접 넣었거나 상위 org를 생략한 경우 <root>/<repo>/<file...>
      if (!fileHandle && segments.length >= 3) {
        fileHandle = await getFileHandleByPath(rootHandle, segments.slice(1), false);
      }

      // 3) 사용자가 특정 모델 폴더 자체를 선택한 경우 <root>/<file...>
      if (!fileHandle && segments.length >= 3) {
        fileHandle = await getFileHandleByPath(rootHandle, segments.slice(2), false);
      }

      if (!fileHandle) return undefined;

      const file = await fileHandle.getFile();
      if (file.size === 0) return undefined;

      const filename = segments[segments.length - 1];
      return new Response(file, {
        status: 200,
        headers: {
          "content-length": String(file.size),
          "content-type": guessContentType(filename),
        },
      });
    },

    async put(
      request: string,
      response: Response,
      progress_callback?: (data: { progress: number; loaded: number; total: number }) => void
    ): Promise<void> {
      const segments = requestToRelativeSegments(request);
      if (!segments) return;

      const fileHandle = await getFileHandleByPath(rootHandle, segments, true);
      if (!fileHandle) return;

      const writable = await fileHandle.createWritable();
      const total = Number(response.headers.get("content-length") || "0");
      let loaded = 0;

      try {
        if (response.body) {
          const reader = response.body.getReader();
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              await writable.write(value);
              loaded += value.byteLength;
              if (progress_callback && total > 0) {
                progress_callback({
                  progress: (loaded / total) * 100,
                  loaded,
                  total,
                });
              }
            }
          }
        } else {
          const buf = await response.arrayBuffer();
          await writable.write(buf);
          loaded = buf.byteLength;
          if (progress_callback && total > 0) {
            progress_callback({ progress: 100, loaded, total });
          }
        }
        await writable.close();
      } catch (err) {
        try {
          await writable.abort();
        } catch {
          // ignore
        }
        throw err;
      }
    },
  };
}

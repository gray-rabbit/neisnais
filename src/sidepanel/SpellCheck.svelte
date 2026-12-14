<script lang="ts">
  import { onMount } from "svelte";
  import {
    applyAllSuggestions,
    checkKoreanSpelling,
    getDictionaryError,
    initKoreanDictionary,
    isDictionaryReady,
    type SpellIssue,
  } from "./spellcheck";
  import {
    DEFAULT_AI_SYSTEM_PROMPT,
    detectDeviceCapabilities,
    getDefaultModelId,
    getLoadedBackendLabel,
    getLoadedModelId,
    prepareLocalModel,
    runLocalAiProofread,
    type AiProgress,
    type AiProofreadResult,
    type DeviceCapabilities,
  } from "./localAi";
  import {
    ensureDirectoryPermission,
    formatBytes,
    getSavedModelDirectoryHandle,
    isDirectoryPickerSupported,
    MODEL_CATALOG,
    pickModelDirectory,
    queryDirectoryPermission,
    scanDownloadedModels,
    type FolderModelStatus,
  } from "./modelFolderStore";

  let { autoOpenModal = false }: { autoOpenModal?: boolean } = $props();

  let inputText = $state("");
  let checked = $state(false);
  let issues = $state<SpellIssue[]>([]);
  let dictState = $state<"loading" | "ready" | "error">(
    isDictionaryReady() ? "ready" : "loading"
  );
  let dictError = $state("");

  // 로컬 AI 문맥 검사 상태 (1순위 Chrome 내장 AI -> 실패/사양미달 시 2순위 로컬 폴더/다운로드 AI)
  let capabilities = $state<DeviceCapabilities | null>(null);
  let selectedModelId = $state(MODEL_CATALOG[0].id);
  let modelDirHandle = $state<FileSystemDirectoryHandle | null>(null);
  let modelDirGranted = $state(false);
  let folderModels = $state<Record<string, FolderModelStatus>>({});
  let loadedModelId = $state(getLoadedModelId());
  let loadedBackendLabel = $state(getLoadedBackendLabel());
  let modelBusy = $state(false);
  let aiRunning = $state(false);
  let aiProgress = $state<AiProgress | null>(null);
  let aiResult = $state<AiProofreadResult | null>(null);
  let aiError = $state("");
  let batchModalError = $state("");
  const canPickFolder = isDirectoryPickerSupported();

  const PROMPT_STORAGE_KEY = "neisnais_ai_system_prompt";
  const initialSavedPrompt =
    typeof localStorage !== "undefined"
      ? localStorage.getItem(PROMPT_STORAGE_KEY) || DEFAULT_AI_SYSTEM_PROMPT
      : DEFAULT_AI_SYSTEM_PROMPT;
  let customPrompt = $state(initialSavedPrompt);
  let showPromptEditor = $state(false);
  let promptDraft = $state(initialSavedPrompt);
  let promptSavedNotice = $state("");

  function togglePromptEditor() {
    if (!showPromptEditor) {
      promptDraft = customPrompt;
      promptSavedNotice = "";
    }
    showPromptEditor = !showPromptEditor;
  }

  function saveCustomPrompt() {
    const next = promptDraft.trim() || DEFAULT_AI_SYSTEM_PROMPT;
    customPrompt = next;
    promptDraft = next;
    try {
      localStorage.setItem(PROMPT_STORAGE_KEY, next);
    } catch {
      // ignore storage error
    }
    promptSavedNotice = "✅ 프롬프트가 저장되었습니다.";
    setTimeout(() => {
      promptSavedNotice = "";
    }, 2500);
  }

  function resetDefaultPrompt() {
    customPrompt = DEFAULT_AI_SYSTEM_PROMPT;
    promptDraft = DEFAULT_AI_SYSTEM_PROMPT;
    try {
      localStorage.removeItem(PROMPT_STORAGE_KEY);
    } catch {
      // ignore
    }
    promptSavedNotice = "🔄 생기부 맞춤법 기본 프롬프트로 복원했습니다.";
    setTimeout(() => {
      promptSavedNotice = "";
    }, 2500);
  }

  function applyBestSuggestionsForBatch(text: string): {
    correctedText: string;
    issueCount: number;
  } {
    const found = checkKoreanSpelling(text);
    const applicable = found
      .filter((i) => {
        if (i.category === "생기부 문체") return false;
        if (i.category === "사전 오타") {
          return Boolean(i.suggestions && i.suggestions.length > 0 && i.suggestions[0] !== i.original);
        }
        return i.suggestion !== i.original;
      })
      .sort((a, b) => b.start - a.start);

    let out = text;
    let lastStart = Infinity;
    for (const issue of applicable) {
      if (issue.end > lastStart) continue;
      const repl =
        issue.category === "사전 오타" && issue.suggestions?.[0]
          ? issue.suggestions[0]
          : issue.suggestion;
      out = out.slice(0, issue.start) + repl + out.slice(issue.end);
      lastStart = issue.start;
    }
    return { correctedText: out, issueCount: found.length };
  }

  async function openBatchSpellModal() {
    batchModalError = "";
    try {
      const tabs = await chrome.tabs.query({
        url: "https://*.neis.go.kr/*",
      });
      const targetTab =
        tabs.find((t) => t.active && t.url && !t.url.includes("open.neis.go.kr")) ??
        tabs.find((t) => t.url && !t.url.includes("open.neis.go.kr"));

      if (!targetTab?.id) {
        batchModalError = "열려 있는 NEIS 탭을 찾지 못했습니다. 먼저 NEIS에 접속해 주세요.";
        return;
      }

      await new Promise<void>((resolve, reject) => {
        chrome.tabs.sendMessage(
          targetTab.id!,
          { type: "NEISNAIS_OPEN_BATCH_MODAL" },
          (res) => {
            if (chrome.runtime.lastError || !res?.ok) {
              reject(
                new Error(
                  "NEIS 페이지와 연결되지 않았습니다. NEIS 페이지를 새로고침(F5)한 뒤 다시 눌러주세요."
                )
              );
              return;
            }
            resolve();
          }
        );
      });
    } catch (e) {
      batchModalError = e instanceof Error ? e.message : String(e);
    }
  }

  const SAMPLE_TEXT =
    "학겨 수업시간에 적극적이게 참여하며 모둠활동에서 맡은 역활을 성실히 수행하엿음. 선새님과 칭구들과 교우관계가 원만하고 발표할때 자신의 생각을 잘 표현할수있음. 몇일 동안 준비한 과제도  완성도가 높았슴. 감기가 얼른 낳기를 바랍니다.";

  async function refreshFolderScan(handle: FileSystemDirectoryHandle) {
    try {
      folderModels = await scanDownloadedModels(handle);
    } catch {
      folderModels = {};
    }
  }

  onMount(() => {
    const capPromise = detectDeviceCapabilities().then((cap) => {
      capabilities = cap;
      if (!loadedModelId) {
        selectedModelId = getDefaultModelId(cap.hasWebGPU);
      }
    });

    const folderPromise = getSavedModelDirectoryHandle().then(async (saved) => {
      if (saved) {
        modelDirHandle = saved;
        const ok = await queryDirectoryPermission(saved, "readwrite");
        modelDirGranted = ok;
        if (ok) {
          await refreshFolderScan(saved);
        }
      }
    });

    if (!isDictionaryReady()) {
      dictState = "loading";
      initKoreanDictionary().then((ok) => {
        dictState = ok ? "ready" : "error";
        dictError = ok ? "" : getDictionaryError();
      });
    }

    void Promise.all([capPromise, folderPromise]);

    if (autoOpenModal) {
      void openBatchSpellModal();
    }

    // NEIS 모달창에서 보내는 일괄 맞춤법 검사 & 프롬프트 동기화 요청 처리
    const onMessage = (
      message: {
        type?: string;
        mode?: "fast" | "ai";
        customPrompt?: string;
        items?: Array<{ rowIndex: number; text: string }>;
      },
      _sender: chrome.runtime.MessageSender,
      sendResponse: (res?: unknown) => void
    ) => {
      if (message?.type === "NEISNAIS_GET_PROMPT") {
        sendResponse({
          ok: true,
          prompt: customPrompt,
          defaultPrompt: DEFAULT_AI_SYSTEM_PROMPT,
        });
        return;
      }

      if (message?.type === "NEISNAIS_SET_PROMPT") {
        const next = message.customPrompt?.trim() || DEFAULT_AI_SYSTEM_PROMPT;
        customPrompt = next;
        promptDraft = next;
        try {
          if (next === DEFAULT_AI_SYSTEM_PROMPT) {
            localStorage.removeItem(PROMPT_STORAGE_KEY);
          } else {
            localStorage.setItem(PROMPT_STORAGE_KEY, next);
          }
        } catch {
          // ignore
        }
        sendResponse({ ok: true, prompt: customPrompt });
        return;
      }

      if (message?.type !== "NEISNAIS_BATCH_SPELLCHECK") return;

      (async () => {
        try {
          const items = Array.isArray(message.items) ? message.items : [];
          if (message.mode === "ai") {
            const cap = capabilities ?? (await detectDeviceCapabilities());
            capabilities = cap;

            // 이미 메모리에 로드된 모델이 있으면 그대로 사용하고,
            // 없으면 폴더 모델이 준비된 경우에만 로드하거나 안내 메시지 반환
            const activeHandle = modelDirHandle && modelDirGranted ? modelDirHandle : null;
            const isAlreadyInFolder = Boolean(folderModels[selectedModelId]?.downloaded);
            const targetModelId = loadedModelId || selectedModelId;

            if (!loadedModelId && !activeHandle && cap.recommendedTier !== "chrome-builtin") {
              sendResponse({
                ok: false,
                error:
                  "사이드패널에서 먼저 로컬 AI 모델을 [⚡ 내 폴더에서 바로 로드] 또는 [⬇️ 내 폴더에 다운로드 & 로드]로 불러온 뒤 실행해 주세요.",
              });
              return;
            }

            const activePrompt = message.customPrompt?.trim() || customPrompt;
            const results: Array<{ rowIndex: number; correctedText: string; issueCount: number }> = [];
            for (const item of items) {
              const res = await runLocalAiProofread(item.text, cap, {
                modelId: targetModelId,
                directoryHandle: activeHandle,
                localOnly: Boolean(activeHandle && isAlreadyInFolder),
                forceTransformers: Boolean(loadedModelId || activeHandle),
                systemPrompt: activePrompt,
                onProgress: (p) => {
                  aiProgress = p;
                },
              });
              loadedModelId = getLoadedModelId();
              loadedBackendLabel = getLoadedBackendLabel();
              results.push({
                rowIndex: item.rowIndex,
                correctedText: res.correctedText,
                issueCount: res.correctedText !== item.text ? 1 : 0,
              });
            }
            aiProgress = null;
            sendResponse({ ok: true, results });
          } else {
            if (!isDictionaryReady() && dictState !== "error") {
              dictState = "loading";
              const ok = await initKoreanDictionary();
              dictState = ok ? "ready" : "error";
              dictError = ok ? "" : getDictionaryError();
            }
            const results = items.map((item) => ({
              rowIndex: item.rowIndex,
              ...applyBestSuggestionsForBatch(item.text),
            }));
            sendResponse({ ok: true, results });
          }
        } catch (err) {
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      })();

      return true;
    };

    chrome.runtime.onMessage.addListener(onMessage);
    return () => {
      chrome.runtime.onMessage.removeListener(onMessage);
    };
  });

  async function chooseModelFolder() {
    aiError = "";
    try {
      const handle = await pickModelDirectory();
      modelDirHandle = handle;
      modelDirGranted = true;
      await refreshFolderScan(handle);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      aiError = e instanceof Error ? e.message : String(e);
    }
  }

  async function ensureFolderReady(): Promise<FileSystemDirectoryHandle | null> {
    if (!canPickFolder) return null;
    if (!modelDirHandle) {
      const handle = await pickModelDirectory();
      modelDirHandle = handle;
      modelDirGranted = true;
      await refreshFolderScan(handle);
      return handle;
    }
    const ok = await ensureDirectoryPermission(modelDirHandle, "readwrite");
    modelDirGranted = ok;
    if (!ok) {
      throw new Error("선택한 폴더의 읽기/쓰기 권한이 필요합니다.");
    }
    await refreshFolderScan(modelDirHandle);
    return modelDirHandle;
  }

  async function downloadOrLoadSelectedModel(localOnly: boolean) {
    if (modelBusy || aiRunning) return;
    aiError = "";
    modelBusy = true;

    try {
      const handle = await ensureFolderReady();
      const cap = capabilities ?? (await detectDeviceCapabilities());
      capabilities = cap;

      const res = await prepareLocalModel(cap.hasWebGPU, {
        modelId: selectedModelId,
        directoryHandle: handle,
        localOnly,
        onProgress: (p) => {
          aiProgress = p;
        },
      });
      loadedModelId = res.modelId;
      loadedBackendLabel = res.backendLabel;
      if (handle) {
        await refreshFolderScan(handle);
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      aiError = e instanceof Error ? e.message : String(e);
    } finally {
      modelBusy = false;
      aiProgress = null;
    }
  }

  async function runCheck() {
    if (!isDictionaryReady() && dictState !== "error") {
      dictState = "loading";
      const ok = await initKoreanDictionary();
      dictState = ok ? "ready" : "error";
      dictError = ok ? "" : getDictionaryError();
    }
    issues = checkKoreanSpelling(inputText);
    checked = true;
  }

  async function runAiCheck(forceTransformers = false) {
    if (!inputText.trim() || aiRunning || modelBusy) return;
    aiRunning = true;
    aiError = "";
    aiResult = null;
    aiProgress = {
      engine:
        !forceTransformers &&
        !modelDirHandle &&
        capabilities?.recommendedTier === "chrome-builtin"
          ? "chrome-builtin"
          : "transformers-local",
      stage: "checking",
      percent: null,
      detail: "로컬 AI 엔진 준비 중...",
    };

    try {
      const cap = capabilities ?? (await detectDeviceCapabilities());
      capabilities = cap;

      let activeHandle: FileSystemDirectoryHandle | null = null;
      if (modelDirHandle) {
        const ok = await ensureDirectoryPermission(modelDirHandle, "readwrite");
        modelDirGranted = ok;
        if (ok) activeHandle = modelDirHandle;
      }

      const isAlreadyInFolder = Boolean(folderModels[selectedModelId]?.downloaded);

      aiResult = await runLocalAiProofread(inputText, cap, {
        modelId: selectedModelId,
        directoryHandle: activeHandle,
        localOnly: Boolean(activeHandle && isAlreadyInFolder),
        forceTransformers: forceTransformers || Boolean(activeHandle),
        systemPrompt: customPrompt,
        onProgress: (p) => {
          aiProgress = p;
        },
      });
      loadedModelId = getLoadedModelId();
      loadedBackendLabel = getLoadedBackendLabel();
      if (activeHandle) {
        await refreshFolderScan(activeHandle);
      }
    } catch (e) {
      aiError = e instanceof Error ? e.message : String(e);
    } finally {
      aiRunning = false;
      aiProgress = null;
    }
  }

  let selectedModelFolderInfo = $derived(folderModels[selectedModelId]);

  function applyAiCorrectedText() {
    if (!aiResult?.correctedText) return;
    inputText = aiResult.correctedText;
    aiResult = null;
    runCheck();
  }

  function applyReplacement(issue: SpellIssue, replacement: string) {
    if (issue.category === "생기부 문체" || replacement === issue.original) {
      return;
    }
    inputText =
      inputText.slice(0, issue.start) +
      replacement +
      inputText.slice(issue.end);
    runCheck();
  }

  function applyAll() {
    inputText = applyAllSuggestions(inputText, issues);
    runCheck();
  }

  function fillSample() {
    inputText = SAMPLE_TEXT;
    checked = false;
    issues = [];
    aiResult = null;
    aiError = "";
  }

  function clearAll() {
    inputText = "";
    checked = false;
    issues = [];
    aiResult = null;
    aiError = "";
  }

  let applicableCount = $derived(
    issues.filter(
      (i) =>
        i.category !== "생기부 문체" &&
        i.category !== "사전 오타" &&
        i.suggestion !== i.original
    ).length
  );
</script>

<div class="spell-container">
  <div class="info-banner">
    {#if dictState === "loading"}
      <span>⏳ 로컬 한국어 사전 초기화 중... (외부 전송 없음)</span>
    {:else if dictState === "ready"}
      <span>🔒 100% 로컬 검사 (한국어 사전 + 생기부 규칙 활성)</span>
    {:else}
      <span>⚠️ 사전 로드 실패({dictError}) — 규칙 엔진으로 동작</span>
    {/if}
  </div>

  <div class="batch-launch-box">
    <button type="button" class="batch-launch-btn" onclick={openBatchSpellModal}>
      📝 NEIS 일괄 입력 모달 다시 열기
    </button>
    {#if batchModalError}
      <p class="batch-error">⚠️ {batchModalError}</p>
    {/if}
  </div>

  <div class="editor-box">
    <div class="editor-header">
      <label for="spell-input" class="editor-label">검사할 텍스트</label>
      <div class="mini-actions">
        <button type="button" class="mini-btn" onclick={fillSample}>
          예시 넣기
        </button>
        <button type="button" class="mini-btn" onclick={clearAll}>
          지우기
        </button>
      </div>
    </div>

    <textarea
      id="spell-input"
      bind:value={inputText}
      rows="7"
      placeholder="여기에 성적·생기부 문장을 붙여넣고 [점검하기]를 눌러주세요."
    ></textarea>

    <div class="footer-row">
      <span class="char-count">{inputText.length}자</span>
      <div class="action-btns">
        <button type="button" class="check-btn" onclick={runCheck}>
          🔍 빠른 점검
        </button>
        <button
          type="button"
          class="ai-btn"
          disabled={aiRunning || modelBusy || !inputText.trim()}
          onclick={() => runAiCheck(false)}
        >
          {aiRunning ? "⏳ AI 분석 중..." : "✨ AI 문맥 검사"}
        </button>
      </div>
    </div>
  </div>

  {#if capabilities}
    <div class="ai-status-card">
      <div class="ai-status-top">
        <span class="ai-tier-badge" data-tier={capabilities.recommendedTier}>
          {#if capabilities.recommendedTier === "chrome-builtin" && !modelDirHandle}
            1순위 · Chrome 내장 AI
          {:else if capabilities.recommendedTier === "transformers-local" || modelDirHandle}
            2순위 · 로컬 폴더/다운로드 AI
          {:else}
            저사양 PC · 사전 모드 권장
          {/if}
        </span>
        <span class="spec-text">{capabilities.summary}</span>
      </div>

      <div class="model-panel">
        <div class="model-row">
          <label for="model-select" class="model-label">로컬 모델</label>
          <select
            id="model-select"
            class="model-select"
            bind:value={selectedModelId}
            disabled={modelBusy || aiRunning}
          >
            {#each MODEL_CATALOG as m}
              {@const info = folderModels[m.id]}
              <option value={m.id}>
                {m.label} ({info?.downloaded ? `✅ 폴더 저장됨 · ${formatBytes(info.sizeBytes)}` : m.sizeHint})
              </option>
            {/each}
          </select>
        </div>

        {#if canPickFolder}
          <div class="folder-row">
            <span class="folder-name" title={modelDirHandle?.name || ""}>
              {#if modelDirHandle}
                📂 {modelDirHandle.name}{modelDirGranted ? "" : " (권한 확인 필요)"}
              {:else}
                📂 저장 폴더 미지정 (내 PC 폴더에 저장 가능)
              {/if}
            </span>
            <button
              type="button"
              class="mini-btn"
              disabled={modelBusy || aiRunning}
              onclick={chooseModelFolder}
            >
              {modelDirHandle ? "폴더 변경" : "폴더 선택"}
            </button>
          </div>
        {/if}

        <div class="model-actions">
          {#if selectedModelFolderInfo?.downloaded}
            <button
              type="button"
              class="model-action-btn load-btn"
              disabled={modelBusy || aiRunning}
              onclick={() => downloadOrLoadSelectedModel(true)}
            >
              {modelBusy ? "⏳ 로딩 중..." : "⚡ 내 폴더에서 바로 로드"}
            </button>
            <button
              type="button"
              class="mini-btn"
              disabled={modelBusy || aiRunning}
              onclick={() => downloadOrLoadSelectedModel(false)}
            >
              이어받기
            </button>
          {:else}
            <button
              type="button"
              class="model-action-btn dl-btn"
              disabled={modelBusy || aiRunning}
              onclick={() => downloadOrLoadSelectedModel(false)}
            >
              {modelBusy ? "⏳ 다운로드 중..." : "⬇️ 내 폴더에 다운로드 & 로드"}
            </button>
          {/if}

          {#if loadedModelId === selectedModelId && loadedBackendLabel}
            <span class="loaded-pill">🟢 로드됨</span>
          {/if}

          <button
            type="button"
            class="mini-btn prompt-toggle-btn"
            onclick={togglePromptEditor}
          >
            {showPromptEditor ? "프롬프트 닫기" : "📝 프롬프트 수정"}
          </button>
        </div>

        {#if showPromptEditor}
          <div class="prompt-editor-box">
            <label for="ai-prompt-input" class="prompt-editor-label">
              AI 맞춤법 검사 프롬프트 (생기부 규칙 적용)
            </label>
            <textarea
              id="ai-prompt-input"
              class="prompt-textarea"
              rows="5"
              bind:value={promptDraft}
            ></textarea>
            <div class="prompt-editor-actions">
              <button type="button" class="mini-btn" onclick={resetDefaultPrompt}>
                기본값 복원
              </button>
              <button type="button" class="prompt-save-btn" onclick={saveCustomPrompt}>
                프롬프트 저장
              </button>
            </div>
            {#if promptSavedNotice}
              <p class="prompt-saved-msg">{promptSavedNotice}</p>
            {/if}
          </div>
        {/if}
      </div>

      {#if (aiRunning || modelBusy) && aiProgress}
        <div class="progress-wrap">
          <div class="progress-label">{aiProgress.detail}</div>
          <div class="progress-track">
            <div
              class="progress-bar"
              class:indeterminate={aiProgress.percent === null}
              style={aiProgress.percent !== null ? `width: ${aiProgress.percent}%` : ""}
            ></div>
          </div>
        </div>
      {/if}

      {#if aiError}
        <p class="ai-error">⚠️ 로컬 AI 오류: {aiError}</p>
      {/if}

      {#if aiResult}
        <div class="ai-result-box">
          <div class="ai-result-header">
            <span class="ai-engine-tag">✨ {aiResult.deviceBackend}</span>
            <button type="button" class="apply-all-btn" onclick={applyAiCorrectedText}>
              교정문 적용
            </button>
          </div>
          {#if aiResult.fallbackNotice}
            <p class="fallback-notice">ℹ️ {aiResult.fallbackNotice}</p>
          {/if}
          <div class="ai-corrected-text">{aiResult.correctedText}</div>
          {#if aiResult.notes.length > 0}
            <ul class="ai-notes">
              {#each aiResult.notes as note}
                <li>{note}</li>
              {/each}
            </ul>
          {/if}
        </div>
      {/if}
    </div>
  {/if}

  {#if checked}
    <div class="result-box">
      <div class="result-header">
        {#if issues.length === 0}
          <p class="result-ok">✅ 발견된 맞춤법·표기 오류가 없습니다.</p>
        {:else}
          <p class="result-title">확인 필요 항목 ({issues.length}건)</p>
          {#if applicableCount > 0}
            <button type="button" class="apply-all-btn" onclick={applyAll}>
              전체 자동 수정 ({applicableCount})
            </button>
          {/if}
        {/if}
      </div>

      {#if issues.length > 0}
        <div class="issue-list">
          {#each issues as issue (issue.id)}
            <div class="issue-card">
              <div class="issue-top">
                <span class="badge" data-category={issue.category}>{issue.category}</span>
                <div class="diff-text">
                  <span class="orig">{issue.original === " " ? "(공백)" : issue.original}</span>
                  {#if issue.category !== "생기부 문체" && issue.category !== "사전 오타" && issue.suggestion !== issue.original}
                    <span class="arrow">→</span>
                    <span class="sugg">
                      {issue.suggestion === "" ? "(삭제)" : issue.suggestion}
                    </span>
                  {/if}
                </div>
                {#if issue.category !== "생기부 문체" && issue.category !== "사전 오타" && issue.suggestion !== issue.original}
                  <button
                    type="button"
                    class="apply-btn"
                    onclick={() => applyReplacement(issue, issue.suggestion)}
                  >
                    적용
                  </button>
                {/if}
              </div>
              {#if issue.category === "사전 오타" && issue.suggestions && issue.suggestions.length > 0}
                <div class="suggestion-chips">
                  {#each issue.suggestions as sug}
                    <button
                      type="button"
                      class="chip-btn"
                      onclick={() => applyReplacement(issue, sug)}
                    >
                      {sug}
                    </button>
                  {/each}
                </div>
              {/if}
              <p class="reason">{issue.reason}</p>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .spell-container {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .info-banner {
    padding: 8px 12px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.16);
    border: 1px solid rgba(255, 255, 255, 0.25);
    font-size: 12px;
    font-weight: 600;
    color: #fff;
    text-align: center;
  }

  .editor-box {
    background: rgba(255, 255, 255, 0.95);
    border-radius: 14px;
    padding: 12px;
    color: #1e293b;
    display: flex;
    flex-direction: column;
    gap: 8px;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
  }

  .editor-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .editor-label {
    font-size: 13px;
    font-weight: 700;
    color: #334155;
  }

  .mini-actions {
    display: flex;
    gap: 6px;
  }

  .mini-btn {
    padding: 3px 8px;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #475569;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
  }

  .mini-btn:hover {
    background: #e2e8f0;
  }

  textarea {
    width: 100%;
    box-sizing: border-box;
    border: 1.5px solid #cbd5e1;
    border-radius: 10px;
    padding: 10px;
    font-size: 13px;
    line-height: 1.6;
    font-family: inherit;
    color: #0f172a;
    resize: vertical;
    background: #fff;
  }

  textarea:focus {
    outline: none;
    border-color: #6366f1;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15);
  }

  .footer-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .char-count {
    font-size: 12px;
    color: #64748b;
  }

  .check-btn {
    padding: 8px 18px;
    border: none;
    border-radius: 10px;
    background: linear-gradient(135deg, #4f46e5 0%, #2563eb 100%);
    color: #fff;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 3px 10px rgba(37, 99, 235, 0.3);
  }

  .check-btn:hover {
    opacity: 0.94;
  }

  .result-box {
    background: rgba(255, 255, 255, 0.95);
    border-radius: 14px;
    padding: 12px;
    color: #1e293b;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
  }

  .result-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
  }

  .result-title {
    margin: 0;
    font-size: 14px;
    font-weight: 700;
    color: #0f172a;
  }

  .result-ok {
    margin: 0;
    font-size: 13px;
    font-weight: 700;
    color: #15803d;
  }

  .apply-all-btn {
    padding: 5px 10px;
    border: none;
    border-radius: 8px;
    background: #16a34a;
    color: #fff;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }

  .issue-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .issue-card {
    padding: 10px;
    border-radius: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
  }

  .issue-top {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .badge {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 999px;
    background: #e2e8f0;
    color: #334155;
  }

  .badge[data-category="사전 오타"] {
    background: #ffedd5;
    color: #9a3412;
  }

  .badge[data-category="맞춤법"] {
    background: #fee2e2;
    color: #991b1b;
  }

  .badge[data-category="띄어쓰기"] {
    background: #fef3c7;
    color: #92400e;
  }

  .badge[data-category="문장부호"] {
    background: #e0f2fe;
    color: #075985;
  }

  .badge[data-category="생기부 문체"] {
    background: #ede9fe;
    color: #5b21b6;
  }

  .badge[data-category="오타 의심"] {
    background: #fce7f3;
    color: #9d174d;
  }

  .diff-text {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 13px;
    font-weight: 600;
  }

  .orig {
    color: #dc2626;
    text-decoration: line-through;
  }

  .arrow {
    color: #64748b;
  }

  .sugg {
    color: #16a34a;
  }

  .apply-btn {
    padding: 3px 9px;
    border: none;
    border-radius: 6px;
    background: #2563eb;
    color: #fff;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
  }

  .suggestion-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 6px;
  }

  .chip-btn {
    padding: 3px 9px;
    border: 1px solid #86efac;
    border-radius: 999px;
    background: #f0fdf4;
    color: #166534;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }

  .chip-btn:hover {
    background: #dcfce7;
  }

  .reason {
    margin: 5px 0 0 0;
    font-size: 12px;
    color: #475569;
    line-height: 1.4;
  }

  .action-btns {
    display: flex;
    gap: 6px;
  }

  .ai-btn {
    padding: 8px 13px;
    border: none;
    border-radius: 10px;
    background: linear-gradient(135deg, #7c3aed 0%, #db2777 100%);
    color: #fff;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 3px 10px rgba(124, 58, 237, 0.28);
  }

  .ai-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    box-shadow: none;
  }

  .ai-status-card {
    background: rgba(255, 255, 255, 0.94);
    border-radius: 14px;
    padding: 10px 12px;
    color: #1e293b;
    display: flex;
    flex-direction: column;
    gap: 6px;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.1);
  }

  .ai-status-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
  }

  .ai-tier-badge {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
    background: #ede9fe;
    color: #5b21b6;
  }

  .ai-tier-badge[data-tier="chrome-builtin"] {
    background: #dcfce7;
    color: #166534;
  }

  .ai-tier-badge[data-tier="transformers-local"] {
    background: #e0e7ff;
    color: #3730a3;
  }

  .ai-tier-badge[data-tier="dictionary-only"] {
    background: #fef3c7;
    color: #92400e;
  }

  .spec-text {
    font-size: 11px;
    color: #64748b;
    font-weight: 600;
  }

  .progress-wrap {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 2px;
  }

  .progress-label {
    font-size: 11.5px;
    font-weight: 600;
    color: #4f46e5;
  }

  .progress-track {
    width: 100%;
    height: 7px;
    border-radius: 999px;
    background: #e2e8f0;
    overflow: hidden;
  }

  .progress-bar {
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, #6366f1, #ec4899);
    transition: width 0.2s ease;
  }

  .progress-bar.indeterminate {
    width: 45%;
    animation: slideBar 1.2s infinite ease-in-out;
  }

  @keyframes slideBar {
    0% {
      transform: translateX(-100%);
    }
    100% {
      transform: translateX(260%);
    }
  }

  .ai-error {
    margin: 2px 0 0 0;
    font-size: 12px;
    font-weight: 600;
    color: #dc2626;
  }

  .ai-result-box {
    margin-top: 4px;
    padding: 10px;
    border-radius: 10px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .ai-result-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .ai-engine-tag {
    font-size: 12px;
    font-weight: 700;
    color: #4f46e5;
  }

  .fallback-notice {
    margin: 0;
    font-size: 11px;
    color: #64748b;
  }

  .ai-corrected-text {
    padding: 8px 10px;
    border-radius: 8px;
    background: #fff;
    border: 1px solid #e2e8f0;
    font-size: 13px;
    line-height: 1.55;
    color: #0f172a;
    white-space: pre-wrap;
  }

  .ai-notes {
    margin: 0;
    padding-left: 16px;
    font-size: 11.5px;
    color: #475569;
    line-height: 1.45;
  }

  .model-panel {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    border-radius: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
  }

  .model-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .model-label {
    font-size: 11.5px;
    font-weight: 700;
    color: #334155;
    white-space: nowrap;
  }

  .model-select {
    flex: 1;
    min-width: 0;
    padding: 4px 6px;
    border-radius: 7px;
    border: 1px solid #cbd5e1;
    background: #fff;
    color: #0f172a;
    font-size: 11.5px;
    font-weight: 600;
  }

  .folder-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .folder-name {
    font-size: 11.5px;
    color: #475569;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .model-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .model-action-btn {
    padding: 5px 10px;
    border: none;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 700;
    color: #fff;
    cursor: pointer;
  }

  .model-action-btn.dl-btn {
    background: #4f46e5;
  }

  .model-action-btn.load-btn {
    background: #0d9488;
  }

  .model-action-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .loaded-pill {
    font-size: 11px;
    font-weight: 700;
    color: #15803d;
    background: #dcfce7;
    padding: 2px 7px;
    border-radius: 999px;
  }

  .batch-launch-box {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .batch-launch-btn {
    width: 100%;
    padding: 11px 14px;
    border: none;
    border-radius: 12px;
    background: linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%);
    color: #ffffff;
    font-size: 13.5px;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(14, 165, 233, 0.32);
    transition: transform 0.12s ease, opacity 0.12s ease;
  }

  .batch-launch-btn:hover {
    opacity: 0.95;
    transform: translateY(-1px);
  }

  .batch-error {
    margin: 0;
    padding: 6px 10px;
    border-radius: 8px;
    background: rgba(254, 226, 226, 0.95);
    color: #b91c1c;
    font-size: 11.5px;
    font-weight: 600;
  }

  .prompt-toggle-btn {
    margin-left: auto;
  }

  .prompt-editor-box {
    margin-top: 4px;
    padding: 8px;
    border-radius: 8px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .prompt-editor-label {
    font-size: 11.5px;
    font-weight: 700;
    color: #334155;
  }

  .prompt-textarea {
    font-size: 11.5px;
    line-height: 1.45;
    padding: 7px 8px;
  }

  .prompt-editor-actions {
    display: flex;
    justify-content: flex-end;
    gap: 6px;
  }

  .prompt-save-btn {
    padding: 4px 10px;
    border: none;
    border-radius: 6px;
    background: #4f46e5;
    color: #ffffff;
    font-size: 11.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .prompt-saved-msg {
    margin: 0;
    font-size: 11px;
    font-weight: 600;
    color: #15803d;
  }
</style>

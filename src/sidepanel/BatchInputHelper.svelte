<script lang="ts">
  import { onMount } from "svelte";

  let { autoOpenModal = false }: { autoOpenModal?: boolean } = $props();

  let rawText = $state("");
  let statusMsg = $state("");
  let errorMsg = $state("");

  // 줄바꿈(개행) 1번씩 발생할 때마다 1명 분량으로 분리
  function parseLines(text: string): string[] {
    if (!text) return [];
    const lines = text.split(/\r?\n/);
    // 엑셀/한글 복사 시 맨 끝에 자동으로 붙는 마지막 빈 개행 1개만 제거
    if (lines.length > 1 && lines[lines.length - 1] === "") {
      lines.pop();
    }
    return lines;
  }

  let parsedLines = $derived(parseLines(rawText));

  async function findNeisTabId(): Promise<number> {
    const tabs = await chrome.tabs.query({
      url: "https://*.neis.go.kr/*",
    });
    const targetTab =
      tabs.find((t) => t.active && t.url && !t.url.includes("open.neis.go.kr")) ??
      tabs.find((t) => t.url && !t.url.includes("open.neis.go.kr"));

    if (!targetTab?.id) {
      throw new Error("열려 있는 NEIS 탭을 찾지 못했습니다. 먼저 NEIS에 접속해 주세요.");
    }
    return targetTab.id;
  }

  function sendToNeisTab(tabId: number, payload: Record<string, unknown>): Promise<void> {
    return new Promise((resolve, reject) => {
      chrome.tabs.sendMessage(tabId, payload, (res) => {
        if (chrome.runtime.lastError || !res?.ok) {
          reject(
            new Error(
              "NEIS 페이지와 연결되지 않았습니다. NEIS 페이지를 새로고침(F5)한 뒤 다시 시도해 주세요."
            )
          );
          return;
        }
        resolve();
      });
    });
  }

  async function openBatchModal() {
    errorMsg = "";
    try {
      const tabId = await findNeisTabId();
      await sendToNeisTab(tabId, {
        type: "NEISNAIS_OPEN_BATCH_MODAL",
        lines: parsedLines,
      });
      statusMsg = "✅ 중앙 NEIS 일괄 입력 모달을 열었습니다.";
    } catch (e) {
      errorMsg = e instanceof Error ? e.message : String(e);
    }
  }

  async function syncLinesToModal(lines: string[]) {
    errorMsg = "";
    try {
      const tabId = await findNeisTabId();
      await sendToNeisTab(tabId, {
        type: "NEISNAIS_SYNC_BATCH_LINES",
        lines,
      });
      if (lines.length > 0) {
        statusMsg = `✅ ${lines.length}줄이 중앙 모달창에 자동 입력되었습니다.`;
      } else {
        statusMsg = "";
      }
    } catch (e) {
      errorMsg = e instanceof Error ? e.message : String(e);
    }
  }

  function handleInput() {
    void syncLinesToModal(parseLines(rawText));
  }

  function clearInput() {
    rawText = "";
    statusMsg = "";
    errorMsg = "";
    void syncLinesToModal([]);
  }

  onMount(() => {
    const onMessage = (message: { type?: string }) => {
      if (message?.type === "NEISNAIS_BATCH_MODAL_CLOSED") {
        rawText = "";
        statusMsg = "";
        errorMsg = "";
      }
    };
    chrome.runtime.onMessage.addListener(onMessage);

    if (autoOpenModal) {
      void openBatchModal();
    }

    return () => {
      chrome.runtime.onMessage.removeListener(onMessage);
    };
  });
</script>

<div class="batch-container">
  <div class="guide-card">
    <p class="guide-title">📝 일괄 입력 도우미</p>
    <p class="guide-desc">
      이곳은 NEIS <strong>일괄 입력</strong>을 하는 곳입니다.<br />
      엑셀이나 한글(HWP)에서 복사한 내용을 아래에 붙여넣으면,
      <strong>텍스트 줄바꿈(엔터)이 있을 때마다</strong> 학생 1명씩 끊어져
      중앙 모달창에 자동 입력됩니다.
    </p>
  </div>

  <button type="button" class="open-modal-btn" onclick={openBatchModal}>
    📋 중앙 NEIS 일괄 입력 모달 열기
  </button>

  <div class="editor-box">
    <div class="editor-header">
      <label for="batch-paste-input" class="editor-label">
        복사한 내용 붙여넣기 (줄바꿈 = 다음 학생)
      </label>
      <button type="button" class="mini-btn" onclick={clearInput}>
        지우기
      </button>
    </div>

    <textarea
      id="batch-paste-input"
      bind:value={rawText}
      oninput={handleInput}
      rows="14"
      placeholder="엑셀이나 한글에서 학생별 내용을 복사해 여기에 붙여넣으세요.&#10;1번째 줄 → 1번 학생&#10;2번째 줄 → 2번 학생&#10;3번째 줄 → 3번 학생..."
    ></textarea>

    <div class="editor-footer">
      <span class="line-count">
        감지된 줄 수: <strong>{parsedLines.length}줄</strong>
      </span>
      <button
        type="button"
        class="sync-btn"
        disabled={parsedLines.length === 0}
        onclick={() => syncLinesToModal(parsedLines)}
      >
        중앙 모달에 다시 전송
      </button>
    </div>
  </div>

  {#if statusMsg}
    <div class="status-banner ok">{statusMsg}</div>
  {/if}
  {#if errorMsg}
    <div class="status-banner err">⚠️ {errorMsg}</div>
  {/if}
</div>

<style>
  .batch-container {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .guide-card {
    padding: 12px 14px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.16);
    border: 1px solid rgba(255, 255, 255, 0.28);
    color: #ffffff;
  }

  .guide-title {
    margin: 0 0 6px 0;
    font-size: 14px;
    font-weight: 800;
  }

  .guide-desc {
    margin: 0;
    font-size: 12.5px;
    line-height: 1.55;
    color: rgba(255, 255, 255, 0.95);
  }

  .open-modal-btn {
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
  }

  .open-modal-btn:hover {
    opacity: 0.95;
  }

  .editor-box {
    background: rgba(255, 255, 255, 0.96);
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
    gap: 6px;
  }

  .editor-label {
    font-size: 12.5px;
    font-weight: 700;
    color: #334155;
  }

  .mini-btn {
    padding: 3px 9px;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #475569;
    font-size: 11.5px;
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
    background: #ffffff;
    white-space: pre;
    overflow-x: auto;
  }

  textarea:focus {
    outline: none;
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
  }

  .editor-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .line-count {
    font-size: 12px;
    color: #475569;
  }

  .sync-btn {
    padding: 6px 11px;
    border: none;
    border-radius: 8px;
    background: #4f46e5;
    color: #ffffff;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  .sync-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .status-banner {
    padding: 8px 12px;
    border-radius: 10px;
    font-size: 12px;
    font-weight: 600;
  }

  .status-banner.ok {
    background: rgba(240, 253, 244, 0.95);
    color: #15803d;
  }

  .status-banner.err {
    background: rgba(254, 226, 226, 0.95);
    color: #b91c1c;
  }
</style>

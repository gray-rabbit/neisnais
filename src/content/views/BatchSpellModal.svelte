<script lang="ts">
  import { onMount } from "svelte";

  export interface NeisScreenInfo {
    appId: string;
    title: string;
    dsId?: string;
    gridId?: string;
    textCol?: string;
    visible: boolean;
    rowCount?: number;
  }

  interface StudentRow {
    rowIndex: number;
    clsNo: string;
    stuFlnm: string;
    stuInvlNo: string;
    existingText: string;
    newText: string;
    applied: boolean;
  }

  let {
    incomingLines = [],
    syncVersion = 0,
    onClose,
  }: {
    incomingLines?: string[];
    syncVersion?: number;
    onClose: () => void;
  } = $props();

  let loading = $state(true);
  let applyingAll = $state(false);
  let errorMsg = $state("");
  let noticeMsg = $state("");

  let currentScreen = $state<NeisScreenInfo | null>(null);
  let availableScreens = $state<NeisScreenInfo[]>([]);
  let rows = $state<StudentRow[]>([]);
  let lastAppliedSyncVersion = -1;

  function bridgeRequest<T>(
    sendEvent: string,
    resultEvent: string,
    payload: Record<string, unknown> = {},
    timeoutMs = 5000
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      let settled = false;

      const onResult = (ev: Event) => {
        const detail = (ev as CustomEvent<Record<string, unknown>>).detail;
        if (!detail || detail.requestId !== requestId) return;
        if (settled) return;
        settled = true;
        window.removeEventListener(resultEvent, onResult);
        resolve(detail as unknown as T);
      };

      window.addEventListener(resultEvent, onResult);
      window.dispatchEvent(
        new CustomEvent(sendEvent, {
          detail: { ...payload, requestId },
        })
      );

      setTimeout(() => {
        if (settled) return;
        settled = true;
        window.removeEventListener(resultEvent, onResult);
        reject(
          new Error(
            "NEIS 페이지 응답 시간이 초과되었습니다. 페이지를 새로고침(F5)한 뒤 다시 시도해 주세요."
          )
        );
      }, timeoutMs);
    });
  }

  function applyIncomingLinesToRows(lines: string[]) {
    if (rows.length === 0) return;
    rows = rows.map((row, idx) => ({
      ...row,
      newText: idx < lines.length ? lines[idx] : "",
      applied: false,
    }));
  }

  $effect(() => {
    // 사이드바에서 텍스트가 입력/수정될 때마다 학생별 입력창에 실시간 자동 반영
    const ver = syncVersion;
    const lines = incomingLines;
    if (!loading && rows.length > 0 && ver > 0 && ver !== lastAppliedSyncVersion) {
      lastAppliedSyncVersion = ver;
      applyIncomingLinesToRows(lines);
    }
  });

  async function loadStudentRecords(targetAppId = "") {
    loading = true;
    errorMsg = "";
    noticeMsg = "";

    try {
      const res = await bridgeRequest<{
        ok: boolean;
        error?: string;
        screen?: NeisScreenInfo;
        screens?: NeisScreenInfo[];
        rows?: Array<{
          rowIndex: number;
          clsNo: string;
          stuFlnm: string;
          stuInvlNo: string;
          text: string;
        }>;
      }>("neisnais:get-student-records", "neisnais:get-student-records-result", {
        appId: targetAppId,
      });

      if (!res.ok || !res.screen || !res.rows) {
        errorMsg = res.error || "학생 목록을 불러오지 못했습니다.";
        rows = [];
        return;
      }

      currentScreen = res.screen;
      availableScreens = res.screens ?? [];
      rows = res.rows.map((r, idx) => ({
        rowIndex: r.rowIndex,
        clsNo: r.clsNo,
        stuFlnm: r.stuFlnm,
        stuInvlNo: r.stuInvlNo,
        existingText: r.text,
        newText: idx < incomingLines.length ? incomingLines[idx] : "",
        applied: false,
      }));
      if (syncVersion > 0) {
        lastAppliedSyncVersion = syncVersion;
      }
    } catch (e) {
      errorMsg = e instanceof Error ? e.message : String(e);
    } finally {
      loading = false;
    }
  }

  async function applySingleRow(row: StudentRow) {
    if (!currentScreen) return;
    const textToApply = row.newText;
    errorMsg = "";

    try {
      const res = await bridgeRequest<{
        ok: boolean;
        updatedCount?: number;
        error?: string;
      }>("neisnais:set-student-records", "neisnais:set-student-records-result", {
        appId: currentScreen.appId,
        dsId: currentScreen.dsId,
        gridId: currentScreen.gridId,
        textCol: currentScreen.textCol,
        updates: [
          {
            rowIndex: row.rowIndex,
            stuInvlNo: row.stuInvlNo,
            text: textToApply,
          },
        ],
      });

      if (!res.ok) {
        throw new Error(res.error || "반영에 실패했습니다.");
      }

      rows = rows.map((r) =>
        r.rowIndex === row.rowIndex
          ? {
              ...r,
              existingText: textToApply,
              applied: true,
            }
          : r
      );
      noticeMsg = `✅ ${row.clsNo}번 ${row.stuFlnm} 학생 내용을 NEIS에 반영했습니다. (NEIS 상단의 [저장] 버튼을 눌러 최종 저장해 주세요.)`;
    } catch (e) {
      errorMsg = e instanceof Error ? e.message : String(e);
    }
  }

  async function applyAllRows() {
    if (!currentScreen || applyingAll) return;

    const targets = rows.filter((r) => r.newText.trim().length > 0);
    if (targets.length === 0) {
      noticeMsg =
        "반영할 입력 내용이 없습니다. 오른쪽 사이드바에 엑셀/한글 내용을 붙여넣거나 각 학생 칸에 직접 입력해 주세요.";
      return;
    }

    applyingAll = true;
    errorMsg = "";

    try {
      const res = await bridgeRequest<{
        ok: boolean;
        updatedCount?: number;
        error?: string;
      }>("neisnais:set-student-records", "neisnais:set-student-records-result", {
        appId: currentScreen.appId,
        dsId: currentScreen.dsId,
        gridId: currentScreen.gridId,
        textCol: currentScreen.textCol,
        updates: targets.map((r) => ({
          rowIndex: r.rowIndex,
          stuInvlNo: r.stuInvlNo,
          text: r.newText,
        })),
      });

      if (!res.ok) {
        throw new Error(res.error || "일괄 반영에 실패했습니다.");
      }

      const appliedSet = new Set(targets.map((t) => t.rowIndex));
      rows = rows.map((r) =>
        appliedSet.has(r.rowIndex)
          ? {
              ...r,
              existingText: r.newText,
              applied: true,
            }
          : r
      );

      noticeMsg = `✅ 총 ${res.updatedCount ?? targets.length}명의 내용을 NEIS 화면에 일괄 반영했습니다! 최종 저장을 위해 NEIS 상단의 [저장] 버튼을 꼭 눌러주세요.`;
    } catch (e) {
      errorMsg = e instanceof Error ? e.message : String(e);
    } finally {
      applyingAll = false;
    }
  }

  let readyCount = $derived(rows.filter((r) => r.newText.trim().length > 0).length);

  onMount(() => {
    loadStudentRecords();
  });
</script>

<div class="neisnais-modal-backdrop" role="dialog" aria-modal="true" aria-label="NEIS 일괄 입력">
  <div class="neisnais-modal">
    <header class="modal-header">
      <div class="header-left">
        <span class="modal-title">📝 NEIS 일괄 입력</span>
        {#if availableScreens.length > 1 && currentScreen}
          <select
            class="screen-select"
            value={currentScreen.appId}
            onchange={(e) => loadStudentRecords((e.target as HTMLSelectElement).value)}
          >
            {#each availableScreens as sc}
              <option value={sc.appId}>
                {sc.title} ({sc.rowCount}명){sc.visible ? " · 현재 화면" : ""}
              </option>
            {/each}
          </select>
        {:else if currentScreen}
          <span class="screen-badge">{currentScreen.title} ({rows.length}명)</span>
        {/if}
        <span class="count-badge">입력됨 {readyCount} / {rows.length}명</span>
      </div>

      <div class="header-actions">
        <button
          type="button"
          class="btn btn-refresh"
          disabled={loading}
          onclick={() => loadStudentRecords(currentScreen?.appId || "")}
        >
          🔄 새로고침
        </button>
        <button
          type="button"
          class="btn btn-apply-all"
          disabled={loading || applyingAll || readyCount === 0}
          onclick={applyAllRows}
        >
          📤 일괄 반영 ({readyCount})
        </button>
        <button type="button" class="btn btn-close" onclick={onClose} aria-label="닫기">
          ✕
        </button>
      </div>
    </header>

    <div class="banner banner-guide">
      💡 오른쪽 사이드바 입력창에 엑셀·한글에서 복사한 텍스트를 붙여넣으면, <strong>줄바꿈(엔터) 1번마다</strong> 아래 학생 순서대로 자동 입력됩니다.
    </div>

    {#if errorMsg}
      <div class="banner banner-error">⚠️ {errorMsg}</div>
    {/if}
    {#if noticeMsg}
      <div class="banner banner-ok">{noticeMsg}</div>
    {/if}

    <div class="modal-body">
      {#if loading}
        <div class="empty-state">⏳ NEIS 화면에서 학생 목록을 불러오는 중...</div>
      {:else if rows.length === 0}
        <div class="empty-state">
          표시할 학생 목록이 없습니다. NEIS에서 자율·진로·행특 화면을 열고 학생을 조회한 뒤 [🔄 새로고침]을 눌러주세요.
        </div>
      {:else}
        <div class="table-head">
          <div class="col-student">학생</div>
          <div class="col-existing">기존 NEIS 자료</div>
          <div class="col-input">일괄 입력 내용 (줄바꿈 자동 입력)</div>
          <div class="col-action">반영</div>
        </div>

        <div class="student-list">
          {#each rows as row (row.rowIndex)}
            <div
              class="student-row"
              class:row-filled={row.newText.trim().length > 0}
              class:row-applied={row.applied}
            >
              <div class="col-student">
                <span class="stu-no">{row.clsNo}번</span>
                <span class="stu-name">{row.stuFlnm}</span>
                {#if row.applied}
                  <span class="stu-status">✅ 반영됨</span>
                {/if}
              </div>

              <div class="col-existing">
                <div class="existing-box" class:empty={!row.existingText.trim()}>
                  {row.existingText.trim() || "(기존 입력 자료 없음)"}
                </div>
                <span class="len-hint">{row.existingText.length}자</span>
              </div>

              <div class="col-input">
                <textarea
                  rows="3"
                  bind:value={row.newText}
                  placeholder="오른쪽 사이드바에 붙여넣으면 자동 입력됩니다. 직접 수정도 가능합니다."
                  oninput={() => {
                    row.applied = false;
                  }}
                ></textarea>
                <span class="len-hint">{row.newText.length}자</span>
              </div>

              <div class="col-action">
                <button
                  type="button"
                  class="btn-row-apply"
                  class:applied={row.applied}
                  disabled={!row.newText.trim()}
                  onclick={() => applySingleRow(row)}
                >
                  {row.applied ? "✅ 반영됨" : "반영하기"}
                </button>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </div>
</div>

<style>
  .neisnais-modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 2147483646;
    background: rgba(15, 23, 42, 0.58);
    backdrop-filter: blur(2px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 18px;
    box-sizing: border-box;
    font-family: "Malgun Gothic", "Apple SD Gothic Neo", -apple-system, BlinkMacSystemFont, sans-serif;
  }

  .neisnais-modal {
    width: min(1240px, 95vw);
    height: min(88vh, 900px);
    background: #ffffff;
    border-radius: 16px;
    box-shadow: 0 24px 64px rgba(15, 23, 42, 0.36);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    color: #0f172a;
  }

  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 18px;
    background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%);
    color: #ffffff;
    flex-wrap: wrap;
  }

  .header-left {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .modal-title {
    font-size: 16px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .screen-badge,
  .count-badge {
    font-size: 12px;
    font-weight: 700;
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.2);
  }

  .count-badge {
    background: rgba(34, 197, 94, 0.28);
  }

  .screen-select {
    padding: 5px 10px;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.35);
    background: rgba(255, 255, 255, 0.16);
    color: #ffffff;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .screen-select option {
    color: #0f172a;
    background: #ffffff;
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .btn {
    padding: 7px 13px;
    border: none;
    border-radius: 9px;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }

  .btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .btn-refresh {
    background: rgba(255, 255, 255, 0.2);
    color: #ffffff;
  }

  .btn-apply-all {
    background: #22c55e;
    color: #ffffff;
  }

  .btn-close {
    background: rgba(255, 255, 255, 0.18);
    color: #ffffff;
    padding: 7px 11px;
  }

  .banner {
    padding: 9px 18px;
    font-size: 12.5px;
    font-weight: 600;
    border-bottom: 1px solid #e2e8f0;
  }

  .banner-guide {
    background: #eff6ff;
    color: #1e40af;
  }

  .banner-error {
    background: #fef2f2;
    color: #b91c1c;
  }

  .banner-ok {
    background: #f0fdf4;
    color: #15803d;
  }

  .modal-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: #f8fafc;
  }

  .empty-state {
    padding: 48px 24px;
    text-align: center;
    font-size: 14px;
    color: #475569;
  }

  .table-head {
    display: grid;
    grid-template-columns: 108px 1fr 1.25fr 92px;
    gap: 12px;
    padding: 10px 18px;
    background: #e2e8f0;
    font-size: 12.5px;
    font-weight: 800;
    color: #334155;
    border-bottom: 1px solid #cbd5e1;
  }

  .student-list {
    flex: 1;
    overflow-y: auto;
    padding: 10px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .student-row {
    display: grid;
    grid-template-columns: 108px 1fr 1.25fr 92px;
    gap: 12px;
    align-items: start;
    padding: 11px 12px;
    border-radius: 12px;
    background: #ffffff;
    border: 1.5px solid #e2e8f0;
    box-shadow: 0 1px 4px rgba(15, 23, 42, 0.05);
  }

  .student-row.row-filled {
    border-color: #93c5fd;
    background: #f8fbff;
  }

  .student-row.row-applied {
    border-color: #86efac;
    background: #f7fef9;
  }

  .col-student {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-top: 2px;
  }

  .stu-no {
    font-size: 11.5px;
    font-weight: 700;
    color: #64748b;
  }

  .stu-name {
    font-size: 15px;
    font-weight: 800;
    color: #0f172a;
  }

  .stu-status {
    display: inline-block;
    margin-top: 2px;
    padding: 2px 6px;
    border-radius: 6px;
    background: #dcfce7;
    color: #166534;
    font-size: 11px;
    font-weight: 700;
    width: fit-content;
  }

  .col-existing,
  .col-input {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .existing-box {
    min-height: 68px;
    max-height: 120px;
    overflow-y: auto;
    padding: 8px 10px;
    border-radius: 9px;
    background: #f1f5f9;
    border: 1px solid #cbd5e1;
    font-size: 12.5px;
    line-height: 1.55;
    color: #334155;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .existing-box.empty {
    color: #94a3b8;
    font-style: italic;
  }

  textarea {
    width: 100%;
    box-sizing: border-box;
    padding: 8px 10px;
    border: 1.5px solid #cbd5e1;
    border-radius: 9px;
    font-size: 13px;
    line-height: 1.55;
    font-family: inherit;
    color: #0f172a;
    background: #ffffff;
    resize: vertical;
  }

  textarea:focus {
    outline: none;
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14);
  }

  .len-hint {
    font-size: 11px;
    color: #64748b;
    text-align: right;
  }

  .col-action {
    display: flex;
    justify-content: center;
    padding-top: 4px;
  }

  .btn-row-apply {
    width: 100%;
    padding: 9px 10px;
    border: none;
    border-radius: 9px;
    background: #2563eb;
    color: #ffffff;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .btn-row-apply.applied {
    background: #16a34a;
  }

  .btn-row-apply:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
</style>

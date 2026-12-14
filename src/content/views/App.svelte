<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import BatchSpellModal from "./BatchSpellModal.svelte";

  let showBatchModal = $state(false);
  let batchIncomingLines = $state<string[]>([]);
  let batchSyncVersion = $state(0);

  const SESSION_EXTEND_THRESHOLD_SEC = 20 * 60; // 20분 이하 시 자동 연장 (10분 경고 팝업 전 여유 확보)
  const EXTEND_COOLDOWN_MS = 30 * 1000; // 중복 연장 방지 쿨다운
  const TODO_POLL_INTERVAL_MS = 60 * 1000; // 1분마다 나의 할일 확인

  let extending = $state(false);
  let lastExtendAttemptAt = 0;

  let toastMessage = $state("");
  let toastHasTodoAction = $state(false);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  let sessionPopupTitle = $state("");
  let sessionPopupDetail = $state("");
  let sessionPopupTimer: ReturnType<typeof setTimeout> | null = null;

  let sessionOrgCd = "";
  let sessionOrgScCd = "1";
  let todoInitialized = false;
  const knownTodoKeys = new Set<string>();

  let sessionCheckInterval: ReturnType<typeof setInterval> | null = null;
  let todoPollInterval: ReturnType<typeof setInterval> | null = null;

  function getSessionTimerElement(): HTMLElement | null {
    return document.querySelector<HTMLElement>(
      '[aria-label="세션 종료 시간"]'
    );
  }

  function parseRemainingSeconds(text: string): number | null {
    const trimmed = text.trim();
    const korMatch = trimmed.match(/(\d+)\s*분\s*(\d+)\s*초/);
    if (korMatch) {
      return Number(korMatch[1]) * 60 + Number(korMatch[2]);
    }
    const colonMatch = trimmed.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})$/);
    if (colonMatch) {
      const h = Number(colonMatch[1] ?? 0);
      const m = Number(colonMatch[2]);
      const s = Number(colonMatch[3]);
      return h * 3600 + m * 60 + s;
    }
    return null;
  }

  function showToast(message: string, withTodoAction = false, durationMs = 6000) {
    toastMessage = message;
    toastHasTodoAction = withTodoAction;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastMessage = "";
      toastHasTodoAction = false;
    }, durationMs);
  }

  function playAlertSound() {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const playTone = (freq: number, start: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.15, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration);
      };

      playTone(880, now, 0.16);
      playTone(1174.66, now + 0.18, 0.22);
      setTimeout(() => ctx.close().catch(() => {}), 800);
    } catch {
      // 브라우저 자동재생 정책 등으로 소리가 차단되어도 무시
    }
  }

  function showSessionExtendedPopup(updatedText: string) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    sessionPopupTitle = "✅ 세션 연장 완료";
    sessionPopupDetail = `${hh}:${mm} 기준 남은 시간 ${updatedText}`;
    if (sessionPopupTimer) clearTimeout(sessionPopupTimer);
    sessionPopupTimer = setTimeout(() => {
      sessionPopupTitle = "";
      sessionPopupDetail = "";
    }, 6000);
  }

  function triggerSilentSessionExtend(): Promise<boolean> {
    return new Promise((resolve) => {
      let settled = false;
      const onResult = (ev: Event) => {
        if (settled) return;
        settled = true;
        window.removeEventListener("neisnais:extend-session-result", onResult);
        const detail = (ev as CustomEvent<{ ok?: boolean }>).detail;
        resolve(Boolean(detail?.ok));
      };
      window.addEventListener("neisnais:extend-session-result", onResult);
      window.dispatchEvent(new CustomEvent("neisnais:extend-session"));
      setTimeout(() => {
        if (settled) return;
        settled = true;
        window.removeEventListener("neisnais:extend-session-result", onResult);
        resolve(false);
      }, 8000);
    });
  }

  async function waitAndCheckExtended(beforeSec: number | null): Promise<string | null> {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const timerEl = getSessionTimerElement();
    const updatedText = (timerEl?.textContent ?? "").trim();
    const updatedSec = updatedText ? parseRemainingSeconds(updatedText) : null;
    if (
      updatedSec !== null &&
      (updatedSec > SESSION_EXTEND_THRESHOLD_SEC ||
        (beforeSec !== null && updatedSec > beforeSec))
    ) {
      return updatedText;
    }
    return null;
  }

  function autoClickNeisSessionDialog(): boolean {
    const dialogs = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.cl-dialog, [role="dialog"], [aria-modal="true"]'
      )
    );
    for (const dialog of dialogs) {
      // 보이지 않는 숨김 다이얼로그는 제외
      if (dialog.offsetParent === null) continue;
      const text = dialog.textContent ?? "";
      if (
        !text.includes("접속유지시간이") &&
        !text.includes("접속시간을 연장하시겠습니까")
      ) {
        continue;
      }
      const buttons = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button, [role="button"], .cl-button'
        )
      );
      const extendBtn = buttons.find(
        (btn) => (btn.textContent ?? "").trim() === "연장"
      );
      if (extendBtn) {
        extendBtn.click();
        return true;
      }
    }
    return false;
  }

  async function extendSession() {
    if (extending) return;
    extending = true;
    lastExtendAttemptAt = Date.now();

    try {
      const beforeEl = getSessionTimerElement();
      const beforeSec = beforeEl
        ? parseRemainingSeconds(beforeEl.textContent ?? "")
        : null;

      // 0차: 나이스 자체 10분 연장 팝업이 이미 떠 있으면 '연장' 버튼 자동 클릭
      if (autoClickNeisSessionDialog()) {
        const updatedText = await waitAndCheckExtended(beforeSec);
        if (updatedText) {
          showSessionExtendedPopup(updatedText);
          return;
        }
      }

      // 1차: 새로고침 없이 나이스 내부 /sessionExtension.do + setSessionTimerInit() 호출
      const sent = await triggerSilentSessionExtend();
      if (sent) {
        const updatedText = await waitAndCheckExtended(beforeSec);
        if (updatedText) {
          showSessionExtendedPopup(updatedText);
          return;
        }
      }

      // 2차: 상단 세션시간 시계 버튼 또는 인페이지 새로고침 버튼 클릭 시도
      const clockOrRefreshBtn =
        document.querySelector<HTMLElement>('[aria-label="세션시간"]') ??
        document.querySelector<HTMLElement>('[aria-label="승인사항 새로고침"]') ??
        document.querySelector<HTMLElement>('[aria-label="나의 할일 새로고침"]');
      if (clockOrRefreshBtn) {
        clockOrRefreshBtn.click();
        const updatedText = await waitAndCheckExtended(beforeSec);
        if (updatedText) {
          showSessionExtendedPopup(updatedText);
          return;
        }
      }
      // 작성 중인 생기부/성적 내용이 날아가지 않도록 강제 페이지 새로고침은 하지 않음
    } finally {
      extending = false;
    }
  }

  function checkSessionTimer() {
    // 백그라운드 지연 등으로 나이스 자체 10분 연장 팝업이 뜬 경우 즉시 자동 처리
    if (!extending && Date.now() - lastExtendAttemptAt > EXTEND_COOLDOWN_MS) {
      if (autoClickNeisSessionDialog()) {
        lastExtendAttemptAt = Date.now();
        setTimeout(() => {
          const timerEl = getSessionTimerElement();
          const updatedText = (timerEl?.textContent ?? "").trim();
          if (updatedText) {
            showSessionExtendedPopup(updatedText);
          }
        }, 1000);
        return;
      }
    }

    const timerEl = getSessionTimerElement();
    if (!timerEl) return;

    const text = (timerEl.textContent ?? "").trim();
    const sec = parseRemainingSeconds(text);
    if (sec === null) return;

    if (
      sec > 0 &&
      sec <= SESSION_EXTEND_THRESHOLD_SEC &&
      !extending &&
      Date.now() - lastExtendAttemptAt > EXTEND_COOLDOWN_MS
    ) {
      extendSession();
    }
  }

  async function ensureSessionMeta(): Promise<boolean> {
    if (sessionOrgCd) return true;
    try {
      const res = await fetch(`${window.location.origin}/cmc_fcm_lg00_004.do`, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json; charset=UTF-8",
        },
        body: "",
        credentials: "include",
      });
      if (!res.ok) return false;
      const json = await res.json();
      const info = json?.dmSessionInfo;
      if (info?.orgCd) {
        sessionOrgCd = info.orgCd;
        sessionOrgScCd = info.orgScCd ?? "1";
        return true;
      }
    } catch {
      // 로그인 전 또는 네트워크 오류
    }
    return false;
  }

  function buildTodoKey(item: Record<string, unknown>): string {
    const candidate =
      item.todoId ??
      item.id ??
      item.sn ??
      item.seq ??
      item.docNo ??
      item.aprvDocNo;
    if (candidate !== undefined && candidate !== null && String(candidate) !== "") {
      return String(candidate);
    }
    return JSON.stringify(item);
  }

  function extractTodoPreview(items: Record<string, unknown>[]): string {
    const first = items[0];
    if (!first) return "";
    const titleField =
      first.title ??
      first.sj ??
      first.todoNm ??
      first.wrkNm ??
      first.cntnt ??
      first.cn ??
      first.docTitle;
    return typeof titleField === "string" ? titleField.slice(0, 60) : "";
  }

  async function checkMyTodos() {
    // 로그인 상태(세션 타이머 존재)에서만 폴링
    if (!getSessionTimerElement()) return;

    const hasMeta = await ensureSessionMeta();
    if (!hasMeta) return;

    try {
      const res = await fetch(`${window.location.origin}/todo.do`, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json; charset=UTF-8",
          ui: "eXbuilder",
          "x-requested-with": "XMLHttpRequest",
        },
        body: JSON.stringify({
          data: {
            _AUTHDATA: {
              menuId: "",
              MENU_ID: "",
              V_MENU_ID: "",
              pgeId: "",
              pgePathNm: "",
              ayr: "",
              shlDptCd: "",
              shlDptWrkCd: "",
              rptdYn: "",
              dataAuthScCd: "",
              orgCd: sessionOrgCd,
              orgScCd: sessionOrgScCd,
              dataAuthAplcnYn: "",
            },
          },
        }),
        credentials: "include",
      });

      if (!res.ok) return;
      const json = await res.json();
      const todos: Record<string, unknown>[] = Array.isArray(json?.dsTodo)
        ? json.dsTodo
        : [];

      const currentKeys = todos.map(buildTodoKey);

      if (!todoInitialized) {
        currentKeys.forEach((k) => knownTodoKeys.add(k));
        todoInitialized = true;
        return;
      }

      const newItems = todos.filter((item) => !knownTodoKeys.has(buildTodoKey(item)));
      currentKeys.forEach((k) => knownTodoKeys.add(k));

      if (newItems.length > 0) {
        const preview = extractTodoPreview(newItems);
        playAlertSound();
        showToast(
          `🔔 나의 할일에 새로운 자료 ${newItems.length}건이 도착했습니다.${preview ? ` (${preview})` : ""}`,
          true,
          12000
        );

        try {
          chrome.runtime.sendMessage({
            type: "NEW_TODO_ALERT",
            count: newItems.length,
            preview,
          });
        } catch {
          // 확장 리로드 직후 등 런타임 메시지 오류 무시
        }
      }
    } catch {
      // 일시적 네트워크 오류 무시
    }
  }

  function openMyTodoPanel() {
    const todoTab = document.querySelector<HTMLElement>('[aria-label="나의 할일"]');
    if (todoTab) {
      todoTab.click();
    }
    setTimeout(() => {
      const refreshBtn = document.querySelector<HTMLElement>(
        '[aria-label="나의 할일 새로고침"]'
      );
      refreshBtn?.click();
    }, 300);
    toastMessage = "";
    toastHasTodoAction = false;
  }

  onMount(() => {
    checkSessionTimer();
    sessionCheckInterval = setInterval(checkSessionTimer, 1000);

    // 로그인 직후 안정화를 위해 3초 후 초기 기준 목록을 읽고 1분 주기로 감시
    const initialTodoTimeout = setTimeout(() => {
      checkMyTodos();
      todoPollInterval = setInterval(checkMyTodos, TODO_POLL_INTERVAL_MS);
    }, 3000);

    const onRuntimeMessage = (
      message: { type?: string; lines?: string[] },
      _sender: chrome.runtime.MessageSender,
      sendResponse: (res?: unknown) => void
    ) => {
      if (message?.type === "NEISNAIS_OPEN_BATCH_MODAL") {
        showBatchModal = true;
        if (Array.isArray(message.lines) && message.lines.length > 0) {
          batchIncomingLines = message.lines;
          batchSyncVersion += 1;
        }
        sendResponse({ ok: true });
      } else if (message?.type === "NEISNAIS_SYNC_BATCH_LINES") {
        if (Array.isArray(message.lines)) {
          batchIncomingLines = message.lines;
          batchSyncVersion += 1;
        }
        sendResponse({ ok: true });
      } else if (message?.type === "NEISNAIS_CHECK_SESSION") {
        checkSessionTimer();
        sendResponse({ ok: true });
      }
    };
    chrome.runtime.onMessage.addListener(onRuntimeMessage);

    const onWake = () => {
      if (document.visibilityState === "visible") {
        checkSessionTimer();
      }
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", checkSessionTimer);

    return () => {
      clearTimeout(initialTodoTimeout);
      chrome.runtime.onMessage.removeListener(onRuntimeMessage);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", checkSessionTimer);
    };
  });

  onDestroy(() => {
    if (sessionCheckInterval) clearInterval(sessionCheckInterval);
    if (todoPollInterval) clearInterval(todoPollInterval);
    if (toastTimer) clearTimeout(toastTimer);
    if (sessionPopupTimer) clearTimeout(sessionPopupTimer);
  });
</script>

{#if showBatchModal}
  <BatchSpellModal
    incomingLines={batchIncomingLines}
    syncVersion={batchSyncVersion}
    onClose={() => {
      showBatchModal = false;
      batchIncomingLines = [];
      batchSyncVersion = 0;
      try {
        chrome.runtime.sendMessage({ type: "NEISNAIS_BATCH_MODAL_CLOSED" });
      } catch {
        // 사이드패널이 닫혀 있으면 무시
      }
    }}
  />
{/if}

{#if sessionPopupTitle}
  <div class="neis-session-popup" role="status" aria-live="polite">
    <div class="neis-session-popup-body">
      <div class="neis-session-popup-title">{sessionPopupTitle}</div>
      <div class="neis-session-popup-detail">{sessionPopupDetail}</div>
    </div>
    <button
      type="button"
      class="neis-toast-close"
      aria-label="세션 알림 닫기"
      onclick={() => {
        sessionPopupTitle = "";
        sessionPopupDetail = "";
      }}
    >
      ✕
    </button>
  </div>
{/if}

{#if toastMessage}
  <div class="neis-toast" role="status" aria-live="polite">
    <span class="neis-toast-text">{toastMessage}</span>
    {#if toastHasTodoAction}
      <button type="button" class="neis-toast-action" onclick={openMyTodoPanel}>
        나의 할일 열기
      </button>
    {/if}
    <button
      type="button"
      class="neis-toast-close"
      aria-label="알림 닫기"
      onclick={() => {
        toastMessage = "";
        toastHasTodoAction = false;
      }}
    >
      ✕
    </button>
  </div>
{/if}

<style>
  .neis-session-popup {
    position: fixed;
    left: 16px;
    bottom: 16px;
    z-index: 2147483646;
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: 280px;
    padding: 10px 14px;
    border-radius: 12px;
    background: rgba(15, 23, 42, 0.92);
    border: 1px solid rgba(148, 163, 184, 0.35);
    color: #f8fafc;
    box-shadow: 0 10px 24px rgba(0, 0, 0, 0.24);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }

  .neis-session-popup-body {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .neis-session-popup-title {
    font-size: 13px;
    font-weight: 700;
    color: #86efac;
  }

  .neis-session-popup-detail {
    font-size: 11px;
    color: #e2e8f0;
  }

  .neis-toast {
    position: fixed;
    right: 20px;
    bottom: 20px;
    z-index: 2147483646;
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: min(420px, 90vw);
    padding: 12px 16px;
    border-radius: 12px;
    background: #1e293b;
    color: #f8fafc;
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.25);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 13px;
    line-height: 1.4;
  }

  .neis-toast-text {
    flex: 1;
  }

  .neis-toast-action {
    padding: 6px 10px;
    border-radius: 8px;
    border: none;
    background: #3b82f6;
    color: #ffffff;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .neis-toast-close {
    background: transparent;
    border: none;
    color: #cbd5e1;
    font-size: 14px;
    cursor: pointer;
    padding: 2px 4px;
  }
</style>

(() => {
  if (window.__neisnaisBridgeInstalled) return;
  window.__neisnaisBridgeInstalled = true;

  window.addEventListener("neisnais:extend-session", async () => {
    let ok = false;
    let method = null;

    try {
      // 1) WAS 세션 연장 API 호출
      try {
        await fetch("/sessionExtension.do", {
          method: "POST",
          credentials: "include",
        });
      } catch {
        // 무시하고 아래 화면 타이머 연장 시도
      }

      // 2) 나이스 메인 앱 타이머 초기화 함수 호출
      const apps =
        window.cpr?.core?.Platform?.INSTANCE?.getAllRunningAppInstances?.() ?? [];
      const mainApp =
        apps.find((a) => a.app?.id === "app/com/main/Index") ?? apps[0];

      if (mainApp && typeof mainApp.callAppMethod === "function") {
        try {
          mainApp.callAppMethod("setSessionTimerInit");
          ok = true;
          method = "setSessionTimerInit";
        } catch {
          // 폴백으로 아래 버튼/submission 시도
        }
      }

      if (!ok) {
        try {
          const btnClock = mainApp?.lookup?.("btnClock");
          if (btnClock && typeof btnClock.click === "function") {
            btnClock.click();
            ok = true;
            method = "btnClock";
          }
        } catch {
          // 폴백 계속
        }
      }

      if (!ok) {
        const candidates = ["subMyInfo", "subApproval", "subTodo"];
        for (const id of candidates) {
          const sub = mainApp?.lookup?.(id);
          if (sub && typeof sub.send === "function") {
            sub.send();
            ok = true;
            method = id;
            break;
          }
        }
      }
    } catch {
      ok = false;
    }

    window.dispatchEvent(
      new CustomEvent("neisnais:extend-session-result", {
        detail: { ok, method },
      })
    );
  });

  // 학생부 기록(행동특성 및 종합의견, 자율·자치활동, 진로활동, 학기말 종합의견 등) 그리드 탐색
  const NAME_COL_CANDIDATES = ["stuFlnm", "stdntNm"];
  const NO_COL_CANDIDATES = ["clsNo", "stdntCn"];
  const TEXT_COL_CANDIDATES = [
    "gnrlzOpiCn",        // 행동특성 및 종합의견 / 학기말 종합의견
    "speclActSpablMteCn", // 자율·자치활동 / 진로활동 / 동아리 특기사항
    "sbjtSpablMteCn",    // 교과 세특
    "spablMteCn",        // 기타 특기사항
  ];

  function findStudentRecordScreens() {
    const apps =
      window.cpr?.core?.Platform?.INSTANCE?.getAllRunningAppInstances?.() ?? [];
    const screens = [];

    for (const app of apps) {
      try {
        const container = app.getContainer?.();
        const children = container?.getAllRecursiveChildren?.() ?? [];
        const grids = children.filter((c) => c && c.type === "grid");

        for (const g of grids) {
          const ds = g.dataSet;
          if (!ds) continue;
          const rowCount = ds.getRowCount?.() ?? 0;
          if (rowCount <= 0) continue;

          const colNames = ds.getColumnNames?.() ?? [];
          const nameCol = NAME_COL_CANDIDATES.find((col) =>
            colNames.includes(col)
          );
          if (!nameCol) continue;

          const noCol = NO_COL_CANDIDATES.find((col) => colNames.includes(col));
          const textCol = TEXT_COL_CANDIDATES.find((col) =>
            colNames.includes(col)
          );
          if (!textCol) continue;

          const rect = g.getActualRect?.();
          const visible =
            g.visible !== false &&
            Boolean(rect && rect.width > 0 && rect.height > 0);

          const baseTitle = app.app?.title || app.app?.id || "학생부 자료 기록";
          const firstSubject = colNames.includes("sbjtCdNm")
            ? String(ds.getValue(0, "sbjtCdNm") ?? "").trim()
            : "";
          const title = firstSubject ? `${baseTitle} (${firstSubject})` : baseTitle;

          screens.push({
            app,
            grid: g,
            ds,
            appId: app.app?.id || app.id || "",
            title,
            dsId: ds.id || "",
            gridId: g.id || "",
            nameCol,
            noCol: noCol || "",
            textCol,
            visible,
            rowCount,
          });
        }
      } catch {
        // 개별 앱 탐색 오류 무시
      }
    }
    return screens;
  }

  window.addEventListener("neisnais:get-student-records", (ev) => {
    const detail = ev.detail || {};
    const requestId = detail.requestId || "";
    const targetAppId = detail.appId || "";

    try {
      const screens = findStudentRecordScreens();
      if (screens.length === 0) {
        window.dispatchEvent(
          new CustomEvent("neisnais:get-student-records-result", {
            detail: {
              requestId,
              ok: false,
              error:
                "현재 열려 있는 NEIS 화면에서 학생부 기록(자율·진로·행특·학기말 종합의견) 목록을 찾지 못했습니다. 먼저 해당 메뉴를 열어 학생 목록을 조회해 주세요.",
            },
          })
        );
        return;
      }

      const selected =
        (targetAppId && screens.find((s) => s.appId === targetAppId)) ||
        screens.find((s) => s.visible) ||
        screens[screens.length - 1];

      const rows = [];
      const rowCount = selected.ds.getRowCount();
      for (let i = 0; i < rowCount; i++) {
        const clsNo = String(
          (selected.noCol ? selected.ds.getValue(i, selected.noCol) : null) ??
            i + 1
        );
        const stuFlnm = String(selected.ds.getValue(i, selected.nameCol) ?? "");
        const stuInvlNo = String(selected.ds.getValue(i, "stuInvlNo") ?? "");
        const text = String(selected.ds.getValue(i, selected.textCol) ?? "");
        rows.push({
          rowIndex: i,
          clsNo,
          stuFlnm,
          stuInvlNo,
          text,
        });
      }

      window.dispatchEvent(
        new CustomEvent("neisnais:get-student-records-result", {
          detail: {
            requestId,
            ok: true,
            screen: {
              appId: selected.appId,
              title: selected.title,
              dsId: selected.dsId,
              gridId: selected.gridId,
              textCol: selected.textCol,
              visible: selected.visible,
            },
            screens: screens.map((s) => ({
              appId: s.appId,
              title: s.title,
              visible: s.visible,
              rowCount: s.rowCount,
            })),
            rows,
          },
        })
      );
    } catch (err) {
      window.dispatchEvent(
        new CustomEvent("neisnais:get-student-records-result", {
          detail: {
            requestId,
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          },
        })
      );
    }
  });

  window.addEventListener("neisnais:set-student-records", (ev) => {
    const detail = ev.detail || {};
    const requestId = detail.requestId || "";
    const { appId, dsId, gridId, textCol, updates } = detail;

    try {
      const screens = findStudentRecordScreens();
      const target =
        screens.find(
          (s) =>
            s.appId === appId &&
            (!dsId || s.dsId === dsId) &&
            (!gridId || s.gridId === gridId)
        ) || screens.find((s) => s.appId === appId);

      if (!target) {
        throw new Error("대상 NEIS 화면을 찾을 수 없습니다. 화면을 새로고침한 뒤 다시 시도해 주세요.");
      }

      let updatedCount = 0;
      const list = Array.isArray(updates) ? updates : [];
      for (const item of list) {
        const idx = Number(item.rowIndex);
        if (!Number.isInteger(idx) || idx < 0 || idx >= target.ds.getRowCount()) {
          continue;
        }
        // 학생 개인번호가 일치하는지 검증 (다른 학생에게 잘못 써지는 것 방지)
        if (item.stuInvlNo) {
          const currentId = String(target.ds.getValue(idx, "stuInvlNo") ?? "");
          if (currentId && currentId !== String(item.stuInvlNo)) {
            continue;
          }
        }
        const col = textCol || target.textCol;
        target.ds.setValue(idx, col, String(item.text ?? ""));
        updatedCount++;
      }

      if (typeof target.grid.redraw === "function") {
        target.grid.redraw();
      }

      window.dispatchEvent(
        new CustomEvent("neisnais:set-student-records-result", {
          detail: { requestId, ok: true, updatedCount },
        })
      );
    } catch (err) {
      window.dispatchEvent(
        new CustomEvent("neisnais:set-student-records-result", {
          detail: {
            requestId,
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          },
        })
      );
    }
  });
})();

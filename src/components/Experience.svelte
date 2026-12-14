<script lang="ts">
  import { dataContainer } from "@/components/state.svelte";

  import type {
    IAttendanceResponse,
    IExperienceData,
    IExperienceReportData,
  } from "@/types";
  import Cal from "./Cal.svelte";

  let {
    data,
    ayr,
    report = null,
  }: {
    data: IExperienceData;
    ayr: string;
    report?: IExperienceReportData | null;
  } = $props();
  let name = $derived(data.stuFlnm);
  let startDate = $derived(data.experLrnBgngDt.slice(0, 8));
  let endDate = $derived(data.experLrnEndDt.slice(0, 8));
  let isReportSubmitted = $derived(
    Boolean(report || data.ousExperLrnRltYn === "Y" || data.ousExperLrnRltId)
  );
  let isReportCompleted = $derived(report?.atrzStsNm === "완결");
  let reportCompletionLabel = $derived.by(() => {
    if (!isReportSubmitted) return "미제출";
    if (!report) return "확인불가";
    if (report.atrzStsNm === "완결") return "완결";
    const status = report.atrzStsNm || "미완결";
    if (report.eduActPrcsStsNm && report.eduActPrcsStsNm !== "접수") {
      return `${status}(${report.eduActPrcsStsNm})`;
    }
    return status;
  });
  let values: number[][] = $state([]);
  let dates: string[][] = $state([]);
  let isMatch = $state(true);
  let show = $derived(!isMatch);
  let stateColor = $state("white");
  let error = $state("");
  // 상태별 아이콘과 색상 정의
  const statusConfig = {
    미확인: {
      icon: "❓",
      color: "#6c757d",
      bgColor: "rgba(108, 117, 125, 0.1)",
    },
    확인: { icon: "✅", color: "#28a745", bgColor: "rgba(40, 167, 69, 0.1)" },
    누락: { icon: "❌", color: "#dc3545", bgColor: "rgba(220, 53, 69, 0.1)" },
  };

  $effect(() => {
    // console.log("이펙트지롱!", ayr);
    const id = data.stuInvlNo;
    dataContainer
      .getAbsenstInfo(id, startDate, endDate)
      .then((r: IAttendanceResponse) => {
        const list = r.dsListInvlAttePnsta;
        let tempDate: string[] = [];
        for (let data of list) {
          const d = data.atteYmd.replaceAll(".", "");
          tempDate = [...tempDate, d];
          if (data.atteScNm !== "출석인정결석") {
            error = "출석인정결석이 아닐 수 있습니다.";
          }
        }
        const result = dataContainer.createCalendarData(
          startDate,
          endDate,
          tempDate
        );
        dates = result.dates;
        values = result.values;
        isMatch = result.isMatch;
        if (isMatch === false) {
          // console.log("여기 불일치ddd", name, dates, values);
        }
        if (tempDate.length == 0) {
          stateColor = "#e46a6a";
        } else if (isMatch === false) {
          stateColor = "rgb(236 229 135)";
        } else {
          stateColor = "white";
        }
      });
  });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="person-item"
  style:background-color={stateColor}
  onclick={() => (show = !show)}
>
  <div class="info-column name-column">
    <span class="label">이름</span>
    <span class="value">{name || "-"}</span>
    <span class="label">날짜</span>
    <span class="value valuef"
      >{startDate.slice(0, 8) || "-"}-{endDate.slice(0, 8) || "-"}</span
    >
    <span class="value">신청:{data.atrzStsNm}</span>
  </div>
  <div class="report-status-row">
    <span class="label">보고서</span>
    <span
      class="status-badge"
      class:badge-ok={isReportSubmitted}
      class:badge-danger={!isReportSubmitted}
    >
      {isReportSubmitted ? "제출" : "미제출"}
    </span>
    <span
      class="status-badge"
      class:badge-ok={isReportCompleted}
      class:badge-warn={isReportSubmitted && !isReportCompleted}
      class:badge-danger={!isReportSubmitted}
    >
      {reportCompletionLabel}
    </span>
  </div>
  {#if error !== ""}
    <p class="value">{error}</p>
  {/if}
  {#if show}
    <p class="value">사유:{data.experLrnScNm}</p>
    <Cal {values} {dates} />
  {/if}
</div>

<style>
  .person-item {
    /* display: grid; */
    /* grid-template-columns: 120px 1fr 140px 1fr; */
    gap: 7px;

    /* background: linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%); */
    /* border: 1px solid #e9ecef; */
    border-radius: 12px;
    margin-bottom: 1px;
    transition: all 0.3s ease;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  }

  .person-item:hover {
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
    transform: translateY(-1px);
  }

  .info-column {
    display: flex;
    flex-direction: column;
    gap: 2px;
    justify-content: center;
  }

  .label {
    font-size: 12px;
    font-weight: 600;
    color: #6c757d;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .value {
    font-size: 12px;
    font-weight: 500;
    color: #495057;
    min-height: 20px;
    word-break: break-all;
  }

  .name-column .value {
    font-weight: 600;
    color: #212529;
  }

  .report-status-row {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 4px;
    flex-wrap: wrap;
  }

  .status-badge {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 999px;
    line-height: 1.3;
  }

  .badge-ok {
    background: #d1e7dd;
    color: #0f5132;
  }

  .badge-warn {
    background: #fff3cd;
    color: #664d03;
  }

  .badge-danger {
    background: #f8d7da;
    color: #842029;
  }

  /* 반응형 디자인 */
  @media (max-width: 1920px) {
    .person-item {
      grid-template-columns: 1fr;
      gap: 12px;
      padding: 12px;
    }

    .info-column {
      flex-direction: row;
      align-items: center;
      gap: 8px;
    }

    .label {
      min-width: 30px;
      flex-shrink: 0;
    }

    .valuef {
      flex: 1;
    }
  }
  /* 다크 모드 지원 */
</style>

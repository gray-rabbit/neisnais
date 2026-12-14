<script lang="ts">
  import { dataContainer } from "@/components/state.svelte";

  import type {
    IAbsentData,
    IAttendanceResponse,
    IExperienceData,
    IStudentAbsentInfo,
    IStudentsAbsentsResult,
  } from "@/types";
  import Cal from "./Cal.svelte";

  let { data, ayr }: { data: IAbsentData; ayr: string } = $props();
  let name = $derived(data.stuFlnm);
  let startDate = $derived(data.abeBgngDt.slice(0, 8));
  let endDate = $derived(data.abeEndDt.slice(0, 8));
  let absentType = $derived((data.abeDclrScNm ?? "").trim());
  let recordedTypes: string[] = $state([]);
  let values: number[][] = $state([]);
  let dates: string[][] = $state([]);
  let isMatch = $state(true);
  let show = $derived(!isMatch);
  let stateColor = $state("white");

  function getAbsentBadgeKind(label: string): "unexcused" | "excused" | "illness" | "other" {
    if (label.includes("미인정")) return "unexcused";
    if (label.includes("인정")) return "excused";
    if (label.includes("질병")) return "illness";
    return "other";
  }

  let displayType = $derived(absentType || recordedTypes.join(", ") || "구분 없음");
  let badgeKind = $derived(getAbsentBadgeKind(displayType));
  let hasTypeMismatch = $derived(
    Boolean(absentType) &&
      recordedTypes.length > 0 &&
      recordedTypes.some(
        (t) => getAbsentBadgeKind(t) !== getAbsentBadgeKind(absentType)
      )
  );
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
        const typeSet = new Set<string>();
        for (let item of list) {
          const d = item.atteYmd.replaceAll(".", "");
          tempDate = [...tempDate, d];
          if (item.atteScNm?.trim()) {
            typeSet.add(item.atteScNm.trim());
          }
        }
        recordedTypes = Array.from(typeSet);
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
    <span class="value small">상태:{data.atrzStsNm}</span>
  </div>
  <div class="absent-type-row">
    <span class="label">구분</span>
    <span class="type-badge" data-kind={badgeKind}>{displayType}</span>
    {#if hasTypeMismatch}
      <span class="mismatch-badge" title="결석계 구분과 실제 NEIS 출결 구분이 다릅니다">
        NEIS출결: {recordedTypes.join(", ")}
      </span>
    {/if}
  </div>
  {#if show}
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

  .small {
    font-size: 10px;
  }

  .absent-type-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 6px;
    padding-top: 6px;
    border-top: 1px dashed rgba(0, 0, 0, 0.12);
  }

  .type-badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    background: #e2e8f0;
    color: #334155;
  }

  .type-badge[data-kind="excused"] {
    background: #dcfce7;
    color: #166534;
  }

  .type-badge[data-kind="unexcused"] {
    background: #fee2e2;
    color: #991b1b;
  }

  .type-badge[data-kind="illness"] {
    background: #fef3c7;
    color: #92400e;
  }

  .mismatch-badge {
    display: inline-block;
    padding: 2px 7px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 700;
    background: #fde68a;
    color: #78350f;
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
</style>

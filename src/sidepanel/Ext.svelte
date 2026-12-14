<script lang="ts">
  import Absent from "@/components/Absent.svelte";
  import Experience from "@/components/Experience.svelte";
  import Progress from "@/components/Progress.svelte";
  import { dataContainer } from "@/components/state.svelte";
  import type {
    IAbsentData,
    IClassInfo,
    IClassStudentAttendanceSummary,
    IExperienceData,
    IExperienceReportData,
    IMissingApplicationRecord,
  } from "@/types";
  import { onMount } from "svelte";

  let loading = $state(false);
  let ayr = $state("");
  let myClassList: IClassStudentAttendanceSummary[] = $state([]);
  let currentSelectedClass: IClassInfo | null = $state(null);
  let chooseableClasses: IClassInfo[] = $state([]);
  let experienceList: IExperienceData[] = $state([]);
  let experienceReportMap = $state<Map<string, IExperienceReportData>>(new Map());
  let absentList: IAbsentData[] = $state([]);
  let missingApplicationList: IMissingApplicationRecord[] = $state([]);

  let showExperience = $state(true);
  let showAbsent = $state(true);
  let showMissing = $state(true);

  function formatYmd(yyyymmdd: string): string {
    if (yyyymmdd.length !== 8) return yyyymmdd;
    return `${yyyymmdd.slice(0, 4)}.${yyyymmdd.slice(4, 6)}.${yyyymmdd.slice(6, 8)}`;
  }

  async function requestFlow() {
    loading = true;
    try {
      await dataContainer.getPersonInfo();
      ayr = dataContainer.ayr;
      await dataContainer.getClassInfo();

      chooseableClasses = [...dataContainer.classDatas];
      if (chooseableClasses.length > 0) {
        await selectMyClass(chooseableClasses[0]);
      } else {
        currentSelectedClass = null;
        myClassList = [];
        experienceList = [];
        experienceReportMap = new Map();
        absentList = [];
        missingApplicationList = [];
      }
    } finally {
      loading = false;
    }
  }

  async function selectMyClass(classData: IClassInfo) {
    currentSelectedClass = { ...classData };
    dataContainer.selectClass(classData);
    loading = true;
    try {
      const [clsResult, expResult, expReportResult, absResult] = await Promise.all([
        dataContainer.getClassList(),
        dataContainer.getExperienceList(),
        dataContainer.getExperienceReportList().catch((e) => {
          console.warn("체험학습 보고서 조회 실패:", e);
          return { dsStdntListForRlt: [] };
        }),
        dataContainer.requestAbsentList(),
      ]);

      const stList = clsResult?.dsListClsAttePnsta ?? [];
      myClassList = [...stList];

      const temp = [...(expResult?.dsStdntListForAply ?? [])].sort(
        (a, b) => Number(a.experLrnBgngDt) - Number(b.experLrnBgngDt)
      );
      experienceList = temp;

      const reportMap = new Map<string, IExperienceReportData>();
      for (const report of expReportResult?.dsStdntListForRlt ?? []) {
        if (report.ousExperLrnAplyId) {
          reportMap.set(report.ousExperLrnAplyId, report);
        }
        if (report.ousExperLrnRltId) {
          reportMap.set(report.ousExperLrnRltId, report);
        }
      }
      experienceReportMap = reportMap;

      const temp2 = [...(absResult?.dsStdntListForAbe ?? [])].sort(
        (a, b) => Number(a.abeBgngDt) - Number(b.abeBgngDt)
      );
      absentList = temp2;

      missingApplicationList = await dataContainer.findMissingApplications(
        myClassList,
        experienceList,
        absentList
      );
    } finally {
      loading = false;
    }
  }
  onMount(async () => {
    requestFlow();
  });
</script>

{#snippet collapsibleSection(
  title: string,
  count: number,
  isOpen: boolean,
  onToggle: () => void,
  content: () => any
)}
  <div class="con">
    <div class="section-header">
      <p class="section-title">{title} ({count}건)</p>
      <button type="button" class="toggle-btn" onclick={onToggle}>
        {isOpen ? "접기 ▲" : "펼치기 ▼"}
      </button>
    </div>

    {#if isOpen}
      <div class="section-body">
        {@render content()}
      </div>
      <div class="section-footer">
        <button type="button" class="toggle-btn bottom" onclick={onToggle}>
          접기 ▲
        </button>
      </div>
    {/if}
  </div>
{/snippet}

<p class="text-2xl">
  학급선택 ({ayr || dataContainer.ayr}학년도)
  {#if currentSelectedClass === null}
    {"선택된 반 없음"}
  {:else}
    {currentSelectedClass.grd}학년 {currentSelectedClass.clsCdNm}반
  {/if}
</p>
<div class="btn-container">
  {#each chooseableClasses as mmclass}
    <button
      class="btn-primary m-2"
      class:active={currentSelectedClass?.grd === mmclass.grd &&
        currentSelectedClass?.clsCd === mmclass.clsCd}
      onclick={() => selectMyClass(mmclass)}
    >
      {mmclass.grd}학년 {mmclass.clsCdNm}반
    </button>
  {/each}
</div>
<button class="refresh-btn" onclick={requestFlow}>체험&결석계 다시 확인하기</button>

{#if loading}
  <Progress
    loadingText="조회중"
    pro="학급 및 체험·결석 정보를 불러오고 있습니다"
  />
{/if}

{#if currentSelectedClass !== null}
  {#snippet experienceBody()}
    {#if experienceList.length === 0}
      <p class="empty-msg">체험학습 신청 내역이 없습니다.</p>
    {:else}
      {#each experienceList as exper}
        <Experience
          data={exper}
          {ayr}
          report={experienceReportMap.get(
            exper.ousExperLrnAplyId ?? exper.ousExperLrnRltId ?? ""
          ) ?? null}
        />
      {/each}
    {/if}
  {/snippet}

  {#snippet absentBody()}
    {#if absentList.length === 0}
      <p class="empty-msg">결석계 신청 내역이 없습니다.</p>
    {:else}
      {#each absentList as exper}
        <Absent data={exper} {ayr} />
      {/each}
    {/if}
  {/snippet}

  {#snippet missingBody()}
    {#if missingApplicationList.length === 0}
      <p class="empty-msg">신청서가 누락된 결석·출석인정결석이 없습니다.</p>
    {:else}
      {#each missingApplicationList as item}
        <div class="missing-item">
          <div class="missing-row">
            <span class="missing-label">이름</span>
            <span class="missing-name">{item.clsNo}번 {item.stuFlnm}</span>
            <span class="missing-label">날짜</span>
            <span class="missing-date">{formatYmd(item.atteYmd)}</span>
            <span class="missing-badge">{item.atteScNm}</span>
          </div>
          {#if item.atteRmkCn}
            <p class="missing-remark">비고: {item.atteRmkCn}</p>
          {/if}
        </div>
      {/each}
    {/if}
  {/snippet}

  {@render collapsibleSection(
    "체험학습",
    experienceList.length,
    showExperience,
    () => (showExperience = !showExperience),
    experienceBody
  )}

  {@render collapsibleSection(
    "결석계",
    absentList.length,
    showAbsent,
    () => (showAbsent = !showAbsent),
    absentBody
  )}

  {@render collapsibleSection(
    "미신청 결석·출석인정결석",
    missingApplicationList.length,
    showMissing,
    () => (showMissing = !showMissing),
    missingBody
  )}
{/if}

<style>
  .con {
    margin-top: 12px;
    border: 1px solid rgba(255, 255, 255, 0.5);
    border-radius: 1rem;
    padding: 8px;
    background: rgba(255, 255, 255, 0.08);
  }
  .section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 4px 4px 6px 4px;
  }
  .section-title {
    margin: 0;
    font-size: 14px;
    font-weight: 700;
    color: #fff;
  }
  .section-body {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .section-footer {
    display: flex;
    justify-content: flex-end;
    padding-top: 6px;
  }
  .toggle-btn {
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.45);
    background: rgba(255, 255, 255, 0.18);
    color: #fff;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s ease;
  }
  .toggle-btn:hover {
    background: rgba(255, 255, 255, 0.3);
  }
  .toggle-btn.bottom {
    width: 100%;
    text-align: center;
  }
  .refresh-btn {
    padding: 6px 12px;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.35);
    background: rgba(255, 255, 255, 0.2);
    color: #fff;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }
  .refresh-btn:hover {
    background: rgba(255, 255, 255, 0.3);
  }
  .empty-msg {
    margin: 4px 0;
    padding: 10px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.9);
    color: #495057;
    font-size: 12px;
    text-align: center;
  }
  .missing-item {
    background: #fde8e8;
    border: 1px solid #f5c2c7;
    border-radius: 12px;
    padding: 10px 12px;
    color: #212529;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  }
  .missing-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .missing-label {
    font-size: 12px;
    font-weight: 600;
    color: #6c757d;
  }
  .missing-name {
    font-size: 12px;
    font-weight: 700;
    color: #212529;
  }
  .missing-date {
    flex: 1;
    font-size: 12px;
    font-weight: 600;
    color: #212529;
  }
  .missing-badge {
    font-size: 11px;
    font-weight: 700;
    color: #842029;
    background: #f8d7da;
    padding: 2px 8px;
    border-radius: 999px;
  }
  .missing-remark {
    margin: 4px 0 0 0;
    font-size: 11px;
    color: #495057;
  }
  /* 버튼 그룹: 줄 바꿈 가능, 일정한 간격 유지 */
  .btn-container {
    display: flex;
    flex-wrap: wrap;
    gap: 8px; /* 버튼 간격 */
    align-items: center;
    margin: 8px 0;
  }

  /* 기본 버튼 스타일 (예쁘게) */
  .btn-primary {
    padding: 6px 12px;
    background: rgba(255, 255, 255, 0.2);
    color: #fff;
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 8px;
    cursor: pointer;
    font-size: 14px;
    line-height: 1;
    box-shadow: 0 2px 6px rgba(16, 24, 40, 0.08);
    transition:
      transform 0.12s ease,
      box-shadow 0.12s ease,
      opacity 0.12s ease;
    white-space: nowrap;
  }
  .btn-primary.active {
    background: linear-gradient(90deg, #4f46e5 0%, #06b6d4 100%);
    border-color: rgba(255, 255, 255, 0.8);
    font-weight: 700;
  }
  .btn-primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 20px rgba(16, 24, 40, 0.12);
  }

  .btn-primary:active {
    transform: translateY(0);
  }

  /* m-2 유틸리티와의 충돌 방지: 내부 마진 제거 */
  .btn-primary.m-2 {
    margin: 0;
  }

  .text-2xl {
    font-size: 15px;
    font-weight: 700;
    margin-top: 0px;
  }
  /* 반응형: 좁은 화면에서는 버튼이 한 줄에 너무 밀집하지 않도록 */
  @media (max-width: 480px) {
    .btn-container {
      gap: 6px;
    }
    .btn-primary {
      padding: 6px 10px;
      font-size: 13px;
    }
  }
</style>

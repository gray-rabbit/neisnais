<script lang="ts">
  import Upload from "@/components/Upload.svelte";
  import type {
    IAttendanceResponse,
    IStudentsAbsentsResult,
    SessionData,
  } from "@/types";
  import Out from "./Out.svelte";
  import Progress from "@/components/Progress.svelte";
  import { onMount } from "svelte";
  import ErrorList from "@/components/ErrorList.svelte";
  let loading = $state(false);

  let userId = $state("");
  let orgCd = $state("");
  let orgNm = $state("");
  let startYear = $state(new Date().getFullYear());
  let endYear = $state(new Date().getFullYear());
  let collectedAbsent = $state(0);
  let absented = $state(new Set<string>());
  let currentState = $state("init");
  let errorList = $state<string[]>([
    "3_박건우_2022.12.02.",
    "5_조하윤_2024.04.29.",
    "5_황지인_2025.01.06.",
  ]);
  const currentYear =
    new Date().getMonth() < 2
      ? new Date().getFullYear() - 1
      : new Date().getFullYear();
  function test() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs.length === 0) alert("탭이 없습니다. 뭔가 잘못되었어요!");
      chrome.cookies
        .get({
          url: tabs[0].url!,
          name: "JSESSIONID",
        })
        .then((r) => {
          console.log(r);
        });
    });
  }
  $effect(() => {
    console.log(currentYear - 4);
    if (startYear < currentYear - 4) startYear = currentYear - 4;
  });
  async function getAbsentInfoByPerson(year: number, id: string) {
    loading = true;
    const response = (await fetch(
      "https://cbe.neis.go.kr/els_srg_aa02_012.do",
      {
        headers: {
          accept: "application/json",
          "content-type": "application/json; charset=UTF-8",
          ui: "eXbuilder",
          "x-requested-with": "XMLHttpRequest",
        },
        referrer: "https://cbe.neis.go.kr/jsp/main.jsp",
        body: JSON.stringify({
          data: {
            dmSearch: {
              ayr: year.toString(),
              beginDd: `${year}0301`,
              endDd: `${year + 1}0228`,
              stuInvlNo: id,
              allAtte: "Y",
            },
          },
        }),
        method: "POST",
        mode: "cors",
        credentials: "include",
      }
    ).then((r) => r.json())) as IAttendanceResponse;
    const list = response.dsListInvlAttePnsta;
    for (const item of list) {
      absented.add(`${item.grd}_${item.stuFlnm}_${item.atteYmd}`);
    }
  }

  async function requestAbsent(year: number) {
    loading = true;
    const response = (await fetch(
      "https://cbe.neis.go.kr/els_srg_aa02_010.do",
      {
        headers: {
          accept: "application/json",
          "content-type": "application/json; charset=UTF-8",
          ui: "eXbuilder",
        },
        referrer: "https://cbe.neis.go.kr/jsp/main.jsp",
        body: JSON.stringify({
          data: {
            dmSearch: {
              ayr: `${year}`,
              bgngYmd: `${year}0301`,
              endYmd: `${year + 1}0228`,
              rdTxtVal: "",
              txtValue: "",
              days: "1",
              gyulsukOpt: "Y",
              stuInvlNo: "",
              stuFlnm: "",
              grd: "",
              dghtCrseScCd: "",
              dddepCd: "",
              ordScCd: "",
              clsCd: "",
              clsNm: "",
              clsNo: "",
              dddepNm: "",
              ayrAuthType: "SCA",
            },
          },
        }),
        method: "POST",
      }
    ).then((r) => r.json())) as IStudentsAbsentsResult;
    const list = response.dsListAbeYmdAbeStu;
    for (const person of list) {
      await getAbsentInfoByPerson(year, person.stuInvlNo);
    }
    loading = false;
    currentState = "getAbsentDone";
  }
  function reqeustUserInfo() {
    errorList = [];
    //현재 사용자 정보 요청
    fetch("https://cbe.neis.go.kr/cmc_fcm_lg00_004.do", {
      headers: {
        accept: "application/json",
        "content-type": "application/json; charset=UTF-8",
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
            orgCd: "",
            orgScCd: "",
            dataAuthAplcnYn: "",
          },
        },
      }),
      method: "POST",
    })
      .then((r) => {
        return r.json();
      })
      .then((r: SessionData) => {
        const info = r.dmSessionInfo;
        userId = `${info.userId}`;
        orgCd = info.orgCd ?? "";
        orgNm = info.orgNm ?? "";
      })
      .finally(() => {
        loading = false;
      });
  }

  async function requestStartToEnd() {
    collectedAbsent = 0;
    absented = new Set<string>();
    for (let year = startYear; year <= endYear; year++) {
      console.log(year, "시작");
      await requestAbsent(year);
      collectedAbsent = absented.size;
      console.log(year, "종료");
    }
    alert(`조회 완료! 총 ${collectedAbsent}건의 결석이 조회되었습니다!`);
  }

  async function test2() {
    loading = true;
    const response = await fetch("https://cbe.neis.go.kr/eds_eaa_ae01_002.do", {
      headers: {
        accept: "application/json",
        "content-type": "application/json; charset=UTF-8",
        ui: "eXbuilder",
      },
      referrer: "https://cbe.neis.go.kr/jsp/main.jsp",
      body: JSON.stringify({
        data: {
          dmSearch: {
            ayr: "2025",
            grd: "4",
            clsCd: "01",
            shlCd: "A000003536",
          },
        },
      }),
      method: "POST",
    })
      .then((r) => r.json())
      .finally(() => {
        loading = false;
      });
    console.log(response);
  }

  function getFailedList(data: Set<string>) {
    const list = Array.from(data)
      .map((item) => {
        console.log(item);
        if (absented.has(item)) {
          return item;
        }
      })
      .filter((item) => item !== undefined);
    console.log(list);
    errorList = [...list];
  }
</script>

{#if loading}
  <Progress loadingText="조회중..." />
{/if}
<div class="control-section">
  {#if orgNm && userId}
    <div class="user-info">
      <span class="info-label">기관: {orgNm}</span>
      <span class="info-label">기관: {orgCd}</span>

      <span class="info-label">사용자: {userId}</span>
    </div>
  {:else}
    <div style="margin-bottom: 16px; text-align: center;">
      <button class="btn btn-primary" onclick={reqeustUserInfo}>
        🔍 사용자 정보 불러오기
      </button>
    </div>
  {/if}

  <div class="year-controls">
    <div class="input-group">
      <label for="startYear">시작년도</label>
      <input type="number" bind:value={startYear} id="startYear" />
    </div>
    <div class="search-period">
      <p class="period-title">검색기간</p>
      <p class="period-range">
        {startYear}년 03월 01일 - {currentYear + 1}년 02월 28일
      </p>
    </div>
  </div>

  <div class="button-group">
    <button class="btn btn-success" onclick={requestStartToEnd}>
      📋 결석계 조회
    </button>
    <button class="btn btn-secondary" onclick={test2}> 🧪 테스트 조회 </button>
  </div>
</div>
{collectedAbsent}건 조회
{#if currentState === "getAbsentDone"}
  <Upload back={getFailedList} />
{/if}

<Out></Out>
<ErrorList errors={errorList} />

<style>
  .control-section {
    max-width: 600px;
    margin: 0 auto;
    padding: 20px;
    background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
    border-radius: 16px;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
    margin-bottom: 24px;
  }

  .user-info {
    display: flex;
    gap: 16px;
    margin-bottom: 20px;
    padding: 12px 16px;
    background: linear-gradient(135deg, #fff 0%, #f1f3f4 100%);
    border-radius: 8px;
    border: 1px solid #dee2e6;
  }

  .info-label {
    font-size: 14px;
    font-weight: 600;
    color: #6c757d;
  }

  .year-controls {
    margin-bottom: 20px;
  }

  .input-group {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
  }

  .input-group label {
    font-size: 14px;
    font-weight: 600;
    color: #495057;
    min-width: 80px;
  }

  .input-group input {
    padding: 8px 12px;
    border: 2px solid #e9ecef;
    border-radius: 8px;
    font-size: 14px;
    transition: all 0.3s ease;
    background: white;
    width: 120px;
  }

  .input-group input:focus {
    outline: none;
    border-color: #007bff;
    box-shadow: 0 0 0 3px rgba(0, 123, 255, 0.1);
  }

  .search-period {
    background: linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%);
    border: 1px solid #90caf9;
    border-radius: 8px;
    padding: 12px 16px;
  }

  .period-title {
    font-size: 12px;
    font-weight: 600;
    color: #1565c0;
    margin: 0 0 4px 0;
  }

  .period-range {
    font-size: 14px;
    font-weight: 500;
    color: #0d47a1;
    margin: 0;
  }

  .button-group {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }

  .btn {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 20px;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.3s ease;
    text-decoration: none;
    min-width: 140px;
    justify-content: center;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  }

  .btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  }

  .btn:active {
    transform: translateY(0);
  }

  .btn-primary {
    background: linear-gradient(135deg, #007bff 0%, #0056b3 100%);
    color: white;
  }

  .btn-primary:hover {
    background: linear-gradient(135deg, #0056b3 0%, #004085 100%);
  }

  .btn-success {
    background: linear-gradient(135deg, #28a745 0%, #1e7e34 100%);
    color: white;
  }

  .btn-success:hover {
    background: linear-gradient(135deg, #1e7e34 0%, #155724 100%);
  }

  .btn-secondary {
    background: linear-gradient(135deg, #6c757d 0%, #495057 100%);
    color: white;
  }

  .btn-secondary:hover {
    background: linear-gradient(135deg, #495057 0%, #343a40 100%);
  }

  /* 반응형 디자인 */
  @media (max-width: 600px) {
    .control-section {
      margin: 0 16px 24px 16px;
      padding: 16px;
    }

    .user-info {
      flex-direction: column;
      gap: 8px;
    }

    .button-group {
      flex-direction: column;
    }

    .btn {
      width: 100%;
    }
  }

  /* 다크 모드 지원 */
  @media (prefers-color-scheme: dark) {
    .control-section {
      background: linear-gradient(135deg, #2d3748 0%, #1a202c 100%);
    }

    .user-info {
      background: linear-gradient(135deg, #4a5568 0%, #2d3748 100%);
      border-color: #718096;
      color: #e2e8f0;
    }

    .info-label {
      color: #cbd5e0;
    }

    .input-group label {
      color: #e2e8f0;
    }

    .input-group input {
      background: #2d3748;
      border-color: #4a5568;
      color: #e2e8f0;
    }

    .input-group input:focus {
      border-color: #63b3ed;
    }

    .search-period {
      background: linear-gradient(135deg, #2b6cb0 0%, #2c5282 100%);
      border-color: #3182ce;
    }

    .period-title {
      color: #90cdf4;
    }

    .period-range {
      color: #bee3f8;
    }
  }
</style>

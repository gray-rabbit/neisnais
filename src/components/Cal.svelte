<script lang="ts">
  // 컴포넌트가 받을 데이터의 타입을 정의합니다.
  interface ICalendarData {
    values: number[][];
    dates: string[][];
  }

  const { values, dates }: ICalendarData = $props();

  // 캘린더 헤더에 표시될 요일입니다.
  const daysOfWeek = ["일", "월", "화", "수", "목", "금", "토"];
  // console.log(values);
  // 'yyyymmdd' 형식의 문자열에서 'dd' 부분만 추출하는 헬퍼 함수입니다.
  function getDay(dateStr: string): string {
    return dateStr.substring(6, 8);
  }
</script>

<div class="calendar-container">
  <div class="calendar-grid">
    {#each daysOfWeek as day, index}
      <div
        class="header-cell"
        class:sunday={index === 0}
        class:saturday={index === 6}
      >
        {day}
      </div>
    {/each}

    {#each values as row, rowIndex}
      {#each row as value, colIndex}
        <div
          class="cell"
          class:blue={value === 0}
          class:red={value === 1}
          class:pink={value === -2}
          class:dimmed={value === -1}
          class:sunday={colIndex === 0}
          class:saturday={colIndex === 6}
        >
          <span class="day-number">
            {getDay(dates[rowIndex][colIndex])}
          </span>

          {#if (colIndex === 0 || colIndex === 6) && value !== -1}
            <span class="marker">X</span>
          {/if}
        </div>
      {/each}
    {/each}
  </div>
</div>

<style>
  /* 전체 캘린더를 감싸는 컨테이너 */
  .calendar-container {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen,
      Ubuntu, Cantarell, "Open Sans", "Helvetica Neue", sans-serif;
    /* width: 100%; */
    margin: auto;
    padding: 0.2rem;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    background-color: #f9fafb;
  }

  /* 그리드 레이아웃 */
  .calendar-grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 2px;
  }

  /* 헤더 셀 기본 스타일 */
  .header-cell {
    font-weight: 600;
    text-align: center;
    /* padding: 0.5rem 0; */
    color: #374151;
  }

  /* 날짜 셀 기본 스타일 */
  .cell {
    text-align: center;
    margin: auto;
    position: relative;
    display: flex;
    justify-content: center;
    align-items: center;
    width: 24px; /* 원하는 너비로 고정 (예: 48px) */
    height: 24px; /* 원하는 높이로 고정 (예: 48px) */
    border-radius: 50%; /* 원형 모양 */
    background-color: #ffffff; /* 기본 색 (value: -1) */
    transition: all 0.2s ease-in-out;
  }

  /* 주말(일, 토) 헤더 색상 */
  .header-cell.sunday,
  .cell.sunday .day-number {
    color: #ef4444; /* Red */
  }
  .header-cell.saturday,
  .cell.saturday .day-number {
    color: #3b82f6; /* Blue */
  }

  /* 범위 밖의 날짜(-1) 스타일 */
  .cell.dimmed {
    background-color: transparent; /* 배경 없음 */
  }
  .cell.dimmed .day-number {
    color: #d1d5db; /* 흐린 회색 */
  }

  /* value가 0일 때 (파란색) */
  .cell.blue {
    background-color: #3b82f6;
    color: white;
    font-weight: bold;
  }
  .cell.blue .day-number {
    color: white;
  }

  /* value가 1일 때 (빨간색) */
  .cell.red {
    background-color: #ef4444;
    color: white;
    font-weight: bold;
  }
  .cell.pink {
    background-color: #0c0b0c;
    color: white;
    font-weight: bold;
  }
  .cell.pink .day-number {
    color: white;
  }
  .cell.red .day-number {
    color: white;
  }

  /* 주말 X 마커 스타일 */
  .marker {
    position: absolute;
    top: 2px;
    right: 5px;
    font-size: 0.7em;
    font-weight: bold;
    color: rgba(0, 0, 0, 0.2);
  }

  /* 색상이 있는 셀 위의 마커는 흰색으로 */
  .cell.blue .marker,
  .cell.red .marker {
    color: rgba(255, 255, 255, 0.6);
  }
</style>

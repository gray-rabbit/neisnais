<script lang="ts">
  import * as XLSX from "xlsx";

  let { errors, fileName }: { errors: string[]; fileName: string } = $props();
  const parsedError = $derived(errors.map((e) => e.split("_")));

  function exportToExcel() {
    // 엑셀 데이터 준비 (첫번째 열: 이름, 두번째 열: 학년, 세번째 열: 날짜)
    if (errors.length == 0) {
      alert("봉사활동 오류 내용이 없습니다!");
      return;
    }
    const excelData = parsedError.map((error) => ({
      현재학년반: fileName || "미확인",
      이름: error[1] || "",
      학년: error[0] || "",
      날짜: error[2] || "",
    }));

    // 워크북 생성
    const workbook = XLSX.utils.book_new();

    const worksheet = XLSX.utils.json_to_sheet(excelData);

    // 워크시트를 워크북에 추가
    XLSX.utils.book_append_sheet(workbook, worksheet, "봉사활동 오류목록");

    // 파일 다운로드
    const today = new Date().toISOString().split("T")[0];
    XLSX.writeFile(workbook, `${fileName}_봉사활동오류_${today}.xlsx`);
  }
</script>

<div class="error-list">
  <div class="header-section">
    <h3 class="list-title">봉사활동 오류목록</h3>
    <button class="export-btn" onclick={exportToExcel}>
      📊 엑셀로 내보내기
    </button>
  </div>

  {#each parsedError as error, index}
    <div class="error-card fade-in">
      <div class="student-info">
        <p class="name">{error[1]}</p>
        <p class="grade">{error[0]}학년</p>
        <p class="date">{error[2]}</p>
      </div>
    </div>
  {/each}
</div>

<style>
  .error-list {
    max-width: 800px;
    margin: 0 auto;
    padding: 10px;
  }

  .header-section {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24px;
    padding: 16px 0;
    border-bottom: 2px solid #e9ecef;
  }

  .list-title {
    font-size: 24px;
    font-weight: 700;
    color: #495057;
    margin: 0;
  }

  .export-btn {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 20px;
    background: linear-gradient(135deg, #28a745 0%, #20c997 100%);
    color: white;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.3s ease;
    box-shadow: 0 2px 8px rgba(40, 167, 69, 0.3);
  }

  .export-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(40, 167, 69, 0.4);
    background: linear-gradient(135deg, #218838 0%, #1e7e34 100%);
  }

  .export-btn:active {
    transform: translateY(0);
  }

  .error-card {
    background: linear-gradient(135deg, #fff 0%, #f8f9fa 100%);
    border: 1px solid #e9ecef;
    border-radius: 8px;
    padding: 1px 2px;
    margin-bottom: 6px;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
    transition: all 0.3s ease;
    opacity: 0;
    transform: translateY(20px);
    min-height: 30px;
    display: flex;
  }

  .error-card:hover {
    transform: translateY(-1px);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
    border-color: #dee2e6;
  }

  .error-card.fade-in {
    animation: fadeInUp 0.6s ease-out forwards;
    animation-delay: var(--delay, 0s);
  }

  @keyframes fadeInUp {
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .student-info {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    gap: 2px;
    flex: 1;
  }

  .name {
    font-size: 16px;
    font-weight: 600;
    color: #495057;
    margin: 0 10px 0 10px;
  }

  .grade {
    padding: 4px 5px;
    background: linear-gradient(135deg, #17a2b8, #20c997);
    color: white;
    border-radius: 12px;
    font-size: 12px;
    font-weight: 500;
    text-align: center;
    /* min-width: 10px; */
    margin: 0px;
  }

  .date {
    background: linear-gradient(135deg, #ffc107, #fd7e14);
    color: #212529;
    border-radius: 12px;
    font-size: 14px;
    font-weight: 500;
    text-align: center;
    flex: 1;
    margin: 0;
  }

  /* 반응형 디자인 */
  @media (max-width: 768px) {
    .header-section {
      flex-direction: column;
      gap: 16px;
      align-items: stretch;
    }

    .export-btn {
      width: 100%;
      justify-content: center;
    }

    .student-info {
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 4px;
    }
  }

  @media (max-width: 480px) {
    .error-list {
      padding: 2px;
    }

    .error-card {
      padding: 2px 2px;
    }

    .list-title {
      font-size: 20px;
    }

    .name {
      font-size: 16px;
      min-width: 50px;
    }

    .grade {
      font-size: 10px;
      padding: 3px 6px;
    }

    .date {
      font-size: 14px;
      flex: 1;
      margin: 0px;
    }

    /* .grade {
      width: 100%;
    } */
    .date {
      width: 100%;
    }
  }

  /* 다크 모드 지원 */
  @media (prefers-color-scheme: dark) {
    .error-card {
      background: linear-gradient(135deg, #2d3748 0%, #1a202c 100%);
      border-color: #4a5568;
      color: #e2e8f0;
    }

    .error-card:hover {
      border-color: #718096;
    }

    .list-title {
      color: #e2e8f0;
    }

    .name {
      color: #e2e8f0;
    }

    .header-section {
      border-bottom-color: #4a5568;
    }
  }
</style>

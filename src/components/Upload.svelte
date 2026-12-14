<script lang="ts">
  import * as XLSX from "xlsx";
  let { back } = $props();
  let isDragOver = $state(false);
  let fileInput: HTMLInputElement;

  function handleDragOver(event: DragEvent) {
    event.preventDefault();
    isDragOver = true;
  }

  function handleDragLeave(event: DragEvent) {
    event.preventDefault();
    isDragOver = false;
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    isDragOver = false;

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
  }

  function handleFileInput(event: Event) {
    const target = event.target as HTMLInputElement;
    const files = target.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
  }

  async function handleFile(file: File) {
    try {
      console.log("File selected:", file.name);

      // FileReader를 사용하여 파일을 ArrayBuffer로 읽기
      const reader = new FileReader();
      reader.onload = (e) => {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);

        // XLSX 워크북 파싱
        const workbook = XLSX.read(data, { type: "array" });

        // 첫 번째 시트 이름 가져오기
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];

        // 시트 데이터를 JSON으로 변환
        const jsonData = XLSX.utils.sheet_to_json(worksheet, {
          header: 1, // 첫 번째 행을 헤더로 사용하지 않음
          defval: "", // 빈 셀의 기본값
        }) as string | number[][];

        // console.log("Parsed XLSX data:", jsonData);

        // 여기에서 파싱된 데이터를 처리하는 로직을 추가하세요
        processParsedData(jsonData);
      };

      reader.readAsArrayBuffer(file);
    } catch (error) {
      console.error("Error parsing XLSX file:", error);
      alert("파일을 읽는 중 오류가 발생했습니다.");
    }
  }

  function processParsedData(data: string | number[][]) {
    // 파싱된 데이터를 처리하는 로직을 여기에 작성하세요
    console.log("Processing parsed data:", data);
    let grade = 0;
    let name = "";
    const val = new Set<string>();
    // 예시: 첫 번째 행을 헤더로, 나머지를 데이터로 분리
    const id = (data[2][0] as string).replaceAll(" ", "");
    // console.log("id", id);
    for (const row of data) {
      if (row[3] === "" || typeof row[6] !== "number") {
        continue;
      }
      if (typeof row[2] === "number") {
        grade = row[2];
        if (row[1] !== "" && typeof row[1] === "string") name = row[1];
      }
      const date = row[3];
      val.add(`${grade}_${name}_${date}`);
    }
    // console.log(back);

    back(val, id);
  }
</script>

<div>
  <p>학생부-학교생활기록부-학생부 항목별 조회</p>
  <p>봉사활동실적-조회-XLS data 업로드</p>
</div>
<div class="upload-container">
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="upload-area"
    class:drag-over={isDragOver}
    ondragover={handleDragOver}
    ondragleave={handleDragLeave}
    ondrop={handleDrop}
    onclick={() => fileInput?.click()}
  >
    <input
      type="file"
      accept=".xls,.xlsx"
      onchange={handleFileInput}
      bind:this={fileInput}
      style="display: none;"
    />
    <div class="upload-content">
      <svg
        class="upload-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
        />
      </svg>
      <p class="upload-text">
        XLS 파일을 여기에 <br />드래그 앤 드랍하거나<br />
        <span class="upload-link">클릭하여 파일을 선택하세요</span>
      </p>
    </div>
  </div>
</div>

<style>
  .upload-container {
    max-width: 600px;
    margin: 0 auto;
    padding: 5px;
  }

  .upload-area {
    border: 2px dashed #cbd5e0;
    border-radius: 8px;
    padding: 5px 5px;
    text-align: center;
    cursor: pointer;
    transition: all 0.3s ease;
    background-color: #f7fafc;
  }

  .upload-area:hover {
    border-color: #4299e1;
    background-color: #ebf8ff;
  }

  .upload-area.drag-over {
    border-color: #3182ce;
    background-color: #bee3f8;
    transform: scale(1.02);
  }

  .upload-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
  }

  .upload-icon {
    width: 30px;
    height: 30px;
    color: #718096;
    transition: color 0.3s ease;
  }

  .upload-area:hover .upload-icon,
  .upload-area.drag-over .upload-icon {
    color: #3182ce;
  }

  .upload-text {
    margin: 0;
    font-size: 16px;
    color: #4a5568;
    line-height: 1.5;
  }

  .upload-link {
    color: #3182ce;
    font-weight: 500;
    text-decoration: underline;
  }

  .upload-link:hover {
    color: #2c5282;
  }
</style>

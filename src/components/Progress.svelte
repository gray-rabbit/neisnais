<script lang="ts">
  export let loadingText: string = "조회중"; // 로딩 텍스트
  export let showDots: boolean = true; // 점 애니메이션 표시 여부
  export let pro: string = ""; // 진행 상태 텍스트
</script>

<!-- 풀 스크린 오버레이 -->
<div class="fullscreen-overlay">
  <div class="loading-content">
    <!-- 조회중 텍스트 -->
    <div class="loading-text">
      <div>
        <p>{loadingText}</p>
        <p class="small">{pro}</p>
      </div>
      {#if showDots}
        <span class="dots">
          <span class="dot">.</span>
          <span class="dot">.</span>
          <span class="dot">.</span>
        </span>
      {/if}
    </div>

    <!-- 프로그래스 바 -->
    <div class="progress-bar">
      <div class="progress-fill"></div>
    </div>
  </div>
</div>

<style>
  .fullscreen-overlay {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background-color: rgba(0, 0, 0, 0.7);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 9999;
    backdrop-filter: blur(2px);
  }

  .loading-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 24px;
    padding: 32px;
    background-color: rgba(255, 255, 255, 0.95);
    border-radius: 16px;
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
    min-width: 300px;
  }

  .loading-text {
    font-size: 24px;
    font-weight: 600;
    color: #333;
    display: flex;
    align-items: center;
    gap: 4px;
    letter-spacing: 0.5px;
  }
  .small {
    font-size: 14px;
    font-weight: 400;
    color: #666;
    margin-top: 4px;
  }

  .dots {
    display: flex;
    gap: 2px;
    margin-left: 8px;
  }

  .dot {
    opacity: 0;
    animation: dot-fade 1.5s ease-in-out infinite;
  }

  .dot:nth-child(1) {
    animation-delay: 0s;
  }

  .dot:nth-child(2) {
    animation-delay: 0.3s;
  }

  .dot:nth-child(3) {
    animation-delay: 0.6s;
  }

  @keyframes dot-fade {
    0%,
    60%,
    100% {
      opacity: 0;
      transform: translateY(0);
    }
    30% {
      opacity: 1;
      transform: translateY(-2px);
    }
  }

  .progress-bar {
    width: 200px;
    height: 4px;
    background-color: #e0e0e0;
    border-radius: 2px;
    overflow: hidden;
    position: relative;
  }

  .progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #007bff, #0056b3);
    border-radius: 2px;
    position: relative;
    animation: progress-wave 2s ease-in-out infinite;
  }

  .progress-fill::before {
    content: "";
    position: absolute;
    top: 0;
    left: -100%;
    width: 100%;
    height: 100%;
    background: linear-gradient(
      90deg,
      transparent,
      rgba(255, 255, 255, 0.6),
      transparent
    );
    animation: shine 2s ease-in-out infinite;
  }

  @keyframes progress-wave {
    0% {
      width: 0%;
    }
    50% {
      width: 70%;
    }
    100% {
      width: 100%;
    }
  }

  @keyframes shine {
    0% {
      left: -100%;
    }
    100% {
      left: 100%;
    }
  }

  /* 반응형 디자인 */
  @media (max-width: 480px) {
    .loading-content {
      padding: 24px;
      min-width: 250px;
    }

    .loading-text {
      font-size: 20px;
    }

    .progress-bar {
      width: 150px;
    }
  }

  /* 다크 모드 지원 */
  @media (prefers-color-scheme: dark) {
    .fullscreen-overlay {
      background-color: rgba(0, 0, 0, 0.8);
    }

    .loading-content {
      background-color: rgba(33, 37, 41, 0.95);
    }

    .loading-text {
      color: #fff;
    }

    .progress-bar {
      background-color: #495057;
    }
  }
</style>

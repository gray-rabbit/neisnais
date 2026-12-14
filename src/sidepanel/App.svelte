<script lang="ts">
  import { fade } from "svelte/transition";
  import Checker from "./Checker.svelte";
  import Ext from "./Ext.svelte";
  import BatchInputHelper from "./BatchInputHelper.svelte";
  // 버튼 목록을 배열로 관리
  let currentState = "home";
  const buttons = [
    { id: "volunteerUnfit", label: "봉사활동 출결 점검", icon: "🤝" },
    { id: "checkUnfit", label: "체험&결석 점검", icon: "📋" },
    { id: "batchInput", label: "일괄 입력 도우미", icon: "📝" },
    // 향후 추가될 버튼들
    { id: "scheduleCheck", label: "수업일지 작성하기", icon: "📅", dev: true },
  ];

  async function clickHandler(name: string) {
    // console.log(`${name} 버튼이 클릭되었습니다.`);
    currentState = name;
    // 각 기능별 로직 구현
  }
</script>

<div class="app-container">
  <header class="header">
    <div class="header-content">
      <div class="header-text">
        <p class="subtitle">업무 경감 파트너</p>
        <h1>📚 나이스 도우미</h1>
        <p class="subtitle">학교 정보 관리를 더 쉽게</p>
      </div>
      {#if currentState !== "home"}
        <button class="home-button" onclick={() => (currentState = "home")}>
          <span class="home-icon">🏠</span>
        </button>
      {/if}
    </div>
  </header>
  {#if currentState === "home"}
    <main class="main-content" in:fade>
      <div class="button-group">
        {#each buttons as button}
          <button
            class="action-button"
            disabled={button.dev}
            onclick={button.dev ? undefined : () => clickHandler(button.id)}
          >
            <span class="button-icon">{button.icon}</span>
            <span class="button-text">{button.label}</span>
          </button>
        {/each}
      </div>
    </main>
  {:else if currentState === "checkUnfit"}
    <div in:fade>
      <main class="main-content">
        <div>
          <Ext />
        </div>
      </main>
    </div>
  {:else if currentState === "volunteerUnfit"}
    <main class="main-content" in:fade>
      <div>
        <Checker />
      </div>
    </main>
  {:else if currentState === "batchInput"}
    <main class="main-content" in:fade>
      <div>
        <BatchInputHelper autoOpenModal={true} />
      </div>
    </main>
  {/if}
</div>

<style>
  .app-container {
    width: 100%;
    min-height: 100vh;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
      sans-serif;
    display: flex;
    flex-direction: column;
  }

  .header {
    background: rgba(255, 255, 255, 0.1);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid rgba(255, 255, 255, 0.2);
    padding: 20px;
  }

  .header-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    position: relative;
  }

  .header-text {
    text-align: center;
    flex: 1;
  }

  .header h1 {
    margin: 0;
    font-size: 24px;
    font-weight: 700;
    text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
  }

  .subtitle {
    margin: 8px 0 0 0;
    font-size: 14px;
    opacity: 0.9;
    font-weight: 400;
  }

  .home-button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    background: rgba(255, 255, 255, 0.2);
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 50%;
    color: white;
    cursor: pointer;
    transition: all 0.3s ease;
    backdrop-filter: blur(10px);
    flex-shrink: 0;
    animation: pulse 2s ease-in-out infinite;
  }

  @keyframes pulse {
    0% {
      transform: scale(1);
      box-shadow: 0 0 0 0 rgba(255, 255, 255, 0.3);
    }
    50% {
      transform: scale(1.1);
      box-shadow: 0 0 0 10px rgba(255, 255, 255, 0);
    }
    100% {
      transform: scale(1);
      box-shadow: 0 0 0 0 rgba(255, 255, 255, 0);
    }
  }

  .home-button:hover {
    background: rgba(255, 255, 255, 0.3);
    border-color: rgba(255, 255, 255, 0.5);
    animation-play-state: paused;
    transform: scale(1.05);
  }

  .home-button:active {
    transform: scale(0.95);
    animation-play-state: paused;
  }

  .home-icon {
    font-size: 18px;
    line-height: 1;
  }

  .main-content {
    flex: 1;
    padding: 10px;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    overflow-y: auto;
  }

  .button-group {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .action-button {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 16px 20px;
    background: rgba(255, 255, 255, 0.15);
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 12px;
    color: white;
    font-size: 16px;
    font-weight: 500;
    cursor: pointer;
    backdrop-filter: blur(10px);
    text-align: left;
  }

  .action-button:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.25);
    border-color: rgba(255, 255, 255, 0.4);
    transform: translateY(-2px);
    box-shadow: 0 8px 16px rgba(0, 0, 0, 0.2);
  }

  .action-button:disabled {
    background: rgba(255, 255, 255, 0.05);
    border-color: rgba(255, 255, 255, 0.1);
    color: rgba(255, 255, 255, 0.4);
    cursor: not-allowed;
    opacity: 0.6;
    position: relative;
  }

  .action-button:disabled::after {
    content: "🚧 개발 중";
    position: absolute;
    right: 16px;
    top: 50%;
    transform: translateY(-50%);
    font-size: 12px;
    color: rgba(255, 255, 255, 0.6);
    font-weight: 400;
  }

  /* .action-button:active {
    transform: translateY(0);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
  } */

  .button-icon {
    font-size: 20px;
    flex-shrink: 0;
  }

  .button-text {
    flex: 1;
  }

  /* 스크롤바 스타일링 */
  :global(*::-webkit-scrollbar) {
    width: 6px;
  }

  :global(*::-webkit-scrollbar-track) {
    background: rgba(255, 255, 255, 0.1);
  }

  :global(*::-webkit-scrollbar-thumb) {
    background: rgba(255, 255, 255, 0.3);
    border-radius: 3px;
  }

  :global(*::-webkit-scrollbar-thumb:hover) {
    background: rgba(255, 255, 255, 0.5);
  }
</style>

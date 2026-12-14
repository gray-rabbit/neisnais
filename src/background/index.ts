// 허용된 URL 패턴
const ALLOWED_URL_PATTERNS = [
    'https://*.neis.go.kr/*'
];

// URL이 허용된 패턴과 일치하는지 확인
function isUrlAllowed(url: string): boolean {
    return ALLOWED_URL_PATTERNS.some(pattern => {
        const regex = new RegExp(pattern.replace(/\*/g, '.*'));
        return regex.test(url);
    });
}

// 확장 프로그램 아이콘 클릭 시 사이드패널 열기
chrome.action.onClicked.addListener(async (tab) => {
    if (tab.id && tab.url) {
        // 특정 URL에서만 사이드패널 열기
        if (isUrlAllowed(tab.url)) {
            try {
                // 현재 탭에서 사이드패널 열기
                await chrome.sidePanel.open({ tabId: tab.id });
            } catch (error) {
                console.error('사이드패널을 여는 중 오류 발생:', error);
            }
        }
    }
});

// 사이드패널 설정 (선택사항)
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

// 백그라운드 탭 스로틀링 우회: 5분마다 열려 있는 NEIS 탭에 세션 점검 신호 전송
const SESSION_ALARM_NAME = 'neisnais-session-keepalive';

function ensureSessionKeepaliveAlarm() {
    chrome.alarms.get(SESSION_ALARM_NAME, (existing) => {
        if (!existing) {
            chrome.alarms.create(SESSION_ALARM_NAME, { periodInMinutes: 5 });
        }
    });
}

chrome.runtime.onInstalled.addListener(() => {
    ensureSessionKeepaliveAlarm();
});

chrome.runtime.onStartup.addListener(() => {
    ensureSessionKeepaliveAlarm();
});

ensureSessionKeepaliveAlarm();

chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name !== SESSION_ALARM_NAME) return;
    chrome.tabs.query({ url: 'https://*.neis.go.kr/*' }, (tabs) => {
        for (const tab of tabs) {
            if (!tab.id || !tab.url || tab.url.includes('open.neis.go.kr')) continue;
            chrome.tabs.sendMessage(tab.id, { type: 'NEISNAIS_CHECK_SESSION' }, () => {
                // 콘텐츠 스크립트 미로드 탭 오류 무시
                void chrome.runtime.lastError;
            });
        }
    });
});

const notificationTabMap = new Map<string, number>();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type === 'NEW_TODO_ALERT') {
        const count = Number(message.count ?? 1);
        const detail = typeof message.preview === 'string' && message.preview
            ? `\n${message.preview}`
            : '';
        const notificationId = `neis-todo-${Date.now()}`;

        if (sender.tab?.id !== undefined) {
            notificationTabMap.set(notificationId, sender.tab.id);
        }

        chrome.notifications.create(
            notificationId,
            {
                type: 'basic',
                iconUrl: chrome.runtime.getURL('public/logo.png'),
                title: '📚 나이스 도우미 - 나의 할일',
                message: `나의 할일에 새로운 자료 ${count}건이 도착했습니다.${detail}`,
                priority: 2,
            },
            () => {
                sendResponse({ ok: true });
            }
        );
        return true;
    }
});

chrome.notifications.onClicked.addListener((notificationId) => {
    const tabId = notificationTabMap.get(notificationId);
    if (tabId !== undefined) {
        chrome.tabs.update(tabId, { active: true }, (tab) => {
            if (tab?.windowId !== undefined) {
                chrome.windows.update(tab.windowId, { focused: true });
            }
        });
        notificationTabMap.delete(notificationId);
    }
    chrome.notifications.clear(notificationId);
});
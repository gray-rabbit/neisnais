export function parseDate(yyyymmdd: string): Date {
    const year = parseInt(yyyymmdd.substring(0, 4), 10);
    const month = parseInt(yyyymmdd.substring(4, 6), 10) - 1; // 월은 0부터 시작합니다.
    const day = parseInt(yyyymmdd.substring(6, 8), 10);
    // 시간대를 UTC로 설정하여 일광 절약 시간제(DST) 문제를 방지합니다.
    return new Date(Date.UTC(year, month, day));
}

/**
 * Date 객체를 yyyymmdd 형식의 문자열로 변환합니다.
 * @param {Date} date - 변환할 Date 객체
 * @returns {string} 'yyyymmdd' 형식의 날짜 문자열
 */
export function formatDate(date: Date): string {
    const year = date.getUTCFullYear();
    const month = (date.getUTCMonth() + 1).toString().padStart(2, '0');
    const day = date.getUTCDate().toString().padStart(2, '0');
    return `${year}${month}${day}`;
}

interface CalendarData {
    values: number[][];      // 값 2차원 배열
    dates: string[][];       // 날짜 2차원 배열
    weekdayCount: number;    // 범위 내 평일(월~금)의 총일수
    isMatch: boolean;        // 범위 내 평일과 입력된 배열의 날짜가 정확히 일치하는지 여부
}

/**
 * 달력 데이터와 함께 평일 수, 날짜 일치 여부를 함께 반환하는 함수
 */
export function createCalendarData(
    startDateStr: string,
    endDateStr: string,
    datesArray: string[]
): CalendarData {
    // console.log(startDateStr, endDateStr, datesArray)
    const startDate: Date = parseDate(startDateStr);
    const endDate: Date = parseDate(endDateStr);
    const inputDatesSet: Set<string> = new Set(datesArray);

    // --- 1. 평일 수 계산 및 평일 날짜 수집 ---
    let weekdayCount = 0;
    const weekdaysInRangeSet = new Set<string>();
    const loopDate = new Date(startDate);

    while (loopDate <= endDate) {
        const dayOfWeek = loopDate.getUTCDay(); // 0:일, 1:월, ..., 6:토
        if (dayOfWeek > 0 && dayOfWeek < 6) { // 월요일부터 금요일까지
            weekdayCount++;
            weekdaysInRangeSet.add(formatDate(loopDate));
        }
        loopDate.setUTCDate(loopDate.getUTCDate() + 1);
    }

    // --- 2. 날짜 일치 여부 확인 ---
    let isMatch = false;
    // (1) 범위 내 평일의 수와 입력된 배열의 날짜 수가 같은지 확인
    if (weekdaysInRangeSet.size === inputDatesSet.size) {
        isMatch = true; // 일단 true로 가정
        // (2) 모든 평일 날짜가 입력된 배열에 포함되어 있는지 확인
        for (const date of weekdaysInRangeSet) {
            if (!inputDatesSet.has(date)) {
                isMatch = false; // 하나라도 포함되지 않으면 false로 변경 후 중단
                break;
            }
        }
    }

    // --- 3. 캘린더 그리드 생성 (기존 로직) ---
    const calendarStart: Date = new Date(startDate);
    calendarStart.setUTCDate(calendarStart.getUTCDate() - calendarStart.getUTCDay());
    const calendarEnd: Date = new Date(endDate);
    calendarEnd.setUTCDate(calendarEnd.getUTCDate() + (6 - calendarEnd.getUTCDay()));

    const valueCalendar: number[][] = [];
    const dateCalendar: string[][] = [];
    let valueWeek: number[] = [];
    let dateWeek: string[] = [];
    const currentDate: Date = new Date(calendarStart);

    while (currentDate <= calendarEnd) {
        const currentDateStr: string = formatDate(currentDate);
        dateWeek.push(currentDateStr);
        if (currentDate < startDate || currentDate > endDate) {
            valueWeek.push(-1);
        } else {
            if (inputDatesSet.has(currentDateStr)) {
                valueWeek.push(0);
            } else {
                valueWeek.push(1);
            }
        }
        if (currentDate.getUTCDay() === 6) {
            valueCalendar.push(valueWeek);
            dateCalendar.push(dateWeek);
            valueWeek = [];
            dateWeek = [];
        }
        currentDate.setUTCDate(currentDate.getUTCDate() + 1);
    }

    // --- 4. 최종 결과 반환 ---
    return {
        values: valueCalendar,
        dates: dateCalendar,
        weekdayCount,
        isMatch
    };
}
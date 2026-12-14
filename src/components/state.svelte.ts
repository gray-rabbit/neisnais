import type {
    IAbsentData,
    IAbsentReqeust,
    IAttendanceResponse,
    IClassInfo,
    IClassInfoRequest,
    IClassStudentAttendanceSummary,
    IExperienceData,
    IExperienceReportRequest,
    IExperienceReqeust,
    IMissingApplicationRecord,
    IMyClassAbsentInfo,
    SessionData,
} from "@/types";


interface ClassMenuAuthConfig {
    menuId: string;
    vMenuId: string;
    pgeId: string;
    pgePathNm: string;
    shlDptCd: string;
    shlDptWrkCd: string;
}

const CLASS_MENU_AUTH_CONFIGS: ClassMenuAuthConfig[] = [
    {
        menuId: "AMELS40190",
        vMenuId: "002001_AMELS40190",
        pgeId: "els_srgaa01_m02",
        pgePathNm: "sw.els.srg.aa",
        shlDptCd: "002",
        shlDptWrkCd: "002001",
    },
    {
        menuId: "AMELS40022",
        vMenuId: "002001_AMELS40022",
        pgeId: "els_edctm00_m00",
        pgePathNm: "sw.els.edc.tm",
        shlDptCd: "002",
        shlDptWrkCd: "002001",
    },
    {
        menuId: "AMEDS40521",
        vMenuId: "002001_AMEDS40521",
        pgeId: "",
        pgePathNm: "",
        shlDptCd: "002",
        shlDptWrkCd: "002001",
    },
    {
        menuId: "AMELS40190",
        vMenuId: "",
        pgeId: "",
        pgePathNm: "",
        shlDptCd: "103",
        shlDptWrkCd: "103000",
    },
];

/**
 * 한국 학기제(3월~익년 2월) 기준 현재 학년도를 반환합니다.
 */
export function getCurrentAcademicYear(now: Date = new Date()): string {
    const year = now.getMonth() < 2 ? now.getFullYear() - 1 : now.getFullYear();
    return String(year);
}

class StateComponent {
    HEADERS = {
        accept: "application/json",
        "content-type": "application/json; charset=UTF-8",
    };
    baseUrl = $state('https://cbe.neis.go.kr');
    userId = $state('');
    orgCd = $state('');
    orgNm = $state('');
    orgScCd = $state('1');
    ayr = $state(getCurrentAcademicYear());
    classDatas: IClassInfo[] = $state([]);
    neisSchoolId = $state('');
    KEY = "4b9a27eb1b6a45739858abf3e38d8dfa";
    holidays = $state<Set<string>>(new Set());
    holidaysLoader = $state(false);
    clsCd: string = $state('');
    clsCdNm: string = $state('');
    grd: string = $state('');
    nm: string = $state('');
    constructor() {
        console.log("StateComponent initialized");
        const st = ["2025.03.01.", "2025.03.03.", "2025.03.08.", "2025.03.15.", "2025.03.22.", "2025.03.29.", "2025.04.05.", "2025.04.12.", "2025.04.19.", "2025.04.26.", "2025.05.03.", "2025.05.05.", "2025.05.06.", "2025.05.10.", "2025.05.16.", "2025.05.17.", "2025.05.24.", "2025.05.31.", "2025.06.03.", "2025.06.06.", "2025.06.07.", "2025.06.14.", "2025.06.21.", "2025.06.28.", "2025.07.05.", "2025.07.12.", "2025.07.19.", "2025.07.24.", "2025.07.25.", "2025.07.26.", "2025.07.27.", "2025.07.28.", "2025.07.29.", "2025.07.30.", "2025.07.31.", "2025.08.01.", "2025.08.02.", "2025.08.03.", "2025.08.04.", "2025.08.05.", "2025.08.06.", "2025.08.07.", "2025.08.08.", "2025.08.09.", "2025.08.10.", "2025.08.11.", "2025.08.12.", "2025.08.13.", "2025.08.14.", "2025.08.15.", "2025.08.16.", "2025.08.17.", "2025.08.18.", "2025.08.23.", "2025.08.30.", "2025.09.06.", "2025.09.13.", "2025.09.20.", "2025.09.27.", "2025.10.03.", "2025.10.04.", "2025.10.05.", "2025.10.06.", "2025.10.07.", "2025.10.08.", "2025.10.09.", "2025.10.10.", "2025.10.11.", "2025.10.18.", "2025.10.25.", "2025.11.01.", "2025.11.08.", "2025.11.15.", "2025.11.22.", "2025.11.29.", "2025.12.06.", "2025.12.13.", "2025.12.20.", "2025.12.25.", "2025.12.27.", "2026.01.01.", "2026.01.03.", "2026.01.07.", "2026.01.08.", "2026.01.09.", "2026.01.10.", "2026.01.11.", "2026.01.12.", "2026.01.13.", "2026.01.14.", "2026.01.15.", "2026.01.16.", "2026.01.17.", "2026.01.18.", "2026.01.19.", "2026.01.20.", "2026.01.21.", "2026.01.22.", "2026.01.23.", "2026.01.24.", "2026.01.25.", "2026.01.26.", "2026.01.27.", "2026.01.28.", "2026.01.29.", "2026.01.30.", "2026.01.31.", "2026.02.01.", "2026.02.02.", "2026.02.03.", "2026.02.04.", "2026.02.05.", "2026.02.06.", "2026.02.07.", "2026.02.08.", "2026.02.09.", "2026.02.10.", "2026.02.11.", "2026.02.12.", "2026.02.13.", "2026.02.14.", "2026.02.15.", "2026.02.16.", "2026.02.17.", "2026.02.18.", "2026.02.19.", "2026.02.20.", "2026.02.21.", "2026.02.22.", "2026.02.23.", "2026.02.24.", "2026.02.25.", "2026.02.26.", "2026.02.27.", "2026.02.28."]
        this.holidays = new Set<string>(st);
        console.log(this.holidays);
    }

    getUserInfo() {
        return {
            user: this.userId
        }
    }

    async resolveBaseUrl(): Promise<string> {
        try {
            if (typeof chrome !== "undefined" && chrome.tabs?.query) {
                const activeTabs = await chrome.tabs.query({
                    active: true,
                    currentWindow: true,
                    url: "https://*.neis.go.kr/*",
                });
                const activeUrl = activeTabs.find(
                    (t) => t.url && !t.url.includes("open.neis.go.kr")
                )?.url;
                if (activeUrl) {
                    this.baseUrl = new URL(activeUrl).origin;
                    return this.baseUrl;
                }

                const anyTabs = await chrome.tabs.query({
                    url: "https://*.neis.go.kr/*",
                });
                const anyUrl = anyTabs.find(
                    (t) => t.url && !t.url.includes("open.neis.go.kr")
                )?.url;
                if (anyUrl) {
                    this.baseUrl = new URL(anyUrl).origin;
                    return this.baseUrl;
                }
            }
        } catch {
            // 나이스 탭 조회 실패 시 기본값 유지
        }
        return this.baseUrl;
    }

    async getPersonInfo() {
        await this.resolveBaseUrl();
        console.log("Fetching user info...", this.baseUrl);
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000); // 3초 timeout
        const result = await fetch(`${this.baseUrl}/cmc_fcm_lg00_004.do`, {
            headers: this.HEADERS,
            body: "",
            method: "POST",
            signal: controller.signal, // timeout을 위한 AbortController 신호
        })
            .then((r) => {
                clearTimeout(timeoutId); // 성공시 timeout 제거
                return r.json();
            })
            .then((r: SessionData) => {
                const info = r.dmSessionInfo;
                this.userId = `${info.userId}`;
                this.orgCd = info.orgCd ?? "";
                this.orgNm = info.orgNm ?? "";
                this.orgScCd = info.orgScCd ?? "1";
                // 올해 학년도(3월~익년 2월)를 기준으로 설정
                this.ayr = getCurrentAcademicYear();
            })
            .catch((e) => {
                clearTimeout(timeoutId); // 에러시에도 timeout 제거
                if (e.name === "AbortError") {
                    alert(
                        "요청 시간이 초과되었습니다! (3초) 네트워크 상태를 확인해주세요!"
                    );
                } else {
                    alert(
                        "사용자 정보를 불러오지 못했습니다! NEIS에 로그인했는지 확인해주세요!"
                    );
                }
                throw e; // 에러를 다시 throw하여 호출자에게 전달
            });
        await this.getSchoolId();
    }

    async getSchoolId() {
        if (!this.orgNm || !this.ayr) {
            console.warn("학교 이름이나 학년도를 불러오는데 실패했습니다.");
            return;
        }
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000); // 3초 timeout
        try {
            const result = await fetch("https://open.neis.go.kr/hub/schoolInfo?Type=json&SCHUL_NM=" + this.orgNm,
                { signal: controller.signal }
            )
                .then(r => {

                    return r.json()
                })
            console.log(result);
            const info = result.schoolInfo[1].row[0];
            const neisSC_CODE = info.ATPT_OFCDC_SC_CODE;
            const neisSCHUL_CODE = info.SD_SCHUL_CODE;
            const startDate = `${this.ayr}0301`;
            const endDate = `${Number(this.ayr) + 1}0229`;
            const result2 = await fetch(`https://open.neis.go.kr/hub/SchoolSchedule?Type=json&pSize=500&ATPT_OFCDC_SC_CODE=${neisSC_CODE}&SD_SCHUL_CODE=${neisSCHUL_CODE}&KEY=${this.KEY}&AA_FROM_YMD=${startDate}&AA_TO_YMD=${endDate}`,
                { signal: controller.signal })
                .then(r => {
                    clearTimeout(timeoutId); // 성공시 timeout 제거
                    return r.json()
                });
            const schedules = result2.SchoolSchedule[1].row;
            const holidaysLocal = new Set<string>();
            schedules.forEach((schedule: any) => {
                if (schedule.SBTR_DD_SC_NM && (schedule.SBTR_DD_SC_NM.includes("휴업일") || schedule.SBTR_DD_SC_NM.includes("공휴일") || schedule.SBTR_DD_SC_NM.includes("휴업일"))) {
                    const newDate = schedule.AA_YMD.slice(0, 4) + '.' + schedule.AA_YMD.slice(4, 6).padStart(2, '0') + '.' + schedule.AA_YMD.slice(6, 8).padStart(2, '0') + ".";
                    holidaysLocal.add(newDate);
                } else {
                    console.log('삑', schedule.SBTR_DD_SC_NM);
                }
            });
            this.holidays = holidaysLocal;
            this.holidaysLoader = true;
        } catch (e) {
            console.log('나이스 휴일정보를 불러올 수 없음.', e);
            this.holidaysLoader = false;
        }
    }

    selectClass(classData: IClassInfo | null) {
        if (!classData) {
            this.clsCd = '';
            this.clsCdNm = '';
            this.grd = '';
            this.nm = '';
            return;
        }
        this.clsCd = classData.clsCd;
        this.clsCdNm = classData.clsCdNm;
        this.grd = classData.grd;
        this.nm = classData.nm;
    }

    private async requestClassAuth(
        config: ClassMenuAuthConfig,
        grd: string = ""
    ): Promise<IClassInfoRequest | null> {
        const dmSearch = {
            shlCd: this.orgCd,
            ayr: this.ayr,
            grd,
            clsCd: "",
        };

        try {
            const response = await fetch(`${this.baseUrl}/swc_cmm_at00_000.do`, {
                headers: {
                    ...this.HEADERS,
                    ui: "eXbuilder",
                    "x-requested-with": "XMLHttpRequest",
                },
                referrer: `${this.baseUrl}/jsp/main.jsp`,
                body: JSON.stringify({
                    data: {
                        dmSearch,
                        dsSwcAuthList: [
                            {
                                authType: "YES",
                                tenseType: "PRESENT",
                                cmdType: "swcOrgAyr",
                                refValue: "",
                                bindColumn: "ayr",
                                firstCdType: "",
                                sts: "i",
                            },
                            {
                                authType: "YES",
                                tenseType: "PRESENT",
                                cmdType: "swcOrgGrd",
                                refValue: "",
                                bindColumn: "grd",
                                firstCdType: "",
                                sts: "i",
                            },
                            {
                                authType: "YES",
                                tenseType: "PRESENT",
                                cmdType: "swcOrgClsCd",
                                refValue: "",
                                bindColumn: "clsCd",
                                firstCdType: "",
                                sts: "i",
                            },
                        ],
                        _AUTHDATA: {
                            menuId: config.menuId,
                            MENU_ID: config.menuId,
                            ...(config.vMenuId ? { V_MENU_ID: config.vMenuId } : {}),
                            ...(config.pgeId ? { pgeId: config.pgeId } : {}),
                            ...(config.pgePathNm ? { pgePathNm: config.pgePathNm } : {}),
                            ayr: this.ayr,
                            shlDptCd: config.shlDptCd,
                            shlDptWrkCd: config.shlDptWrkCd,
                            rptdYn: "1",
                            dataAuthScCd: "02",
                            orgCd: this.orgCd,
                            orgScCd: this.orgScCd || "1",
                            dataAuthAplcnYn: "Y",
                        },
                        _SWCDATA: dmSearch,
                    },
                }),
                method: "POST",
            });

            if (!response.ok) {
                return null;
            }
            return (await response.json()) as IClassInfoRequest;
        } catch (e) {
            console.warn(`학급 정보 조회 실패 (${config.menuId}):`, e);
            return null;
        }
    }

    private extractValidClasses(result: IClassInfoRequest | null): IClassInfo[] {
        if (!result?.dsSwcOrgClsCd) {
            return [];
        }
        return result.dsSwcOrgClsCd.filter(
            (item) => Boolean(item?.clsCd && item.clsCd.trim() !== "")
        );
    }

    async getClassInfo(): Promise<IClassInfo[]> {
        if (!this.ayr) {
            this.ayr = getCurrentAcademicYear();
        }

        const collected: IClassInfo[] = [];
        const seen = new Set<string>();
        const addUnique = (items: IClassInfo[]) => {
            for (const item of items) {
                const key = `${item.grd}_${item.clsCd}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    collected.push(item);
                }
            }
        };

        for (const config of CLASS_MENU_AUTH_CONFIGS) {
            const result = await this.requestClassAuth(config);
            let validClasses = this.extractValidClasses(result);

            // 학년별 조회가 필요한 계정인 경우 반환된 학년 코드로 반 목록 재조회
            if (validClasses.length === 0 && result?.dsSwcOrgGrd?.length) {
                for (const gradeItem of result.dsSwcOrgGrd) {
                    const gradeCode = gradeItem.grd || gradeItem.cd || "";
                    if (!gradeCode) continue;
                    const gradeResult = await this.requestClassAuth(config, gradeCode);
                    validClasses = validClasses.concat(
                        this.extractValidClasses(gradeResult)
                    );
                }
            }

            if (validClasses.length > 0) {
                addUnique(validClasses);
                break;
            }
        }

        if (collected.length > 0) {
            console.log('classDatas', collected);
            this.classDatas = collected;
            this.selectClass(collected[0]);
            return collected;
        } else {
            this.classDatas = [];
            this.selectClass(null);
            alert("담임인 경우에만 우리반 학생을 조회할 수 있습니다!");
            return [];
        }
    }
    async getClassList() {
        const result: IMyClassAbsentInfo = await fetch(`${this.baseUrl}/els_srg_aa02_002.do`, {
            headers: {
                ...this.HEADERS,
                ui: "eXbuilder",
            },
            body: JSON.stringify({
                data: {
                    dmSearch: {
                        shlCd: this.orgCd,
                        ayr: this.ayr,
                        grd: this.grd,
                        clsCd: this.clsCd,
                        beginDd: `${this.ayr}0301`,
                        endDd: `${Number(this.ayr) + 1}0228`,
                        stuFlnm: "",
                        stuInvlNo: "",
                        clsNo: "",
                        absnc: "N",
                        stuInvlNoList: "",
                        bfrAtte: "",
                        ayrAuthType: "SCA",
                    },
                },
            }),
            method: "POST",
        }).then((r) => r.json());
        console.log(result);
        return result;
    }

    async getExperienceList() {
        //체험학습 정보 가져오는 함수
        const response = await fetch(`${this.baseUrl}/eds_eaa_ae01_002.do`, {
            headers: {
                ...this.HEADERS,
                ui: "eXbuilder",
            },

            body: JSON.stringify({
                data: {
                    dmSearch: {
                        ayr: this.ayr,
                        grd: this.grd,
                        clsCd: this.clsCd,
                        shlCd: this.orgCd,
                    },
                },
            }),
            method: "POST",
        }).then((r) => r.json());

        return response as IExperienceReqeust;
    }

    async getExperienceReportList(): Promise<IExperienceReportRequest> {
        // 체험학습 보고서 목록 조회
        const response = await fetch(`${this.baseUrl}/eds_eaa_ae02_002.do`, {
            headers: {
                ...this.HEADERS,
                ui: "eXbuilder",
            },
            body: JSON.stringify({
                data: {
                    dmSearch: {
                        ayr: this.ayr,
                        grd: this.grd,
                        clsCd: this.clsCd,
                        shlCd: this.orgCd,
                    },
                },
            }),
            method: "POST",
        }).then((r) => r.json());

        return response as IExperienceReportRequest;
    }
    async requestAbsentList(): Promise<IAbsentReqeust> {
        const result = await fetch(`${this.baseUrl}/eds_eaa_ae03_002.do`, {
            headers: {
                ...this.HEADERS,
                ui: "eXbuilder",
            },
            referrer: `${this.baseUrl}/`,
            body: JSON.stringify({
                data: {
                    dmSearch: {
                        ayr: this.ayr,
                        grd: this.grd,
                        dddepCd: "",
                        ordGrdDddepCd: "",
                        clsCd: this.clsCd,
                        stuInvlNo: "",
                        actScCd: "",
                        shlCd: this.orgCd,
                        atteYmd: "",
                        enrScCd: "",
                        shlKndScCd: "02",
                        stuFlnm: "",
                        clsNm: "",
                        clsNo: "",
                        eduActPrcsStsCd: "",
                        shlCrseScCd: "2",
                        dghtCrseScCd: "",
                        orgCd: "",
                        onlAplyYn: "",
                        atrzStsCd: "",
                        abeBgngDt: `${this.ayr}0301`,
                        abeEndDt: `${Number(this.ayr) + 1}0228`,
                        ayrAuthType: "SCA",
                    },
                },
            }),
            method: "POST",
        }).then((r) => r.json());
        return result as IAbsentReqeust;
    }
    async getAbsenstInfo(stuInvlNo: string, startDate: string, endDate: string) {
        const result = await fetch(`${this.baseUrl}/els_srg_aa02_012.do`, {
            headers: {
                ...this.HEADERS,
                ui: "eXbuilder",
                "x-requested-with": "XMLHttpRequest",
            },
            referrer: `${this.baseUrl}/jsp/main.jsp`,
            body: JSON.stringify({
                data: {
                    dmSearch: {
                        ayr: this.ayr,
                        beginDd: startDate,
                        endDd: endDate,
                        stuInvlNo: stuInvlNo,
                        allAtte: "Y",
                    },
                },
            }),
            method: "POST",
        }).then((r) => {
            return r.json();
        });
        return result as IAttendanceResponse;
    }

    async findMissingApplications(
        students: IClassStudentAttendanceSummary[],
        experiences: IExperienceData[],
        absents: IAbsentData[]
    ): Promise<IMissingApplicationRecord[]> {
        const appliedRangesByStudent = new Map<string, Array<{ start: string; end: string }>>();
        const addRange = (stuInvlNo: string, startRaw: string, endRaw: string) => {
            const start = startRaw?.slice(0, 8) ?? "";
            const end = endRaw?.slice(0, 8) ?? "";
            if (!stuInvlNo || !start || !end) return;
            const list = appliedRangesByStudent.get(stuInvlNo) ?? [];
            list.push({ start, end });
            appliedRangesByStudent.set(stuInvlNo, list);
        };

        for (const exp of experiences) {
            addRange(exp.stuInvlNo, exp.experLrnBgngDt, exp.experLrnEndDt);
        }
        for (const abs of absents) {
            addRange(abs.stuInvlNo, abs.abeBgngDt, abs.abeEndDt);
        }

        const targetStudents = students.filter((s) => {
            const hasCounts =
                s.abeDiseDdCnt !== undefined ||
                s.abeWopmDdCnt !== undefined ||
                s.abeEtcDdCnt !== undefined ||
                s.atendRcognDdCnt !== undefined;
            if (!hasCounts) return true;
            const totalAbsences =
                (s.abeDiseDdCnt ?? 0) +
                (s.abeWopmDdCnt ?? 0) +
                (s.abeEtcDdCnt ?? 0) +
                (s.atendRcognDdCnt ?? 0);
            return totalAbsences > 0;
        });

        const startDate = `${this.ayr}0301`;
        const endDate = `${Number(this.ayr) + 1}0228`;
        const missing: IMissingApplicationRecord[] = [];
        const seen = new Set<string>();
        const batchSize = 5;

        for (let i = 0; i < targetStudents.length; i += batchSize) {
            const batch = targetStudents.slice(i, i + batchSize);
            const responses = await Promise.all(
                batch.map(async (student) => {
                    try {
                        const res = await this.getAbsenstInfo(student.stuInvlNo, startDate, endDate);
                        return { student, records: res?.dsListInvlAttePnsta ?? [] };
                    } catch (e) {
                        console.warn(`출결 상세 조회 실패 (${student.stuFlnm}):`, e);
                        return { student, records: [] };
                    }
                })
            );

            for (const { student, records } of responses) {
                const ranges = appliedRangesByStudent.get(student.stuInvlNo) ?? [];
                for (const record of records) {
                    if (!record.atteScNm || !record.atteScNm.includes("결석")) {
                        continue;
                    }
                    const dateStr = record.atteYmd.replaceAll(".", "");
                    if (!dateStr) continue;

                    const hasApplication = ranges.some(
                        (range) => range.start <= dateStr && dateStr <= range.end
                    );
                    if (!hasApplication) {
                        const key = `${student.stuInvlNo}_${dateStr}_${record.atteScNm}`;
                        if (!seen.has(key)) {
                            seen.add(key);
                            missing.push({
                                stuInvlNo: student.stuInvlNo,
                                clsNo: student.clsNo,
                                stuFlnm: student.stuFlnm || record.stuFlnm,
                                atteYmd: dateStr,
                                atteScNm: record.atteScNm,
                                atteRmkCn: record.atteRmkCn ?? null,
                            });
                        }
                    }
                }
            }
        }

        return missing.sort((a, b) => {
            if (a.atteYmd !== b.atteYmd) {
                return a.atteYmd.localeCompare(b.atteYmd);
            }
            return a.clsNo - b.clsNo;
        });
    }


    createCalendarData(
        startDateStr: string,
        endDateStr: string,
        datesArray: string[]
    ): CalendarData {
        console.log(startDateStr, endDateStr, datesArray)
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
        let isMatch = true;


        // (2) 모든 평일 날짜가 입력된 배열에 포함되어 있는지 확인
        for (const date of weekdaysInRangeSet) {
            const stDate = `${date.slice(0, 4)}.${date.slice(4, 6)}.${date.slice(6, 8)}.`;
            if (parseDate(date).getUTCDay() === 0 || parseDate(date).getUTCDay() === 6) {
                continue; // 주말은 건너뜀
            }
            if (!inputDatesSet.has(date) && !this.holidays.has(stDate)) {
                console.log("불일치", date);
                isMatch = false; // 하나라도 포함되지 않으면 false로 변경 후 중단
                break;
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
                } else if (parseDate(currentDateStr).getUTCDay() === 0 || parseDate(currentDateStr).getUTCDay() === 6 || this.holidays.has(`${currentDateStr.slice(0, 4)}.${currentDateStr.slice(4, 6)}.${currentDateStr.slice(6, 8)}.`)) {
                    valueWeek.push(-2);
                } else {
                    console.log("여기", currentDateStr);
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

}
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


const dataContainer = new StateComponent();
export { dataContainer }
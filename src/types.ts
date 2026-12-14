export interface DmSessionInfo {
    connectNo: string | null;
    userId: string;
    userDtcNo: string;
    userNm: string;
    userRrno: string;
    invlNo: string;
    orgdpOrgCd: string;
    corpCd: string | null;
    corpNm: string | null;
    ogdpOrgNm: string;
    ayr: string;
    frtunAuthCd: string;
    instCd: string;
    instNm: string;
    cntnCtpvScCd: string;
    cntnCddcCd: string;
    orgScCd: string;
    orgCd: string;
    orgNm: string;
    instClfCd: string;
    cddcCd: string;
    cddcNm: string;
    cteOrgCd: string;
    cteOrgNm: string;
    cteOrgInstClfCd: string;
    ogdpInstCd: string;
    mwmnEngngScCd: string;
    hshGenBusnsScCd: string;
    hshScCd: string;
    shlKndScCd: string;
    shlFndnScCd: string;
    shlCrseScCd: string;
    unitWrkCd: string;
    userScCd: string;
    usePslYn: string;
    useBgngYmd: string;
    useEndYmd: string;
    initInstClfCd: string;
    initInstCd: string;
    initInstNm: string;
    initCteOrgInstClfCd: string;
    initCteOrgCd: string;
    initCteOrgNm: string;
    initShlFndnScCd: string | null;
    initShlKndScCd: string | null;
    initShlCrseScCd: string | null;
    coaAyr: string;
    rcritScCd: string;
    rcritNm: string;
    rcritScAcctoBeginYmd: string;
    rcritAcctoEndYmd: string;
    itrtAyr: string | null;
    pgeId: string | null;
    spyPurHshOrdCd: string;
    scaSem: string | null;
    shlKndgrScCd: string;
    cntnCddcOrgCd: string;
    aprvReqrDtcNo: string | null;
    userIpAddr: string;
    scaSysScCd: string;
    jbpsCd: string;
    cmPrepValue00: string | null;
    cmPrepValue01: string | null;
}

export interface SessionData {
    dmSessionInfo: DmSessionInfo;
}
export interface IStudentsAbsentsResult {
    dsListAbeYmdAbeStu: IStudentAbsentInfo[];
}
export interface IStudentAbsentInfo {
    ayr: string;
    grd: string;
    clsNm: string;
    clsNo: number;
    stuFlnm: string;
    absentDays: number;
    clsCd: string;
    stuInvlNo: string;
    sorSeqSn: number;
    gyulsukIllIlsu: number;
    gyulsukSagoIlsu: number;
    gyulsukEtcIlsu: number;
    chulsukInjungIlsu: number;
    lateIllIlsu: number;
    lateSagoIlsu: number;
    lateEtcIlsu: number;
    lateInjungIlsu: number;
    chotoeIllIlsu: number;
    chotoeSagoIlsu: number;
    chotoeEtcIlsu: number;
    chotoeInjungIlsu: number;
    gyulgwaIllIlsu: number;
    gyulgwaSagoIlsu: number;
    gyulgwaEtcIlsu: number;
    gyulgwaInjungIlsu: number;
    sameFlnm: string;
    stuBrdt: string;
}

export interface IAttendanceRecord {
    shlCd: string;
    ayr: string;
    grd: string;
    stuFlnm: string;
    atteYmd: string;
    atteScCd: string;
    atteScNm: string;
    atteRmkCn: string;
    clsNm: string;
    clsNo: number;
    stuInvlNo: string;
}

export interface IAttendanceResponse {
    dsListInvlAttePnsta: IAttendanceRecord[];
    dsListInvlAttePnstaSummary: any | null;
}

export interface IClassStudentAttendanceSummary {
    shlCd: string;
    ayr: string;
    grd: string;
    clsNo: number;
    clsNm: string;
    stuInvlNo: string;
    stuFlnm: string;
    abeDiseDdCnt: number;
    abeWopmDdCnt: number;
    abeEtcDdCnt: number;
    atendRcognDdCnt: number;
}

export interface IMyClassAbsentInfo {
    dsListClsAttePnsta: IClassStudentAttendanceSummary[];
}

export interface IMissingApplicationRecord {
    stuInvlNo: string;
    clsNo: number;
    stuFlnm: string;
    atteYmd: string;
    atteScNm: string;
    atteRmkCn: string | null;
}
export interface IExperienceReqeust {
    dsStdntListForAply: IExperienceData[]
}
export interface IExperienceReportRequest {
    dsStdntListForRlt: IExperienceReportData[]
}
export interface IExperienceReportData {
    shlCd: string;
    shlNm: string;
    ayr: string;
    stuInvlNo: string;
    ousExperLrnAplyId: string;
    ousExperLrnRltId: string;
    clsCd: string;
    clsNm: string;
    clsNo: string;
    stuFlnm: string;
    experLrnBgngDt: string;
    experLrnEndDt: string;
    atrzStsCd: string | null;
    atrzStsNm: string;
    eduActPrcsStsCd: string;
    eduActPrcsStsNm: string;
    experLrnScNm: string;
}
export interface IAbsentReqeust {
    dsStdntListForAbe: IAbsentData[]
}
export interface IAbsentData {
    shlCd: string;
    shlNm: string;
    ayr: string;
    abeBgngDt: string;
    abeEndDt: string;
    abeRsnCn: string;
    atrzStsNm: string;
    abeDclrScNm: string;
    stuFlnm: string;
    eduActPrcsStsNm: string;
    stuInvlNo: string;
}

export interface IExperienceData {
    shlCd: string;
    shlNm: string;
    ayr: string;
    stuInvlNo: string;
    ousExperLrnAplyId?: string;
    ousExperLrnRltId?: string | null;
    ousExperLrnRltYn?: string;
    clsCd: string;
    clsNm: string;
    clsNo: string;
    stuFlnm: string;
    experLrnBgngDt: string;
    experLrnEndDt: string;
    atrzStsNm: string;
    experLrnScNm: string;

}


export interface IClassInfoOption {
    cd?: string;
    nm?: string;
    ayr?: string;
    grd?: string;
}
export interface IClassInfoRequest {
    dsSwcOrgClsCd?: IClassInfo[];
    dsSwcOrgGrd?: IClassInfoOption[];
    dsSwcOrgAyr?: IClassInfoOption[];
}
export interface IClassInfo {
    sorSeqSn: number;
    cd: string;
    nm: string;
    grd: string;
    clsCd: string;
    clsCdNm: string;
}

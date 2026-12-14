export const getMyInfo = async (orgCd: string = "A000003536") => {
    const body = {
        "_AUTHDATA": {
            "menuId": "",
            "MENU_ID": "",
            "V_MENU_ID": "",
            "pgeId": "",
            "pgePathNm": "",
            "ayr": "",
            "shlDptCd": "",
            "shlDptWrkCd": "",
            "rptdYn": "",
            "dataAuthScCd": "",
            "orgCd": orgCd,
            "orgScCd": "1",
            "dataAuthAplcnYn": ""
        }
    }
    const result = await fetch("https://cbe.neis.go.kr/myInfo.do", {
        "headers": {
            "accept": "application/json",
            "accept-language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
            "content-type": "application/json; charset=UTF-8",
            "sec-ch-ua": "\"Chromium\";v=\"148\", \"Google Chrome\";v=\"148\", \"Not/A)Brand\";v=\"99\"",
            "sec-ch-ua-mobile": "?0",
            "sec-ch-ua-platform": "\"Windows\"",
            "sec-fetch-dest": "empty",
            "sec-fetch-mode": "cors",
            "sec-fetch-site": "same-origin",
            "ui": "eXbuilder",
            "x-requested-with": "XMLHttpRequest"
        },
        "referrer": "https://cbe.neis.go.kr/jsp/main.jsp",
        "body": JSON.stringify(body),
        "method": "POST",
        "mode": "cors",
        "credentials": "include"
    });
    const result_json = await result.json()
    console.log(result_json);
}


export const getMyInfoClass = () => {
    fetch("https://cbe.neis.go.kr/swc_cmm_at00_000.do", {
        "headers": {
            "accept": "application/json",
            "accept-language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
            "content-type": "application/json; charset=UTF-8",
            "sec-ch-ua": "\"Chromium\";v=\"148\", \"Google Chrome\";v=\"148\", \"Not/A)Brand\";v=\"99\"",
            "sec-ch-ua-mobile": "?0",
            "sec-ch-ua-platform": "\"Windows\"",
            "sec-fetch-dest": "empty",
            "sec-fetch-mode": "cors",
            "sec-fetch-site": "same-origin",
            "ui": "eXbuilder",
            "x-requested-with": "XMLHttpRequest"
        },
        "referrer": "https://cbe.neis.go.kr/jsp/main.jsp",
        "body": "{\"data\":{\"dmSearch\":{\"schulKndScCd\":\"\",\"shlCd\":\"\",\"ayr\":\"\",\"grd\":\"\",\"clsCd\":\"\",\"clsNm\":\"\",\"ocrnMm\":\"\",\"sem\":\"\",\"currentYear\":\"\",\"atteDay\":\"\",\"dayCount\":\"\",\"week01Cd\":\"\",\"stateYmd\":\"\",\"chkBtnFinClick\":\"\",\"subtitle\":\"\",\"dt\":\"\",\"shlNm\":\"\",\"atteYmd\":\"\",\"pirMin\":\"\",\"pirMax\":\"\",\"stuInvlNo\":\"\",\"reAtte\":\"\",\"arrayAtte\":\"\",\"searchGrd\":\"\",\"ayrAuthType\":\"\"},\"dsSwcAuthList\":[{\"authType\":\"YES\",\"tenseType\":\"PRESENT\",\"cmdType\":\"swcOrgAyr\",\"refValue\":\"\",\"bindColumn\":\"ayr\",\"firstCdType\":\"\",\"sts\":\"i\"},{\"authType\":\"YES\",\"tenseType\":\"PRESENT\",\"cmdType\":\"swcOrgGrd\",\"refValue\":\"\",\"bindColumn\":\"grd\",\"firstCdType\":\"\",\"sts\":\"i\"},{\"authType\":\"YES\",\"tenseType\":\"PRESENT\",\"cmdType\":\"swcOrgClsCd\",\"refValue\":\"\",\"bindColumn\":\"clsCd\",\"firstCdType\":\"\",\"sts\":\"i\"}],\"_AUTHDATA\":{\"menuId\":\"AMELS40190\",\"MENU_ID\":\"AMELS40190\",\"V_MENU_ID\":\"002001_AMELS40190\",\"pgeId\":\"els_srgaa01_m02\",\"pgePathNm\":\"sw.els.srg.aa\",\"ayr\":\"2026\",\"shlDptCd\":\"002\",\"shlDptWrkCd\":\"002001\",\"rptdYn\":\"1\",\"dataAuthScCd\":\"02\",\"orgCd\":\"A000003536\",\"orgScCd\":\"1\",\"dataAuthAplcnYn\":\"Y\"},\"_SWCDATA\":{\"schulKndScCd\":\"\",\"shlCd\":\"\",\"ayr\":\"\",\"grd\":\"\",\"clsCd\":\"\",\"clsNm\":\"\",\"ocrnMm\":\"\",\"sem\":\"\",\"currentYear\":\"\",\"atteDay\":\"\",\"dayCount\":\"\",\"week01Cd\":\"\",\"stateYmd\":\"\",\"chkBtnFinClick\":\"\",\"subtitle\":\"\",\"dt\":\"\",\"shlNm\":\"\",\"atteYmd\":\"\",\"pirMin\":\"\",\"pirMax\":\"\",\"stuInvlNo\":\"\",\"reAtte\":\"\",\"arrayAtte\":\"\",\"searchGrd\":\"\",\"ayrAuthType\":\"\"}}}",
        "method": "POST",
        "mode": "cors",
        "credentials": "include"
    }).then(r => r.json()).then(r => console.log(r));
}

const data = {
    "dmSearch": {
        "schulKndScCd": "",
        "shlCd": "",
        "ayr": "",
        "grd": "",
        "clsCd": "",
        "clsNm": "",
        "ocrnMm": "",
        "sem": "",
        "currentYear": "",
        "atteDay": "",
        "dayCount": "",
        "week01Cd": "",
        "stateYmd": "",
        "chkBtnFinClick": "",
        "subtitle": "",
        "dt": "",
        "shlNm": "",
        "atteYmd": "",
        "pirMin": "",
        "pirMax": "",
        "stuInvlNo": "",
        "reAtte": "",
        "arrayAtte": "",
        "searchGrd": "",
        "ayrAuthType": ""
    },
    "dsSwcAuthList": [
        {
            "authType": "YES",
            "tenseType": "PRESENT",
            "cmdType": "swcOrgAyr",
            "refValue": "",
            "bindColumn": "ayr",
            "firstCdType": "",
            "sts": "i"
        },
        {
            "authType": "YES",
            "tenseType": "PRESENT",
            "cmdType": "swcOrgGrd",
            "refValue": "",
            "bindColumn": "grd",
            "firstCdType": "",
            "sts": "i"
        },
        {
            "authType": "YES",
            "tenseType": "PRESENT",
            "cmdType": "swcOrgClsCd",
            "refValue": "",
            "bindColumn": "clsCd",
            "firstCdType": "",
            "sts": "i"
        }
    ],
    "_AUTHDATA": {
        "menuId": "AMELS40190",
        "MENU_ID": "AMELS40190",
        "V_MENU_ID": "002001_AMELS40190",
        "pgeId": "els_srgaa01_m02",
        "pgePathNm": "sw.els.srg.aa",
        "ayr": "2026",
        "shlDptCd": "002",
        "shlDptWrkCd": "002001",
        "rptdYn": "1",
        "dataAuthScCd": "02",
        "orgCd": "A000003536",
        "orgScCd": "1",
        "dataAuthAplcnYn": "Y"
    },
    "_SWCDATA": {
        "schulKndScCd": "",
        "shlCd": "",
        "ayr": "",
        "grd": "",
        "clsCd": "",
        "clsNm": "",
        "ocrnMm": "",
        "sem": "",
        "currentYear": "",
        "atteDay": "",
        "dayCount": "",
        "week01Cd": "",
        "stateYmd": "",
        "chkBtnFinClick": "",
        "subtitle": "",
        "dt": "",
        "shlNm": "",
        "atteYmd": "",
        "pirMin": "",
        "pirMax": "",
        "stuInvlNo": "",
        "reAtte": "",
        "arrayAtte": "",
        "searchGrd": "",
        "ayrAuthType": ""
    }
}
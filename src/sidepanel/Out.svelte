<script lang="ts">
  import type { SessionData } from "@/types";

  let errorList: string[] = [];
  let userId = $state("");
  let orgCd = $state("");
  let orgNm = $state("");

  function requestUserInfo() {
    errorList = [];
    //현재 사용자 정보 요청
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000); // 3초 timeout

    return fetch("https://cbe.neis.go.kr/cmc_fcm_lg00_004.do", {
      headers: {
        accept: "application/json",
        "content-type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        data: {
          _AUTHDATA: {
            menuId: "",
            MENU_ID: "",
            V_MENU_ID: "",
            pgeId: "",
            pgePathNm: "",
            ayr: "",
            shlDptCd: "",
            shlDptWrkCd: "",
            rptdYn: "",
            dataAuthScCd: "",
            orgCd: "",
            orgScCd: "",
            dataAuthAplcnYn: "",
          },
        },
      }),
      method: "POST",
      signal: controller.signal, // timeout을 위한 AbortController 신호
    })
      .then((r) => {
        clearTimeout(timeoutId); // 성공시 timeout 제거
        return r.json();
      })
      .then((r: SessionData) => {
        const info = r.dmSessionInfo;
        userId = `${info.userId}`;
        orgCd = info.orgCd ?? "";
        orgNm = info.orgNm ?? "";
        return "success"; // 성공 시 값 반환
      })
      .catch((e) => {
        clearTimeout(timeoutId); // 에러시에도 timeout 제거
        if (e.name === "AbortError") {
          alert(
            "요청 시간이 초과되었습니다! (3초) 네트워크 상태를 확인해주세요."
          );
        } else {
          alert(
            "사용자 정보를 불러오지 못했습니다! NEIS에 로그인했는지 확인해주세요!"
          );
        }
        throw e; // 에러를 다시 throw하여 호출자에게 전달
      });
  }
  async function getRequestForExperience() {
    const response = await fetch("https://cbe.neis.go.kr/eds_eaa_ae01_002.do", {
      headers: {
        accept: "application/json",
        "content-type": "application/json; charset=UTF-8",
        ui: "eXbuilder",
      },
      referrer: "https://cbe.neis.go.kr/jsp/main.jsp",
      body: JSON.stringify({
        data: {
          dmSearch: {
            ayr: "2025",
            grd: "4",
            clsCd: "01",
            shlCd: orgNm,
          },
          dsClsCd: [
            {
              clsCd: "04",
              clsCdNm: "1",
              sts: "i",
            },
          ],
        },
      }),
      method: "POST",
    }).then((r) => r.json());
    console.log(response);
  }

  async function ttt() {
    fetch("https://cbe.neis.go.kr/swc_cmm_at00_000.do", {
      headers: {
        accept: "application/json",
        "content-type": "application/json; charset=UTF-8",
        ui: "eXbuilder",
        "x-requested-with": "XMLHttpRequest",
      },
      referrer: "https://cbe.neis.go.kr/jsp/main.jsp",
      body: JSON.stringify({
        data: {
          dmSearch: {
            shlCd: orgNm,
          },
          dsSwcAuthList: [
            {
              authType: "YES",
              tenseType: "ALL",
              cmdType: "swcOrgAyr",
              refValue: "",
              bindColumn: "ayr",
              firstCdType: "",
              sts: "i",
            },
            {
              authType: "YES",
              tenseType: "ALL",
              cmdType: "swcOrgGrd",
              refValue: "",
              bindColumn: "ordGrdDddepCd",
              firstCdType: "",
              sts: "i",
            },
            {
              authType: "YES",
              tenseType: "ALL",
              cmdType: "swcOrgClsCd",
              refValue: "",
              bindColumn: "clsCd",
              firstCdType: "",
              sts: "i",
            },
          ],
          _AUTHDATA: {
            menuId: "AMEDS40521",
            MENU_ID: "AMEDS40521",
            ayr: "2025",
            shlDptCd: "002",
            shlDptWrkCd: "002001",
          },
        },
      }),
      method: "POST",
    })
      .then((r) => r.json())
      .then((r) => r);
  }
</script>

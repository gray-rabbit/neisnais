<script lang="ts">
  async function getRequestForExperience() {
    const response = await fetch("https://cbe.neis.go.kr/eds_eaa_ae01_002.do", {
      headers: {
        accept: "application/json",
        "content-type": "application/json; charset=UTF-8",
        ui: "eXbuilder",
      },
      referrer: "https://cbe.neis.go.kr/jsp/main.jsp",
      body: JSON.stringify({
        data: {하
          dmSearch: {
            ayr: "2025",
            grd: "4",
            clsCd: "01",
            shlCd: "A000003536",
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
            shlCd: "A000003536",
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
      .then((r) => console.log(r));
  }
</script>

<div>
  <button onclick={ttt}>체험하기</button>
</div>

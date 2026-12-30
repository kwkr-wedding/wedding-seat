# wedding-seat

결혼식 하객 좌석 배치 페이지입니다. 페이지: https://kwkr-wedding.github.io/wedding-seat/

- `index.html`: 좌석 배치 화면 (하객 목록, 테이블 배치도, 끌어다 놓기, 자동 배치 추천)
- `groups.html`: 명단 그룹핑 화면 (`하객(경원)` 탭에서 우선순위 1순위이고 불참이 아닌 사람을 읽어 그룹으로 나눔, 결과는 브라우저에 저장)
- `apps-script.gs`: 구글 시트에 붙이는 Apps Script 웹 앱 코드 (데이터 저장소)

하객 명단과 배치 데이터는 이 저장소에 두지 않고 구글 시트에만 저장합니다.
페이지는 4자리 비밀번호를 물어보며, 비밀번호는 Apps Script 속성에 저장됩니다.

# 동네일보

독자용 홈페이지와 PWA 파일은 site에 있고, 카드뉴스 제작실은 /admin에서 연다. Worker가 로그인 세션을 확인한 뒤 편집기와 비공개 파일을 제공한다. 편집 문서와 세션은 D1, 업로드와 장별 PNG는 R2에 저장한다. 저장할 때 같은 문서의 버전이 달라졌으면 덮어쓰기를 거절한다.

## 운영

- 이 방의 Worker 배포 명령은 `wrangler deploy --name moondo-20261214-room-19`이다. 정적 파일만 별도로 덮어쓰지 않는다.
- 새 환경은 schema.sql로 초기화한다. 비밀번호는 임의의 192비트 이상 난수로 생성한다. D1 settings의 key 행에는 비밀번호의 UTF-8 SHA-256 해시만 저장한다. 교체 시 sessions도 비운다. 비밀번호, 초기화용 비공개 SQL, 세션, 작업 데이터는 Git에 넣지 않는다.
- 실습실에서는 이 저장소를 /workspace/woola에 둔다. preview.patch는 기존 source-watch에 적용한 변경 기록이다. 이미 적용된 환경에서는 다시 적용하지 않는다. local_admin.py는 저장소 바깥의 .news-private에서 admin-password.txt를 읽고 별도 SQLite와 미디어 파일을 사용한다. 실습실과 운영판은 자동 동기화되지 않는다.
- 실습실 뉴스룸은 source-watch에서 `lab-preview remember -- bash start.sh` 다음 `lab-preview restart`로 재시작한다.

## 편집

저장한 세트를 고르거나 새 4장을 만든다. 요소를 선택해 문구와 스타일을 바꾸거나 캔버스에서 끌어 옮긴다. 오른쪽 아래 손잡이로 크기를 바꾼다. 합쳐진 PNG 속 문구는 무문자 배경과 별도 글자 요소로 다시 구성해야 수정할 수 있다. 저장하면 네 장이 함께 보관된다. 각 장의 PNG는 미리보기 아래에서 받는다.

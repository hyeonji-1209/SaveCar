# 


3. 핵심 플로우
회원가입: 전화번호 인증 → JWT 발급
구독 결제: RevenueCat으로 $1.99/월 인앱결제
QR 생성: Twilio 가상번호 할당 → QR 코드 생성
전화 수신: QR 스캔 → 가상번호 전화 → Twilio 웹훅 → 차주에게 포워딩
이력 확인: 앱에서 통화 이력 조회 + 메모 작성
구현 순서
Step 1: 프로젝트 초기화
Expo 프로젝트 생성 (app/)
Express 프로젝트 생성 (server/)
MySQL 스키마 파일 작성
Step 2: 백엔드 API
JWT 인증 (회원가입/로그인)
Twilio 연동 (번호 할당, 콜 포워딩 웹훅)
통화 이력 CRUD + 메모
RevenueCat 웹훅 (구독 상태 관리)
Step 3: 프론트엔드
로그인 화면 (전화번호 인증)
홈 화면 (QR 표시)
QR 생성 화면
통화 이력 화면 (목록 + 메모)
설정 화면 (번호 보관 기간, 구독 관리)
Step 4: 결제 연동
RevenueCat 세팅
구독 플로우 구현
검증 방법
서버: API 엔드포인트별 수동 테스트 (curl/Postman)
앱: Expo Go로 실기기 테스트
Twilio: 테스트 번호로 콜 포워딩 확인
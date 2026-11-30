# POKÉMON CHAMPIONS PARTY | 싱글·더블 약점 보완 & 16:9 파티 시트

**Pokémon Champions** 규격(`Lv.50` · `6V` 고정 · `SP` 최대 `66`)에 맞춰 파티의 방어·공격 상성, 66 SP 커트라인, 공식 랭킹 기반 메타 대응력을 분석하고 `16:9` 파티 시트 PNG 이미지로 저장할 수 있는 웹 애플리케이션입니다.

> 별도 빌드나 백엔드 서버 없이 정적 HTML/CSS/JS로 동작하며, [GitHub Pages](https://lsaac55151.github.io/poke-party/)에서 바로 실행할 수 있습니다. (로컬에서 스샷 OCR 기능을 쓰려면 브라우저 보안 제한 때문에 `실행.bat` 또는 로컬 웹 서버 `http://localhost`로 열어 주세요.)

---

## 주요 기능

### 1. 16:9 파티 시트 & 입력
- **게임 스샷 자동 인식 (`Ctrl+V` → 쇼다운 · 시트 즉시 반영)**: 인게임 파티 화면의 **`[능력]` 탭**과 **`[스테이터스]` 탭** 스크린샷(**한국어 · 일본어 · 영어**)을 `Ctrl+V` 붙여넣기·드래그 앤 드롭·파일 선택으로 불러올 수 있습니다. 서버 전송이나 API 키 없이 브라우저 로컬(ONNX Runtime Web WASM + PaddleOCR)에서 인식하며, 종족값/Lv.50 공식·성별·타입 색상으로 폼과 SP(`0~32`)/성격을 교차 검증·보정합니다.
- **다국어 쇼다운 텍스트 입출력**: 한국어·일본어·영어 Showdown 포맷과 `.txt` 파일 드래그 앤 드롭을 지원합니다. 기존 252 노력치(EV) 텍스트도 포챔스 **SP(개별 최대 `32` · 총합 최대 `66`)**로 자동 환산합니다.
- **Lv.50 · 6V 고정 개별 편집**: 클릭·드래그 SP 슬라이더, 전용 메가스톤 장착 시 메가진화 폼 자동 전환, 내장 다국어 데이터(포켓몬 1,366종·메가/Z-메가 포함, 기술 864종, 도구 584종, 특성 317종, 챔피언스 규칙 DB)를 제공합니다.
- **시트 커스터마이징 & 고해상도 저장**:
  - UI 언어 3종(`KO / JP / EN`, 브라우저 언어 자동 감지) 및 시트 표시 언어 5종(`KO`, `JP`, `EN`, `KO+JP`, `KO+EN`)
  - 시트 테마 3종(`포챔스 인게임`, `포챔스 로고`, `뉴트럴 다크`), 그리드(`3×2` / `2×3`), 전체화면(`F`), 모바일 1열 반응형 편집
  - 브라우저 `localStorage` 자동 저장 및 고정 `16:9` 고해상도(`2880×1620`) PNG 저장

### 2. 싱글·더블 약점 보완 분석 (`약점 보완 분석` 탭)
- **방어 상성 & 교체 체크**: 겹치는 약점과 무내성 타입을 우선 진단하고, 약점 포켓몬과 반감·무효 교체처를 함께 보여줍니다. `부유`·`두꺼운지방`·`필터` 등 특성, `풍선`·`검은철구` 도구, 메가진화 전후 전환, 더블 광역기 여부까지 반영합니다.
- **공격 타점 & 막기 힘든 고화력 상대**: 18타입 2배 타점 커버와 비자속 여부를 점검하고, 챔피언스 참전 풀 전체에서 내 파티가 안전하게 받아내기 어려운 고화력 상대를 모아 보여줍니다.
- **66 SP · 성격 조언**: Lv.50 16난수 기준으로 공짜 스탯 검산, 공격·스피드 성격 비교, 내구 황금비, 확정 1타/난수 1타 타깃, 확정 버팀 커트라인을 카드로 안내합니다.
- **공식 랭킹 실시간 연동 & 경계 등급 분석**: [Pokémon Champions Battle Data](https://championsbattledata.com/) 공식 랭킹 집계를 실시간으로 불러와 다음을 제공합니다.
  - 채용률 멱법칙·형태 변칙성·파티 맞춤 격상 기반의 직관적 4단계 경계 등급(**`최우선 경계` · `주요 경계` · `주의 필요` · `조커·비주류`**)
  - 상대 필드 전개 특성·선공기 차단 특성(`테일아머` 등)·Lv.50 16난수 1타/2타 판정을 반영한 메타 강세 진단
  - 주요 동료 TOP 10 및 약점 보완용 **포켓몬 후보 찾기**

---

## 빠른 사용 방법

1. 게임 내 **`[능력]` / `[스테이터스]` 스샷을 `Ctrl+V`로 붙여넣거나**, **`쇼다운 입력 / 파일 열기`** 또는 **개별 포켓몬 편집**으로 파티를 구성합니다.
2. 상단 탭에서 **`파티 시트`**와 **`약점 보완 분석`**을 오가며 상성·SP 배분·랭킹 메타 대응력을 점검합니다.
3. 완료되면 **`16:9 이미지 저장 (PNG)`**으로 시트 이미지를 저장하거나 **`쇼다운 복사`**로 팀 텍스트를 복사합니다.

### 로컬 실행 방법
Windows에서는 `실행.bat`을 더블클릭하면 로컬 웹 서버가 실행되고 브라우저가 자동으로 열립니다. 직접 실행하려면 터미널에서 아래 명령어를 입력합니다.

```bash
python -m http.server 8765 --bind 127.0.0.1
```

---

## 파일 구성

| 파일 | 설명 |
| :--- | :--- |
| `index.html` | 메인 레이아웃, 파티 시트/분석 뷰 전환, 스샷 OCR·쇼다운·개별 편집 모달 |
| `tokens.css` | 라이트 모드 디자인 시스템 토큰(색상·폰트·테두리·그림자 CSS 변수) |
| `styles.css` | 16:9 시트 테마, 분석 UI, 모달, 반응형 레이아웃 및 PNG 내보내기 스타일 |
| `core.js` | Lv.50 6V + SP 실능 계산, 한·일·영 쇼다운 파싱/내보내기, 메가진화 폼 변환 |
| `analyzer.js` | 18×18 상성 엔진, Lv.50 16난수 대미지·66 SP 커트라인, 공식 랭킹 위험도·메타 분석, 후보 필터링 |
| `app.js` | 시트/분석 화면 제어, 스샷 OCR 연동, SP 슬라이더, Canvas 2D 고속 PNG 렌더링 및 `localStorage` 저장 |
| `i18n.js` | UI 다국어(`KO / JP / EN`) 번역 사전 및 브라우저 언어 자동 감지 |
| `pokemon-data.js` | 포켓몬·기술·도구·특성 다국어 데이터셋 및 도구 아이콘 스프라이트 데이터 |
| `ocr-engine.js`, `ocr-worker.js` | ONNX Runtime Web WASM 기반 로컬 PaddleOCR 추론·교차검증 엔진 및 웹 워커 |
| `실행.bat` | Windows용 로컬 웹 서버 실행 및 브라우저 자동 열기 스크립트 |
| `data/`, `models/`, `ort/` | 챔피언스 규칙 DB(`champions-db.json` / `champions-db-data.js`), PP-OCRv5 모델·사전, ONNX WASM 런타임 |

---

## 출처 및 면책 조항 (Disclaimer)

- 본 프로젝트는 포켓몬 유저 커뮤니티를 위한 **비상업적·비공식 팬 제작 도구**입니다.
- **Nintendo, Creatures Inc., GAME FREAK inc., The Pokémon Company**와 어떠한 공식적 제휴·후원·승인 관계도 없으며, 포켓몬 관련 명칭 및 이미지의 모든 저작권과 상표권은 각 원저작권자에게 귀속됩니다.

### 사용 데이터 및 오픈소스 라이브러리
- **[Pokémon Champions Battle Data](https://championsbattledata.com/)**: 공식 랭킹 사용률·기술·도구·특성·성격·동료 통계 API
- **[Pokémon Showdown](https://pokemonshowdown.com/)**: 포켓몬·기술·특성·도구 기본 데이터, 챔피언스 규칙 데이터 및 스프라이트 리소스 참조
- **[ONNX Runtime Web](https://onnxruntime.ai/)**: 브라우저 로컬 WASM OCR 모델 추론 (`MIT License`)
- **[PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR)**: 한국어/영문 숫자 인식 모델 (`korean_PP-OCRv5_mobile_rec`) 및 일본어 인식 모델 (`PP-OCRv5_mobile_rec`, `Apache-2.0 License`)
- **[PokeAPI](https://pokeapi.co/)**: 다국어 명칭 데이터 및 공식 아트워크 보조
- **[wsrv.nl](https://wsrv.nl/)**: PNG 이미지 내보내기 시 CORS 대응을 위한 스프라이트 이미지 프록시 (`BSD 3-Clause License`)
- **[html2canvas](https://html2canvas.hertzen.com/)**: 빈 시트·예외 상황용 폴백 PNG 렌더링 (기본 저장은 HTML5 Canvas 2D 직접 렌더링, `MIT License`)
- **[Google Fonts](https://fonts.google.com/)**: `Asta Sans`, `Do Hyeon`, `JetBrains Mono`, `M PLUS 1p`, `M PLUS 2`, `Noto Sans KR`, `Plus Jakarta Sans`
- 재배포된 서드파티 오픈소스(ONNX Runtime Web · PaddleOCR · Pokémon Showdown) 라이선스 전문은 [`THIRD-PARTY-LICENSES.txt`](./THIRD-PARTY-LICENSES.txt)에서 확인할 수 있습니다.

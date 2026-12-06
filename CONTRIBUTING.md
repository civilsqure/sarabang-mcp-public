# Contributing to sarabang-mcp

`sarabang-mcp` 프로젝트에 기여해 주셔서 감사합니다. 원활한 협업을 위해 아래 가이드를 따라주세요.

## 개발 환경 설정

- **Node.js**: 22 이상 권장 (`engines.node >= 20.0.0`)

```bash
cp .env.example .env
npm ci
npm run build
npm test
```

## 브랜치 및 커밋 규칙

- `main` 브랜치에 직접 커밋하지 말고 작업 브랜치를 생성해 주세요.
- 브랜치 명명 예시: `feat/add-filter`, `fix/csp-domain`, `docs/update-readme`, `chore/update-deps`
- 커밋 메시지는 Conventional Commits 형식(`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`, `test:`)을 권장합니다.

## Pull Request 제출 전 체크리스트

1. 아래 검증 명령이 모두 통과하는지 확인해 주세요:
   ```bash
   npm run typecheck
   npm run build
   npm test
   ```
2. **보안 및 개인정보(PII) 확인**:
   - 실제 API 키(`sbmcp_...`), 비밀번호, 내부 운영 도메인, `.env` 파일이 포함되지 않았는지 확인해 주세요.
   - 공개 매물·인증 도구 응답에 이메일, 연락처, 상세 동/호수 등 PII가 노출되지 않도록 매퍼/새니타이저를 유지해 주세요.
3. MCP Apps UI(`src/apps/*.ts`)를 수정한 경우 `npm run build:apps`로 생성된 번들(`src/apps/generated/*.html.ts`)도 함께 최신화해 주세요.

## 보안 취약점 제보

보안 취약점은 공개 이슈나 PR로 올리지 마시고 [SECURITY.md](./SECURITY.md)의 비공개 제보 절차를 이용해 주세요.

## 라이선스

본 프로젝트에 제출되는 모든 기여는 [Apache License 2.0](./LICENSE) 하에 배포되는 것에 동의하는 것으로 간주합니다.

import { FastifyInstance } from 'fastify';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { ApiKeyAuthService, AuthContext, extractApiKey } from '../auth/apiKeyAuth.js';
import { createSarabangMcpServer, McpServerDependencies } from '../mcp/createServer.js';

/**
 * Stateless Streamable HTTP (/) 엔드포인트 등록
 * - 도메인 자체가 mcp.sarabang.life 이므로 루트(/)에서 직접 MCP 요청을 수신
 * - API 키 미첨부 요청: Phase 1 공개 매물 탐색 도구 정상 허용
 * - API 키 첨부 시 (X-API-Key 또는 Authorization: Bearer sbmcp_...):
 *   백엔드 검증 후 Phase 2/3 개인화·호스트 도구에 AuthContext 주입
 */
export function registerMcpHttpRoutes(
  fastify: FastifyInstance,
  deps: McpServerDependencies & { apiKeyAuth: ApiKeyAuthService },
): void {
  const keyGuideUrl = `${deps.webBaseUrl.replace(/\/+$/, '')}/mcp`;

  fastify.post('/', async (request, reply) => {
    let authContext: AuthContext | null = null;
    const extracted = extractApiKey(request.headers);

    if (extracted.present) {
      if (!extracted.key) {
        reply.code(401).send({
          error: 'invalid_api_key',
          message: `API 키 헤더 형식이 올바르지 않습니다. X-API-Key 또는 Authorization: Bearer <API_KEY> 형식을 사용해 주세요. (발급 안내: ${keyGuideUrl})`,
        });
        return;
      }

      authContext = await deps.apiKeyAuth.verifyApiKey(extracted.key);
      if (!authContext) {
        reply.code(401).send({
          error: 'invalid_api_key',
          message: `유효하지 않거나 폐기된 API 키입니다. ${keyGuideUrl} 에서 새 API 키를 발급해 주세요.`,
        });
        return;
      }
    }

    const server = createSarabangMcpServer(deps, authContext);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    reply.raw.on('close', () => {
      void transport.close();
      void server.close();
    });

    try {
      await server.connect(transport);
      reply.hijack();
      await transport.handleRequest(request.raw, reply.raw, request.body);
    } catch (error) {
      fastify.log.error(error, 'MCP POST / 처리 오류');
      if (!reply.raw.headersSent) {
        reply.raw.statusCode = 500;
        reply.raw.setHeader('Content-Type', 'application/json');
        reply.raw.end(
          JSON.stringify({
            jsonrpc: '2.0',
            error: { code: -32603, message: 'Internal server error' },
            id: null,
          }),
        );
      }
    }
  });

  fastify.get('/', async (_request, reply) => {
    reply.code(405).send({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Method not allowed. This stateless MCP server accepts POST / requests.',
      },
      id: null,
    });
  });

  fastify.delete('/', async (_request, reply) => {
    reply.code(405).send({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Method not allowed in stateless mode.',
      },
      id: null,
    });
  });
}

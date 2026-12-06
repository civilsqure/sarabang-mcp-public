import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp, BuildAppResult } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';

describe('MCP Streamable HTTP server', () => {
  let ctx: BuildAppResult;
  let baseUrl: string;

  beforeAll(async () => {
    const config = loadEnv({
      NODE_ENV: 'test',
      PORT: '3000',
      HOST: '127.0.0.1',
      LOG_LEVEL: 'silent',
      SARABANG_API_BASE_URL: 'http://127.0.0.1:1/sarabang',
      SARABANG_WEB_URL: 'https://sarabang.kr',
    });
    ctx = await buildApp(config);
    const address = await ctx.app.listen({ port: 0, host: '127.0.0.1' });
    baseUrl = address;
  });

  afterAll(async () => {
    if (ctx) {
      await ctx.app.close();
      await ctx.closeResources();
    }
  });

  async function rpc(method: string, params: Record<string, unknown> = {}, id = 1) {
    const res = await fetch(`${baseUrl}/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
    });
    const text = await res.text();
    // Streamable HTTP는 SSE("data: {...}") 또는 JSON으로 응답할 수 있음
    const dataLine = text
      .split('\n')
      .find((line) => line.startsWith('data: '));
    const json = dataLine ? JSON.parse(dataLine.slice(6)) : JSON.parse(text);
    return { status: res.status, json };
  }

  it('GET /health가 200 ok를 반환한다', async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; service: string };
    expect(body.status).toBe('ok');
    expect(body.service).toBe('sarabang-mcp');
  });

  it('POST / tools/list가 Phase 1 공개 도구 5종을 반환한다', async () => {
    const { status, json } = await rpc('tools/list');
    expect(status).toBe(200);
    const names = (json.result.tools as Array<{ name: string }>).map((t) => t.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'search_properties',
        'get_property_detail',
        'search_properties_near_location',
        'get_home_curations',
        'get_popular_keywords',
      ]),
    );
  });

  it('POST / resources/list와 prompts/list가 등록된 항목을 반환한다', async () => {
    const resList = await rpc('resources/list', {}, 2);
    expect(resList.status).toBe(200);
    const uris = (resList.json.result.resources as Array<{ uri: string }>).map((r) => r.uri);
    expect(uris).toContain('sarabang://meta/options');
    expect(uris).toContain('sarabang://guide/service');

    const promptList = await rpc('prompts/list', {}, 3);
    expect(promptList.status).toBe(200);
    const promptNames = (promptList.json.result.prompts as Array<{ name: string }>).map((p) => p.name);
    expect(promptNames).toEqual(
      expect.arrayContaining(['find_monthly_stay', 'compare_properties', 'korea_short_term_stay_guide']),
    );
  });
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { POST } from '../src/app/api/generate-example+api.ts';

function request(word) {
  return new Request('https://example.org/api/generate-example', {
    method: 'POST', body: JSON.stringify({ word, language: 'German' }),
  });
}

test('card examples validate input, return one bilingual example and hide provider errors', async t => {
  const original = process.env.OPENAI_API_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = original;
  });
  delete process.env.OPENAI_API_KEY;
  assert.equal((await POST(request('  '))).status, 400);
  assert.equal((await POST(request('streben'))).status, 503);
  process.env.OPENAI_API_KEY = 'fixture';
  const example = 'Wir streben nach Frieden.\n우리는 평화를 추구한다.';
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({
    output: [{ type: 'message', status: 'completed', content: [{ type: 'output_text', text: example }] }],
  }));
  assert.deepEqual(await (await POST(request('streben'))).json(), { example });
  const payload = JSON.parse(mock.mock.calls[0].arguments[1].body);
  assert.deepEqual(JSON.parse(payload.input), { word: 'streben', language: 'German' });
  mock.mock.mockImplementation(async () => new Response('private', { status: 401 }));
  const error = await POST(request('streben'));
  assert.equal(error.status, 502);
  assert.doesNotMatch(await error.text(), /private|fixture/);
});

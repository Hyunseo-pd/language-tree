import assert from 'node:assert/strict';
import test from 'node:test';
import { POST } from '../src/app/api/generate-example+api.ts';

function request(word) {
  return new Request('https://example.org/api/generate-example', {
    method: 'POST', body: JSON.stringify({ word, language: 'German' }),
  });
}

test('card examples validate input, separate generation from translation and hide provider errors', async t => {
  const original = process.env.OPENAI_API_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = original;
  });
  delete process.env.OPENAI_API_KEY;
  assert.equal((await POST(request('  '))).status, 400);
  assert.equal((await POST(request('streben'))).status, 503);
  process.env.OPENAI_API_KEY = 'fixture';
  const example = 'Wir streben nach Frieden.';
  const translation = '우리는 평화를 추구한다.';
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({
    output: [{ type: 'message', status: 'completed', content: [{ type: 'output_text', text: example + "\n" + translation }] }],
  }));
  assert.deepEqual(await (await POST(request('streben'))).json(), { example });
  const payload = JSON.parse(mock.mock.calls[0].arguments[1].body);
  assert.deepEqual(JSON.parse(payload.input), { word: 'streben', language: 'German' });
  assert.equal(mock.mock.callCount(), 1);
  const translate = sentence => POST(new Request('https://example.org/api/generate-example', {
    method: 'POST', body: JSON.stringify({ action: 'translate', example: sentence }),
  }));
  assert.equal((await translate(' ')).status, 400);
  mock.mock.mockImplementation(async () => Response.json({
    output: [{ type: 'message', status: 'completed', content: [{ type: 'output_text', text: translation }] }],
  }));
  assert.deepEqual(await (await translate(example)).json(), { translation });
  const second = JSON.parse(mock.mock.calls[1].arguments[1].body);
  assert.deepEqual(JSON.parse(second.input), { example });
  assert.notEqual(second.instructions, payload.instructions);
  mock.mock.mockImplementation(async () => new Response('private', { status: 401 }));
  const error = await POST(request('streben'));
  assert.equal(error.status, 502);
  assert.doesNotMatch(await error.text(), /private|fixture/);
});

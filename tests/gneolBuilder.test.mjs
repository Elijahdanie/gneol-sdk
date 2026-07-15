import { describe, it } from 'node:test';
import assert from 'node:assert';
import gneolBuilder from '../dist/index.js';

describe('gneolBuilder', () => {
  it('should build a full program', () => {
    const gb = gneolBuilder();
    
    gb.program('MyApp')
      .name('MyApp')
      .model('deepseek-v4-flash')
      .env('.env')
      .context('Policy').text('Never share keys');
    
    gb.model('gpt4')
      .provider('openrouter')
      .modelId('openai/gpt-4o')
      .apiKey('OPENROUTER_API_KEY')
      .temperature(0.2)
      .maxTokens(4000);
    
    gb.sentinel('Marcus')
      .model('gpt4')
      .id('sentinel-1')
      .description('Testing');
    
    gb.at('every:10min')
      .if('Condition')
      .do('Log message')
      .max(1);
    
    const result = gb.compile();

    assert.ok(result.includes('program("MyApp")'));
    assert.ok(result.includes('.name("MyApp")'));
    assert.ok(result.includes('model("deepseek-v4-flash")'));
    assert.ok(result.includes('.model("deepseek-v4-flash")'));
    assert.ok(result.includes('model("gpt4")'));
    assert.ok(result.includes('.provider("openrouter")'));
    assert.ok(result.includes('sentinel("Marcus")'));
    assert.ok(result.includes('at("every:10min")'));
    assert.ok(result.includes('.do("Log message")'));
    console.log('Full output:\n', result);
  });

  it('should compile empty builder', () => {
    const gb = gneolBuilder();
    const result = gb.compile();
    assert.strictEqual(result, '\n');
  });

  it('should handle sentinel with no name', () => {
    const gb = gneolBuilder();
    gb.sentinel()
      .model('test');
    const result = gb.compile();
    assert.ok(result.includes('sentinel()'));
    assert.ok(result.includes('.model("test")'));
  });
});

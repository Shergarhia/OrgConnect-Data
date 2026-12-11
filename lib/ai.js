export const ai = {
  async generateText({ prompt, system = '', maxTokens = 4000 }) {
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new Error('AI_SETUP_REQUIRED: OPENAI_API_KEY is not configured.');
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: prompt }
        ],
        max_tokens: maxTokens,
        temperature: 0.2
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error?.message || `AI request failed (${response.status}).`);
    return {
      text: data.choices?.[0]?.message?.content || '',
      finishReason: data.choices?.[0]?.finish_reason === 'length' ? 'length' : 'stop'
    };
  }
};

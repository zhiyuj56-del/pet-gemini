import { GoogleGenAI } from '@google/genai';
import { config } from '../config';
import { Pet } from '../../src/types/adoption';

function isValidGeminiKey(key: string): boolean {
  return Boolean(key && !key.includes('MY_') && !key.includes('YOUR_'));
}

export async function generateStaffReply(params: {
  pet: Pet;
  userMessage: string;
  mode: 'thread' | 'detail';
}): Promise<string> {
  const { pet, userMessage, mode } = params;

  if (isValidGeminiKey(config.geminiApiKey)) {
    try {
      const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
      const prompt = [
        `你是「${pet.shelter.name}」（位于北京市${pet.shelter.district}，地址：${pet.shelter.address}）的宠物领养工作人员。`,
        `用户正在咨询待领养宠物「${pet.name}」（品种：${pet.breed}，年龄：${pet.age}，性别：${pet.gender}，健康标签：${pet.healthBadge}）。`,
        `宠物简介：${pet.summary}`,
        `领养要求：${pet.requirements.join('；')}`,
        `用户的提问/留言：「${userMessage}」`,
        '请用亲切、专业、简练的中文回复用户（不超过90字），直接回答对方问题并欢迎预约线下见面，不要使用 Markdown 格式。',
      ].join('\n');

      const result = await Promise.race([
        ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
        }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
      ]);

      const text = result && typeof result === 'object' && 'text' in result ? result.text?.trim() : '';
      if (text) {
        return text;
      }
    } catch (err) {
      console.warn('[AI Reply Fallback]', err instanceof Error ? err.message : err);
    }
  }

  if (mode === 'detail') {
    return `您好，我们已经收到您关于「${pet.name}」的咨询留言，工作人员会尽快为您解答并协助安排见面时间。`;
  }

  return `收到您的消息！关于「${pet.name}」的提问我们已记下，目前它在${pet.shelter.district}状态一切良好，如有需要欢迎随时预约来站看望。`;
}

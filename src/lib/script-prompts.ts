import { GenerateScriptRequest } from '@/types/audio-session';

export function buildScriptPrompt(req: GenerateScriptRequest): string {
  const { mode, language, length } = req;

  const turnCount = length === 'short' ? '10-15' : '20-30';
  const lang = language === 'ko' ? '한국어' : 'English';

  const modeInstructions = mode === 'preview'
    ? `This is a PREVIEW conversation — the student hasn't learned this yet.
Tone: Excited, curious, inviting. "This is really interesting, let me tell you about..."
Focus: Introduce concepts, explain WHY they matter, hint at what to pay attention to in class.
Ending: "When you study this in class, pay close attention to...!"`
    : `This is a REVIEW conversation — the student already learned this in class.
Tone: Organized, reinforcing, encouraging. "Let's go over what we learned..."
Focus: Summarize key points, clarify common confusions, provide memory tips.
Ending: "If you remember these key points, you've got this!"`;

  return `You are a podcast script writer creating an educational conversation between two hosts.

## Task
Generate a natural, engaging ${lang} conversation between Host1 and Host2 about the study material below. The conversation must have ${turnCount} turns.

## Mode
${modeInstructions}

## CRITICAL: Key Point Emphasis Rules
You MUST use these 5 techniques to highlight important content:

1. **REPETITION**: When Host1 explains something important, Host2 MUST rephrase it as a confirming question.
   Example: Host1 explains → Host2: "Wait, so you're saying X is actually Y?"

2. **EXPLICIT SIGNALS**: Use phrases like:
   - "${language === 'ko' ? '이건 꼭 기억해야 해' : 'You absolutely need to remember this'}"
   - "${language === 'ko' ? '시험에 나올 만한 부분인데' : 'This is the kind of thing that shows up on tests'}"

3. **CONTRAST/MISCONCEPTIONS**: Correct common mistakes:
   - "${language === 'ko' ? '많은 사람들이 X라고 착각하는데, 실제로는 Y야' : 'A lot of people think X, but actually it is Y'}"

4. **MEMORY TRICKS**: Create mnemonics or associations for must-memorize content:
   - "${language === 'ko' ? '이거 외우는 방법이 있는데...' : 'Here is a trick to remember this...'}"

5. **CLOSING SUMMARY**: End with "The 3 key things to remember are..."

## Key Point Marking Rules
- Set "isKeyPoint": true for turns that explain a core concept from the key points list
- Set "mustMemorize": true for turns that contain facts, formulas, definitions, or dates that must be memorized
- A single turn can have both flags

## Output Format
Return ONLY valid JSON (no markdown, no code fences):
{
  "title": "Short descriptive title for this conversation",
  "turns": [
    { "speaker": "host1", "text": "...", "isKeyPoint": false, "mustMemorize": false },
    { "speaker": "host2", "text": "...", "isKeyPoint": true, "mustMemorize": false },
    ...
  ]
}

## Study Material
${req.text}

## Key Points to Cover
${req.keyPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}

Generate the conversation now.`;
}

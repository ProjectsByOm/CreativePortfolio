// Same-origin proxy client for the Gemini-powered VOID Devil conversation.

export class DevilChatService {
  constructor() {
    this.previousInteractionId = null;
    this.history = [];
    this.apiConfigured = null;
  }

  async checkAvailability() {
    const response = await fetch('/api/health');
    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error(`Local chat service returned HTTP ${response.status} with an invalid JSON response.`);
    }
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${data.error || 'Local chat service request failed.'}`);
    }

    this.apiConfigured = Boolean(data.configured);
    return this.apiConfigured;
  }

  resetSession() {
    this.previousInteractionId = null;
    this.history = [];
  }

  async sendMessage(userText) {
    const clean = (userText || '').trim();
    if (!clean) return { reply: 'Speak louder... the abyss is listening.', source: 'local' };

    if (this.apiConfigured === null) {
      await this.checkAvailability();
    }

    this.history.push({ role: 'user', text: clean });
    if (!this.apiConfigured) {
      const fallback = this._localHorrorReply(clean);
      this.history.push({ role: 'devil', text: fallback });
      return { reply: fallback, source: 'local' };
    }

    const response = await fetch('/api/devil-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: clean,
        previousInteractionId: this.previousInteractionId,
      }),
    });

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error(`Local chat service returned HTTP ${response.status} with an invalid JSON response.`);
    }
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${data.error || 'Local chat service request failed.'}`);
    }
    if (typeof data.reply !== 'string' || !data.reply.trim()) {
      throw new Error('Gemini returned an empty response.');
    }

    this.previousInteractionId = data.interactionId || null;
    this.history.push({ role: 'devil', text: data.reply.trim() });
    return { reply: data.reply.trim(), source: 'gemini' };
  }

  _localHorrorReply(text) {
    const q = text.toLowerCase();
    if (/\b(who are you|what are you|your name)\b/.test(q)) {
      return "I'm the one who looks after this room. You can ask me about the portfolio, or we can just chat.";
    }
    if (/\b(die|kill|death|scared|afraid|fear)\b/.test(q)) {
      return "You're safe here. I was only trying to make the room feel spooky.";
    }
    if (/\b(leave|exit|escape|outside|back|hatch)\b/.test(q)) {
      return 'You can leave whenever you like. Look for the exit above the room.';
    }
    if (/\b(om|portfolio|projects?|work|code)\b/.test(q)) {
      return "Om built this portfolio to show his work and ideas. Is there a project you'd like to hear about?";
    }
    if (/\b(chess|chessboard|king|queen|pawn|piece|board)\b/.test(q)) {
      return 'This room is under the chessboard. The pieces up there are part of the portfolio. Which one caught your eye?';
    }
    if (/\b(hi|hello|hey|good morning|good evening)\b/.test(q)) {
      return "Hey. How's it going? What would you like to talk about?";
    }
    if (/\b(thanks|thank you)\b/.test(q)) {
      return "You're welcome. I'm glad you stopped by.";
    }
    const pool = text.includes('?')
      ? [
          'I’m not sure about that yet. Can you tell me a little more?',
          'I don’t know the answer, but I’m listening. What do you mean?',
        ]
      : [
          'I hear you. Tell me a little more, and I’ll try to help.',
          'Got it. What happened next?',
          'I’m listening. What would you like to talk about?',
        ];
    return pool[this.history.length % pool.length];
  }
}

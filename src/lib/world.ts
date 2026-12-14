export const TILE_COUNT = 100;
export const COLS = 10;
export const ROWS = 10;
export const HEX_RADIUS = 19.5;
export const TILE_STAGES = { DESERT: 0, SEED: 1, BUD: 2, BLOOM: 3 } as const;
export type Stage = 0 | 1 | 2 | 3;
export type DemoUser = "demo-a" | "demo-b";
export type UserId = string;
export const STAGE_CONFIG = [
  { stage: 0, name: "砂漠", color: "#DFC89E", action: "種をまく" },
  { stage: 1, name: "種", color: "#A7BE8D", action: "優しい言葉を届ける" },
  { stage: 2, name: "つぼみ", color: "#8CA877", action: "ありがとうを返す" },
  { stage: 3, name: "花畑", color: "#93AD7B", action: "優しい言葉を届ける" },
] as const;

export const QUESTIONS = [
  "今、何に悩んでいますか？", "あなたの夢は何ですか？", "今、頑張っていることは何ですか？",
  "誰かに聞いてほしいことはありますか？", "どんな人間になりたいですか？", "最近、嬉しかったことは何ですか？",
  "これから挑戦したいことは何ですか？", "今、どんな言葉をかけてもらいたいですか？", "これまで乗り越えてきたことは何ですか？",
  "あなたが大切にしているものは何ですか？", "最近、寂しいと感じたことはありますか？", "あなたの好きな言葉は何ですか？",
  "あなたが誇りに思っていることは何ですか？", "最近、勇気を出したことは何ですか？", "今、不安に感じていることは何ですか？",
  "あなたにとって幸せとは何ですか？", "誰かに感謝していることはありますか？", "過去の自分に伝えたいことは何ですか？",
  "これから学びたいことは何ですか？", "あなたが心から願っていることは何ですか？",
] as const;

export type Message = {
  id: string; authorUid?: UserId; text: string; createdAt: string;
  thankedAt?: string; thanksText?: string;
  moderationStatus?: "visible" | "hidden";
  thanksModerationStatus?: "visible" | "hidden";
};
export type Tile = {
  id: string; row: number; col: number; x: number; y: number; points: string;
  questionId: number; question: string; stage: Stage; authorUid?: UserId;
  answer: string; messages: Message[]; bloomedAt?: string;
  moderationStatus?: "visible" | "hidden";
};

type Sample = [number, Stage, string, string, string, string];
export const SAMPLES: Sample[] = [
  [24,1,"あなたの夢は何ですか？","いつか、人の役に立つアプリを作れるエンジニアになりたいです。","",""],
  [35,1,"今、何に悩んでいますか？","人と話すとき、緊張してしまいます。","",""],
  [44,2,"今、頑張っていることは何ですか？","仕事をしながら毎日少しずつ勉強しています。","毎日少しずつ続けていること、本当に素敵だと思います。",""],
  [45,3,"あなたの夢は何ですか？","小さな本屋さんを開きたいです。","あなたの選んだ本に救われる人がいたら素敵ですね。","そう言ってもらえて嬉しいです。ありがとう。"],
  [46,3,"最近、嬉しかったことは何ですか？","久しぶりに友人とゆっくり話せました。","心が温かくなる時間ですね。","ありがとうございます。"],
  [54,3,"どんな人間になりたいですか？","人の苦しみに気づける人になりたい。","そう願う気持ちそのものが優しいと思います。","ありがとう。"],
  [55,2,"誰かに聞いてほしいことはありますか？","最近少し疲れています。","頑張り続けなくても、ゆっくり休んでいいと思います。",""],
  [56,1,"これから挑戦したいことは何ですか？","新しいことを学んでみたいです。","",""],
  [65,1,"あなたが大切にしているものは何ですか？","家族との時間です。","",""],
  [34,3,"あなたの好きな言葉は何ですか？","小さな一歩を大切に。","素敵な言葉ですね。私も大切にしたいです。","ありがとう。"],
];

export function createWorld(demo = true, seed = 20261214): Tile[] {
  const questions = Array.from({ length: TILE_COUNT }, (_, i) => i % QUESTIONS.length);
  // Seeded Fisher–Yates: questions stay fixed for a world after initialization.
  let randomState = seed >>> 0;
  for (let i = questions.length - 1; i > 0; i--) {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((randomState / 4294967296) * (i + 1));
    [questions[i], questions[j]] = [questions[j], questions[i]];
  }
  if (demo) {
    const locked = new Set<number>();
    for (const [index, , question] of SAMPLES) {
      const questionId = QUESTIONS.indexOf(question as typeof QUESTIONS[number]);
      const from = questions.findIndex((id, i) => id === questionId && !locked.has(i));
      [questions[index], questions[from]] = [questions[from], questions[index]];
      locked.add(index);
    }
  }
  return questions.map((questionId, i) => {
    const row = Math.floor(i / COLS);
    const col = i % COLS;
    const x = 22 + col * 35.2 + (row % 2) * 17.6;
    const y = 24 + row * 30.8;
    const points = Array.from({ length: 6 }, (_, j) => {
      const angle = ((j * 60 - 90) * Math.PI) / 180;
      return [x + HEX_RADIUS * Math.cos(angle), y + HEX_RADIUS * Math.sin(angle)].join(",");
    }).join(" ");
    const sample = demo ? SAMPLES.find(([index]) => index === i) : undefined;
    const timestamp = "2026-12-01T00:00:00.000Z";
    return {
      id: `tile-${String(i + 1).padStart(3, "0")}`, row, col, x, y, points,
      questionId, question: QUESTIONS[questionId], stage: sample?.[1] ?? 0,
      authorUid: sample ? "demo-b" : undefined,
      answer: sample?.[3] ?? "",
      messages: sample?.[4] ? [{
        id: `sample-${i}`, authorUid: "demo-a", text: sample[4], createdAt: timestamp,
        ...(sample[5] ? { thanksText: sample[5], thankedAt: timestamp } : {}),
      }] : [],
      ...(sample?.[1] === 3 ? { bloomedAt: timestamp } : {}),
    };
  });
}

export function countWorld(tiles: Tile[]) {
  return {
    seeds: tiles.filter(tile => tile.stage > 0).length,
    words: tiles.reduce((sum, tile) => sum + tile.messages.length, 0),
    flowers: tiles.filter(tile => tile.stage === 3).length,
  };
}

export function validateText(text: string, max: number) {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("言葉を入力してください。空白だけでは投稿できません。");
  if (trimmed.length > max) throw new Error(`${max}文字以内で入力してください。`);
  return trimmed;
}

export function plantSeed(tile: Tile, user: UserId, text: string): Tile {
  if (tile.moderationStatus === "hidden") throw new Error("この土地は確認中です。");
  if (tile.stage !== 0) throw new Error("この土地には、すでに種がまかれています。");
  return { ...tile, stage: 1, authorUid: user, answer: validateText(text, 500) };
}

export function deliverMessage(tile: Tile, user: UserId, text: string, id: string, now: string): Tile {
  if (tile.moderationStatus === "hidden") throw new Error("この土地は確認中です。");
  if (tile.messages.length >= 100) throw new Error("この土地には、たくさんの言葉が届いています。別の土地にも届けてみませんか。");
  if (tile.stage === 0) throw new Error("まず、この土地に種がまかれるのを待ちましょう。");
  if (tile.authorUid === user) throw new Error("自分の種に応援を送ることはできません。");
  return { ...tile, stage: tile.stage === 3 ? 3 : 2, messages: [...tile.messages, {
    id, authorUid: user, text: validateText(text, 500), createdAt: now,
  }] };
}

export function giveThanks(tile: Tile, user: UserId, messageId: string, text: string, now: string): Tile {
  if (tile.moderationStatus === "hidden") throw new Error("この土地は確認中です。");
  if (tile.authorUid !== user) throw new Error("ありがとうを返せるのは、種をまいた人だけです。");
  const message = tile.messages.find(message => message.id === messageId);
  if (!message || message.thankedAt || message.moderationStatus === "hidden") throw new Error("この言葉には、すでにありがとうが届いているか、言葉が見つかりません。");
  const thanksText = validateText(text, 300);
  return { ...tile, stage: 3, bloomedAt: tile.bloomedAt ?? now, messages: tile.messages.map(message =>
    message.id === messageId ? { ...message, thanksText, thankedAt: now, thanksModerationStatus: "visible" } : message),
  };
}

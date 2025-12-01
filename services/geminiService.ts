import { CharacterData, AreaCardData, ItemCardData, HermitCardData, Faction, CardType, Theme } from "../types";

// ==========================================
// 🔧 0. 配置与工具 (Config & Utils)
// ==========================================
const API_KEY = (process?.env?.GEMINI_API_KEY as string) || "";
const DEMO_MODE = !API_KEY;
const BASE_URL = "https://api.siliconflow.cn/v1";

const TEXT_MODEL = (process?.env?.SILICONFLOW_TEXT_MODEL as string) || "Qwen/Qwen2.5-7B-Instruct";
const IMAGE_MODEL = (process?.env?.SILICONFLOW_IMAGE_MODEL as string) || "black-forest-labs/FLUX.1-schnell";

const generateId = (): string => Math.random().toString(36).substring(2, 11);
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function retryApiCall<T>(operation: () => Promise<T>, retries = 3, delayMs = 2000): Promise<T> {
  try {
    return await operation();
  } catch (error: any) {
    if (retries > 0) {
      console.warn(`API call failed. Retrying in ${delayMs}ms... (Retries left: ${retries})`, error);
      await wait(delayMs);
      return retryApiCall(operation, retries - 1, delayMs * 2);
    }
    throw error;
  }
}

// ==========================================
// 🎨 1. 全画风配置库 (Theme Art Styles)
// ==========================================
const THEME_PROMPTS: Record<string, string> = {
  [Theme.CLASSIC]: `
    Art Style: Dark fantasy illustration, Gothic Baroque aesthetic, tarot card art.
    Technique: Hand-drawn ink sketch with heavy cross-hatching, graphite pencil lines, subtle violet/purple watercolor wash.
    Texture: Textured parchment paper grain, aged stains, matte finish, high contrast shadows, candle-lit ambience.
    Vibe: Melancholic, occult, classical, serious, vintage masterpiece, non-gore.
  `,
  [Theme.NEON_ARCANE]: `
    Art Style: Neon arcane occult illustration, cyber-mystic forest ambience.
    Technique: Glow lines, rune circles, teal/cyan neon lighting, misty background, soft volumetric light.
    Texture: Matte midnight blue canvas, subtle grain, fog overlays.
    Vibe: Enigmatic, ritual, mystical, luminous runes, non-gore.
  `,
  [Theme.GHIBLI]: `
    Art Style: Studio Ghibli inspired anime illustration (Hayao Miyazaki style).
    Technique: Hand-painted watercolor backgrounds, soft lighting, vibrant but natural colors, gouache texture.
    Texture: Canvas texture, soft edges, detailed food and nature objects.
    Vibe: Whimsical, nostalgic, peaceful, magical realism.
  `,
  [Theme.CYBERPUNK]: `
    Art Style: 90s Retro Cyberpunk Anime (Ghost in the Shell / Akira style).
    Technique: High contrast cel-shading, hand-drawn animation style, chromatic aberration, neon glow against deep black shadows.
    Texture: Film grain, CRT monitor scanlines effect, glitch art details.
    Vibe: High-tech low-life, industrial, dystopian, gritty.
  `,
  [Theme.LOVECRAFT]: `
    Art Style: Victorian Horror Sketch / Eldritch Etching.
    Technique: Chaotic charcoal strokes, dirty ink splatters, woodcut style, insanity-inducing geometry.
    Texture: Dirty parchment, bloodstains, scratches, sepia and grey tones.
    Vibe: Madness, psychological horror, disturbing, ancient.
  `,
  'DEFAULT': `Art Style: Dark fantasy illustration, oil painting texture, cinematic lighting. Atmosphere: Mysterious and epic.`
};

// ==========================================
// 📖 2. 全主题命名与背景库 (Lore Library)
// ==========================================
// 这里定义了每个主题下的“著名物品/人物”池，让AI从中抽取灵感
const THEME_LORE_LIBRARY: Record<string, string> = {
  [Theme.CLASSIC]: `
    【经典哥特/恶魔城主题 - 命名池】
    - 请从以下经典概念中选择名字，并设计契合的效果：
    - 物品: "吸血鬼杀手(Vampire Killer)", "真空刃(Valmanway)", "圣水", "怀表(停止时间)", "美杜莎之头", "死神镰刀", "阿鲁卡多之盾", "无罪的叹息", "日蚀", "光之灵", "黑暗之魂".
    - 角色风格: 贝尔蒙特家族, 德古拉, 魅魔, 骷髅骑士, 狼人, 吸血鬼猎人.
  `,
  [Theme.GHIBLI]: `
    【宫崎骏/吉卜力主题 - 命名池】
    - 请从以下著名角色或物品中选择名字，并设计契合的效果：
    - 物品: "飞行石 (天空之城)", "钙西法 (哈尔的心脏)", "猫巴士", "无脸男的面具", "煤球精灵", "波妞的水桶", "琪琪的收音机", "森林之灵的头", "王虫的怒火", "哈尔的移动城堡", "龙猫的雨伞", "幽灵公主的面具".
    - 风格: 充满童趣但带有魔法力量。
  `,
  [Theme.CYBERPUNK]: `
    【赛博朋克/攻壳主题 - 命名池】
    - 请从以下经典概念中选择名字，并设计契合的效果：
    - 物品: "斯安威斯坦 (Sandevistan)", "单分子线", "义体金刚", "脑机接口", "黑客通过证", "智能手枪", "螳螂刀", "赛博精神病抑制剂", "大卫的夹克", "瑞贝卡的霰弹枪", "强尼的手枪", "荒坂塔".
    - 风格: 极度暴力、高科技、由于副作用导致的身体崩溃。
  `,
  [Theme.LOVECRAFT]: `
    【克苏鲁神话主题 - 命名池】
    - 请从以下不可名状之物中选择名字，并设计契合的效果：
    - 物品: "死灵之书 (Necronomicon)", "闪耀的偏方三八面体", "黄金蜂蜜酒", "旧日印记", "克苏鲁的雕像", "拉莱耶的迷雾", "黄衣之王的剧本", "银之钥", "星之彩", "远古者水晶".
    - 风格: 掉san值、疯狂、以血换血、未知的恐惧。
  `,
  [Theme.NEON_ARCANE]: `
    【霓虹秘林主题 - 命名池】
    - 请从以下秘术与林地霓虹概念中选择名字，并设计契合的效果：
    - 物品: "心魔低语", "秘仪光环", "符文之环", "幽林之眼", "月影祭坛", "林海青辉"。
    - 风格: 森林、符文、青绿霓虹、仪式、神秘。
  `
};

// ==========================================
// 📚 3. 核心游戏规则知识库 (Game Mechanics)
// ==========================================

const GAME_DESIGN_STANDARDS = `
【《暗影猎人》核心设计规范 - 趣味与平衡】

⚠️ **平衡性铁律 (Balancing Rules)**：
1. **强力效果必须一次性 (OP = Single Use)**：
   - 如果伤害 > 2，必须是【单次使用】。
   - 如果回复 > 2，必须是【单次使用】。
   - 如果是AOE（对所有玩家生效），必须是【单次使用】。
   - 永久装备通常只提供 +1/-1 的修正，或者特殊的功能性效果。

2. **拒绝无聊，增加混沌 (Fun & Chaos)**：
   - 不要只设计“加血减血”。
   - **加入互动机制**：抢夺装备、交换生命值、查看身份、强制对方攻击、掷骰子赌命。
   - **加入负面代价**：例如“造成3点伤害，但自己受到1点伤害”（妖刀机制）。

3. **骰子机制 (Dice Mechanics)**：
   - 攻击伤害 = |D6 - D4| (两骰差值)。
   - 许多效果可以基于投掷 D6 来判定 (例如：1-3失败，4-6成功)。
`;

// --- 角色卡库 ---
const CHARACTER_CARD_LIBRARY = `
【角色卡设计】
- **暗影 (Shadow)**: 名字倾向于反派或怪物 (如: 瓦尔基里, 狼人, 魅魔)。
  🔴 **强制胜利条件**: "消灭3个平民或者场上所有猎人。"
- **猎人 (Hunter)**: 名字倾向于神职人员或战士 (如: 艾格尼丝, 乔治)。
  🔴 **强制胜利条件**: "消灭场上所有暗影。"
- **平民 (Civilian/Neutral)**: 名字倾向于怪人。
  🔴 **强制胜利条件**: 必须**极其特殊且有趣**，严禁使用"消灭所有敌人"。
  参考范例: 
  - "你是第一个死亡的玩家。"
  - "你收集了5张装备卡。"
  - "游戏结束时你拥有满血。"
  - "你右边的玩家获胜。"
  - "场上死亡人数超过3人。"
`;

// --- 白卡库 ---
const WHITE_CARD_LIBRARY = `
【白卡 (White Card) - 神圣与策略】
⚪ **设计思路**:
- **防御**: "圣水" (下一次受击伤害归零)。
- **功能**: "飞行石" (移动时可以自由选择去任何区域)。
- **干扰**: "闪光弹" (强制一名玩家重掷骰子)。
- **资源**: "急救包" (回复至7血)。
`;

// --- 黑卡库 ---
const BLACK_CARD_LIBRARY = `
【黑卡 (Black Card) - 杀戮与诅咒】
⚫ **设计思路**:
- **暴力**: "电锯" (攻击伤害额外+1)。
- **范围**: "加特林" (对你所在区域的所有其他玩家造成1点伤害)。
- **掠夺**: "强磁铁" (偷取指定玩家的一件装备)。
- **赌博**: "左轮手枪" (投D6，如果是6造成3点伤害，否则自己扣1血)。
`;

// --- 隐士卡库 ---
const HERMIT_CARD_LIBRARY = `
【隐士卡 (Hermit/Green Card) - 心理博弈】
🟢 **设计思路**:
- 必须是 **"我猜..." (I bet...)** 开头。
- **针对阵营**: "我猜你是暗影。如果是，受到2点伤害。"
- **针对状态**: "我猜你拥有装备。如果是，交出一件装备。"
- **针对属性**: "我猜你的HP是偶数。如果是，你回复1点生命。"
`;

// ==========================================
// 🧠 4. AI 核心逻辑 (文字生成)
// ==========================================

interface GenerateParams {
    type: CardType;
    theme: Theme;
    faction?: Faction;
    excludeNames?: string[];
    customDescription?: string;
    diceNumbers?: string;
    subtype?: string;
}

const CLASSIC_ITEM_TOKENS = [
  "吸血鬼杀手",
  "真空刃",
  "圣水",
  "怀表",
  "美杜莎之头",
  "死神镰刀",
  "阿鲁卡多之盾",
  "无罪的叹息",
  "日蚀",
  "光之灵",
  "黑暗之魂"
];

const CLASSIC_GOTHIC_PERSON_NAMES = [
  "德古拉",
  "卡米拉",
  "范海辛",
  "西蒙·贝尔蒙特",
  "特雷弗·贝尔蒙特",
  "伊丽莎白·巴托里",
  "诺斯费拉图",
  "维克多·弗兰肯斯坦",
  "梅菲斯托费勒斯",
  "阿鲁卡多"
];

function sanitizeCharacterName(name: string, theme: Theme): string {
  if (theme !== Theme.CLASSIC) return name;
  const lower = (name || "").toLowerCase();
  const isItem = CLASSIC_ITEM_TOKENS.some(t => lower.includes(t.toLowerCase()));
  if (isItem) {
    return CLASSIC_GOTHIC_PERSON_NAMES[Math.floor(Math.random() * CLASSIC_GOTHIC_PERSON_NAMES.length)];
  }
  return name;
}

const sendToAI = async (params: GenerateParams) => {
  const { type, theme, faction, excludeNames, customDescription, diceNumbers, subtype } = params;

  console.log(`>>> [1/2] 构思中... 类型:${type} 主题:${theme} 阵营:${faction || 'N/A'}`);

  if (DEMO_MODE) {
    const id = generateId();
    if (type === CardType.CHARACTER) {
      const hp = 8 + Math.floor(Math.random() * 7);
      const targetFaction = faction || Faction.CIVILIAN;
      
      // Mock Names
      const MOCK_NAMES: Record<string, string[]> = {
        [Faction.SHADOW]: ["吸血鬼大公", "狼人首领", "复仇怨灵", "暗夜魔女", "深渊巨口"],
        [Faction.HUNTER]: ["范海辛", "驱魔神父", "圣殿骑士", "猎魔人", "光之圣女"],
        [Faction.CIVILIAN]: ["不知名的村民", "疯狂科学家", "预言家", "守墓人", "贪婪的商人"]
      };
      const names = MOCK_NAMES[targetFaction] || ["未知角色"];
      const name = names[Math.floor(Math.random() * names.length)] + "_" + id.substring(0, 3);
      const finalName = sanitizeCharacterName(name, theme);
      
      // Mock Win Conditions
      let winCondition = "消灭对立阵营";
      if (targetFaction === Faction.SHADOW) {
        winCondition = "消灭3个平民或者场上所有猎人。";
      } else if (targetFaction === Faction.HUNTER) {
        winCondition = "消灭场上所有暗影。";
      } else {
        const CIV_GOALS = [
          "游戏结束时你依然存活。",
          "你是第一个死亡的玩家。",
          "你装备了至少5件装备。",
          "你左手边的玩家获胜。",
          "拥有至少3件神圣类装备。"
        ];
        winCondition = CIV_GOALS[Math.floor(Math.random() * CIV_GOALS.length)];
      }
      
      return {
        id,
        type: CardType.CHARACTER,
        theme,
        name: finalName,
        visualDescription: `Detailed ${theme} style character portrait of ${name}, dramatic lighting`,
        faction: targetFaction,
        hp,
        winCondition,
        abilityName: "固有能力",
        abilityDescription: "回合开始时，你可以选择受到1点伤害来抽取一张卡牌。"
      } as CharacterData;
    }
    if (type === CardType.AREA) {
      return {
        id,
        type: CardType.AREA,
        theme,
        name: `${theme}_区域_${id}`,
        visualDescription: `Ancient landmark object close-up, ${theme} lighting, no humans`,
        diceNumbers: diceNumbers || "7",
        effectName: "领域",
        effectDescription: "进入时掷D6，4-6触发额外效果"
      } as AreaCardData;
    }
    if (type === CardType.HERMIT) {
      return {
        id,
        type: CardType.HERMIT,
        theme,
        name: `${theme}_隐士_${id}`,
        visualDescription: `Occult relic still life, emerald glow, no text`,
        condition: "我猜你是暗影",
        effect: "如果是，受到2点伤害"
      } as HermitCardData;
    }
    return {
      id,
      type,
      theme,
      name: `${theme}_${type}_${id}`,
      visualDescription: `Artifact close-up, ${theme} mood, no humans, no text`,
      subType: subtype === 'EQUIPMENT' ? 'EQUIPMENT' : 'EVENT',
      condition: "当你受到攻击时",
      effectDescription: type === CardType.WHITE ? "下一次伤害-1" : "造成1点伤害并弃置"
    } as ItemCardData;
  }

  const currentThemeLore = THEME_LORE_LIBRARY[theme] || THEME_LORE_LIBRARY[Theme.CLASSIC];

  // --- 构建规则书 ---
  let ruleBook = `
  你是一位资深的《暗影猎人》桌游设计师。
  ${GAME_DESIGN_STANDARDS}
  
  🔴 **当前主题资源库 (Theme Lore)**:
  ${currentThemeLore}
  
  ⚠️ **最高指令 (Mandatory Constraints):**
  1. **命名**: 必须从【主题资源库】中选择一个著名的物品或人物名字，或者创造一个极具该风格的名字。不要使用通用名字（如“剑”、“盾”）。
  2. **效果契合度**: 卡牌效果必须完美契合名字。例如叫“吸血鬼杀手”，效果就应该是对暗影阵营造成额外伤害。
  3. **去文学化**: 技能描述必须量化、精确，使用游戏术语 (D6, D4)。
  4. **非人化视觉**: 白卡/黑卡/隐士卡的 \`visualDescription\` 必须描述**静物/特写/道具**，**严禁**出现人物、人脸、手持动作。
  5. **严禁文字**: \`visualDescription\` 中绝对不能要求生成文字、字母、汉字。
  6. **名称-插画一致性**: \`visualDescription\` 必须严格描绘与名字语义一致的具体物件或肖像（不直接包含名字文本）。请用英文近义词/材质/形态描述该物件或角色风格，使生成图像与名字高度匹配。
  7. **哥特命名风格**: 在复古哥特主题下，角色与物品命名应偏拉丁/中古风，避免现代感或随意命名；角色肖像需与名字气质一致。
  `;

  // --- 注入类型特定指令 ---
  if (type === CardType.CHARACTER) {
    ruleBook += `\n${CHARACTER_CARD_LIBRARY}`;
    ruleBook += `\n🔴 **类型严格约束 (Type Constraints)**:`;
    ruleBook += `\n1. **必须生成角色**: 名字必须是人名或生物名（如“吸血鬼猎人范海辛”），**严禁**生成物品名（如“圣剑”、“护符”）。`;
    ruleBook += `\n2. **视觉描述**: \`visualDescription\` 必须是人物肖像 (Character Portrait)，描述外貌、服装、表情。`;
    ruleBook += `\n3. **词库选择**: 请重点参考主题资源库中的【角色风格】部分。`;
    if (faction) ruleBook += `\n🔴 任务：设计一个【${faction}】阵营角色。`;
  } else {
    // 物品卡/事件卡通用约束
    if (type === CardType.WHITE) {
      ruleBook += `\n${WHITE_CARD_LIBRARY}`;
      if (subtype && subtype !== 'RANDOM') ruleBook += `\n🔴 任务：设计【${subtype}】类型白卡。`;
    } else if (type === CardType.BLACK) {
      ruleBook += `\n${BLACK_CARD_LIBRARY}`;
      if (subtype && subtype !== 'RANDOM') ruleBook += `\n🔴 任务：设计【${subtype}】类型黑卡。`;
    } else if (type === CardType.HERMIT) {
      ruleBook += `\n${HERMIT_CARD_LIBRARY}`;
    }
    
    ruleBook += `\n🔴 **类型严格约束 (Type Constraints)**:`;
    ruleBook += `\n1. **必须生成物品/事件**: 名字必须是物体或现象（如“魔导书”、“时空裂缝”），**严禁**生成人名或生物名。`;
    ruleBook += `\n2. **视觉描述**: \`visualDescription\` 必须是静物特写 (Still Life / Object)，描述材质、光影。**严禁**出现人物主体。`;
    ruleBook += `\n3. **词库选择**: 请重点参考主题资源库中的【物品】部分。`;
  }

  // --- 构建 System Prompt ---
  let systemPrompt = `你是一个严谨的桌游设计师。${ruleBook}
Before generating the image prompt, you MUST internally 'search' for the physical description of the object or character in history, mythology, or pop culture.
请生成 Strict JSON。

JSON 结构要求：
- name: 卡牌名称 (中文, 必须是该主题下的著名事物/人物)`;

  if (type === CardType.CHARACTER) {
    systemPrompt += `
- visualDescription: 英文绘画提示词 (Character Portrait ONLY. Describe face, clothing, pose. NO TEXT.)
- hp: 血量 (整数 8-14)
- winCondition: 胜利条件 (中文)
- abilityName: 技能名称 (中文)
- abilityDescription: 技能效果 (中文)
- faction: 阵营 (SHADOW, HUNTER, CIVILIAN)`;
  } else {
    systemPrompt += `
- visualDescription: 英文绘画提示词 (Object/Still Life ONLY. Describe material, lighting, background. NO HUMANS. NO TEXT.)`;
    if (type === CardType.AREA) {
        systemPrompt += `
- effectName: 地点效果名称
- effectDescription: 效果描述
- diceNumbers: 骰子点数`;
    } else if (type === CardType.HERMIT) {
        systemPrompt += `
- condition: 判定条件 (中文，"我猜你是...")
- effect: 效果内容 (中文)`;
    } else {
        // 白卡、黑卡
        systemPrompt += `
- subType: 类型 (EQUIPMENT 或 EVENT)
- condition: 触发条件 (Optional, string)
- effectDescription: 卡牌效果 (中文, 必须有趣且平衡)`;
    }
  }

  let userPrompt = `主题: ${theme}。`;
  if (customDescription) userPrompt += `\n用户自定义要求: ${customDescription}`;
  if (excludeNames?.length) userPrompt += `\n请避开名字: ${excludeNames.join(', ')}`;
  if (faction) userPrompt += `\n强制阵营: ${faction}`;
  if (diceNumbers) userPrompt += `\n骰子点数: ${diceNumbers}`;
  if (subtype && subtype !== 'RANDOM') userPrompt += `\n子类型: ${subtype}`;

  return retryApiCall(async () => {
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: TEXT_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        response_format: { type: "json_object" },
        temperature: 0.8, // 稍微提高创造性以获取更好的名字
        max_tokens: 1024
      })
    });

    if (!response.ok) {
        throw new Error(`Text Gen Failed: ${response.status}`);
    }

    const data = await response.json();
    let content = data.choices?.[0]?.message?.content || "{}";
    content = content.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    const parsed = JSON.parse(content);
    
    // --- 🛡️ 阵营字段清洗与修复 ---
    let finalFaction = parsed.faction;
    if (finalFaction) {
        finalFaction = finalFaction.toUpperCase();
        if (finalFaction.includes('暗') || finalFaction === 'SHADOW') finalFaction = Faction.SHADOW;
        else if (finalFaction.includes('猎') || finalFaction === 'HUNTER') finalFaction = Faction.HUNTER;
        else finalFaction = Faction.CIVILIAN;
    }

    // --- 🛡️ 强制胜利条件修正 (Force Win Conditions) ---
    if (type === CardType.CHARACTER) {
        if (finalFaction === Faction.SHADOW) {
            parsed.winCondition = "消灭3个平民或者场上所有猎人。";
        } else if (finalFaction === Faction.HUNTER) {
            parsed.winCondition = "消灭场上所有暗影。";
        }
        parsed.name = sanitizeCharacterName(parsed.name, theme);
    }

    return {
      ...parsed,
      id: generateId(),
      type: type,
      theme: theme,
      faction: finalFaction
    };
  });
};

// ==========================================
// 🎨 5. AI 绘图逻辑 (含阵营性格 + 汉字屏蔽 + 主题画风)
// ==========================================

export const generateCardImage = async (
  visualDescription: string, 
  name: string, 
  type: CardType, 
  theme: Theme, 
  faction?: Faction
): Promise<string> => {
  console.log(`>>> [2/2] 绘制插图... ${name}`);
  console.log(`>>> Visual Description (${type}):`, visualDescription);

  if (DEMO_MODE) {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const themeColors: Record<string, [string, string]> = {
      [Theme.CLASSIC]: ['#1c1917', '#6b021f'],
      [Theme.CYBERPUNK]: ['#0f172a', '#16a34a'],
      [Theme.LOVECRAFT]: ['#052e2b', '#a16207'],
      [Theme.GHIBLI]: ['#0c4a6e', '#a3e635']
    };
    const pair = themeColors[theme] || ['#111827', '#6b7280'];
    const grd = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grd.addColorStop(0, pair[0]);
    grd.addColorStop(1, pair[1]);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 0.2;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.arc(100 + i * 50, 200 + (i % 3) * 80, 60 + (i % 5) * 10, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#000000';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return canvas.toDataURL('image/png');
  }

  // 1. 基础主题画风 (Base Art Style)
  let stylePrompt = THEME_PROMPTS[theme] || THEME_PROMPTS['DEFAULT'];

  // 2. 主体描述 (Subject & Composition)
  let subjectFocus = "";
  let compositionPrompt = "";
  
  if (type === CardType.CHARACTER) {
    // === 角色卡 ===
    // Fix: Prioritize visualDescription if available, otherwise fallback to generic portrait
    if (visualDescription && visualDescription.length > 10) {
       subjectFocus = `${visualDescription}. (Character Concept: ${name})`;
    } else {
       subjectFocus = `Solo character portrait of ${name}, upper body, looking at viewer, highly detailed expressive face.`;
    }
    
    compositionPrompt = "Cinematic lighting, depth of field, detailed background, masterpiece. museum artifact, marble statue style, classical oil painting, non-gore, artistic representation.";
    if (theme === Theme.CLASSIC) {
      compositionPrompt += " Hand-drawn ink illustration feel, strong cross-hatching, textured parchment paper, subtle violet watercolor wash background, gothic frame details.";
    }
  } else {
    // === 物品卡 (白/黑/绿) ===
    // 核心修改：强制去除文字，强调静物材质
    subjectFocus = `A high quality detailed still life painting of a single object: ${visualDescription}.`;
    
    // 材质强化
    const materialBoosters = "intricate details, heavy textures, volumetric lighting, 8k resolution, unreal engine 5 render style mixed with illustration.";
    // 构图强化
    compositionPrompt = `Centered composition, close-up, dramatic lighting, ${materialBoosters}. NO HUMANS, NO HANDS. museum artifact, marble statue style, classical oil painting, non-gore, artistic representation.`;
    if (theme === Theme.CLASSIC) {
      compositionPrompt += " Placed on gothic altar or stone pedestal, candle-lit ambience, aged paper backdrop.";
    }
  }

  // 3. 氛围滤镜
  let factionFlavor = "";
  if (type === CardType.CHARACTER && faction) {
      // ... (保持角色卡的氛围逻辑不变)
      if (faction === Faction.SHADOW) factionFlavor = "Sinister, dark purple mist, gothic ruins.";
      else if (faction === Faction.HUNTER) factionFlavor = "Righteous, golden light rays, cathedral.";
      else factionFlavor = "Melancholic, sepia tones, mysterious.";
  } else {
    // 物品卡氛围优化
    if (type === CardType.WHITE) {
        factionFlavor = "Holy, pristine, soft white glowing light, divine aura, resting on white velvet or marble.";
    } else if (type === CardType.BLACK) {
        factionFlavor = "Cursed, dangerous, dark red ambient light, surrounded by shadows, resting on obsidian or rusted metal.";
    } else if (type === CardType.HERMIT) {
        factionFlavor = "Occult, emerald green glow, mystical energy, resting on an old map or wooden table.";
    }
  }

  // 4. 负面提示词 (Negative Prompts - STRICT NO TEXT)
  // 这里的重点是屏蔽一切文字相关的概念
  let negativeConstraint = "text, written text, chinese characters, hanzi, kanji, letters, words, signature, watermark, label, title, typography, logo, branding, blood, gore, graphic violence.";
  
  if (type !== CardType.CHARACTER) {
      // 物品卡严格禁止出现人
      negativeConstraint += " human, person, face, eyes, man, woman, girl, boy, body parts, hand, fingers, holding, character, portrait, anime face, 3d render, cartoon, bright colors.";
  } else {
      // 角色卡禁止出现畸形
      negativeConstraint += " distorted hands, extra fingers, missing fingers, bad eyes, crossed eyes, ugly face, lowres.";
      
      // Special Case: If the user specifically requested an object-like description for a character (e.g., "Succubus Wings"), don't force human anatomy constraints too strictly if the prompt implies non-human.
      // But generally, we still want to avoid bad anatomy if a human IS drawn.
  }

  let knowledgeExpansion = "";
  const lowerName = name.toLowerCase();
  const lowerDesc = visualDescription.toLowerCase();
  if (/美杜莎/.test(name) || /medusa/.test(lowerName)) {
    knowledgeExpansion += " severed head of a gorgon, hair made of living snakes, petrifying gaze, ancient greek myth, stone texture.";
  }
  if (/吸血鬼杀手/.test(name) || /vampire\s*killer/.test(lowerName)) {
    if (/鞭/.test(visualDescription) || /whip/.test(lowerDesc)) {
      knowledgeExpansion += " chain whip, holy light.";
    } else if (/剑/.test(visualDescription) || /sword|blade/.test(lowerDesc)) {
      knowledgeExpansion += " silver sword, gothic runes.";
    } else {
      knowledgeExpansion += " chain whip, holy light.";
    }
  }
  if (/圣水/.test(name) || /holy\s*water/.test(lowerName)) {
    knowledgeExpansion += " ornate glass flask, glowing blue liquid, cross symbol.";
  }

  const finalPrompt = `
    ${subjectFocus}
    ${compositionPrompt}
    ${knowledgeExpansion}
    ${factionFlavor}
    ${stylePrompt}
  `.trim().replace(/\s+/g, ' ');

  try {
    return await retryApiCall(async () => {
      const response = await fetch(`${BASE_URL}/images/generations`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: IMAGE_MODEL,
          prompt: finalPrompt,
          negative_prompt: negativeConstraint,
          size: "1024x1024",
          n: 1,
          response_format: "b64_json",
          num_inference_steps: 4
        })
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Image Gen Failed: ${response.status} ${errText}`);
      }

      const data = await response.json();
      const b64 = data.images?.[0]?.b64_json || data.data?.[0]?.b64_json;
      if (b64) return `data:image/png;base64,${b64}`;
      const imageUrl = data.images?.[0]?.url || data.data?.[0]?.url;
      if (!imageUrl) throw new Error("No image data");
      const imageRes = await fetch(imageUrl);
      const blob = await imageRes.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    });
  } catch (e) {
    console.error('Image generation failed', e);
    if (DEMO_MODE) {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 1024;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      const grd = ctx.createLinearGradient(0, 0, 1024, 1024);
      grd.addColorStop(0, '#1f2937');
      grd.addColorStop(1, '#334155');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, 1024, 1024);
      return canvas.toDataURL('image/png');
    }
    throw e;
  }
};

export const generateBackDesign = async (): Promise<string> => {
  if (DEMO_MODE) {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const grd = ctx.createRadialGradient(384, 512, 50, 384, 512, 500);
    grd.addColorStop(0, '#e5e7eb');
    grd.addColorStop(1, '#111827');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 4;
    for (let r = 60; r < 480; r += 40) {
      ctx.beginPath();
      ctx.arc(384, 512, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    return canvas.toDataURL('image/png');
  }
  try {
    return await retryApiCall(async () => {
      const response = await fetch(`${BASE_URL}/images/generations`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: IMAGE_MODEL,
          prompt: "Vintage engraving style pattern, intricate occult geometry, magic circle, white marble texture, bright silver details, light gray stone, high brightness, high contrast, monochrome, no text, white background",
          negative_prompt: "text, letters, words, logo, watermark",
          size: "1024x1024",
          n: 1,
          response_format: "b64_json",
          num_inference_steps: 4
        })
      });
      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Image Gen Failed: ${response.status} ${errText}`);
      }
      const data = await response.json();
      const b64 = data.images?.[0]?.b64_json || data.data?.[0]?.b64_json;
      if (b64) return `data:image/png;base64,${b64}`;
      const imageUrl = data.images?.[0]?.url || data.data?.[0]?.url;
      if (!imageUrl) return "";
      const imageRes = await fetch(imageUrl);
      const blob = await imageRes.blob();
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });
    });
  } catch (e) {
    console.error('Back design generation failed', e);
    if (DEMO_MODE) {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 1024;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, 1024, 1024);
      return canvas.toDataURL('image/png');
    }
    return "";
  }
};

// ==========================================
// 🔌 6. 导出函数 (Adapters for App.tsx)
// ==========================================

export const generateCharacterProfile = async (theme: Theme, targetFaction?: Faction, excludeNames: string[] = [], customDescription?: string): Promise<CharacterData> => {
    return sendToAI({ type: CardType.CHARACTER, theme, faction: targetFaction, excludeNames, customDescription }) as Promise<CharacterData>;
};

export const generateAreaProfile = async (theme: Theme, diceNumbers?: string, customDescription?: string): Promise<AreaCardData> => {
    return sendToAI({ type: CardType.AREA, theme, diceNumbers, customDescription }) as Promise<AreaCardData>;
};

export const generateItemProfile = async (theme: Theme, type: CardType.WHITE | CardType.BLACK, subtype?: string, customDescription?: string): Promise<ItemCardData> => {
    return sendToAI({ type, theme, subtype, customDescription }) as Promise<ItemCardData>;
};

export const generateHermitProfile = async (theme: Theme, subtype?: string, customDescription?: string): Promise<HermitCardData> => {
    return sendToAI({ type: CardType.HERMIT, theme, subtype, customDescription }) as Promise<HermitCardData>;
};

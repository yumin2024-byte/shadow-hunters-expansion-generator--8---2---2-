import React, { useState, useRef, useEffect } from 'react';
import { Faction, GameCard, CardType, Theme } from './types';
import { generateCharacterProfile, generateAreaProfile, generateItemProfile, generateHermitProfile, generateCardImage, generateBackDesign } from './services/geminiService';
import Card from './components/Card';
import { LoadingSpinner } from './components/LoadingSpinner';
import { THEME_CONFIG } from './constants';
import { Copy, Printer, Download, Trash2, Layers, CheckSquare, XSquare, Sparkles, Loader2, Repeat, Palette, Check, Upload, Filter, PenTool } from 'lucide-react';

// Subtype Configurations
const SUBTYPE_OPTIONS: Record<string, { value: string; label: string }[]> = {
  [CardType.WHITE]: [
    { value: 'RANDOM', label: '🎲 随机 (Random)' },
    { value: 'STRATEGY', label: '🧠 策略 (Strategy)' },
    { value: 'GAMBLING', label: '🎲 赌博 (Gambling)' },
    { value: 'CURSE', label: '☠️ 诅咒 (Curse)' },
  ],
  [CardType.BLACK]: [
    { value: 'RANDOM', label: '🎲 随机 (Random)' },
    { value: 'EQUIPMENT', label: '⚔️ 装备 (Equipment)' },
    { value: 'DISASTER', label: '💥 灾难 (Disaster)' },
    { value: 'TACTICAL', label: '🎒 战术 (Tactical)' },
  ],
  [CardType.HERMIT]: [
    { value: 'RANDOM', label: '🎲 随机 (Random)' },
    { value: 'IDENTITY', label: '👁️ 身份判定 (Identity Check)' },
    { value: 'EVENT', label: '⚡ 通用事件 (General Event)' },
  ]
};

const App: React.FC = () => {
  const [cards, setCards] = useState<GameCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState<string>('');
  
  // Settings
  const [selectedFaction, setSelectedFaction] = useState<Faction | 'RANDOM'>('RANDOM');
  const [generationMode, setGenerationMode] = useState<CardType>(CardType.CHARACTER);
  const [selectedSubtype, setSelectedSubtype] = useState<string>('RANDOM');
  const [selectedTheme, setSelectedTheme] = useState<Theme>(Theme.CLASSIC);
  const [generateCount, setGenerateCount] = useState<number>(1);
  const [error, setError] = useState<string | null>(null);

  // Custom Description State
  const [useCustomDescription, setUseCustomDescription] = useState(false);
  const [customDescription, setCustomDescription] = useState('');

  // Selection & Batch Mode
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedCardIds, setSelectedCardIds] = useState<Set<string>>(new Set());
  const [batchDownloading, setBatchDownloading] = useState(false);

  // Global Flip State for Print
  const [globalFlipBack, setGlobalFlipBack] = useState(false);

  // --- Card Back Workshop State ---
  const [showBackWorkshop, setShowBackWorkshop] = useState(false);
  const [masterBackImage, setMasterBackImage] = useState<string | null>(null);
  const [backCandidates, setBackCandidates] = useState<string[]>([]);
  const [backGenerating, setBackGenerating] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reset subtype and custom desc when main type changes
  useEffect(() => {
    setSelectedSubtype('RANDOM');
    setCustomDescription('');
  }, [generationMode]);

  useEffect(() => {
    // Load saved cards from localStorage
    try {
      const savedCards = localStorage.getItem('shadow-hunters-cards');
      if (savedCards) {
        setCards(JSON.parse(savedCards));
      }
    } catch (error) {
      console.error('Failed to load saved cards:', error);
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get('audit') === 'classic') {
      handleGenerateClassicAudit();
    }
  }, []);

  // Helper: Generic Single Generation
  const generateSingleCard = async (
      index: number, 
      total: number, 
      excludeNames: Set<string>, 
      overrideType?: CardType,
      overrideFaction?: Faction,
      overrideAreaDice?: string,
      overrideSubtype?: string
  ): Promise<GameCard | null> => {
    setLoadingStep(`正在构思卡牌 ${index}/${total}: 机制...`);
    
    const type = overrideType || generationMode;
    const subtype = overrideSubtype || selectedSubtype;
    
    // Only pass custom description if the toggle is enabled AND we are not in an override loop (like full set generation)
    // Note: handleGenerateFullSet calls this with overrides. We assume full set generation ignores custom prompt for now, 
    // unless we want 64 cards based on one description (unlikely).
    // Logic: If overrides are present, we are likely in automated mode, so ignore custom description.
    const isAutomated = !!overrideType;
    const descriptionToUse = (useCustomDescription && !isAutomated) ? customDescription : undefined;

    let profile: any;
    
    // Convert Set to Array for API
    const excludeList = Array.from(excludeNames);

    // 1. Generate Text Profile
    try {
        switch (type) {
          case CardType.CHARACTER:
              const targetFaction = overrideFaction || (selectedFaction === 'RANDOM' ? undefined : selectedFaction);
              profile = await generateCharacterProfile(selectedTheme, targetFaction, excludeList, descriptionToUse);
              break;
          case CardType.AREA:
              profile = await generateAreaProfile(selectedTheme, overrideAreaDice, descriptionToUse);
              break;
          case CardType.WHITE:
              profile = await generateItemProfile(selectedTheme, CardType.WHITE, subtype, descriptionToUse);
              break;
          case CardType.BLACK:
              profile = await generateItemProfile(selectedTheme, CardType.BLACK, subtype, descriptionToUse);
              break;
          case CardType.HERMIT:
              profile = await generateHermitProfile(selectedTheme, subtype, descriptionToUse);
              break;
        }
    } catch (err) {
        console.error("Profile generation error", err);
        throw err; // Re-throw to be caught by retry logic in loop
    }
    
    if (!profile) return null;

    // Add card with placeholder image first so UI updates immediately
    const tempId = profile.id;
    const newCard = { ...profile, imageUrl: '' };
    setCards(prev => [newCard, ...prev]);

    // 2. Generate Image
    setLoadingStep(`正在绘制卡牌 ${index}/${total}: 插画...`);
    try {
        const imageUrl = await generateCardImage(profile.visualDescription, profile.name, profile.type, selectedTheme, profile.faction);
        setCards(prev => prev.map(card => card.id === tempId ? { ...card, imageUrl } : card));
        return { ...profile, imageUrl };
    } catch (imgErr) {
        console.error("Image generation failed", imgErr);
        // Don't fail the whole process just for image, but log it
        return { ...profile, imageUrl: '' };
    }
  };

  const handleRegenerateImage = async (cardId: string, newDescription: string) => {
    const card = cards.find(c => c.id === cardId);
    if (!card) return;

    // Optimistically update visual description
    setCards(prev => prev.map(c => c.id === cardId ? { ...c, visualDescription: newDescription } : c));

    try {
       const imageUrl = await generateCardImage(
         newDescription,
         card.name,
         card.type,
         selectedTheme,
         card.type === CardType.CHARACTER ? card.faction : undefined
       );
       
       setCards(prev => prev.map(c => c.id === cardId ? { ...c, imageUrl } : c));
       return true;
    } catch (e) {
      console.error("Regeneration failed", e);
      // Revert visual description on failure
      setCards(prev => prev.map(c => c.id === cardId ? { ...c, visualDescription: card.visualDescription } : c));
      return false;
    }
  };

  const handleGenerate = async () => {
    if (useCustomDescription && !customDescription.trim()) {
        setError("请输入自定义描述，或关闭自定义模式。");
        return;
    }

    setLoading(true);
    setError(null);
    const batchUsedNames = new Set<string>(); 
    
    try {
        for (let i = 1; i <= generateCount; i++) {
            // Use current UI state for subtype
            const card = await generateSingleCard(i, generateCount, batchUsedNames);
            if (card && card.name) {
                batchUsedNames.add(card.name);
            }
        }
    } catch (err: any) {
      console.error(err);
      setError("生成失败。 " + (err.message || ""));
    } finally {
      setLoading(false);
      setLoadingStep('');
    }
  };

  const handleGenerateFullSet = async () => {
    console.log("Starting Full Set Generation...");
    if (!window.confirm("生成完整套牌将创建64张卡牌，耗时较长（约3-5分钟）。是否继续？")) return;
    
    setLoading(true);
    setError(null);
    setCards([]); // Clear existing
    setIsSelectionMode(false);
    
    // Disable custom description for batch generation to avoid 64 identical cards
    if (useCustomDescription) {
        setUseCustomDescription(false);
    }
    
    const usedNames = new Set<string>();
    const totalCards = 64;
    let currentCount = 1;

    const generateWithRetry = async (type: CardType, faction?: Faction, dice?: string, subtype: string = 'RANDOM') => {
        let attempts = 0;
        const MAX_RETRIES = 5;
        let success = false;

        while (attempts < MAX_RETRIES && !success) {
            try {
                const card = await generateSingleCard(currentCount, totalCards, usedNames, type, faction, dice, subtype);
                
                if (card && card.name) {
                    const isCharacter = type === CardType.CHARACTER;
                    const nameKey = card.name.trim();

                    if (isCharacter && usedNames.has(nameKey)) {
                        setCards(prev => prev.filter(c => c.id !== card.id));
                        attempts++;
                        continue;
                    } 
                    usedNames.add(nameKey);
                    success = true;
                    return card;
                } else {
                    attempts++;
                }
            } catch (e) {
                console.warn(`Attempt ${attempts + 1} failed, retrying...`, e);
                // Add delay before retrying at App level
                await new Promise(resolve => setTimeout(resolve, 3000));
                attempts++;
            }
        }
        return null;
    };

    try {
        // Characters
        for (let i = 0; i < 3; i++) { setLoadingStep(`锻造暗影... (${currentCount}/${totalCards})`); await generateWithRetry(CardType.CHARACTER, Faction.SHADOW); currentCount++; }
        for (let i = 0; i < 3; i++) { setLoadingStep(`锻造猎人... (${currentCount}/${totalCards})`); await generateWithRetry(CardType.CHARACTER, Faction.HUNTER); currentCount++; }
        for (let i = 0; i < 4; i++) { setLoadingStep(`锻造平民... (${currentCount}/${totalCards})`); await generateWithRetry(CardType.CHARACTER, Faction.CIVILIAN); currentCount++; }
        // Map Cards
        const diceConfig = ["2 & 3", "4 & 5", "6", "8", "9", "10"];
        for (const dice of diceConfig) { setLoadingStep(`绘制地图... (${currentCount}/${totalCards})`); await generateWithRetry(CardType.AREA, undefined, dice); currentCount++; }
        // Items & Hermit (Using RANDOM subtype to ensure balance)
        for (let i = 0; i < 16; i++) { setLoadingStep(`制作白卡... (${currentCount}/${totalCards})`); await generateWithRetry(CardType.WHITE); currentCount++; }
        for (let i = 0; i < 16; i++) { setLoadingStep(`制作黑卡... (${currentCount}/${totalCards})`); await generateWithRetry(CardType.BLACK); currentCount++; }
        for (let i = 0; i < 16; i++) { setLoadingStep(`编写隐士卡... (${currentCount}/${totalCards})`); await generateWithRetry(CardType.HERMIT); currentCount++; }

    } catch (err: any) {
        setError("完整套牌生成中断。 " + (err.message || ""));
    } finally {
        setLoading(false);
        setLoadingStep('');
    }
  };

  const handleGenerateClassicAudit = async () => {
    setSelectedTheme(Theme.CLASSIC);
    setLoading(true);
    setError(null);
    setCards([]);
    setIsSelectionMode(false);
    const usedNames = new Set<string>();
    const collected: GameCard[] = [];
    try {
      const c1 = await generateSingleCard(1, 5, usedNames, CardType.CHARACTER, Faction.SHADOW);
      if (c1) collected.push(c1);
      const a1 = await generateSingleCard(2, 5, usedNames, CardType.AREA, undefined, "6");
      if (a1) collected.push(a1);
      const w1 = await generateSingleCard(3, 5, usedNames, CardType.WHITE, undefined, undefined, 'RANDOM');
      if (w1) collected.push(w1);
      const b1 = await generateSingleCard(4, 5, usedNames, CardType.BLACK, undefined, undefined, 'RANDOM');
      if (b1) collected.push(b1);
      const h1 = await generateSingleCard(5, 5, usedNames, CardType.HERMIT, undefined, undefined, 'RANDOM');
      if (h1) collected.push(h1);
    } catch (e: any) {
      setError("哥特主题示例生成失败。 " + (e.message || ""));
    } finally {
      setLoading(false);
      setLoadingStep('');
    }

    auditAndNormalizeClassicCards();
    const base = cards.length ? cards : collected;
    const ids = new Set(base.map(c => c.id));
    setSelectedCardIds(ids);
    setIsSelectionMode(true);
    await handleBatchDownload();
  };

  const handleGenerateAllThemesSamples = async () => {
    setLoading(true);
    setError(null);
    const themes = Object.values(Theme);
    const types: CardType[] = [CardType.CHARACTER, CardType.WHITE, CardType.BLACK, CardType.HERMIT, CardType.AREA];
    const usedNames = new Set<string>();
    try {
      for (const theme of themes) {
        for (const type of types) {
          await generateSingleCard(1, 1, usedNames, type);
        }
      }
      setIsSelectionMode(true);
      setSelectedCardIds(new Set(cards.map(c => c.id)));
    } catch (e: any) {
      setError("示例生成失败。 " + (e.message || ""));
    } finally {
      setLoading(false);
      setLoadingStep('');
    }
  };

  // Generate 3 candidates for texture selection
  const handleGenerateBackCandidates = async () => {
      setBackGenerating(true);
      setBackCandidates([]);
      try {
          const promises = [generateBackDesign(), generateBackDesign(), generateBackDesign()];
          const results = await Promise.all(promises);
          setBackCandidates(results);
      } catch (e) {
          alert("牌背生成失败，请重试");
      } finally {
          setBackGenerating(false);
      }
  };

  const auditAndNormalizeClassicCards = () => {
    const issues: string[] = [];
    setCards(prev => prev.map(c => {
      if (c.theme !== Theme.CLASSIC) return c;
      if (c.type === CardType.CHARACTER) {
        const ch: any = { ...c };
        if (ch.hp < 8 || ch.hp > 14) {
          issues.push(`角色 ${ch.name} 的 HP=${ch.hp} 不在 8-14，已校正`);
          ch.hp = Math.max(8, Math.min(14, ch.hp || 10));
        }
        const desc: string = ch.abilityDescription || '';
        if (!/(D6|D4)/i.test(desc)) {
          issues.push(`角色 ${ch.name} 的技能未量化，已补充骰子说明`);
          ch.abilityDescription = `${desc ? desc + '。' : ''}掷D6与D4的差值作为伤害修正`;
        }
        return ch;
      }
      if (c.type === CardType.WHITE || c.type === CardType.BLACK) {
        const it: any = { ...c };
        if (!it.subType) {
          issues.push(`${c.type} ${c.name} 缺少子类型，已设为 EVENT`);
          it.subType = 'EVENT';
        }
        if (!it.condition) {
          issues.push(`${c.type} ${c.name} 缺少触发条件，已补充`);
          it.condition = '当你受到攻击时';
        }
        return it;
      }
      if (c.type === CardType.HERMIT) {
        const h: any = { ...c };
        if (!/^我猜/.test(h.condition || '')) {
          issues.push(`隐士 ${h.name} 的判定未以“我猜”开头，已修正`);
          h.condition = '我猜你是暗影';
        }
        if (!/\d/.test(h.effect || '')) {
          issues.push(`隐士 ${h.name} 的效果未量化，已修正`);
          h.effect = '如果是，受到2点伤害';
        }
        return h;
      }
      return c;
    }));
    if (issues.length) {
      setError(`哥特主题审查发现并修复 ${issues.length} 处问题:\n- ` + issues.join('\n- '));
    }
  };

  // Handle local file upload for Card Back
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        // Directly set as master, or add to candidates
        setMasterBackImage(result);
        setBackCandidates(prev => [result, ...prev]);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUpdateCard = (updatedCard: GameCard) => {
    try {
      // Update state
      setCards(prevCards => prevCards.map(c => c.id === updatedCard.id ? updatedCard : c));
      
      // Save to localStorage
      const savedCards = JSON.parse(localStorage.getItem('shadow-hunters-cards') || '[]');
      const updatedCards = savedCards.map((c: GameCard) =>
        c.id === updatedCard.id ? updatedCard : c
      );
      localStorage.setItem('shadow-hunters-cards', JSON.stringify(updatedCards));
      
      // Show feedback
      console.log(`Card ${updatedCard.name} updated successfully`);
    } catch (error) {
      console.error('Failed to update card:', error);
    }
  };

  const handlePrint = () => window.print();

  const clearCards = () => {
    setCards([]);
    setSelectedCardIds(new Set());
    setIsSelectionMode(false);
  };

  const toggleSelectCard = (id: string) => {
    const newSet = new Set(selectedCardIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedCardIds(newSet);
  };

  const toggleSelectionMode = () => {
    setIsSelectionMode(!isSelectionMode);
    setSelectedCardIds(new Set());
  };

  const bulkSetItemSubtype = (newSubtype: 'EQUIPMENT' | 'EVENT') => {
    if (selectedCardIds.size === 0) return;
    setCards(prev => prev.map(card => {
      if ((card.type === CardType.WHITE || card.type === CardType.BLACK) && selectedCardIds.has(card.id)) {
        const updated: any = { ...card, subType: newSubtype };
        if (!updated.subTypeLabelCn && !updated.subTypeLabel) {
          updated.subTypeLabelCn = newSubtype === 'EQUIPMENT' ? '装备' : '事件';
          updated.subTypeLabelEn = newSubtype === 'EQUIPMENT' ? 'Equipment' : 'Event';
        }
        return updated;
      }
      return card;
    }));
  };

  const handleCopyText = () => {
    const textOutput = cards.map(c => `[${c.type}] ${c.name}`).join('\n');
    navigator.clipboard.writeText(textOutput)
      .then(() => alert("列表已复制到剪贴板！"))
      .catch(() => alert("复制失败"));
  };

  const handleBatchDownload = async () => {
    let targets = cards.filter(card => selectedCardIds.has(card.id));
    console.log('Current Cards:', cards);
    console.log('Targets (selected):', targets);
    if (targets.length === 0 && cards.length > 0) {
      console.log('用户未选择，自动切换为下载全部...');
      targets = cards;
    }
    if (targets.length === 0) { alert("当前确实没有任何卡牌数据！请先生成卡牌。"); return; }
    setBatchDownloading(true);
    const zip = new window.JSZip();
    const folder = zip.folder("ShadowHunters_Cards");
    try {
      const ids = targets.map(t => t.id);
      console.log('Final Targets:', ids);
      for (const id of ids) {
        const element = document.getElementById(`card-${id}`);
        if (element) {
          const cardData = cards.find(c => c.id === id);
          const suffix = globalFlipBack ? '_back' : '';
          const fileName = cardData ? `${cardData.type}_${cardData.name}${suffix}.png` : `card_${id}.png`;
          const canvas = await window.html2canvas(element, {
             scale: 3, useCORS: true, backgroundColor: null,
             ignoreElements: (el: Element) => el.classList.contains('no-capture')
          });
          const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
          if (blob) folder.file(fileName, blob);
        }
      }
      const content = await zip.generateAsync({ type: "blob" });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(content);
      link.download = "ShadowHunters_Cards.zip";
      link.click();
      setIsSelectionMode(false);
      setSelectedCardIds(new Set());
    } catch (e) {
      alert("批量下载失败");
    } finally {
      setBatchDownloading(false);
    }
  };

  // Safe access for subtype options
  const currentSubtypeOptions = SUBTYPE_OPTIONS[generationMode];

  return (
    <div className="min-h-screen flex flex-col font-sans bg-stone-950 text-stone-200">
      <header className="bg-stone-950 border-b border-stone-800 p-4 md:p-6 no-print z-50 sticky top-0 shadow-2xl">
        <div className="max-w-7xl mx-auto flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="flex flex-col md:flex-row md:items-center gap-6">
             <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-600 rounded-lg flex items-center justify-center shadow-lg">
                   <span className="font-gothic text-2xl text-black font-bold">S</span>
                </div>
                <div>
                    <h1 className="text-xl md:text-2xl font-gothic text-stone-100 tracking-wider">SHADOW HUNTERS</h1>
                    <p className="text-stone-500 text-xs tracking-[0.2em] uppercase">Abyss Forge</p>
                </div>
             </div>
             <div className="flex gap-3">
                 <div className="flex flex-col gap-1">
                    <label className="text-[10px] uppercase font-bold text-stone-500">主题 (Theme)</label>
                    <select value={selectedTheme} onChange={(e) => setSelectedTheme(e.target.value as Theme)} className="bg-stone-800 text-stone-200 text-xs rounded px-2 py-1.5 border border-stone-700 outline-none">
                       {Object.values(Theme).map(t => <option key={t} value={t}>{THEME_CONFIG[t].label}</option>)}
                    </select>
                 </div>
                 <div className="flex flex-col gap-1">
                    <label className="text-[10px] uppercase font-bold text-stone-500">数量 (Count)</label>
                    <select value={generateCount} onChange={(e) => setGenerateCount(Number(e.target.value))} className="bg-stone-800 text-stone-200 text-xs rounded px-2 py-1.5 border border-stone-700 outline-none w-16 text-center">
                       {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                 </div>
             </div>
          </div>
          
          <div className="flex flex-col gap-4">
             <div className="flex bg-stone-900 p-1 rounded-lg border border-stone-800 overflow-x-auto">
                {[
                    { id: CardType.CHARACTER, label: '角色', color: 'bg-amber-700' },
                    { id: CardType.WHITE, label: '白卡', color: 'bg-stone-200 text-stone-900' },
                    { id: CardType.BLACK, label: '黑卡', color: 'bg-stone-700' },
                    { id: CardType.HERMIT, label: '隐士', color: 'bg-emerald-800' },
                    { id: CardType.AREA, label: '地图', color: 'bg-cyan-900' },
                ].map(type => (
                    <button key={type.id} onClick={() => setGenerationMode(type.id)} className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all whitespace-nowrap ${generationMode === type.id ? `${type.color} shadow-lg scale-105` : 'text-stone-500 hover:text-stone-300'}`}>
                      {type.label}
                    </button>
                ))}
             </div>

             {/* === CONTROLS ROW === */}
             <div className="flex flex-col gap-3">
                {/* Custom Description Toggle */}
                <div className="flex items-center gap-2">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        className="sr-only peer" 
                        checked={useCustomDescription}
                        onChange={(e) => setUseCustomDescription(e.target.checked)}
                      />
                      <div className="w-9 h-5 bg-stone-700 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-amber-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-600"></div>
                      <span className="ml-2 text-xs font-bold text-stone-400 select-none">使用自定义描述 (Use Custom Description)</span>
                    </label>
                </div>

                <div className="flex flex-wrap items-start gap-3">
                    
                    {/* OPTION A: Custom Description Input */}
                    {useCustomDescription && (
                        <div className="flex-1 w-full min-w-[300px]">
                            <textarea
                                value={customDescription}
                                onChange={(e) => setCustomDescription(e.target.value)}
                                placeholder="请输入卡牌描述... 例如：一张名叫'圣杯'的白卡，可以让所有玩家回满血。"
                                className="w-full bg-stone-800 text-stone-200 text-sm rounded-lg p-3 border border-stone-600 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none resize-none h-20 shadow-inner"
                            />
                        </div>
                    )}

                    {/* Faction Selector: Always visible for Character, even with Custom Description */}
                    {generationMode === CardType.CHARACTER && (
                      <div className="flex bg-stone-900 rounded-lg p-1 border border-stone-800 h-9 items-center">
                          {['RANDOM', Faction.SHADOW, Faction.HUNTER, Faction.CIVILIAN].map((f) => (
                              <button key={f} onClick={() => setSelectedFaction(f as any)} className={`px-3 py-1 text-xs font-bold rounded transition-all ${selectedFaction === f ? 'bg-stone-700 text-white shadow' : 'text-stone-600 hover:text-stone-400'}`}>
                                  {f === 'RANDOM' ? '?' : f.charAt(0)}
                              </button>
                          ))}
                      </div>
                    )}

                    {/* OPTION B: Standard Controls (Hidden if Custom Desc is ON) */}
                    {!useCustomDescription && (
                        <>
                            {/* Subtype Selector for White/Black/Hermit */}
                            {currentSubtypeOptions && (
                            <div className="flex flex-col gap-1">
                                <div className="relative">
                                    <Filter className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-stone-500 pointer-events-none" />
                                    <select 
                                        value={selectedSubtype} 
                                        onChange={(e) => setSelectedSubtype(e.target.value)} 
                                        className="bg-stone-800 text-stone-200 text-xs rounded pl-7 pr-2 py-1.5 border border-stone-700 outline-none appearance-none hover:bg-stone-700 transition-colors cursor-pointer h-9"
                                    >
                                        {currentSubtypeOptions.map(opt => (
                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            )}
                        </>
                    )}

                    {!useCustomDescription && <div className="w-px h-6 bg-stone-800 mx-1 self-center"></div>}
                    
                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 self-center">
                        <button onClick={handleGenerate} disabled={loading || isSelectionMode} className="bg-stone-100 hover:bg-white text-black px-6 py-2 rounded-lg font-bold shadow-[0_0_15px_rgba(255,255,255,0.1)] disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95 flex items-center gap-2 h-10">
                            {loading ? <span className="animate-pulse">铸造中...</span> : <><Sparkles className="w-4 h-4" /> <span>生成</span></>}
                        </button>
                        
                        <button onClick={handleGenerateFullSet} disabled={loading || isSelectionMode} className="bg-yellow-600 hover:bg-yellow-500 text-white px-4 py-2 rounded-lg font-bold shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95 flex items-center gap-2 border border-yellow-400/50 h-10">
                        <Layers className="w-4 h-4" />
                        <span className="hidden md:inline">完整套牌</span>
                        <span className="md:hidden">全套</span>
                        </button>

                        <button onClick={handleGenerateAllThemesSamples} disabled={loading} className="bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg font-bold shadow-lg transition-all active:scale-95 flex items-center gap-2 h-10">
                        <Sparkles className="w-4 h-4" />
                        <span>多主题示例</span>
                        </button>

                        <button onClick={handleGenerateClassicAudit} disabled={loading} className="bg-amber-800 hover:bg-amber-700 text-white px-4 py-2 rounded-lg font-bold shadow-lg transition-all active:scale-95 flex items-center gap-2 h-10">
                        <Sparkles className="w-4 h-4" />
                        <span>哥特主题检测</span>
                        </button>

                        <button onClick={() => setShowBackWorkshop(true)} className="bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white px-3 py-2 rounded-lg font-bold border border-stone-700 flex items-center gap-2 h-10" title="牌背工坊">
                            <Palette className="w-4 h-4" />
                        </button>
                    </div>
                </div>
             </div>
          </div>
        </div>
      </header>

      {/* --- WORKSHOP MODAL --- */}
      {showBackWorkshop && (
        <div className="fixed inset-0 z-[60] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in zoom-in-95 duration-200">
           <div className="bg-stone-900 border border-stone-700 rounded-xl shadow-2xl max-w-2xl w-full p-6 relative">
              <button onClick={() => setShowBackWorkshop(false)} className="absolute top-4 right-4 text-stone-500 hover:text-white"><XSquare /></button>
              
              <h2 className="text-2xl font-gothic text-stone-200 mb-2 flex items-center gap-2">
                  <Palette className="text-amber-500" /> 牌背工坊 (Card Back Workshop)
              </h2>
              <p className="text-stone-400 text-sm mb-6">生成 3 张灰度纹理设计，或上传本地图片作为通用牌背。灰度图将根据卡牌类型自动染色。</p>

              {/* Master Preview / Selection Grid */}
              <div className="grid grid-cols-3 gap-4 mb-6">
                  {backCandidates.length > 0 ? (
                      backCandidates.map((img, idx) => (
                          <div 
                            key={idx} 
                            onClick={() => setMasterBackImage(img)}
                            className={`
                                relative aspect-[3/4] rounded-lg border-2 cursor-pointer overflow-hidden transition-all hover:scale-[1.02]
                                ${masterBackImage === img ? 'border-amber-500 ring-2 ring-amber-500/50' : 'border-stone-700 hover:border-stone-500'}
                            `}
                          >
                              <img src={img} className="w-full h-full object-cover" alt={`Candidate ${idx}`} />
                              {masterBackImage === img && (
                                  <div className="absolute top-2 right-2 bg-amber-500 rounded-full p-1 text-black shadow-lg">
                                      <Check size={12} strokeWidth={4} />
                                  </div>
                              )}
                          </div>
                      ))
                  ) : (
                    // Placeholders if empty
                    [1,2,3].map(i => (
                        <div key={i} className="aspect-[3/4] bg-stone-800/50 rounded-lg border border-stone-700 border-dashed flex items-center justify-center">
                             <span className="text-stone-600 text-xs">Slot {i}</span>
                        </div>
                    ))
                  )}
              </div>
              
              {/* Actions */}
              <div className="flex flex-col items-center gap-4">
                  {backGenerating && (
                      <div className="flex items-center gap-2 text-amber-500 animate-pulse">
                          <Loader2 className="animate-spin" />
                          <span>正在设计纹理... (约5-10秒)</span>
                      </div>
                  )}

                  <div className="flex gap-4">
                      <button 
                        onClick={handleGenerateBackCandidates}
                        disabled={backGenerating}
                        className="bg-amber-700 hover:bg-amber-600 text-white px-6 py-2 rounded-lg font-bold flex items-center gap-2 shadow-lg disabled:opacity-50"
                      >
                         <Sparkles size={16} /> 生成新设计
                      </button>

                      {/* Upload Button */}
                      <input 
                        type="file" 
                        ref={fileInputRef} 
                        className="hidden" 
                        accept="image/*" 
                        onChange={handleFileUpload} 
                      />
                      <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="bg-stone-700 hover:bg-stone-600 text-white px-6 py-2 rounded-lg font-bold flex items-center gap-2 shadow-lg"
                      >
                         <Upload size={16} /> 上传本地图片
                      </button>
                  </div>
                  
                  <button 
                    onClick={() => setShowBackWorkshop(false)} 
                    className="mt-2 text-stone-500 hover:text-white text-sm underline underline-offset-4"
                  >
                    确定并关闭
                  </button>
              </div>
           </div>
        </div>
      )}

      <main className="flex-1 bg-stone-900 p-8 relative overflow-y-auto">
        {error && <div className="max-w-2xl mx-auto mb-8 bg-red-900/30 border border-red-800 text-red-200 p-4 rounded-lg flex items-center gap-3 no-print"><span className="text-xl">⚠</span><p>{error}</p></div>}
        
        {batchDownloading && (
            <div className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center backdrop-blur-sm no-print">
                <div className="bg-stone-900 p-8 rounded-xl border border-stone-700 shadow-2xl flex flex-col items-center">
                    <LoadingSpinner />
                    <p className="mt-4 text-amber-500 font-bold animate-pulse">打包中...</p>
                </div>
            </div>
        )}

        {loading && (
            <div className="fixed bottom-8 right-8 z-50 bg-stone-900/95 backdrop-blur-md border border-stone-700 rounded-lg p-4 shadow-2xl flex items-center gap-4 transition-all duration-300">
                <Loader2 className="w-6 h-6 text-amber-500 animate-spin" />
                <div className="flex flex-col">
                    <span className="text-sm font-bold text-stone-200">正在锻造...</span>
                    <span className="text-[10px] text-stone-500 uppercase tracking-wider">{loadingStep || "AI Processing"}</span>
                </div>
            </div>
        )}

        {isSelectionMode && (
          <div className="sticky top-4 z-40 mb-6 bg-amber-900/90 border-b border-amber-600 p-4 rounded-lg flex items-center justify-between shadow-2xl animate-fade-in no-print backdrop-blur">
             <div className="flex items-center gap-4"><span className="text-white font-bold text-lg">已选择 {selectedCardIds.size}</span></div>
             <div className="flex gap-3 items-center">
                <div className="flex gap-2">
                   <button 
                     onClick={() => bulkSetItemSubtype('EQUIPMENT')} 
                     disabled={selectedCardIds.size === 0}
                     className="px-3 py-1.5 rounded text-xs font-bold bg-stone-200 text-black hover:bg-white border border-stone-600 disabled:opacity-50 flex items-center gap-1"
                   >设为装备</button>
                   <button 
                     onClick={() => bulkSetItemSubtype('EVENT')} 
                     disabled={selectedCardIds.size === 0}
                     className="px-3 py-1.5 rounded text-xs font-bold bg-stone-700 text-white hover:bg-stone-600 border border-stone-500 disabled:opacity-50 flex items-center gap-1"
                   >设为事件</button>
                </div>
                <button onClick={toggleSelectionMode} className="px-4 py-2 text-stone-300 hover:text-white flex items-center gap-1"><XSquare className="w-4 h-4" /> 取消</button>
                <button onClick={handleBatchDownload} disabled={cards.length === 0} className="bg白 text-amber-900 px-5 py-2 rounded font-bold shadow hover:bg-amber-50 disabled:opacity-50 flex items-center gap-2"><Download className="w-4 h-4" /> 下载</button>
             </div>
          </div>
        )}

        {!loading && cards.length === 0 && (
            <div className="h-[50vh] flex flex-col items-center justify-center text-stone-600 no-print">
                <Layers className="w-16 h-16 opacity-30 mb-6" />
                <h3 className="text-2xl font-gothic mb-2 text-stone-400">Abyss Forge</h3>
                <p className="max-w-md text-center text-stone-500">选择一种卡牌类型并点击生成，或使用“完整套牌”生成整个游戏。</p>
            </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-12 justify-items-center w-full max-w-[95%] xl:max-w-[1600px] mx-auto print-layout pb-32">
            {cards.map((card) => (
                <div key={card.id} className="flex justify-center transition-all hover:scale-[1.02] duration-300">
                    <Card 
                        data={card} 
                        isSelectionMode={isSelectionMode} 
                        isSelected={selectedCardIds.has(card.id)} 
                        onToggleSelect={toggleSelectCard}
                        forceShowBack={globalFlipBack} // Pass Global state
                        masterBackImage={masterBackImage} // Pass Master Image
                        onUpdate={handleUpdateCard} // Pass Update Handler
                        onRegenerateImage={handleRegenerateImage}
                    />
                </div>
            ))}
        </div>
      </main>

      {cards.length > 0 && !isSelectionMode && (
          <div className="fixed bottom-0 left-0 right-0 p-4 bg-stone-950/90 border-t border-stone-800 backdrop-blur-md no-print z-40">
              <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
                  <div className="text-stone-400 text-sm">{cards.length} 张卡牌已生成</div>
                  <div className="flex items-center gap-3">
                      <button 
                        onClick={() => setGlobalFlipBack(!globalFlipBack)} 
                        className={`px-3 py-2 rounded transition-colors flex items-center gap-2 text-sm font-bold border ${globalFlipBack ? 'bg-amber-800 border-amber-600 text-white' : 'text-stone-300 border-stone-700 hover:text-white'}`}
                      >
                         <Repeat className="w-4 h-4" /> {globalFlipBack ? '显示正面' : '全部翻面'}
                      </button>

                      <div className="h-6 w-px bg-stone-700 mx-1"></div>
                      <button onClick={clearCards} className="px-3 py-2 text-red-400 hover:text-red-300 rounded transition-colors flex items-center gap-2 text-sm"><Trash2 className="w-4 h-4" /> 清空</button>
                      <button onClick={handleCopyText} className="text-stone-300 hover:text-white px-3 py-2 rounded flex items-center gap-2 text-sm"><Copy className="w-4 h-4" /> 复制文本</button>
                      <button onClick={toggleSelectionMode} className="text-stone-300 hover:text-white px-3 py-2 rounded flex items-center gap-2 text-sm"><CheckSquare className="w-4 h-4" /> 选择</button>
                      <button onClick={handlePrint} className="bg-stone-200 hover:bg-white text-black px-5 py-2 rounded font-bold shadow-lg transition-all flex items-center gap-2 text-sm"><Printer className="w-4 h-4" /> 打印 PDF</button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default App;

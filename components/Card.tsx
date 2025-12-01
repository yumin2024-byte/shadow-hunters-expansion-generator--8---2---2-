import React, { useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { GameCard, CardType, Faction, Theme } from '../types';
import { FACTION_COLORS, CARD_STYLES, THEME_CONFIG } from '../constants';
import { Heart, Skull, Zap, Shield, Eye, Sword, Loader2, User, RefreshCw, Repeat, Download, Image as ImageIcon, Pencil, Check, X } from 'lucide-react';
import CardBack from './CardBack';

interface CardProps {
  data: GameCard;
  isSelectionMode: boolean;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  forceShowBack?: boolean;
  masterBackImage?: string | null;
  onUpdate: (updatedCard: GameCard) => void;
  onRegenerateImage?: (id: string, newDesc: string) => Promise<void>;
}

const Card: React.FC<CardProps> = ({ data, isSelectionMode, isSelected, onToggleSelect, forceShowBack = false, masterBackImage, onUpdate, onRegenerateImage }) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isImageLoading, setIsImageLoading] = useState(!!data.imageUrl);
  
  // Reset loading state when image URL changes
  useEffect(() => {
      setIsImageLoading(!!data.imageUrl);
  }, [data.imageUrl]);

  const [isFlipped, setIsFlipped] = useState(false);
  
  // Regenerate Image State
  const [showRegenModal, setShowRegenModal] = useState(false);
  const [regenPrompt, setRegenPrompt] = useState(data.visualDescription || '');
  const [isRegenerating, setIsRegenerating] = useState(false);

  // Sync regen prompt if data changes
  useEffect(() => {
      if (!showRegenModal) {
        setRegenPrompt(data.visualDescription || '');
      }
  }, [data.visualDescription, showRegenModal]);

  const handleConfirmRegen = async () => {
      if (onRegenerateImage) {
          setIsRegenerating(true);
          try {
              await onRegenerateImage(data.id, regenPrompt);
              setShowRegenModal(false);
          } catch (error) {
              console.error("图片重新生成失败:", error);
          } finally {
              setIsRegenerating(false);
          }
      }
  };
  
  // Edit Mode State
  const [isEditing, setIsEditing] = useState(false);
  const [editState, setEditState] = useState<GameCard>(data);

  // Sync edit state if prop data changes externally
  useEffect(() => {
    setEditState(data);
  }, [data]);
  
  // Resolve View State (Global override vs Local toggle)
  const showBack = forceShowBack || isFlipped;

  // Resolve Styles
  let styles: any = {};
  if (data.type === CardType.CHARACTER) {
    styles = FACTION_COLORS[data.faction] || FACTION_COLORS[Faction.UNKNOWN];
  } else {
    styles = CARD_STYLES[data.type] || CARD_STYLES[CardType.AREA];
  }

  // Handle Edit Changes
  const handleEditChange = (field: keyof any, value: any) => {
    setEditState(prev => ({
        ...prev,
        [field]: value
    }));
  };

  const handleSaveEdit = () => {
    onUpdate(editState);
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setEditState(data); // Revert
    setIsEditing(false);
  };

  // Helper for Icons (Styled like the reference gold coin)
  const getBadgeIcon = () => {
    if (data.type === CardType.CHARACTER) {
        switch (data.faction) {
            case Faction.SHADOW: return <Skull className="w-6 h-6 text-red-950 drop-shadow-sm" />;
            case Faction.HUNTER: return <Shield className="w-6 h-6 text-blue-950 drop-shadow-sm" />;
            case Faction.CIVILIAN: return <User className="w-6 h-6 text-amber-950 drop-shadow-sm" />;
            default: return <span className="font-gothic text-2xl font-bold text-stone-900">?</span>;
        }
    } else {
        return <span className="font-gothic text-2xl font-bold text-stone-900">{styles.label}</span>;
    }
  };

  // Ribbon text - simplified for the new style
  const getFactionLabel = () => {
      if (data.type === CardType.CHARACTER) {
          switch (data.faction) {
              case Faction.SHADOW: return "SHADOW 暗影";
              case Faction.HUNTER: return "HUNTER 猎人";
              case Faction.CIVILIAN: return "NEUTRAL 平民"; // Using NEUTRAL to match ref image text style
              default: return "UNKNOWN";
          }
      }
      return data.type;
  };

  // 1. Download Front (Full Card DOM Capture)
  const handleDownloadFront = async () => {
    if (cardRef.current && window.html2canvas) {
      if (showBack) {
          alert("请先切换到正面再下载");
          return;
      }
      if (isEditing) {
          alert("请先保存编辑内容再下载");
          return;
      }

      try {
        const canvas = await window.html2canvas(cardRef.current, {
          scale: 3,
          useCORS: true,
          backgroundColor: null, 
          ignoreElements: (element: any) => element.classList.contains('no-capture')
        });
        const link = document.createElement('a');
        link.download = `SH_${data.type}_${data.name}_Front.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      } catch (err) {
        console.error("Capture failed", err);
      }
    }
  };

  // 2. Download Back (Canvas Composition)
  const handleDownloadBack = async () => {
      if (!masterBackImage) {
          alert("请先在顶部“牌背工坊”生成并保存通用牌背！");
          return;
      }
      
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 825; // 2.75 inch * 300 dpi
        canvas.height = 1125; // 3.75 inch * 300 dpi
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // A. Determine Tint Color based on Type
        let color = '#4c1d95'; // Default Character (Deep Indigo)
        if (data.type === CardType.WHITE) color = '#f5f5f5';
        else if (data.type === CardType.BLACK) color = '#171717'; 
        else if (data.type === CardType.HERMIT) color = '#064e3b';
        else if (data.type === CardType.AREA) color = '#451a03';

        // B. Fill Background
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // C. Load Master Image
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = masterBackImage;
        await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
        });

        // D. Draw Image with Multiply Blend Mode
        ctx.globalCompositeOperation = 'multiply';
        
        // Scale to cover
        const scale = Math.max(canvas.width / img.width, canvas.height / img.height);
        const x = (canvas.width / 2) - (img.width / 2) * scale;
        const y = (canvas.height / 2) - (img.height / 2) * scale;
        ctx.drawImage(img, x, y, img.width * scale, img.height * scale);

        // E. Download
        const link = document.createElement('a');
        link.download = `SH_${data.name}_Back.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();

      } catch (e) {
          console.error(e);
          alert("背面生成失败，请重试");
      }
  };

  const renderFrontContent = () => {
    // --- CHARACTER ---
    if (data.type === CardType.CHARACTER) {
        const char = editState as any; // safe cast for edit state
        return (
            <div className="space-y-4 pt-1">
                <div className="border-b border-stone-600/50 pb-2 mb-2">
                    <span className="text-[10px] font-bold text-stone-500 uppercase tracking-widest block mb-1">胜利条件 (Win Condition)</span>
                    {isEditing ? (
                         <textarea 
                             className="w-full text-sm font-serif font-bold text-stone-200 bg-stone-800 rounded p-1 outline-none resize-none border border-amber-600/50 focus:border-amber-500"
                             value={char.winCondition}
                             onChange={(e) => handleEditChange('winCondition', e.target.value)}
                             rows={2}
                         />
                    ) : (
                        <p className="text-sm font-serif font-bold text-stone-300 leading-tight">
                            {char.winCondition}
                        </p>
                    )}
                </div>
                <div>
                    <div className="flex justify-between items-center mb-1">
                         {isEditing ? (
                             <input 
                                className="text-sm font-bold text-stone-200 uppercase bg-stone-800 rounded p-1 outline-none w-full border border-amber-600/50"
                                value={char.abilityName}
                                onChange={(e) => handleEditChange('abilityName', e.target.value)}
                             />
                         ) : (
                             <span className="text-sm font-bold text-amber-500 uppercase tracking-wide">[{char.abilityName}]</span>
                         )}
                    </div>
                    {isEditing ? (
                         <textarea 
                             className="w-full text-xs font-serif text-stone-300 bg-stone-800 rounded p-1 outline-none resize-none h-20 border border-amber-600/50"
                             value={char.abilityDescription}
                             onChange={(e) => handleEditChange('abilityDescription', e.target.value)}
                         />
                    ) : (
                        <p className="text-xs font-serif text-stone-400 leading-relaxed text-justify font-medium tracking-wide">
                            {char.abilityDescription}
                        </p>
                    )}
                </div>
            </div>
        );
    }
    
    // --- AREA ---
    if (data.type === CardType.AREA) {
        const area = editState as any;
        return (
            <div className="flex flex-col items-center text-center justify-center h-full">
                {isEditing ? (
                     <input 
                        className="text-4xl font-gothic font-black text-stone-200 mb-1 tracking-tighter w-full text-center bg-stone-800 rounded border border-amber-600/50"
                        value={area.diceNumbers}
                        onChange={(e) => handleEditChange('diceNumbers', e.target.value)}
                     />
                ) : (
                    <div className="text-5xl font-gothic font-black text-stone-300 mb-2 tracking-tighter drop-shadow-md">{area.diceNumbers}</div>
                )}
                
                <div className="w-12 h-0.5 bg-amber-700/50 mb-4"></div>
                
                {isEditing ? (
                    <input 
                        className="text-sm font-bold text-stone-200 mb-1 uppercase tracking-wide w-full text-center bg-stone-800 rounded border border-amber-600/50"
                        value={area.effectName}
                        onChange={(e) => handleEditChange('effectName', e.target.value)}
                    />
                ) : (
                    <h4 className="text-base font-bold text-amber-500 mb-2 uppercase tracking-wide">{area.effectName}</h4>
                )}

                {isEditing ? (
                    <textarea 
                        className="w-full text-xs font-serif text-stone-300 bg-stone-800 rounded p-1 outline-none resize-none h-24 text-center border border-amber-600/50"
                        value={area.effectDescription}
                        onChange={(e) => handleEditChange('effectDescription', e.target.value)}
                    />
                ) : (
                    <p className="text-sm font-serif text-stone-400 leading-relaxed px-2">{area.effectDescription}</p>
                )}
            </div>
        );
    }

    // --- HERMIT ---
    if (data.type === CardType.HERMIT) {
        const hermit = editState as any;
        return (
            <div className="space-y-4 pt-2">
                <div className="bg-emerald-950/40 p-3 rounded border border-emerald-900/50">
                    <span className="text-[10px] font-bold text-emerald-500 uppercase block mb-1 tracking-wider">我猜测 (I Bet...)</span>
                    {isEditing ? (
                         <textarea 
                             className="w-full text-sm font-serif italic text-emerald-100 bg-stone-800 rounded p-1 outline-none resize-none border border-emerald-600/50"
                             value={hermit.condition}
                             onChange={(e) => handleEditChange('condition', e.target.value)}
                             rows={2}
                         />
                    ) : (
                        <p className="text-sm font-serif italic text-emerald-100 font-medium">"{hermit.condition}"</p>
                    )}
                </div>
                <div>
                    <span className="text-[10px] font-bold text-stone-500 uppercase block mb-1 tracking-wider">效果 (Effect)</span>
                    {isEditing ? (
                        <textarea 
                            className="w-full text-sm font-serif text-stone-300 bg-stone-800 rounded p-1 outline-none resize-none border border-amber-600/50"
                            value={hermit.effect}
                            onChange={(e) => handleEditChange('effect', e.target.value)}
                            rows={3}
                        />
                    ) : (
                        <p className="text-sm font-serif text-stone-400 font-medium">{hermit.effect}</p>
                    )}
                </div>
            </div>
        );
    }

    // --- ITEM (WHITE/BLACK) ---
    if (data.type === CardType.WHITE || data.type === CardType.BLACK) {
        const item = editState as any;
        const isWhite = data.type === CardType.WHITE;
        return (
            <div className="space-y-3 pt-2">
                {(item.condition || isEditing) && (
                    <div className={`${isWhite ? 'bg-stone-200/10 border-stone-400/30' : 'bg-red-950/20 border-red-900/30'} border px-3 py-2 rounded text-xs font-bold ${isWhite ? 'text-stone-300' : 'text-red-300'} mb-2 flex flex-col gap-1`}>
                        <span className="uppercase flex items-center gap-1 text-[10px] opacity-70">触发条件:</span>
                        {isEditing ? (
                            <input 
                                className="w-full bg-stone-800 rounded p-0.5 outline-none border border-stone-600 text-stone-200"
                                value={item.condition || ''}
                                placeholder="无特殊条件..."
                                onChange={(e) => handleEditChange('condition', e.target.value)}
                            />
                        ) : (
                             <span>{item.condition}</span>
                        )}
                    </div>
                )}
                {(item.effectToneLabel || isEditing) && (
                   <div className="flex items-center gap-2 mb-1">
                       {isEditing ? (
                          <>
                            <input 
                              className="text-[10px] font-bold text-stone-200 uppercase tracking-widest bg-stone-800 rounded p-1 outline-none border border-stone-600"
                              placeholder="效果标签 (如: 正面/负面)"
                              value={item.effectToneLabel || ''}
                              onChange={(e) => handleEditChange('effectToneLabel', e.target.value)}
                            />
                            <input 
                              type="color"
                              className="w-8 h-6 rounded border border-stone-600 bg-stone-800"
                              value={(item.effectToneColor && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(item.effectToneColor) ? item.effectToneColor : '#64748b')}
                              onChange={(e) => handleEditChange('effectToneColor', e.target.value)}
                              title="标签颜色"
                            />
                            <button 
                              onClick={() => { handleEditChange('effectToneLabel', ''); handleEditChange('effectToneColor', undefined); }}
                              className="text-[10px] px-2 py-1 rounded bg-stone-800 border border-stone-700 text-stone-400 hover:text-white"
                            >删除</button>
                          </>
                       ) : (
                          <span 
                            className="text-[10px] font-bold px-2 py-0.5 rounded"
                            style={{ backgroundColor: ((item.effectToneColor && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(item.effectToneColor)) ? item.effectToneColor : '#64748b'), color: '#ffffff' }}
                          >{item.effectToneLabel}</span>
                       )}
                   </div>
                )}
                {(isEditing || item.labelIcon || item.subTypeLabelCn || item.subTypeLabelEn || item.subTypeLabel) && (
                  <div className="flex items-center gap-2 mb-1 border-b border-stone-600/30 pb-2">
                     {item.labelIcon === 'SHIELD' && <Shield size={14} className="text-stone-500"/>}
                     {item.labelIcon === 'ZAP' && <Zap size={14} className="text-stone-500"/>}
                     {item.labelIcon === 'HEART' && <Heart size={14} className="text-stone-500"/>}
                     {item.labelIcon === 'SWORD' && <Sword size={14} className="text-stone-500"/>}
                     {item.labelIcon === 'EYE' && <Eye size={14} className="text-stone-500"/>}
                     {item.labelIcon === 'USER' && <User size={14} className="text-stone-500"/>}
                     {isEditing ? (
                       <div className="flex items-center gap-2">
                         <select 
                           className="text-[10px] bg-stone-800 text-stone-200 rounded p-1 border border-stone-600"
                           value={item.labelIcon || ''}
                           onChange={(e) => handleEditChange('labelIcon', e.target.value)}
                         >
                           <option value="">无图标</option>
                           <option value="SHIELD">盾</option>
                           <option value="ZAP">闪电</option>
                           <option value="HEART">心</option>
                           <option value="SWORD">剑</option>
                           <option value="EYE">眼</option>
                           <option value="USER">人</option>
                         </select>
                         <input 
                           className="text-[10px] font-bold text-stone-200 uppercase tracking-widest bg-stone-800 rounded p-1 outline-none border border-stone-600"
                           placeholder="中文标签"
                           value={item.subTypeLabelCn || ''}
                           onChange={(e) => handleEditChange('subTypeLabelCn', e.target.value)}
                         />
                         <input 
                           className="text-[10px] font-bold text-stone-200 uppercase tracking-widest bg-stone-800 rounded p-1 outline-none border border-stone-600"
                           placeholder="英文标签"
                           value={item.subTypeLabelEn || ''}
                           onChange={(e) => handleEditChange('subTypeLabelEn', e.target.value)}
                         />
                         <button 
                           onClick={() => { 
                             handleEditChange('subTypeLabelCn', '');
                             handleEditChange('subTypeLabelEn', '');
                             handleEditChange('labelIcon', '');
                           }}
                           className="text-[10px] px-2 py-1 rounded bg-stone-800 border border-stone-700 text-stone-400 hover:text-white"
                         >删除</button>
                       </div>
                     ) : (
                       <span className="text-[10px] font-bold text-stone-500 uppercase tracking-widest">
                         {(item.subTypeLabelCn || item.subTypeLabel || '')}
                         {item.subTypeLabelEn ? ` (${item.subTypeLabelEn})` : ''}
                       </span>
                     )}
                  </div>
                )}
                {isEditing ? (
                    <textarea 
                        className="w-full text-sm font-serif text-stone-200 bg-stone-800 rounded p-1 outline-none resize-none h-32 border border-amber-600/50"
                        value={item.effectDescription}
                        onChange={(e) => handleEditChange('effectDescription', e.target.value)}
                    />
                ) : (
                    <p className={`text-sm ${THEME_CONFIG[data.theme]?.fontBody || 'font-serif'} text-stone-300 leading-relaxed font-medium`}>
                        {item.effectDescription}
                    </p>
                )}
            </div>
        );
    }
  };

  // --- Main Render ---
  return (
    <div className="flex flex-col items-center gap-3 relative group">
      {/* Selection Overlay */}
      {isSelectionMode && (
        <div 
            className={`absolute -inset-4 z-50 cursor-pointer rounded-xl border-4 transition-all ${isSelected ? 'border-amber-500 bg-amber-500/10' : 'border-transparent hover:border-white/20'}`}
            onClick={() => onToggleSelect(data.id)}
        >
            <div className={`absolute top-2 right-2 w-8 h-8 rounded-full border-2 border-white flex items-center justify-center transition-colors ${isSelected ? 'bg-amber-500' : 'bg-black/50'}`}>
                {isSelected && <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
            </div>
        </div>
      )}

      {/* CARD BODY */}
      <div 
        ref={cardRef}
        id={`card-${data.id}`}
        className={`
          relative w-[320px] h-[500px] rounded-lg shadow-2xl flex flex-col 
          ${THEME_CONFIG[data.theme]?.cardBg || 'bg-[#1a1510]'} border-[6px] ${styles.border}
          print:break-inside-avoid
          overflow-hidden
        `}
      >
        
        {/* === BACK VIEW === */}
        {showBack ? (
            <CardBack 
                type={data.type} 
                faction={data.type === CardType.CHARACTER ? data.faction : undefined} 
                masterImageUrl={masterBackImage}
            />
        ) : (
        /* === FRONT VIEW === */
        <>
            {/* Inner Border (Simulating the ornate frame in reference) */}
            <div className="absolute inset-1 border border-[#a89f81] opacity-50 rounded pointer-events-none z-40 mix-blend-overlay"></div>
            <div className="absolute inset-0.5 border border-[#3e3428] rounded pointer-events-none z-40"></div>

            <div className="w-full h-full flex flex-col relative z-0">

                {/* --- 1. TOP: ARTWORK (60%) --- */}
                <div className="relative h-[60%] w-full bg-black overflow-hidden group-hover:brightness-110 transition-all border-b-4 border-[#3e3428]">
                    {data.imageUrl ? (
                        <>
                        {isImageLoading && (
                            <div className="absolute inset-0 flex items-center justify-center bg-stone-900/90 z-10 pointer-events-none">
                                <Loader2 className="w-8 h-8 text-amber-700 animate-spin" />
                            </div>
                        )}

                        {/* Regenerate Button */}
                        {!showBack && !isSelectionMode && onRegenerateImage && (
                             <button 
                                 onClick={(e) => { e.stopPropagation(); setShowRegenModal(true); }}
                                 className="absolute bottom-2 right-2 z-30 bg-stone-900/80 hover:bg-amber-700 text-white p-1.5 rounded-lg backdrop-blur-sm border border-white/10 transition-all opacity-0 group-hover:opacity-100 shadow-lg"
                                 title="重新生成插画 (Regenerate Image)"
                             >
                                 <ImageIcon size={14} />
                             </button>
                        )}

                        <img 
                            src={data.imageUrl} 
                            alt={data.name} 
                            className="w-full h-full object-cover object-top scale-[1.05]" 
                            onLoad={() => setIsImageLoading(false)} 
                            onError={() => setIsImageLoading(false)}
                        />
                        </>
                    ) : (
                        <div className="w-full h-full flex items-center justify-center bg-stone-950">
                            <span className="text-stone-700 text-xs animate-pulse">NO SIGNAL</span>
                        </div>
                    )}
                    
                    {/* Badge: optional */}
                    {editState.showTypeBadge && (
                      <div className="absolute top-3 left-3 w-12 h-12 rounded-full bg-gradient-to-br from-[#d4af37] to-[#8a6e2f] border-2 border-[#fcd34d] shadow-lg flex items-center justify-center z-20">
                           {getBadgeIcon()}
                      </div>
                    )}

                    {/* Faction Ribbon: Dark, ornate */}
                    {data.type === CardType.CHARACTER && (
                        <div className={`
                            absolute top-5 right-0 pl-3 pr-2 py-1
                            bg-gradient-to-l from-black to-transparent
                            z-20
                        `}>
                            <span className={`text-[12px] font-bold tracking-[0.2em] text-white/90 uppercase font-gothic drop-shadow-md`}>
                                {getFactionLabel()}
                            </span>
                        </div>
                    )}
                </div>

                {/* --- 2. MIDDLE: BLACK STRIP (Separator) --- */}
                <div className="h-[40px] w-full bg-[#0c0a09] flex items-center justify-between px-3 z-10 border-y border-[#574c3d] shadow-inner">
                    {/* Name: Gothic Font */}
                    <div className="flex-1 flex justify-center">
                        {isEditing ? (
                            <input 
                                className="text-xl font-gothic text-[#d4af37] tracking-wide uppercase text-center bg-stone-800 rounded outline-none border border-stone-600 w-full"
                                value={editState.name}
                                onChange={(e) => handleEditChange('name', e.target.value)}
                            />
                        ) : (
                            <h2 className="text-xl font-gothic text-[#e5e5e5] tracking-widest uppercase truncate font-bold drop-shadow-sm">
                                {editState.name}
                            </h2>
                        )}
                    </div>
                    
                    {/* HP Circle: Red Glow */}
                    {data.type === CardType.CHARACTER && (
                        <div className="flex items-center gap-1">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-900 to-red-950 border border-red-700 flex items-center justify-center shadow-inner">
                                {isEditing ? (
                                    <input 
                                        type="number"
                                        className="w-full bg-transparent text-white text-center outline-none font-bold"
                                        value={(editState as any).hp}
                                        onChange={(e) => handleEditChange('hp', parseInt(e.target.value))}
                                    />
                                ) : (
                                    <span className="text-red-100 font-bold font-serif text-lg leading-none">{(editState as any).hp}</span>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* --- 3. BOTTOM: TEXT AREA (Dark Background) --- */}
                <div className="flex-1 w-full relative p-4 bg-[#1a1614]">
                    {/* Texture Overlay */}
                    <div className="absolute inset-0 opacity-5 pointer-events-none z-0 mix-blend-overlay" 
                         style={{backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`}}>
                    </div>

                    <div className="relative z-10 h-full overflow-y-auto custom-scrollbar">
                        {renderFrontContent()}
                    </div>
                </div>

            </div>
        </>
        )}
      </div>

      {/* Action Buttons */}
      {!isSelectionMode && (
        <div className="flex gap-2 opacity-60 hover:opacity-100 transition-opacity justify-center mt-1">
            {isEditing ? (
                <>
                    <button 
                        onClick={handleSaveEdit}
                        title="保存"
                        className="no-capture p-1.5 bg-green-900/80 rounded-full hover:bg-green-800 text-green-200 transition-colors border border-green-700"
                    >
                        <Check size={16} />
                    </button>
                    <button 
                        onClick={handleCancelEdit}
                        title="取消"
                        className="no-capture p-1.5 bg-red-900/80 rounded-full hover:bg-red-800 text-red-200 transition-colors border border-red-700"
                    >
                        <X size={16} />
                    </button>
                    <button 
                        onClick={() => handleEditChange('showTypeBadge', !editState.showTypeBadge)}
                        title="角标开关"
                        className={`no-capture p-1.5 rounded-full transition-colors border ${editState.showTypeBadge ? 'bg-amber-900/50 border-amber-700 text-amber-100 hover:bg-amber-800' : 'bg-stone-800 border-stone-700 text-stone-400 hover:bg-stone-700 hover:text-white'}`}
                    >
                        W
                    </button>
                </>
            ) : (
                <>
                    <button 
                        onClick={() => setIsEditing(true)}
                        title="编辑文字"
                        className="no-capture p-1.5 bg-stone-800 rounded-full hover:bg-stone-700 text-stone-400 hover:text-white transition-colors border border-stone-700"
                    >
                        <Pencil size={16} />
                    </button>
                    <button 
                        onClick={() => setIsFlipped(!isFlipped)}
                        title="翻转预览"
                        className="no-capture p-1.5 bg-stone-800 rounded-full hover:bg-stone-700 text-stone-400 hover:text-white transition-colors border border-stone-700"
                    >
                        <Repeat size={16} />
                    </button>
                    <button 
                        onClick={handleDownloadFront}
                        title="下载正面 (完整卡牌)"
                        className="no-capture flex items-center gap-1 bg-stone-800 px-3 py-1 rounded text-[10px] font-bold text-stone-300 hover:text-white hover:bg-stone-700 transition-colors border border-stone-700"
                    >
                        <Download size={12} /> 正面
                    </button>
                    <button 
                        onClick={handleDownloadBack}
                        title="下载背面 (高清印刷)"
                        className={`no-capture flex items-center gap-1 px-3 py-1 rounded text-[10px] font-bold transition-colors border ${masterBackImage ? 'bg-amber-900/50 border-amber-700 text-amber-100 hover:bg-amber-800' : 'bg-stone-800 border-stone-700 text-stone-500 cursor-not-allowed'}`}
                    >
                        <ImageIcon size={12} /> 背面
                    </button>
                </>
            )}
        </div>
      )}

      {/* --- REGENERATE MODAL --- */}
      {showRegenModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200" onClick={() => setShowRegenModal(false)}>
            <div className="bg-stone-900 border border-stone-600 rounded-xl shadow-2xl w-full max-w-md p-6 relative" onClick={e => e.stopPropagation()}>
                <h3 className="text-xl font-bold text-stone-200 mb-4 flex items-center gap-2">
                    <ImageIcon className="text-amber-500" /> 重新生成插画
                </h3>
                
                <div className="mb-4">
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-2">画面描述 (Visual Prompt)</label>
                    <textarea 
                        className="w-full h-32 bg-stone-950 border border-stone-700 rounded-lg p-3 text-stone-300 text-sm focus:border-amber-500 outline-none resize-none"
                        value={regenPrompt}
                        onChange={(e) => setRegenPrompt(e.target.value)}
                        placeholder="描述你想要的画面..."
                    />
                    <p className="text-[10px] text-stone-600 mt-2">提示：支持中文或英文描述。修改描述后点击生成，将覆盖当前图片。</p>
                </div>

                <div className="flex justify-end gap-3">
                    <button 
                        onClick={() => setShowRegenModal(false)}
                        className="px-4 py-2 text-stone-400 hover:text-white text-sm font-bold"
                        disabled={isRegenerating}
                    >
                        取消
                    </button>
                    <button 
                        onClick={handleConfirmRegen}
                        disabled={isRegenerating || !regenPrompt.trim()}
                        className="px-4 py-2 bg-amber-700 hover:bg-amber-600 text-white rounded-lg text-sm font-bold flex items-center gap-2 shadow-lg disabled:opacity-50"
                    >
                        {isRegenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                        {isRegenerating ? '绘制中...' : '重新生成'}
                    </button>
                </div>
            </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default Card;

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import {
  MousePointer2,
  Hand,
  Pen,
  Highlighter,
  Eraser,
  Radio,
  Minus,
  MoveUpRight,
  MoveHorizontal,
  Shapes,
  Type,
  Sigma,
  StickyNote,
  GitBranch,
  Link2,
  Grid3X3,
  Magnet,
  Palette,
  ImagePlus,
  ImageDown,
  FileUp,
  Download,
  Upload,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Trash2,
  Bell,
  Timer,
  Dices,
  Plus,
  X,
  HelpCircle,
  Copy,
  Edit3,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { audioEngine } from '@core/audio-engine';
import { idb } from '@core/idb-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import {
  BOARD_THEMES,
  GRID_STEP,
  PALETTE_COLORS,
  QUICK_LATEX_TEMPLATES,
  QUICK_MATH_SYMBOLS,
  STROKE_STYLE_OPTIONS,
  drawWhiteboardObject,
  getHandlePositions,
  getObjectBounds,
  hitTestHandle,
  hitTestObject,
  isConnectableType,
  isLineLike,
  snapAngle,
  snapToGridPoint,
  type AxesTool,
  type BoardTheme,
  type GridMode,
  type ResizeHandle,
  type Shape2DTool,
  type Shape3DTool,
  type StrokeStyle,
  type ToolType,
  type WBObject,
  type WBTab,
} from './whiteboard-utils';

type ShapeMenuTool = Shape2DTool | Shape3DTool | AxesTool;

const SHAPE_GROUPS: Array<{
  title: string;
  items: Array<{ id: ShapeMenuTool; label: string; shortLabel: string; svg: React.ReactNode }>;
}> = [
  {
    title: 'Hình phẳng 2D',
    items: [
      {
        id: 'rect',
        label: 'Hình chữ nhật / Vuông',
        shortLabel: 'Chữ nhật',
        svg: <rect x="4" y="6" width="16" height="12" rx="1.5" />,
      },
      {
        id: 'ellipse',
        label: 'Hình tròn / Elip',
        shortLabel: 'Tròn/Elip',
        svg: <ellipse cx="12" cy="12" rx="8.5" ry="6.5" />,
      },
      {
        id: 'triangle',
        label: 'Tam giác',
        shortLabel: 'Tam giác',
        svg: <polygon points="12,4 21,20 3,20" />,
      },
      {
        id: 'right_triangle',
        label: 'Tam giác vuông',
        shortLabel: 'TG vuông',
        svg: (
          <>
            <polygon points="5,4 5,20 20,20" />
            <polyline points="5,16 9,16 9,20" strokeWidth="1.5" />
          </>
        ),
      },
      {
        id: 'parallelogram',
        label: 'Hình bình hành / Mặt phẳng (P)',
        shortLabel: 'Bình hành',
        svg: <polygon points="7,6 21,6 17,18 3,18" />,
      },
      {
        id: 'diamond',
        label: 'Hình thoi',
        shortLabel: 'Hình thoi',
        svg: <polygon points="12,3 21,12 12,21 3,12" />,
      },
    ],
  },
  {
    title: 'Hệ trục tọa độ',
    items: [
      {
        id: 'oxy',
        label: 'Hệ trục Oxy (vạch chia)',
        shortLabel: 'Trục Oxy',
        svg: (
          <>
            <line x1="12" y1="3" x2="12" y2="21" />
            <polyline points="9,6 12,3 15,6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <polyline points="18,9 21,12 18,15" />
          </>
        ),
      },
      {
        id: 'oxyz',
        label: 'Hệ trục không gian Oxyz',
        shortLabel: 'Trục Oxyz',
        svg: (
          <>
            <line x1="9" y1="14" x2="9" y2="3" />
            <polyline points="6.5,5.5 9,3 11.5,5.5" />
            <line x1="9" y1="14" x2="21" y2="14" />
            <polyline points="18.5,11.5 21,14 18.5,16.5" />
            <line x1="9" y1="14" x2="3.5" y2="20" />
          </>
        ),
      },
    ],
  },
  {
    title: 'Hình không gian 3D (tự nét đứt)',
    items: [
      {
        id: 'cube',
        label: 'Hình hộp / Lập phương',
        shortLabel: 'Hình hộp',
        svg: (
          <>
            <rect x="4" y="8" width="11" height="11" />
            <path d="M4 8l5-4h11v11l-5 4" />
            <line x1="15" y1="8" x2="20" y2="4" />
            <path d="M9 4v11h11M9 15l-5 4" strokeDasharray="2,2" />
          </>
        ),
      },
      {
        id: 'pyramid',
        label: 'Hình chóp tứ giác S.ABCD',
        shortLabel: 'Hình chóp',
        svg: (
          <>
            <polyline points="11,3 4,19 15,19 20,14 11,3 15,19" />
            <path d="M11 3L9 14M4 19l5-5h11" strokeDasharray="2,2" />
          </>
        ),
      },
      {
        id: 'cylinder',
        label: 'Hình trụ',
        shortLabel: 'Hình trụ',
        svg: (
          <>
            <ellipse cx="12" cy="6" rx="7" ry="2.8" />
            <line x1="5" y1="6" x2="5" y2="18" />
            <line x1="19" y1="6" x2="19" y2="18" />
            <path d="M5 18a7 2.8 0 0 0 14 0" />
            <path d="M5 18a7 2.8 0 0 1 14 0" strokeDasharray="2,2" />
          </>
        ),
      },
      {
        id: 'cone',
        label: 'Hình nón',
        shortLabel: 'Hình nón',
        svg: (
          <>
            <polyline points="5,18 12,3 19,18" />
            <path d="M5 18a7 2.8 0 0 0 14 0" />
            <path d="M5 18a7 2.8 0 0 1 14 0M12 3v15" strokeDasharray="2,2" />
          </>
        ),
      },
      {
        id: 'sphere',
        label: 'Hình cầu',
        shortLabel: 'Hình cầu',
        svg: (
          <>
            <circle cx="12" cy="12" r="8.5" />
            <path d="M3.5 12a8.5 3.2 0 0 0 17 0" />
            <path d="M3.5 12a8.5 3.2 0 0 1 17 0" strokeDasharray="2,2" />
          </>
        ),
      },
    ],
  },
];

const ALL_SHAPE_TOOLS = new Set<ToolType>([
  'rect',
  'ellipse',
  'triangle',
  'right_triangle',
  'parallelogram',
  'diamond',
  'oxy',
  'oxyz',
  'cube',
  'pyramid',
  'cylinder',
  'cone',
  'sphere',
]);

interface LaserPoint {
  x: number;
  y: number;
  t: number;
}

interface TextEditorModalState {
  mode: 'text' | 'sticky' | 'mindmap' | 'formula';
  x: number;
  y: number;
  editingId?: string;
  initialValue: string;
}

function renderLatexSafe(tex: string): string {
  try {
    return katex.renderToString(tex.trim() || '\\text{...}', {
      throwOnError: false,
      displayMode: true,
      strict: false,
    });
  } catch {
    return tex;
  }
}

export const WhiteboardWorkspace: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { toast } = useWorkspaceStore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const imgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const laserTrailRef = useRef<LaserPoint[]>([]);
  const laserRafRef = useRef<number | null>(null);
  const spaceDownRef = useRef(false);
  const clipboardObjRef = useRef<WBObject | null>(null);

  const [tabs, setTabs] = useState<WBTab[]>([
    { id: 'tab_1', title: 'Bảng 1', objects: [], gridMode: 'dot', boardTheme: 'light' },
  ]);
  const [activeTabId, setActiveTabId] = useState('tab_1');
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  const [tool, setTool] = useState<ToolType>('pen');
  const [lastShapeTool, setLastShapeTool] = useState<ShapeMenuTool>('rect');
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);

  const [color, setColor] = useState('#2563eb');
  const [strokeSize, setStrokeSize] = useState(3);
  const [strokeStyle, setStrokeStyle] = useState<StrokeStyle>('solid');
  const [fillShape, setFillShape] = useState(false);
  const [snapGrid, setSnapGrid] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [measureHint, setMeasureHint] = useState<string | null>(null);

  const historyMapRef = useRef<Record<string, WBObject[][]>>({});
  const redoMapRef = useRef<Record<string, WBObject[][]>>({});
  const draftRef = useRef<WBObject | null>(null);
  const draggingRef = useRef<{
    mode: 'draw' | 'pan' | 'move' | 'resize' | 'erase' | 'laser';
    startX: number;
    startY: number;
    origObj?: WBObject;
    handle?: ResizeHandle;
    historyPushed?: boolean;
  } | null>(null);

  // Text / Sticky / Mindmap / KaTeX Formula Editor Modal
  const [editorModal, setEditorModal] = useState<TextEditorModalState | null>(null);
  const [editorValue, setEditorValue] = useState('');
  const [helpModal, setHelpModal] = useState(false);

  // Classroom Utilities: Countdown Timer & Random Picker (with no-repeat pool)
  const [timerSec, setTimerSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerModal, setTimerModal] = useState(false);
  const [timerMins, setTimerMins] = useState(5);
  const [pickerModal, setPickerModal] = useState(false);
  const [pickerMin, setPickerMin] = useState(1);
  const [pickerMax, setPickerMax] = useState(40);
  const [pickerNames, setPickerNames] = useState('');
  const [pickerNoRepeat, setPickerNoRepeat] = useState(true);
  const [pickerUsed, setPickerUsed] = useState<string[]>([]);
  const [pickerResult, setPickerResult] = useState('');
  const [bellFlash, setBellFlash] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const themeCfg = BOARD_THEMES[activeTab.boardTheme || 'light'];
  const selectedObj = useMemo(
    () => (selectedId ? activeTab.objects.find((o) => o.id === selectedId) || null : null),
    [activeTab.objects, selectedId]
  );

  // Load persisted sessions from IndexedDB
  useEffect(() => {
    idb.whiteboardSessions
      .toArray()
      .then((rows) => {
        if (rows.length > 0) {
          const parsed: WBTab[] = rows.map((r) => ({
            id: r.id,
            title: r.title,
            objects: JSON.parse(r.objectsJson || '[]'),
            gridMode: (r.gridMode as GridMode) || 'dot',
            boardTheme: (r.boardTheme as BoardTheme) || 'light',
          }));
          setTabs(parsed);
          setActiveTabId(parsed[0].id);
        }
      })
      .catch(() => {});
  }, []);

  // Debounced autosave to IndexedDB
  useEffect(() => {
    const timer = window.setTimeout(() => {
      tabs.forEach((t) => {
        idb.whiteboardSessions
          .put({
            id: t.id,
            title: t.title,
            objectsJson: JSON.stringify(t.objects),
            gridMode: t.gridMode,
            boardTheme: t.boardTheme,
            updatedAt: new Date().toISOString(),
          })
          .catch(() => {});
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [tabs]);

  // Countdown tick
  useEffect(() => {
    if (!timerRunning || timerSec <= 0) return;
    const id = window.setInterval(() => {
      setTimerSec((s) => {
        if (s <= 1) {
          setTimerRunning(false);
          triggerBell();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerSec]);

  const updateActiveObjects = useCallback(
    (updater: (prev: WBObject[]) => WBObject[], pushHistory = true) => {
      setTabs((prevTabs) =>
        prevTabs.map((t) => {
          if (t.id !== activeTabId) return t;
          if (pushHistory) {
            const stack = historyMapRef.current[t.id] || [];
            historyMapRef.current[t.id] = [...stack.slice(-49), structuredClone(t.objects)];
            redoMapRef.current[t.id] = [];
          }
          return { ...t, objects: updater(t.objects) };
        })
      );
    },
    [activeTabId]
  );

  const triggerBell = useCallback(() => {
    audioEngine.play('bell');
    setBellFlash(true);
    window.setTimeout(() => setBellFlash(false), 600);
  }, []);

  const handleUndo = useCallback(() => {
    const stack = historyMapRef.current[activeTabId] || [];
    const last = stack.pop();
    if (!last) return;
    historyMapRef.current[activeTabId] = stack;
    const rStack = redoMapRef.current[activeTabId] || [];
    rStack.push(structuredClone(activeTab.objects));
    redoMapRef.current[activeTabId] = rStack;
    setTabs((prev) => prev.map((t) => (t.id === activeTabId ? { ...t, objects: last } : t)));
    setSelectedId(null);
  }, [activeTab.objects, activeTabId]);

  const handleRedo = useCallback(() => {
    const rStack = redoMapRef.current[activeTabId] || [];
    const nxt = rStack.pop();
    if (!nxt) return;
    redoMapRef.current[activeTabId] = rStack;
    const stack = historyMapRef.current[activeTabId] || [];
    stack.push(structuredClone(activeTab.objects));
    historyMapRef.current[activeTabId] = stack;
    setTabs((prev) => prev.map((t) => (t.id === activeTabId ? { ...t, objects: nxt } : t)));
  }, [activeTab.objects, activeTabId]);

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedObj) return;
    const clone: WBObject = {
      ...structuredClone(selectedObj),
      id: `${selectedObj.type}_${Date.now()}`,
      x: selectedObj.x + 24,
      y: selectedObj.y + 24,
      x2: selectedObj.x2 !== undefined ? selectedObj.x2 + 24 : undefined,
      y2: selectedObj.y2 !== undefined ? selectedObj.y2 + 24 : undefined,
      points: selectedObj.points?.map((p) => ({ x: p.x + 24, y: p.y + 24 })),
    };
    updateActiveObjects((prev) => [...prev, clone]);
    setSelectedId(clone.id);
    toast('Đã nhân bản đối tượng', 'info');
  }, [selectedObj, toast, updateActiveObjects]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedId) return;
    updateActiveObjects((prev) =>
      prev.filter((o) => o.id !== selectedId && o.fromId !== selectedId && o.toId !== selectedId)
    );
    setSelectedId(null);
  }, [selectedId, updateActiveObjects]);

  const handleReorderSelected = useCallback(
    (direction: 'front' | 'back') => {
      if (!selectedId) return;
      updateActiveObjects((prev) => {
        const idx = prev.findIndex((o) => o.id === selectedId);
        if (idx === -1) return prev;
        const copy = [...prev];
        const [item] = copy.splice(idx, 1);
        if (direction === 'front') copy.push(item);
        else copy.unshift(item);
        return copy;
      });
    },
    [selectedId, updateActiveObjects]
  );

  // Sync dock controls to currently selected object when user edits them
  const applyColor = (nextColor: string) => {
    setColor(nextColor);
    if (selectedId) {
      updateActiveObjects((prev) => prev.map((o) => (o.id === selectedId ? { ...o, color: nextColor } : o)));
    }
  };

  const applyStrokeStyle = (nextStyle: StrokeStyle) => {
    setStrokeStyle(nextStyle);
    if (selectedId) {
      updateActiveObjects((prev) =>
        prev.map((o) => (o.id === selectedId ? { ...o, strokeStyle: nextStyle } : o))
      );
    }
  };

  const applyStrokeSize = (nextSize: number) => {
    setStrokeSize(nextSize);
    if (selectedId) {
      updateActiveObjects((prev) => prev.map((o) => (o.id === selectedId ? { ...o, size: nextSize } : o)));
    }
  };

  const applyFillShape = (nextFill: boolean) => {
    setFillShape(nextFill);
    if (selectedId) {
      updateActiveObjects((prev) => prev.map((o) => (o.id === selectedId ? { ...o, fill: nextFill } : o)));
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const isTyping = () => {
      const el = document.activeElement;
      return (
        !!el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          (el as HTMLElement).isContentEditable)
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (editorModal || timerModal || pickerModal || helpModal) {
        if (e.key === 'Escape') {
          setEditorModal(null);
          setTimerModal(false);
          setPickerModal(false);
          setHelpModal(false);
        }
        return;
      }
      if (isTyping()) return;

      if (e.code === 'Space') {
        e.preventDefault();
        spaceDownRef.current = true;
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'd' && selectedObj) {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }
      if (mod && e.key.toLowerCase() === 'c' && selectedObj) {
        clipboardObjRef.current = structuredClone(selectedObj);
        toast('Đã sao chép đối tượng', 'info');
        return;
      }
      if (mod && e.key.toLowerCase() === 'v' && clipboardObjRef.current) {
        const src = clipboardObjRef.current;
        const clone: WBObject = {
          ...structuredClone(src),
          id: `${src.type}_${Date.now()}`,
          x: src.x + 28,
          y: src.y + 28,
          x2: src.x2 !== undefined ? src.x2 + 28 : undefined,
          y2: src.y2 !== undefined ? src.y2 + 28 : undefined,
          points: src.points?.map((p) => ({ x: p.x + 28, y: p.y + 28 })),
        };
        clipboardObjRef.current = clone;
        updateActiveObjects((prev) => [...prev, clone]);
        setSelectedId(clone.id);
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        handleDeleteSelected();
        return;
      }

      if (e.key === 'Escape') {
        setSelectedId(null);
        setShapeMenuOpen(false);
        return;
      }

      if (mod || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'd') {
        const next: StrokeStyle = strokeStyle === 'dashed' ? 'solid' : 'dashed';
        applyStrokeStyle(next);
        toast(next === 'dashed' ? 'Đã bật đường nét đứt' : 'Đã chuyển về đường nét liền', 'info');
      } else if (k === 'v') setTool('select');
      else if (k === 'h') setTool('pan');
      else if (k === 'p') setTool('pen');
      else if (k === 'k') setTool('laser');
      else if (k === 'e') setTool('eraser');
      else if (k === 'l') setTool('line');
      else if (k === 'a') setTool('arrow');
      else if (k === 'r') { setTool('rect'); setLastShapeTool('rect'); }
      else if (k === 'o') { setTool('ellipse'); setLastShapeTool('ellipse'); }
      else if (k === 't') setTool('text');
      else if (k === 'f') setTool('formula');
      else if (k === 's') setTool('sticky');
      else if (k === 'm') setTool('mindmap');
      else if (k === 'c') setTool('connector');
      else if (k === 'b') triggerBell();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceDownRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    editorModal,
    timerModal,
    pickerModal,
    helpModal,
    handleUndo,
    handleRedo,
    handleDuplicateSelected,
    handleDeleteSelected,
    selectedId,
    selectedObj,
    strokeStyle,
    toast,
    triggerBell,
    updateActiveObjects,
  ]);

  // Clipboard paste handler (images + plain text)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (!blob) continue;
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = String(reader.result || '');
            const probe = new Image();
            probe.onload = () => {
              const w = Math.min(460, probe.width || 360);
              const h = Math.round((w / (probe.width || 360)) * (probe.height || 240));
              updateActiveObjects((prev) => [
                ...prev,
                { id: `img_${Date.now()}`, type: 'image', x: 80 - pan.x, y: 80 - pan.y, w, h, color, size: 1, dataUrl },
              ]);
              toast('Đã dán ảnh lên bảng trắng (lưu bền vững qua IndexedDB)!', 'success');
            };
            probe.src = dataUrl;
          };
          reader.readAsDataURL(blob);
          return;
        }
      }
      const txt = e.clipboardData?.getData('text/plain');
      if (txt?.trim() && !clipboardObjRef.current) {
        updateActiveObjects((prev) => [
          ...prev,
          { id: `txt_${Date.now()}`, type: 'text', x: 100 - pan.x, y: 100 - pan.y, color, size: strokeSize, text: txt.trim() },
        ]);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [color, pan, strokeSize, toast, updateActiveObjects]);

  // Render canvas
  const drawBoard = useCallback(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box) return;
    const rect = box.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const W = Math.max(300, Math.round(rect.width));
    const H = Math.max(260, Math.round(rect.height));
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const curTheme = BOARD_THEMES[activeTab.boardTheme || 'light'];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = curTheme.bg;
    ctx.fillRect(0, 0, W, H);

    // Draw background grid in world space
    const step = GRID_STEP * zoom;
    if (activeTab.gridMode !== 'none' && step >= 8) {
      const ox = ((pan.x * zoom) % step + step) % step;
      const oy = ((pan.y * zoom) % step + step) % step;
      ctx.save();
      if (activeTab.gridMode === 'dot') {
        ctx.fillStyle = curTheme.dotColor;
        for (let x = ox; x < W; x += step) {
          for (let y = oy; y < H; y += step) {
            ctx.beginPath();
            ctx.arc(x, y, 1.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (activeTab.gridMode === 'grid') {
        ctx.strokeStyle = curTheme.gridColor;
        ctx.lineWidth = 1;
        for (let x = ox; x < W; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
          ctx.stroke();
        }
        for (let y = oy; y < H; y += step) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
      } else if (activeTab.gridMode === 'lined') {
        ctx.strokeStyle = curTheme.gridColor;
        ctx.lineWidth = 1;
        const lineStep = step * 1.25;
        const loy = ((pan.y * zoom) % lineStep + lineStep) % lineStep;
        for (let y = loy; y < H; y += lineStep) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Apply world transform
    ctx.save();
    ctx.translate(pan.x * zoom, pan.y * zoom);
    ctx.scale(zoom, zoom);

    const list = draftRef.current ? [...activeTab.objects, draftRef.current] : activeTab.objects;

    // Draw Mindmap auto-connectors first
    list.forEach((o) => {
      if (o.parentId) {
        const parent = list.find((p) => p.id === o.parentId);
        if (parent) {
          ctx.save();
          ctx.strokeStyle = o.color;
          ctx.lineWidth = 2;
          const x1 = parent.x + (parent.w || 150) / 2;
          const y1 = parent.y + (parent.h || 44) / 2;
          const x2 = o.x + (o.w || 150) / 2;
          const y2 = o.y + (o.h || 44) / 2;
          const cx = (x1 + x2) / 2;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.bezierCurveTo(cx, y1, cx, y2, x2, y2);
          ctx.stroke();
          ctx.restore();
        }
      }
    });

    // Draw objects
    list.forEach((o) => {
      drawWhiteboardObject(ctx, o, list, imgCacheRef.current, () => drawBoard());

      if (o.id === selectedId) {
        const b = getObjectBounds(o, list);
        ctx.save();
        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 1.5 / zoom;
        ctx.setLineDash([5 / zoom, 4 / zoom]);
        ctx.strokeRect(b.x - 6 / zoom, b.y - 6 / zoom, b.w + 12 / zoom, b.h + 12 / zoom);

        // Draw resize/endpoint handles
        const handles = getHandlePositions(o, list);
        ctx.setLineDash([]);
        const r = 5 / zoom;
        handles.forEach((h) => {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#4f46e5';
          ctx.lineWidth = 2 / zoom;
          ctx.beginPath();
          if (h.id === 'start' || h.id === 'end') {
            ctx.arc(h.x, h.y, r * 1.1, 0, Math.PI * 2);
          } else {
            ctx.rect(h.x - r, h.y - r, r * 2, r * 2);
          }
          ctx.fill();
          ctx.stroke();
        });
        ctx.restore();
      }
    });

    // Draw fading Laser Pointer trail
    const now = performance.now();
    const trail = laserTrailRef.current.filter((pt) => now - pt.t < 900);
    laserTrailRef.current = trail;
    if (trail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < trail.length; i++) {
        const age = (now - trail[i].t) / 900;
        const alpha = Math.max(0, 1 - age);
        ctx.strokeStyle = `rgba(239, 68, 68, ${alpha})`;
        ctx.lineWidth = (6 * alpha + 1.5) / zoom;
        ctx.shadowColor = 'rgba(239, 68, 68, 0.9)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(trail[i].x, trail[i].y);
        ctx.stroke();
      }
      const head = trail[trail.length - 1];
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(head.x, head.y, 4.5 / zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }, [activeTab, pan, zoom, selectedId]);

  useEffect(() => {
    drawBoard();
  }, [drawBoard]);

  useEffect(() => {
    const onResize = () => drawBoard();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [drawBoard]);

  // Animate fading laser pointer while points remain
  const ensureLaserLoop = useCallback(() => {
    if (laserRafRef.current !== null) return;
    const tick = () => {
      drawBoard();
      if (laserTrailRef.current.length > 0) {
        laserRafRef.current = window.requestAnimationFrame(tick);
      } else {
        laserRafRef.current = null;
      }
    };
    laserRafRef.current = window.requestAnimationFrame(tick);
  }, [drawBoard]);

  useEffect(() => {
    return () => {
      if (laserRafRef.current !== null) window.cancelAnimationFrame(laserRafRef.current);
    };
  }, []);

  const toWorld = (e: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / zoom - pan.x,
      y: (e.clientY - rect.top) / zoom - pan.y,
    };
  };

  const openEditorForObject = (o: WBObject) => {
    if (o.type === 'text' || o.type === 'sticky' || o.type === 'mindmap' || o.type === 'formula') {
      setEditorValue(o.text || '');
      setEditorModal({
        mode: o.type,
        x: o.x,
        y: o.y,
        editingId: o.id,
        initialValue: o.text || '',
      });
    }
  };

  const commitEditorModal = () => {
    if (!editorModal) return;
    const val = editorValue.trim();
    if (!val) {
      setEditorModal(null);
      return;
    }
    if (editorModal.editingId) {
      updateActiveObjects((prev) =>
        prev.map((o) => (o.id === editorModal.editingId ? { ...o, text: val } : o))
      );
      setSelectedId(editorModal.editingId);
    } else {
      const mode = editorModal.mode;
      const nearestMindmap =
        mode === 'mindmap'
          ? activeTab.objects.find((o) => o.id === selectedId && o.type === 'mindmap') ||
            activeTab.objects.find((o) => o.type === 'mindmap' && Math.hypot(o.x - editorModal.x, o.y - editorModal.y) < 360)
          : undefined;

      const obj: WBObject = {
        id: `${mode}_${Date.now()}`,
        type: mode,
        x: editorModal.x,
        y: editorModal.y,
        w: mode === 'sticky' ? 190 : mode === 'formula' ? 210 : 155,
        h: mode === 'sticky' ? 115 : mode === 'formula' ? 60 : 44,
        color,
        size: strokeSize,
        strokeStyle,
        text: val,
        parentId: nearestMindmap?.id,
      };
      updateActiveObjects((prev) => [...prev, obj]);
      setSelectedId(obj.id);
    }
    setEditorModal(null);
    setEditorValue('');
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setShapeMenuOpen(false);
    e.currentTarget.setPointerCapture(e.pointerId);
    const rawW = toWorld(e);

    if (e.button === 1 || e.button === 2 || e.altKey || tool === 'pan' || spaceDownRef.current) {
      draggingRef.current = { mode: 'pan', startX: e.clientX, startY: e.clientY };
      return;
    }

    if (tool === 'laser') {
      laserTrailRef.current.push({ x: rawW.x, y: rawW.y, t: performance.now() });
      draggingRef.current = { mode: 'laser', startX: rawW.x, startY: rawW.y };
      ensureLaserLoop();
      return;
    }

    if (tool === 'eraser') {
      draggingRef.current = { mode: 'erase', startX: rawW.x, startY: rawW.y };
      const hit = hitTestObject(rawW.x, rawW.y, activeTab.objects, 14 / zoom);
      if (hit) {
        updateActiveObjects((prev) =>
          prev.filter((o) => o.id !== hit.id && o.fromId !== hit.id && o.toId !== hit.id)
        );
      }
      return;
    }

    if (tool === 'select') {
      // First check resize/endpoint handles on currently selected object
      if (selectedObj) {
        const handle = hitTestHandle(rawW.x, rawW.y, selectedObj, activeTab.objects, zoom);
        if (handle) {
          draggingRef.current = {
            mode: 'resize',
            startX: rawW.x,
            startY: rawW.y,
            origObj: structuredClone(selectedObj),
            handle,
            historyPushed: false,
          };
          return;
        }
      }

      const hit = hitTestObject(rawW.x, rawW.y, activeTab.objects, 12 / zoom);
      setSelectedId(hit ? hit.id : null);
      if (hit) {
        setColor(hit.color);
        setStrokeSize(hit.size);
        if (hit.strokeStyle) setStrokeStyle(hit.strokeStyle);
        setFillShape(Boolean(hit.fill));
        draggingRef.current = {
          mode: 'move',
          startX: rawW.x,
          startY: rawW.y,
          origObj: structuredClone(hit),
          historyPushed: false,
        };
      } else {
        draggingRef.current = { mode: 'pan', startX: e.clientX, startY: e.clientY };
      }
      return;
    }

    const w = snapToGridPoint(rawW.x, rawW.y, snapGrid);

    if (tool === 'text' || tool === 'sticky' || tool === 'mindmap' || tool === 'formula') {
      setEditorValue(tool === 'formula' ? '\\frac{-b \\pm \\sqrt{\\Delta}}{2a}' : tool === 'mindmap' ? 'Đạo hàm' : '');
      setEditorModal({ mode: tool, x: w.x, y: w.y, initialValue: '' });
      return;
    }

    if (tool === 'connector') {
      const hitStart = hitTestObject(rawW.x, rawW.y, activeTab.objects, 12 / zoom);
      draftRef.current = {
        id: `conn_${Date.now()}`,
        type: 'connector',
        x: w.x,
        y: w.y,
        x2: w.x,
        y2: w.y,
        fromId: hitStart && isConnectableType(hitStart.type) ? hitStart.id : undefined,
        color,
        size: strokeSize,
        strokeStyle,
      };
      draggingRef.current = { mode: 'draw', startX: w.x, startY: w.y };
      return;
    }

    draftRef.current = {
      id: `${tool}_${Date.now()}`,
      type: tool,
      x: w.x,
      y: w.y,
      w: 0,
      h: 0,
      x2: w.x,
      y2: w.y,
      points: tool === 'pen' || tool === 'highlighter' ? [{ x: rawW.x, y: rawW.y }] : undefined,
      color,
      size: strokeSize,
      strokeStyle,
      fill: fillShape,
    };
    draggingRef.current = { mode: 'draw', startX: w.x, startY: w.y };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = draggingRef.current;
    if (!drag) return;

    if (drag.mode === 'pan') {
      const dx = (e.clientX - drag.startX) / zoom;
      const dy = (e.clientY - drag.startY) / zoom;
      drag.startX = e.clientX;
      drag.startY = e.clientY;
      setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
      return;
    }

    const rawW = toWorld(e);

    if (drag.mode === 'laser') {
      laserTrailRef.current.push({ x: rawW.x, y: rawW.y, t: performance.now() });
      ensureLaserLoop();
      return;
    }

    if (drag.mode === 'erase') {
      const hit = hitTestObject(rawW.x, rawW.y, activeTab.objects, 14 / zoom);
      if (hit) {
        updateActiveObjects((prev) =>
          prev.filter((o) => o.id !== hit.id && o.fromId !== hit.id && o.toId !== hit.id)
        );
      }
      return;
    }

    if (drag.mode === 'move' && drag.origObj) {
      const dx = rawW.x - drag.startX;
      const dy = rawW.y - drag.startY;
      const orig = drag.origObj;
      const shouldPush = !drag.historyPushed;
      drag.historyPushed = true;
      updateActiveObjects(
        (prev) =>
          prev.map((o) => {
            if (o.id !== orig.id) return o;
            const snapped = snapToGridPoint(orig.x + dx, orig.y + dy, snapGrid);
            const sdx = snapped.x - orig.x;
            const sdy = snapped.y - orig.y;
            return {
              ...o,
              x: orig.x + sdx,
              y: orig.y + sdy,
              x2: orig.x2 !== undefined ? orig.x2 + sdx : undefined,
              y2: orig.y2 !== undefined ? orig.y2 + sdy : undefined,
              points: orig.points?.map((p) => ({ x: p.x + sdx, y: p.y + sdy })),
            };
          }),
        shouldPush
      );
      return;
    }

    if (drag.mode === 'resize' && drag.origObj && drag.handle) {
      const orig = drag.origObj;
      const handle = drag.handle;
      const w = snapToGridPoint(rawW.x, rawW.y, snapGrid);
      const shouldPush = !drag.historyPushed;
      drag.historyPushed = true;

      updateActiveObjects(
        (prev) =>
          prev.map((o) => {
            if (o.id !== orig.id) return o;
            if (handle === 'start') {
              const pt = e.shiftKey ? snapAngle(orig.x2 ?? orig.x, orig.y2 ?? orig.y, w.x, w.y) : w;
              return { ...o, x: pt.x, y: pt.y };
            }
            if (handle === 'end') {
              const pt = e.shiftKey ? snapAngle(orig.x, orig.y, w.x, w.y) : w;
              return { ...o, x2: pt.x, y2: pt.y };
            }

            const b = getObjectBounds(orig);
            let left = b.x;
            let top = b.y;
            let right = b.x + b.w;
            let bottom = b.y + b.h;
            if (handle === 'nw') { left = w.x; top = w.y; }
            if (handle === 'ne') { right = w.x; top = w.y; }
            if (handle === 'sw') { left = w.x; bottom = w.y; }
            if (handle === 'se') { right = w.x; bottom = w.y; }

            let nw = Math.max(20, right - left);
            let nh = Math.max(20, bottom - top);
            if (e.shiftKey) {
              const side = Math.max(nw, nh);
              nw = side;
              nh = side;
            }
            return { ...o, x: left, y: top, w: nw, h: nh };
          }),
        shouldPush
      );
      return;
    }

    const d = draftRef.current;
    if (!d) return;

    if (d.points) {
      d.points.push({ x: rawW.x, y: rawW.y });
    } else if (isLineLike(d.type)) {
      const snappedPt = snapToGridPoint(rawW.x, rawW.y, snapGrid);
      if (e.shiftKey) {
        const res = snapAngle(d.x, d.y, snappedPt.x, snappedPt.y, 15);
        d.x2 = res.x;
        d.y2 = res.y;
        setMeasureHint(`L = ${Math.round(res.length)}px • ∠${res.angleDeg}° (Shift)`);
      } else {
        d.x2 = snappedPt.x;
        d.y2 = snappedPt.y;
        const dist = Math.hypot(d.x2 - d.x, d.y2 - d.y);
        const deg = Math.round(((-Math.atan2(d.y2 - d.y, d.x2 - d.x) * 180) / Math.PI + 360) % 360);
        setMeasureHint(`L = ${Math.round(dist)}px • ∠${deg}°`);
      }
      if (d.type === 'connector') {
        const hitEnd = hitTestObject(rawW.x, rawW.y, activeTab.objects, 14 / zoom);
        d.toId = hitEnd && hitEnd.id !== d.fromId && isConnectableType(hitEnd.type) ? hitEnd.id : undefined;
      }
    } else {
      const snappedPt = snapToGridPoint(rawW.x, rawW.y, snapGrid);
      let dw = snappedPt.x - drag.startX;
      let dh = snappedPt.y - drag.startY;
      if (e.shiftKey) {
        const side = Math.max(Math.abs(dw), Math.abs(dh));
        dw = (dw < 0 ? -1 : 1) * side;
        dh = (dh < 0 ? -1 : 1) * side;
      }
      d.w = dw;
      d.h = dh;
      setMeasureHint(`${Math.round(Math.abs(dw))} × ${Math.round(Math.abs(dh))}px`);
    }
    drawBoard();
  };

  const onPointerUp = () => {
    setMeasureHint(null);
    if (draftRef.current) {
      const finalObj = draftRef.current;
      draftRef.current = null;
      const isTinyShape =
        !finalObj.points &&
        !isLineLike(finalObj.type) &&
        Math.abs(finalObj.w || 0) < 4 &&
        Math.abs(finalObj.h || 0) < 4;
      const isTinyLine =
        isLineLike(finalObj.type) &&
        Math.hypot((finalObj.x2 ?? finalObj.x) - finalObj.x, (finalObj.y2 ?? finalObj.y) - finalObj.y) < 3;

      if (!isTinyShape && !isTinyLine) {
        updateActiveObjects((prev) => [...prev, finalObj]);
      }
    }
    draggingRef.current = null;
  };

  const onCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const w = toWorld(e);
    const hit = hitTestObject(w.x, w.y, activeTab.objects, 12 / zoom);
    if (hit) {
      openEditorForObject(hit);
    }
  };

  const handleImportImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const probe = new Image();
      probe.onload = () => {
        const w = Math.min(500, probe.width || 380);
        const h = Math.round((w / (probe.width || 380)) * (probe.height || 260));
        updateActiveObjects((prev) => [
          ...prev,
          { id: `img_${Date.now()}`, type: 'image', x: 80 - pan.x, y: 80 - pan.y, w, h, color, size: 1, dataUrl },
        ]);
        toast(`Đã chèn ảnh "${file.name}" lên bảng!`, 'success');
      };
      probe.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleImportPdf = async (file: File) => {
    try {
      const [pdfjs, workerMod] = await Promise.all([
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
      ]);
      pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
      const buf = await file.arrayBuffer();
      const doc = await pdfjs.getDocument({ data: buf }).promise;
      const newImgs: WBObject[] = [];
      let yCursor = 40 - pan.y;
      const maxPages = Math.min(doc.numPages, 12);
      for (let p = 1; p <= maxPages; p++) {
        const page = await doc.getPage(p);
        const vp = page.getViewport({ scale: 1.5 });
        const off = document.createElement('canvas');
        off.width = vp.width;
        off.height = vp.height;
        await page.render({ canvasContext: off.getContext('2d')!, viewport: vp }).promise;
        newImgs.push({
          id: `pdf_${Date.now()}_${p}`,
          type: 'image',
          x: 60 - pan.x,
          y: yCursor,
          w: Math.min(680, vp.width),
          h: Math.round((Math.min(680, vp.width) / vp.width) * vp.height),
          color: '#0f172a',
          size: 1,
          dataUrl: off.toDataURL('image/webp', 0.82),
        });
        yCursor += Math.round((Math.min(680, vp.width) / vp.width) * vp.height) + 24;
      }
      updateActiveObjects((prev) => [...prev, ...newImgs]);
      toast(`Đã nhập ${maxPages} trang PDF lên bảng trắng!`, 'success');
    } catch (err) {
      toast(`Lỗi nhập PDF: ${err instanceof Error ? err.message : 'Không đọc được tệp'}`, 'error');
    }
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const prevSelected = selectedId;
    setSelectedId(null);
    window.setTimeout(() => {
      // Compose offscreen export canvas that ALSO paints crisp readable formula objects!
      const exp = document.createElement('canvas');
      exp.width = canvas.width;
      exp.height = canvas.height;
      const ectx = exp.getContext('2d');
      if (ectx) {
        ectx.drawImage(canvas, 0, 0);
        const dpr = canvas.width / Math.max(1, canvas.clientWidth || canvas.width);
        const formulas = activeTab.objects.filter((o) => o.type === 'formula');
        if (formulas.length > 0) {
          ectx.save();
          ectx.scale(dpr * zoom, dpr * zoom);
          ectx.translate(pan.x, pan.y);
          for (const f of formulas) {
            const w = f.w || 210;
            const h = f.h || 60;
            const prettyTex = (f.text || '')
              .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
              .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
              .replace(/\\int/g, '∫')
              .replace(/\\sum/g, '∑')
              .replace(/\\infty/g, '∞')
              .replace(/\\pi/g, 'π')
              .replace(/\\le/g, '≤')
              .replace(/\\ge/g, '≥')
              .replace(/\\ne/g, '≠')
              .replace(/\\pm/g, '±')
              .replace(/\\cdot/g, '·')
              .replace(/\\times/g, '×')
              .replace(/\\rightarrow|\\to/g, '→')
              .replace(/\\Rightarrow/g, '⇒')
              .replace(/\\Leftrightarrow/g, '⇔')
              .replace(/[\\{}]/g, '')
              .trim();
            ectx.fillStyle = '#0f172a';
            ectx.font = '700 16px "Times New Roman", "Be Vietnam Pro", serif';
            ectx.textAlign = 'center';
            ectx.textBaseline = 'middle';
            ectx.fillText(prettyTex || 'f(x)', f.x + w / 2, f.y + h / 2, w - 18);
          }
          ectx.restore();
        }
      }
      const url = exp.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeTab.title.replace(/\s+/g, '_')}.png`;
      a.click();
      setSelectedId(prevSelected);
      toast('Đã xuất ảnh PNG bảng trắng (kèm đầy đủ công thức Toán)!', 'success');
    }, 60);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(activeTab, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTab.title.replace(/\s+/g, '_')}.whiteboard.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCycleTheme = () => {
    const order: BoardTheme[] = ['light', 'chalkboard', 'dark'];
    const cur = activeTab.boardTheme || 'light';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    setTabs((prev) => prev.map((t) => (t.id === activeTabId ? { ...t, boardTheme: next } : t)));
    if ((next === 'chalkboard' || next === 'dark') && color === '#0f172a') {
      setColor('#ffffff');
    } else if (next === 'light' && color === '#ffffff') {
      setColor('#0f172a');
    }
    toast(`Đã chuyển sang: ${BOARD_THEMES[next].label}`, 'info');
  };

  const handleCycleGrid = () => {
    const order: GridMode[] = ['dot', 'grid', 'lined', 'none'];
    const labels: Record<GridMode, string> = {
      dot: 'Lưới chấm bi',
      grid: 'Lưới ô vuông',
      lined: 'Giấy kẻ ngang',
      none: 'Nền trơn không lưới',
    };
    const next = order[(order.indexOf(activeTab.gridMode) + 1) % order.length];
    setTabs((prev) => prev.map((t) => (t.id === activeTabId ? { ...t, gridMode: next } : t)));
    toast(`Kiểu nền: ${labels[next]}`, 'info');
  };

  const handlePickRandom = () => {
    audioEngine.play('spin');
    const names = pickerNames
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const pool =
      names.length > 0
        ? names
        : Array.from(
            { length: Math.max(1, pickerMax - pickerMin + 1) },
            (_, i) => `Số ${pickerMin + i}`
          );

    const candidates = pickerNoRepeat ? pool.filter((item) => !pickerUsed.includes(item)) : pool;
    if (candidates.length === 0) {
      toast('Đã quay hết danh sách! Bấm "Đặt lại" để quay vòng mới.', 'info');
      return;
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    setPickerResult(chosen);
    if (pickerNoRepeat) {
      setPickerUsed((prev) => [...prev, chosen]);
    }
  };

  const formulaObjects = useMemo(
    () => activeTab.objects.filter((o) => o.type === 'formula'),
    [activeTab.objects]
  );

  const canvasCursorClass =
    tool === 'pan'
      ? 'cursor-grab active:cursor-grabbing'
      : tool === 'select'
        ? 'cursor-default'
        : tool === 'eraser'
          ? 'cursor-cell'
          : 'cursor-crosshair';

  const primaryTools: Array<{ id: ToolType; icon: React.ElementType; label: string }> = [
    { id: 'select', icon: MousePointer2, label: 'Chọn / Di chuyển / Co giãn (V)' },
    { id: 'pan', icon: Hand, label: 'Kéo bảng (H hoặc giữ Space)' },
    { id: 'pen', icon: Pen, label: 'Bút vẽ mượt (P)' },
    { id: 'highlighter', icon: Highlighter, label: 'Bút dạ quang' },
    { id: 'laser', icon: Radio, label: 'Tia laser trình chiếu (K)' },
    { id: 'eraser', icon: Eraser, label: 'Cục tẩy kéo liên tục (E)' },
  ];

  const lineTools: Array<{ id: ToolType; icon: React.ElementType; label: string }> = [
    { id: 'line', icon: Minus, label: 'Đoạn thẳng (L • Giữ Shift khóa 15°)' },
    { id: 'arrow', icon: MoveUpRight, label: 'Mũi tên / Vector (A)' },
    { id: 'double_arrow', icon: MoveHorizontal, label: 'Mũi tên 2 chiều / Đo kích thước' },
  ];

  const annotationTools: Array<{ id: ToolType; icon: React.ElementType; label: string }> = [
    { id: 'text', icon: Type, label: 'Văn bản & Ký hiệu Toán (T)' },
    { id: 'formula', icon: Sigma, label: 'Công thức Toán KaTeX (F)' },
    { id: 'sticky', icon: StickyNote, label: 'Giấy nhớ dán (S)' },
    { id: 'mindmap', icon: GitBranch, label: 'Sơ đồ tư duy (M)' },
    { id: 'connector', icon: Link2, label: 'Đường nối thông minh (C)' },
  ];

  return (
    <div
      className={`flex flex-col ${compact ? 'h-full' : 'h-[calc(100vh-110px)]'} rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg relative`}
    >
      {bellFlash && <div className="absolute inset-0 z-30 bg-amber-400/35 pointer-events-none animate-pulse" />}

      {/* Top Tabs & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-900 text-white text-xs">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((t) => (
            <div
              key={t.id}
              onClick={() => setActiveTabId(t.id)}
              onDoubleClick={() => {
                setRenamingTabId(t.id);
                setRenameText(t.title);
              }}
              title="Nhấp đúp để đổi tên bảng"
              className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer select-none ${
                t.id === activeTabId ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {renamingTabId === t.id ? (
                <input
                  autoFocus
                  value={renameText}
                  onChange={(e) => setRenameText(e.target.value)}
                  onBlur={() => {
                    const nextTitle = renameText.trim() || t.title;
                    setTabs((prev) => prev.map((x) => (x.id === t.id ? { ...x, title: nextTitle } : x)));
                    setRenamingTabId(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                  }}
                  className="bg-slate-950/60 text-white px-1 rounded w-20 outline-none"
                />
              ) : (
                <span>{t.title}</span>
              )}
              {tabs.length > 1 && (
                <X
                  className="w-3 h-3 hover:text-rose-400"
                  onClick={(e) => {
                    e.stopPropagation();
                    const next = tabs.filter((x) => x.id !== t.id);
                    setTabs(next);
                    idb.whiteboardSessions.delete(t.id).catch(() => {});
                    if (activeTabId === t.id) setActiveTabId(next[0].id);
                  }}
                />
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              const id = `tab_${Date.now()}`;
              setTabs((prev) => [
                ...prev,
                { id, title: `Bảng ${prev.length + 1}`, objects: [], gridMode: 'dot', boardTheme: activeTab.boardTheme },
              ]);
              setActiveTabId(id);
            }}
            className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700"
            title="Thêm thẻ bảng mới"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {timerSec > 0 && (
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="px-2.5 py-1 rounded-lg bg-rose-600 font-mono font-bold"
              title="Bấm để tạm dừng / tiếp tục"
            >
              ⏱ {Math.floor(timerSec / 60)}:{String(timerSec % 60).padStart(2, '0')}
            </button>
          )}
          <button type="button" onClick={() => setTimerModal(true)} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700" title="Đồng hồ đếm ngược">
            <Timer className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={triggerBell} className="p-1.5 rounded-lg bg-amber-600 hover:bg-amber-500" title="Chuông tập trung (B)">
            <Bell className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setPickerModal(true)} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700" title="Quay số / Gọi tên ngẫu nhiên">
            <Dices className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-700 mx-0.5" />

          <button
            type="button"
            onClick={() => {
              setSnapGrid((s) => !s);
              toast(!snapGrid ? 'Đã bật bắt điểm lưới (Snap to Grid)' : 'Đã tắt bắt điểm lưới', 'info');
            }}
            className={`p-1.5 rounded-lg transition ${snapGrid ? 'bg-indigo-600 text-white' : 'bg-slate-800 hover:bg-slate-700'}`}
            title="Bật/tắt bắt điểm theo lưới (Snap to Grid)"
          >
            <Magnet className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleCycleGrid}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700"
            title="Đổi lưới: Chấm / Ô vuông / Kẻ ngang / Trống"
          >
            <Grid3X3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleCycleTheme}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700"
            title={`Đổi màu nền bảng (Hiện tại: ${themeCfg.label})`}
          >
            <Palette className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-700 mx-0.5" />

          <label className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer" title="Chèn ảnh từ máy tính">
            <ImagePlus className="w-3.5 h-3.5" />
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImportImage(f);
                e.currentTarget.value = '';
              }}
            />
          </label>
          <label className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer" title="Nhập PDF đa trang lên bảng">
            <FileUp className="w-3.5 h-3.5" />
            <input
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImportPdf(f);
                e.currentTarget.value = '';
              }}
            />
          </label>
          <button type="button" onClick={handleExportPng} className="p-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600" title="Xuất bảng ra ảnh PNG">
            <ImageDown className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={handleExportJson} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700" title="Lưu .whiteboard.json">
            <Download className="w-3.5 h-3.5" />
          </button>
          <label className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer" title="Mở .whiteboard.json">
            <Upload className="w-3.5 h-3.5" />
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                f.text().then((txt) => {
                  const parsed = JSON.parse(txt) as WBTab;
                  if (Array.isArray(parsed.objects)) {
                    updateActiveObjects(() => parsed.objects);
                    toast('Đã nạp bảng trắng từ tệp JSON!', 'success');
                  }
                });
                e.currentTarget.value = '';
              }}
            />
          </label>

          <div className="h-4 w-px bg-slate-700 mx-0.5" />

          <button type="button" onClick={handleUndo} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700" title="Hoàn tác (Ctrl+Z)">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={handleRedo} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700" title="Làm lại (Ctrl+Y)">
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setZoom((z) => Math.max(0.25, z - 0.15))} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700" title="Thu nhỏ">
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono w-10 text-center">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(3, z + 0.15))} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700" title="Phóng to">
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700" title="Đặt lại góc nhìn 100%">
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeTab.objects.length === 0) return;
              updateActiveObjects(() => []);
              setSelectedId(null);
            }}
            className="p-1.5 rounded-lg bg-rose-700 hover:bg-rose-600"
            title="Xóa sạch bảng"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setHelpModal(true)} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700" title="Hướng dẫn & Phím tắt">
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Drawing Area */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left Vertical Tool Rail */}
        <div className="w-12 bg-slate-100 dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 flex flex-col items-center py-2 gap-1 overflow-y-auto shrink-0 z-20">
          {primaryTools.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTool(id);
                setShapeMenuOpen(false);
              }}
              title={label}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition ${
                tool === id
                  ? id === 'laser'
                    ? 'bg-rose-600 text-white shadow'
                    : 'bg-indigo-600 text-white shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}

          <div className="w-7 h-px bg-slate-300 dark:bg-slate-800 my-0.5" />

          {lineTools.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTool(id);
                setShapeMenuOpen(false);
              }}
              title={label}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition ${
                tool === id
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}

          {/* Shapes 2D / 3D / Oxy / Oxyz Popover Trigger */}
          <button
            type="button"
            onClick={() => {
              if (!ALL_SHAPE_TOOLS.has(tool)) {
                setTool(lastShapeTool);
              }
              setShapeMenuOpen((o) => !o);
            }}
            title="Hình học 2D, Hệ trục Oxy/Oxyz & Hình không gian 3D (tự động nét đứt)"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition relative ${
              ALL_SHAPE_TOOLS.has(tool)
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Shapes className="w-4 h-4" />
            <span className="absolute bottom-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400" />
          </button>

          <div className="w-7 h-px bg-slate-300 dark:bg-slate-800 my-0.5" />

          {annotationTools.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTool(id);
                setShapeMenuOpen(false);
              }}
              title={label}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition ${
                tool === id
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>

        {/* Shapes 2D / 3D / Coordinate Axes Popover */}
        {shapeMenuOpen && (
          <div className="absolute left-14 top-16 z-30 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                Hình học 2D, 3D & Hệ trục
              </span>
              <button
                type="button"
                onClick={() => setShapeMenuOpen(false)}
                className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {SHAPE_GROUPS.map((group) => (
              <div key={group.title} className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {group.title}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      title={item.label}
                      onClick={() => {
                        setTool(item.id);
                        setLastShapeTool(item.id);
                        setShapeMenuOpen(false);
                      }}
                      className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border text-[10px] font-semibold transition ${
                        tool === item.id
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow'
                          : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                      }`}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-5 h-5"
                      >
                        {item.svg}
                      </svg>
                      <span className="truncate w-full text-center">{item.shortLabel}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Infinite Canvas */}
        <div ref={boxRef} className="flex-1 relative overflow-hidden">
          <canvas
            ref={canvasRef}
            className={`w-full h-full block touch-none ${canvasCursorClass}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onDoubleClick={onCanvasDoubleClick}
            onContextMenu={(e) => e.preventDefault()}
            onWheel={(e) => {
              e.preventDefault();
              setZoom((z) => Math.max(0.2, Math.min(3, z * (e.deltaY < 0 ? 1.08 : 0.92))));
            }}
          />

          {/* Crisp World-Space KaTeX Formula Overlays */}
          {formulaObjects.length > 0 && (
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {formulaObjects.map((f) => {
                const screenX = (f.x + pan.x) * zoom;
                const screenY = (f.y + pan.y) * zoom;
                return (
                  <div
                    key={f.id}
                    style={{
                      transform: `translate(${screenX}px, ${screenY}px) scale(${zoom})`,
                      transformOrigin: 'top left',
                      width: f.w || 210,
                      minHeight: f.h || 60,
                      color: f.color,
                    }}
                    className="absolute top-0 left-0 flex items-center justify-center px-3 py-1.5 select-none"
                    dangerouslySetInnerHTML={{ __html: renderLatexSafe(f.text || '') }}
                  />
                );
              })}
            </div>
          )}

          {/* Live Geometry Measurement / Angle Hint */}
          {measureHint && (
            <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-slate-900/85 text-white text-[11px] font-mono font-bold shadow-lg pointer-events-none">
              {measureHint}
            </div>
          )}

          {/* Active Stroke Indicator Pill (top-left hint when dashed/snap active) */}
          {(strokeStyle !== 'solid' || snapGrid) && (
            <div className="absolute top-3 left-3 flex items-center gap-1.5 pointer-events-none">
              {strokeStyle !== 'solid' && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-600/90 text-white text-[10px] font-bold shadow">
                  {STROKE_STYLE_OPTIONS.find((s) => s.id === strokeStyle)?.label}
                </span>
              )}
              {snapGrid && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-600/90 text-white text-[10px] font-bold shadow">
                  Bắt lưới
                </span>
              )}
            </div>
          )}

          {/* Quick Selection Action Bar (shown when an object is selected) */}
          {selectedObj && (
            <div className="absolute bottom-16 left-1/2 -translate-x-1/2 bg-slate-900/95 text-white rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 shadow-xl text-[11px] z-20 border border-slate-700">
              {(selectedObj.type === 'text' ||
                selectedObj.type === 'sticky' ||
                selectedObj.type === 'mindmap' ||
                selectedObj.type === 'formula') && (
                <button
                  type="button"
                  onClick={() => openEditorForObject(selectedObj)}
                  className="px-2 py-1 rounded-lg hover:bg-slate-700 flex items-center gap-1 font-semibold"
                  title="Sửa nội dung (hoặc nhấp đúp)"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Sửa
                </button>
              )}
              <button
                type="button"
                onClick={handleDuplicateSelected}
                className="px-2 py-1 rounded-lg hover:bg-slate-700 flex items-center gap-1 font-semibold"
                title="Nhân bản (Ctrl+D)"
              >
                <Copy className="w-3.5 h-3.5" /> Nhân bản
              </button>
              <button
                type="button"
                onClick={() => handleReorderSelected('front')}
                className="p-1 rounded-lg hover:bg-slate-700"
                title="Đưa lên trên cùng"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleReorderSelected('back')}
                className="p-1 rounded-lg hover:bg-slate-700"
                title="Đưa xuống dưới cùng"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 flex items-center gap-1 font-semibold"
                title="Xóa đối tượng (Delete)"
              >
                <Trash2 className="w-3.5 h-3.5" /> Xóa
              </button>
            </div>
          )}

          {/* Bottom Floating Color, Stroke Style & Thickness Dock */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[96%] tbs-glass rounded-2xl px-3 py-2 flex flex-wrap items-center justify-center gap-2 shadow-xl z-20">
            {/* Colors + Custom Color Picker */}
            <div className="flex items-center gap-1.5">
              {PALETTE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => applyColor(c)}
                  title={c}
                  className={`w-5 h-5 rounded-full transition border border-slate-300 dark:border-slate-600 ${
                    color === c ? 'ring-2 ring-offset-2 ring-indigo-600 scale-110' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <label
                title="Chọn màu tùy chỉnh"
                className="w-5 h-5 rounded-full overflow-hidden border border-slate-400 cursor-pointer flex items-center justify-center bg-gradient-to-tr from-rose-500 via-amber-400 to-indigo-500"
              >
                <input
                  type="color"
                  value={color}
                  onChange={(e) => applyColor(e.target.value)}
                  className="opacity-0 w-full h-full cursor-pointer"
                />
              </label>
            </div>

            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700" />

            {/* Stroke Style Selector: Solid / Dashed / Dotted / Dash-Dot */}
            <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-slate-800/80 p-0.5 rounded-xl">
              {STROKE_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyStrokeStyle(opt.id)}
                  title={opt.label}
                  className={`px-2 py-1 rounded-lg flex items-center justify-center transition ${
                    strokeStyle === opt.id
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
                  }`}
                >
                  <svg viewBox="0 0 28 8" className="w-6 h-2.5">
                    <line
                      x1="1"
                      y1="4"
                      x2="27"
                      y2="4"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeDasharray={opt.dashPreview || undefined}
                    />
                  </svg>
                </button>
              ))}
            </div>

            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700" />

            {/* Stroke Size Slider + Number */}
            <div className="flex items-center gap-1.5">
              <input
                type="range"
                min={1}
                max={16}
                value={strokeSize}
                onChange={(e) => applyStrokeSize(Number(e.target.value))}
                className="w-16 sm:w-20 accent-indigo-600"
                title="Độ dày nét"
              />
              <span className="text-[11px] font-mono font-bold w-5 text-center text-slate-700 dark:text-slate-200">
                {strokeSize}
              </span>
            </div>

            {/* Fill Shape Toggle */}
            <label className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer select-none text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={fillShape}
                onChange={(e) => applyFillShape(e.target.checked)}
                className="accent-indigo-600"
              />
              Tô màu
            </label>
          </div>
        </div>
      </div>

      {/* Inline Text / Sticky / Mindmap / KaTeX Formula Editor Modal */}
      {editorModal && (
        <div className="absolute inset-0 z-40 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 w-full max-w-md space-y-3 shadow-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {editorModal.mode === 'formula'
                  ? 'Chèn công thức Toán học (LaTeX / KaTeX)'
                  : editorModal.mode === 'sticky'
                    ? 'Nội dung giấy nhớ'
                    : editorModal.mode === 'mindmap'
                      ? 'Tên nút sơ đồ tư duy'
                      : 'Nhập văn bản & ký hiệu Toán học'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorModal(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editorModal.mode === 'formula' ? (
              <>
                <div className="flex flex-wrap gap-1">
                  {QUICK_LATEX_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => setEditorValue(tpl.latex)}
                      className="px-2 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200 text-[11px] font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
                <textarea
                  autoFocus
                  rows={3}
                  value={editorValue}
                  onChange={(e) => setEditorValue(e.target.value)}
                  placeholder="Ví dụ: \int_{0}^{1} x^2\,dx = \frac{1}{3}"
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-xs"
                />
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 min-h-[56px] flex items-center justify-center overflow-x-auto">
                  <div dangerouslySetInnerHTML={{ __html: renderLatexSafe(editorValue) }} />
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                  {QUICK_MATH_SYMBOLS.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => setEditorValue((v) => v + sym)}
                      className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-900 text-xs font-bold"
                    >
                      {sym}
                    </button>
                  ))}
                </div>
                <textarea
                  autoFocus
                  rows={3}
                  value={editorValue}
                  onChange={(e) => setEditorValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      commitEditorModal();
                    }
                  }}
                  placeholder="Nhập nội dung... (Ctrl+Enter để chèn nhanh)"
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                />
              </>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditorModal(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={commitEditorModal}
                className="px-4 py-2 rounded-xl text-xs font-bold tbs-btn-primary"
              >
                {editorModal.editingId ? 'Cập nhật' : 'Chèn lên bảng'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Timer Modal */}
      {timerModal && (
        <div className="absolute inset-0 z-40 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 w-72 space-y-3 shadow-2xl">
            <h3 className="font-bold text-sm">Đồng hồ đếm ngược lớp học</h3>
            <input
              type="number"
              min={1}
              max={120}
              value={timerMins}
              onChange={(e) => setTimerMins(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-transparent text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setTimerSec(timerMins * 60);
                  setTimerRunning(true);
                  setTimerModal(false);
                }}
                className="flex-1 py-2 rounded-xl text-xs font-bold tbs-btn-primary"
              >
                Bắt đầu
              </button>
              <button type="button" onClick={() => setTimerModal(false)} className="px-3 py-2 rounded-xl text-xs border">
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Random Picker Modal (with No-Repeat Pool) */}
      {pickerModal && (
        <div className="absolute inset-0 z-40 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 w-80 space-y-3 shadow-2xl">
            <h3 className="font-bold text-sm">Quay số / Gọi tên ngẫu nhiên</h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={pickerMin}
                onChange={(e) => setPickerMin(Number(e.target.value))}
                className="px-2 py-1.5 rounded-lg border dark:border-slate-700 bg-transparent text-xs"
                placeholder="Từ"
              />
              <input
                type="number"
                value={pickerMax}
                onChange={(e) => setPickerMax(Number(e.target.value))}
                className="px-2 py-1.5 rounded-lg border dark:border-slate-700 bg-transparent text-xs"
                placeholder="Đến"
              />
            </div>
            <textarea
              value={pickerNames}
              onChange={(e) => setPickerNames(e.target.value)}
              rows={3}
              placeholder="Hoặc dán danh sách tên học sinh (mỗi dòng 1 tên)..."
              className="w-full p-2 rounded-lg border dark:border-slate-700 bg-transparent text-xs"
            />
            <div className="flex items-center justify-between text-[11px]">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pickerNoRepeat}
                  onChange={(e) => setPickerNoRepeat(e.target.checked)}
                  className="accent-indigo-600"
                />
                Không lặp lại ({pickerUsed.length} đã gọi)
              </label>
              {pickerUsed.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPickerUsed([]);
                    setPickerResult('');
                  }}
                  className="text-indigo-600 hover:underline font-semibold"
                >
                  Đặt lại
                </button>
              )}
            </div>
            {pickerResult && (
              <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-center font-black text-indigo-700 dark:text-indigo-200 text-lg">
                🎯 {pickerResult}
              </div>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={handlePickRandom} className="flex-1 py-2 rounded-xl text-xs font-bold tbs-btn-primary">
                Quay ngay
              </button>
              {pickerResult && (
                <button
                  type="button"
                  onClick={() => {
                    updateActiveObjects((prev) => [
                      ...prev,
                      {
                        id: `pick_${Date.now()}`,
                        type: 'sticky',
                        x: 120 - pan.x,
                        y: 120 - pan.y,
                        w: 200,
                        h: 90,
                        color: '#4f46e5',
                        size: 2,
                        text: `🎯 ${pickerResult}`,
                      },
                    ]);
                    setPickerModal(false);
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white"
                >
                  Gửi ra bảng
                </button>
              )}
              <button type="button" onClick={() => setPickerModal(false)} className="px-2.5 py-2 rounded-xl text-xs border">
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help / Shortcuts Modal */}
      {helpModal && (
        <div className="absolute inset-0 z-40 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 w-full max-w-lg space-y-3 shadow-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Phím tắt & Mẹo sử dụng Bảng Trắng V4</h3>
              <button type="button" onClick={() => setHelpModal(false)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs space-y-2 text-slate-700 dark:text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
              <p><b>Kiểu nét vẽ:</b> Bấm phím <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono">D</kbd> để bật/tắt nhanh <b>đường nét đứt</b>, hoặc chọn Nét liền / Nét đứt / Nét chấm / Gạch-chấm ở thanh Dock phía dưới.</p>
              <p><b>Vẽ hình chuẩn:</b> Giữ phím <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono">Shift</kbd> khi kéo đoạn thẳng/mũi tên để khóa góc bội 15°; giữ Shift khi vẽ HCN/Elip để tạo Hình vuông / Hình tròn chuẩn.</p>
              <p><b>Hình không gian 3D:</b> Mở nút <b>Hình học 2D/3D</b> bên trái để vẽ nhanh Hình hộp, Hình chóp, Hình trụ, Hình nón, Hình cầu (tự động nét đứt cho cạnh khuất) và hệ trục <b>Oxy / Oxyz</b>.</p>
              <p><b>Công cụ nhanh:</b> <kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">V</kbd> Chọn · <kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">H</kbd>/<kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">Space</kbd> Kéo bảng · <kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">P</kbd> Bút · <kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">K</kbd> Tia Laser · <kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">E</kbd> Tẩy · <kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">L</kbd> Đoạn thẳng · <kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">A</kbd> Mũi tên · <kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">T</kbd> Chữ · <kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">F</kbd> Công thức KaTeX · <kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">C</kbd> Đường nối · <kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">B</kbd> Chuông.</p>
              <p><b>Chỉnh sửa:</b> Nhấp đúp vào Chữ / Công thức / Giấy nhớ để sửa; kéo 4 góc (hoặc 2 đầu đoạn thẳng) để thay đổi kích thước; <kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">Ctrl+D</kbd> nhân bản · <kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">Delete</kbd> xóa · <kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">Ctrl+Z</kbd>/<kbd className="px-1 rounded bg-slate-200 dark:bg-slate-800 font-mono">Ctrl+Y</kbd> hoàn tác/làm lại.</p>
              <p><b>Thẻ bảng:</b> Nhấp đúp vào tên thẻ (ví dụ <i>Bảng 1</i>) để đổi tên.</p>
            </div>
            <div className="flex justify-end">
              <button type="button" onClick={() => setHelpModal(false)} className="px-4 py-2 rounded-xl text-xs font-bold tbs-btn-primary">
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

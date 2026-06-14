import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { cityApi } from '../api';
import { useAppStore } from '../store/appStore';
import { useSkillCooldown } from '../hooks/useSkillCooldown';
import type { City, Building, BuildingType, CityStyle, Position, CityMetrics, CityEvent } from '@shared/types';
import { BUILDING_STATS, COLORS, GRID_SIZE } from '@shared';
import '../styles/editor.css';

const BUILDING_OPTIONS: { type: BuildingType; label: string; icon: string; desc: string }[] = [
  { type: 'residential', label: '住宅区', icon: '🏠', desc: '市民居住区域' },
  { type: 'commercial', label: '商业区', icon: '🏪', desc: '商业贸易中心' },
  { type: 'magic_tower', label: '魔法塔', icon: '🗼', desc: '魔力供给核心' },
  { type: 'park', label: '公园', icon: '🌳', desc: '绿化美化区域' },
  { type: 'road', label: '道路', icon: '🛣️', desc: '交通基础设施' },
];

const STYLE_LIST: CityStyle[] = ['classical', 'elven', 'elemental'];
const STYLE_LABELS: Record<CityStyle, string> = {
  classical: '古典',
  elven: '精灵',
  elemental: '元素',
};

const CELL_SIZE = 32;

export default function CityEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [city, setCity] = useState<City | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState<BuildingType>('road');
  const [selectedStyle, setSelectedStyle] = useState<CityStyle>('classical');
  const [selectedBuilding, setSelectedBuilding] = useState<Building | null>(null);
  const [hoverCell, setHoverCell] = useState<Position | null>(null);
  const [placingMode, setPlacingMode] = useState(true);
  const [teleportMode, setTeleportMode] = useState(false);
  const [newEventIds, setNewEventIds] = useState<Set<string>>(new Set());
  const [removedEvents, setRemovedEvents] = useState<CityEvent[]>([]);
  const [prevMetrics, setPrevMetrics] = useState<CityMetrics | null>(null);
  const prevEventIdsRef = useRef<Set<string>>(new Set());
  const diffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { addNotification, user } = useAppStore();
  const { getSkill, triggerCooldown, formatRemaining } = useSkillCooldown();

  useEffect(() => {
    if (id) {
      loadCity();
    }
  }, [id]);

  useEffect(() => {
    if (city) {
      setSelectedStyle(city.style);
    }
  }, [city]);

  useEffect(() => {
    if (!city || city.events.length === 0) return;

    const currentIds = new Set(city.events.map(e => e.id));
    const prevIds = prevEventIdsRef.current;

    if (prevIds.size > 0) {
      const newOnes = city.events.filter(e => !prevIds.has(e.id));
      if (newOnes.length > 0) {
        const newIds = new Set(newOnes.map(e => e.id));
        setNewEventIds(newIds);

        newOnes.forEach(evt => {
          const type = evt.type === 'traffic_jam' ? 'warning'
            : evt.type === 'magic_depletion' ? 'error'
            : 'success';
          addNotification(type, evt.message);
        });

        setTimeout(() => {
          setNewEventIds(new Set());
        }, 3000);
      }
    }

    prevEventIdsRef.current = currentIds;
  }, [city?.events]);

  const loadCity = async () => {
    setLoading(true);
    try {
      const data = await cityApi.get(id!);
      setCity(data);
    } catch (e) {
      addNotification('error', '加载城市失败');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !city) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const totalSize = GRID_SIZE * CELL_SIZE;
    ctx.clearRect(0, 0, totalSize, totalSize);

    const bgStyle = city.style === 'elven' ? '#0a1f0a' : city.style === 'elemental' ? '#0a0a1f' : '#1a0f0a';
    ctx.fillStyle = bgStyle;
    ctx.fillRect(0, 0, totalSize, totalSize);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL_SIZE, 0);
      ctx.lineTo(i * CELL_SIZE, totalSize);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL_SIZE);
      ctx.lineTo(totalSize, i * CELL_SIZE);
      ctx.stroke();
    }

    for (const building of city.buildings) {
      drawBuilding(ctx, building, building.id === selectedBuilding?.id);
    }

    if (hoverCell && placingMode && !teleportMode) {
      drawPreview(ctx, selectedType, selectedStyle, hoverCell);
    }

    if (teleportMode && selectedBuilding && hoverCell) {
      const size = BUILDING_STATS[selectedBuilding.type].size;
      let valid = true;
      for (const b of city.buildings) {
        if (b.id === selectedBuilding.id) continue;
        const bs = BUILDING_STATS[b.type].size;
        const overlap = !(
          hoverCell.x >= b.position.x + bs.w ||
          hoverCell.x + size.w <= b.position.x ||
          hoverCell.y >= b.position.y + bs.h ||
          hoverCell.y + size.h <= b.position.y
        );
        if (overlap) { valid = false; break; }
      }
      if (hoverCell.x < 0 || hoverCell.y < 0 || hoverCell.x + size.w > GRID_SIZE || hoverCell.y + size.h > GRID_SIZE) {
        valid = false;
      }
      drawBuilding(ctx, { ...selectedBuilding, position: hoverCell }, true, valid ? 0.6 : 0.3, valid ? '#22c55e' : '#ef4444');
    }
  }, [city, hoverCell, selectedType, selectedStyle, selectedBuilding, placingMode, teleportMode]);

  useEffect(() => {
    draw();
  }, [draw]);

  const drawBuilding = (
    ctx: CanvasRenderingContext2D,
    building: Building,
    selected = false,
    alpha = 1,
    glowColor?: string
  ) => {
    const stats = BUILDING_STATS[building.type];
    const x = building.position.x * CELL_SIZE;
    const y = building.position.y * CELL_SIZE;
    const w = stats.size.w * CELL_SIZE - 2;
    const h = stats.size.h * CELL_SIZE - 2;

    ctx.globalAlpha = alpha;

    const gradient = ctx.createLinearGradient(x, y, x + w, y + h);
    const baseColor = COLORS[building.type];
    gradient.addColorStop(0, baseColor);
    gradient.addColorStop(1, COLORS[building.style]);

    if (glowColor) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 15;
    }

    ctx.fillStyle = gradient;
    roundRect(ctx, x + 1, y + 1, w, h, 6);
    ctx.fill();

    if (selected) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      roundRect(ctx, x + 1, y + 1, w, h, 6);
      ctx.stroke();
    }

    ctx.shadowBlur = 0;

    ctx.fillStyle = '#fff';
    ctx.font = `${Math.min(w, h) * 0.45}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const iconMap: Record<string, string> = {
      residential: '🏠', commercial: '🏪', magic_tower: '🗼', park: '🌳', road: '═',
    };
    ctx.fillText(iconMap[building.type] || '?', x + w / 2 + 1, y + h / 2 + 1);

    ctx.globalAlpha = 1;
  };

  const drawPreview = (ctx: CanvasRenderingContext2D, type: BuildingType, style: CityStyle, pos: Position) => {
    const stats = BUILDING_STATS[type];
    if (pos.x < 0 || pos.y < 0 || pos.x + stats.size.w > GRID_SIZE || pos.y + stats.size.h > GRID_SIZE) return;

    let overlap = false;
    for (const b of city!.buildings) {
      const bs = BUILDING_STATS[b.type].size;
      const test = !(
        pos.x >= b.position.x + bs.w ||
        pos.x + stats.size.w <= b.position.x ||
        pos.y >= b.position.y + bs.h ||
        pos.y + stats.size.h <= b.position.y
      );
      if (test) { overlap = true; break; }
    }

    drawBuilding(
      ctx,
      { id: 'preview', type, style, position: pos, level: 1 },
      false,
      0.5,
      overlap ? '#ef4444' : '#22c55e'
    );
  };

  const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  const handleCanvasClick = async (e: React.MouseEvent) => {
    if (!city) return;
    const rect = canvasRef.current!.getBoundingClientRect();
    const scaleX = canvasRef.current!.width / rect.width;
    const scaleY = canvasRef.current!.height / rect.height;
    const x = Math.floor(((e.clientX - rect.left) * scaleX) / CELL_SIZE);
    const y = Math.floor(((e.clientY - rect.top) * scaleY) / CELL_SIZE);

    if (teleportMode && selectedBuilding) {
      try {
        const result = await cityApi.teleportBuilding(city.id, selectedBuilding.id, { x, y });
        handleUpdateResult(result);
        setTeleportMode(false);
        setSelectedBuilding(null);
        triggerCooldown('teleport_building', 30000);
        addNotification('success', '建筑瞬移成功！');
      } catch (err: any) {
        addNotification('error', err.response?.data?.error || '瞬移失败');
      }
      return;
    }

    if (placingMode) {
      try {
        const result = await cityApi.addBuilding(city.id, selectedType, selectedStyle, { x, y });
        handleUpdateResult(result);
      } catch (err: any) {
        addNotification('error', err.response?.data?.error || '放置失败');
      }
    } else {
      const clicked = city.buildings.find(b => {
        const s = BUILDING_STATS[b.type].size;
        return x >= b.position.x && x < b.position.x + s.w &&
               y >= b.position.y && y < b.position.y + s.h;
      });
      setSelectedBuilding(clicked || null);
    }
  };

  const handleCanvasMove = (e: React.MouseEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const scaleX = canvasRef.current!.width / rect.width;
    const scaleY = canvasRef.current!.height / rect.height;
    const x = Math.floor(((e.clientX - rect.left) * scaleX) / CELL_SIZE);
    const y = Math.floor(((e.clientY - rect.top) * scaleY) / CELL_SIZE);
    setHoverCell({ x, y });
  };

  const handleDelete = async () => {
    if (!city || !selectedBuilding) return;
    try {
      const result = await cityApi.removeBuilding(city.id, selectedBuilding.id);
      handleUpdateResult(result);
      setSelectedBuilding(null);
      addNotification('success', '建筑已拆除，返还50%金币');
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '拆除失败');
    }
  };

  const handleUpdateResult = (result: { city: City; prevMetrics: CityMetrics | null; newEvents: CityEvent[]; removedEvents: CityEvent[] }) => {
    setCity(result.city);
    if (result.prevMetrics) {
      setPrevMetrics(result.prevMetrics);
    }

    if (result.newEvents.length > 0 || result.removedEvents.length > 0) {
      setNewEventIds(new Set(result.newEvents.map(e => e.id)));
      setRemovedEvents(result.removedEvents);

      result.newEvents.forEach(evt => {
        const type = evt.type === 'traffic_jam' ? 'warning'
          : evt.type === 'magic_depletion' ? 'error'
          : 'success';
        addNotification(type, `✨ 新增事件：${evt.message}`);
      });

      result.removedEvents.forEach(evt => {
        addNotification('info', `✅ 已消除：${evt.message}`);
      });

      if (diffTimerRef.current) clearTimeout(diffTimerRef.current);
      diffTimerRef.current = setTimeout(() => {
        setNewEventIds(new Set());
        setRemovedEvents([]);
        setPrevMetrics(null);
      }, 5000);
    }
  };

  const ScoreDiff = ({ current, prev }: { current: number; prev: number | undefined }) => {
    if (prev === undefined || prev === null) return null;
    const diff = current - prev;
    if (Math.abs(diff) < 0.1) return null;
    const positive = diff > 0;
    return (
      <span className={'score-diff ' + (positive ? 'up' : 'down')}>
        {positive ? '▲' : '▼'} {Math.abs(diff).toFixed(1)}
      </span>
    );
  };

  if (loading) {
    return <div className="loading">加载中...</div>;
  }

  if (!city) {
    return <div className="loading">城市不存在</div>;
  }

  return (
    <div className="editor-page">
      <div className="editor-header">
        <div>
          <button className="back-btn" onClick={() => navigate('/')}>← 返回</button>
          <h1 className="city-title">{city.name}</h1>
          <span className="city-badge" style={{ color: COLORS[city.style] }}>
            {STYLE_LABELS[city.style]}风格
          </span>
        </div>
        <div className="editor-scores">
          <div className="score-item total">
            <span>综合评分</span>
            <strong>
              {city.metrics.totalScore.toFixed(1)}
              <ScoreDiff current={city.metrics.totalScore} prev={prevMetrics?.totalScore} />
            </strong>
          </div>
          <div className="score-item">
            <span>繁荣</span>
            <strong style={{ color: '#fbbf24' }}>
              {city.metrics.prosperity.toFixed(1)}
              <ScoreDiff current={city.metrics.prosperity} prev={prevMetrics?.prosperity} />
            </strong>
          </div>
          <div className="score-item">
            <span>魔力</span>
            <strong style={{ color: '#a78bfa' }}>
              {city.metrics.magicEfficiency.toFixed(1)}
              <ScoreDiff current={city.metrics.magicEfficiency} prev={prevMetrics?.magicEfficiency} />
            </strong>
          </div>
          <div className="score-item">
            <span>满意</span>
            <strong style={{ color: '#34d399' }}>
              {city.metrics.satisfaction.toFixed(1)}
              <ScoreDiff current={city.metrics.satisfaction} prev={prevMetrics?.satisfaction} />
            </strong>
          </div>
        </div>
      </div>

      <div className="editor-body">
        <div className="editor-sidebar">
          <div className="panel">
            <h3>建筑工具</h3>
            <div className="mode-tabs">
              <button
                className={'mode-tab' + (placingMode ? ' active' : '')}
                onClick={() => { setPlacingMode(true); setTeleportMode(false); }}
              >
                🏗️ 放置模式
              </button>
              <button
                className={'mode-tab' + (!placingMode ? ' active' : '')}
                onClick={() => { setPlacingMode(false); setTeleportMode(false); setSelectedBuilding(null); }}
              >
                👆 选择模式
              </button>
            </div>

            {placingMode ? (
              <>
                <div className="form-group">
                  <label>建筑风格</label>
                  <div className="style-chips">
                    {STYLE_LIST.map(s => (
                      <button
                        key={s}
                        className={'chip' + (selectedStyle === s ? ' active' : '')}
                        style={{ borderColor: COLORS[s], color: selectedStyle === s ? COLORS[s] : undefined }}
                        onClick={() => setSelectedStyle(s)}
                      >
                        {STYLE_LABELS[s]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="building-list">
                  {BUILDING_OPTIONS.map(opt => (
                    <div
                      key={opt.type}
                      className={'building-option' + (selectedType === opt.type ? ' active' : '')}
                      onClick={() => setSelectedType(opt.type)}
                      style={selectedType === opt.type ? { borderColor: COLORS[opt.type], background: COLORS[opt.type] + '22' } : {}}
                    >
                      <span className="building-icon">{opt.icon}</span>
                      <div className="building-info">
                        <div className="building-name">{opt.label}</div>
                        <div className="building-cost">💰 {BUILDING_STATS[opt.type].cost}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hint">
                  提示：点击网格放置建筑，{city.style !== selectedStyle && '不同风格会降低加成哦'}
                </div>
              </>
            ) : (
              <>
                {selectedBuilding ? (
                  <div className="selected-info">
                    <div className="selected-header" style={{ color: COLORS[selectedBuilding.type] }}>
                      {BUILDING_OPTIONS.find(b => b.type === selectedBuilding.type)?.icon} {BUILDING_OPTIONS.find(b => b.type === selectedBuilding.type)?.label}
                    </div>
                    <div className="selected-detail">位置：({selectedBuilding.position.x}, {selectedBuilding.position.y})</div>
                    <div className="selected-detail">风格：{STYLE_LABELS[selectedBuilding.style]}</div>
                    <div className="selected-detail">等级：{selectedBuilding.level}</div>
                    <div className="selected-actions">
                      <button
                        className="btn-primary"
                        onClick={() => setTeleportMode(true)}
                        disabled={teleportMode || !getSkill('teleport_building').ready}
                      >
                        ✨ 瞬移建筑
                        {!getSkill('teleport_building').ready &&
                          ` (${formatRemaining(getSkill('teleport_building').remaining)})`}
                      </button>
                      <button className="btn-secondary danger" onClick={handleDelete}>
                        🗑️ 拆除
                      </button>
                    </div>
                    {teleportMode && <div className="hint">选择新位置点击确认</div>}
                  </div>
                ) : (
                  <div className="hint">点击建筑查看详情</div>
                )}
              </>
            )}
          </div>

          <div className="panel">
            <h3>
              事件日志
              {(newEventIds.size > 0 || removedEvents.length > 0) && (
                <span className="event-badge">本次变化</span>
              )}
            </h3>
            <div className="event-list">
              {city.events.length === 0 && removedEvents.length === 0 ? (
                <div className="hint">暂无事件</div>
              ) : (
                <>
                  {Array.from(newEventIds).map(id => {
                    const evt = city.events.find(e => e.id === id);
                    if (!evt) return null;
                    return (
                      <div
                        key={'new-' + id}
                        className="event-item event-new event-added"
                      >
                        <span className="event-type">✨</span>
                        <span className="event-msg">新增：{evt.message}</span>
                        <span className="event-tag tag-new">新增</span>
                      </div>
                    );
                  })}

                  {city.events.filter(e => !newEventIds.has(e.id)).map(evt => (
                    <div
                      key={evt.id}
                      className={'event-item event-' + evt.type}
                    >
                      <span className="event-type">
                        {evt.type === 'traffic_jam' ? '🚧' : evt.type === 'magic_depletion' ? '⚠️' : '💡'}
                      </span>
                      <span className="event-msg">{evt.message}</span>
                    </div>
                  ))}

                  {removedEvents.map((evt, idx) => (
                    <div
                      key={'removed-' + evt.id + '-' + idx}
                      className="event-item event-removed"
                    >
                      <span className="event-type">🧹</span>
                      <span className="event-msg">已消除：{evt.message}</span>
                      <span className="event-tag tag-removed">消除</span>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="canvas-wrap">
          <canvas
            ref={canvasRef}
            width={GRID_SIZE * CELL_SIZE}
            height={GRID_SIZE * CELL_SIZE}
            onClick={handleCanvasClick}
            onMouseMove={handleCanvasMove}
            onMouseLeave={() => setHoverCell(null)}
            className="city-canvas"
          />
        </div>
      </div>
    </div>
  );
}

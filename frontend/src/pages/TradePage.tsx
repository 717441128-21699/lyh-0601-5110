import { useState, useEffect } from 'react';
import { tradeApi, cityApi } from '../api';
import { useAppStore } from '../store/appStore';
import type { TradeListing, City } from '@shared/types';
import '../styles/pages.css';

export default function TradePage() {
  const [listings, setListings] = useState<any[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [showSell, setShowSell] = useState(false);
  const [sellType, setSellType] = useState<'blueprint' | 'drawing'>('blueprint');
  const [sellPrice, setSellPrice] = useState(100);
  const [selectedCityId, setSelectedCityId] = useState('');
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(false);
  const { addNotification } = useAppStore();

  useEffect(() => {
    loadData();
  }, [filter]);

  const loadData = async () => {
    try {
      const [list, cityList] = await Promise.all([
        tradeApi.list(filter === 'all' ? undefined : filter),
        cityApi.list(),
      ]);
      setListings(list);
      setCities(cityList);
    } catch (e) {
      console.error(e);
    }
  };

  const handleBuy = async (id: string) => {
    try {
      await tradeApi.buy(id);
      addNotification('success', '购买成功！');
      loadData();
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '购买失败');
    }
  };

  const handleSell = async () => {
    if (!selectedCityId && sellType === 'blueprint') {
      addNotification('error', '请选择要出售的城市蓝图');
      return;
    }
    setLoading(true);
    try {
      let itemData: any = { name: '稀有建筑图纸' };
      if (sellType === 'blueprint') {
        const city = await cityApi.get(selectedCityId);
        itemData = { cityId: city.id, name: city.name, score: city.metrics.totalScore };
      }
      await tradeApi.create(sellType, itemData, sellPrice);
      addNotification('success', '上架成功！');
      setShowSell(false);
      loadData();
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '上架失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">🏪 交易市场</h1>
          <p className="page-subtitle">买卖蓝图与稀有建筑图纸</p>
        </div>
        <button className="btn-primary" onClick={() => setShowSell(true)}>
          💰 上架商品
        </button>
      </div>

      <div className="filter-tabs">
        {[{ key: 'all', label: '全部' }, { key: 'blueprint', label: '城市蓝图' }, { key: 'drawing', label: '建筑图纸' }].map(t => (
          <button
            key={t.key}
            className={'filter-tab' + (filter === t.key ? ' active' : '')}
            onClick={() => setFilter(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {listings.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🛒</div>
          <h3>暂无在售商品</h3>
          <p>成为第一个上架的卖家吧！</p>
        </div>
      ) : (
        <div className="trade-grid">
          {listings.map((item) => (
            <div key={item.id} className="trade-card">
              <div className="trade-type-badge">
                {item.itemType === 'blueprint' ? '📋 蓝图' : '📐 图纸'}
              </div>
              <h3 className="trade-item-name">{item.itemData?.name || '神秘商品'}</h3>
              {item.itemData?.score !== undefined && (
                <div className="trade-score">评分：{item.itemData.score.toFixed(1)}</div>
              )}
              <div className="trade-seller">卖家：{item.sellerName}</div>
              <div className="trade-price-info">
                <div className="trade-price">💰 {item.price}</div>
                <div className="trade-suggested">
                  建议区间：{item.suggestedPriceMin} ~ {item.suggestedPriceMax}
                </div>
              </div>
              <button className="btn-primary full" onClick={() => handleBuy(item.id)}>
                立即购买
              </button>
            </div>
          ))}
        </div>
      )}

      {showSell && (
        <div className="modal-overlay" onClick={() => setShowSell(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="modal-title">上架商品</h2>
            <div className="form-group">
              <label>商品类型</label>
              <div className="style-chips">
                <button
                  className={'chip' + (sellType === 'blueprint' ? ' active' : '')}
                  onClick={() => setSellType('blueprint')}
                >📋 城市蓝图</button>
                <button
                  className={'chip' + (sellType === 'drawing' ? ' active' : '')}
                  onClick={() => setSellType('drawing')}
                >📐 建筑图纸</button>
              </div>
            </div>
            {sellType === 'blueprint' && (
              <div className="form-group">
                <label>选择城市</label>
                <select
                  className="select-input"
                  value={selectedCityId}
                  onChange={(e) => setSelectedCityId(e.target.value)}
                >
                  <option value="">请选择城市...</option>
                  {cities.map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({c.metrics.totalScore.toFixed(1)})</option>
                  ))}
                </select>
              </div>
            )}
            <div className="form-group">
              <label>定价（金币）</label>
              <input
                type="number"
                value={sellPrice}
                onChange={(e) => setSellPrice(Math.max(1, parseInt(e.target.value) || 0))}
                min={1}
              />
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setShowSell(false)}>取消</button>
              <button className="btn-primary" onClick={handleSell} disabled={loading}>
                {loading ? '上架中...' : '确认上架'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

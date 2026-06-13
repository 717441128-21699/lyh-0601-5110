import { useState, useEffect } from 'react';
import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar,
} from 'recharts';
import { leaderboardApi } from '../api';
import type { WeeklyReport, CityStyle } from '@shared/types';
import '../styles/pages.css';

export default function ReportPage() {
  const [report, setReport] = useState<WeeklyReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadReport();
  }, []);

  const loadReport = async () => {
    setLoading(true);
    try {
      const data = await leaderboardApi.report();
      setReport(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !report) {
    return <div className="loading">加载报告中...</div>;
  }

  const radarData = [
    { subject: '繁荣度', value: report.energyRadar.prosperity },
    { subject: '魔力效率', value: report.energyRadar.magicEfficiency },
    { subject: '满意度', value: report.energyRadar.satisfaction },
    { subject: '创造力', value: report.energyRadar.creativity },
    { subject: '连通性', value: report.energyRadar.connectivity },
  ];

  const styleData = (Object.keys(report.styleUsageHeatmap) as CityStyle[]).map((s) => ({
    name: s === 'classical' ? '古典' : s === 'elven' ? '精灵' : '元素',
    count: report.styleUsageHeatmap[s],
    fill: s === 'classical' ? '#8B4513' : s === 'elven' ? '#228B22' : '#4169E1',
  }));

  const priceData = report.tradePriceTrends.map((t) => ({
    date: t.date.slice(5),
    avgPrice: t.avgPrice,
  }));

  const scoreData = report.competitionScoreCurve.map((s, i) => ({
    match: `#${i + 1}`,
    score: s,
  }));

  const handleExport = () => {
    const content = `
魔法都市周报
生成时间：${new Date().toLocaleString()}

【风格使用率热力图】
古典风格：${report.styleUsageHeatmap.classical} 座
精灵风格：${report.styleUsageHeatmap.elven} 座
元素风格：${report.styleUsageHeatmap.elemental} 座

【城市能量雷达】
繁荣度：${report.energyRadar.prosperity}
魔力效率：${report.energyRadar.magicEfficiency}
满意度：${report.energyRadar.satisfaction}
创造力：${report.energyRadar.creativity}
连通性：${report.energyRadar.connectivity}

【大赛评分曲线】
共 ${report.competitionScoreCurve.length} 场比赛
平均分：${report.competitionScoreCurve.length > 0 ? (report.competitionScoreCurve.reduce((a, b) => a + b, 0) / report.competitionScoreCurve.length).toFixed(2) : 'N/A'}

【交易价格走势】
${report.tradePriceTrends.map(t => `${t.date}: 均价 ${t.avgPrice} 金币`).join('\n')}
    `.trim();

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `magic-city-report-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">📈 城市产业周报</h1>
          <p className="page-subtitle">魔法都市产业数据洞察</p>
        </div>
        <button className="btn-primary" onClick={handleExport}>📥 导出报告</button>
      </div>

      <div className="charts-grid">
        <div className="chart-card">
          <h3>🗺️ 城市能量雷达图</h3>
          <ResponsiveContainer width="100%" height={320}>
            <RadarChart data={radarData}>
              <PolarGrid stroke="rgba(255,255,255,0.1)" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#94a3b8', fontSize: 12 }} />
              <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 10 }} />
              <Radar name="指数" dataKey="value" stroke="#9333ea" fill="#9333ea" fillOpacity={0.5} />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card">
          <h3>🎨 各风格使用率</h3>
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={styleData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="name" tick={{ fill: '#94a3b8' }} />
              <YAxis tick={{ fill: '#94a3b8' }} />
              <Tooltip
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
                labelStyle={{ color: '#e2e8f0' }}
              />
              <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                {styleData.map((entry, i) => (
                  <rect key={i} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card">
          <h3>📊 大赛评分曲线</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={scoreData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="match" tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <YAxis tick={{ fill: '#94a3b8' }} />
              <Tooltip
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
                labelStyle={{ color: '#e2e8f0' }}
              />
              <Line type="monotone" dataKey="score" stroke="#22d3ee" strokeWidth={3} dot={{ fill: '#22d3ee' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card">
          <h3>💰 交易价格走势</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={priceData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="date" tick={{ fill: '#94a3b8' }} />
              <YAxis tick={{ fill: '#94a3b8' }} />
              <Tooltip
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
                labelStyle={{ color: '#e2e8f0' }}
              />
              <Line type="monotone" dataKey="avgPrice" stroke="#fbbf24" strokeWidth={3} dot={{ fill: '#fbbf24' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

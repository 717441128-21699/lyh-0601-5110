import { useState, useEffect, useRef } from 'react';
import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar,
} from 'recharts';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { leaderboardApi } from '../api';
import type { WeeklyReport, CityStyle } from '@shared/types';
import '../styles/pages.css';
import '../styles/report.css';

export default function ReportPage() {
  const [report, setReport] = useState<WeeklyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);
  const reportRef = useRef<HTMLDivElement>(null);

  const WEEKS = 4;

  useEffect(() => {
    loadReport(weekOffset);
  }, [weekOffset]);

  const loadReport = async (offset: number) => {
    setLoading(true);
    try {
      const data = await leaderboardApi.report(offset);
      setReport(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const formatWeekLabel = (offset: number) => {
    const now = Date.now();
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    const weekEnd = new Date(now - offset * weekMs);
    const weekStart = new Date(now - (offset + 1) * weekMs);
    const fmt = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
    if (offset === 0) return `本周 (${fmt(weekStart)} - ${fmt(weekEnd)})`;
    return `第 ${offset + 1} 周前 (${fmt(weekStart)} - ${fmt(weekEnd)})`;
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

  const avgScore = report.competitionScoreCurve.length > 0
    ? (report.competitionScoreCurve.reduce((a, b) => a + b, 0) / report.competitionScoreCurve.length).toFixed(2)
    : 'N/A';

  const totalCities = Object.values(report.styleUsageHeatmap).reduce((a, b) => a + b, 0);

  const handleExportPDF = async () => {
    if (!reportRef.current || exporting) return;
    setExporting(true);

    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        backgroundColor: '#0f172a',
        useCORS: true,
        logging: false,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth - 20;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      pdf.setFontSize(20);
      pdf.setTextColor(147, 51, 234);
      pdf.text('Magic City Weekly Report', 105, 15, { align: 'center' });
      pdf.setFontSize(10);
      pdf.setTextColor(148, 163, 184);
      pdf.text(`Generated: ${new Date().toLocaleString()}`, 105, 22, { align: 'center' });

      let heightLeft = imgHeight;
      let position = 28;

      pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
      heightLeft -= (pageHeight - 35);

      while (heightLeft > 0) {
        position = heightLeft - imgHeight + 10;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
        heightLeft -= (pageHeight - 20);
      }

      pdf.save(`magic-city-report-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (err) {
      console.error('PDF export failed:', err);
    } finally {
      setExporting(false);
    }
  };

  const handleExportTXT = () => {
    const content = `
魔法都市周报
生成时间：${new Date().toLocaleString()}

【风格使用率热力图】
总城市数：${totalCities} 座
古典风格：${report.styleUsageHeatmap.classical} 座 (${totalCities ? Math.round(report.styleUsageHeatmap.classical / totalCities * 100) : 0}%)
精灵风格：${report.styleUsageHeatmap.elven} 座 (${totalCities ? Math.round(report.styleUsageHeatmap.elven / totalCities * 100) : 0}%)
元素风格：${report.styleUsageHeatmap.elemental} 座 (${totalCities ? Math.round(report.styleUsageHeatmap.elemental / totalCities * 100) : 0}%)

【城市能量雷达】
繁荣度：${report.energyRadar.prosperity}
魔力效率：${report.energyRadar.magicEfficiency}
满意度：${report.energyRadar.satisfaction}
创造力：${report.energyRadar.creativity}
连通性：${report.energyRadar.connectivity}
综合能量指数：${Math.round((report.energyRadar.prosperity + report.energyRadar.magicEfficiency + report.energyRadar.satisfaction + report.energyRadar.creativity + report.energyRadar.connectivity) / 5)}

【大赛评分曲线】
共 ${report.competitionScoreCurve.length} 场比赛
平均分：${avgScore}
最高分：${report.competitionScoreCurve.length > 0 ? Math.max(...report.competitionScoreCurve).toFixed(2) : 'N/A'}

【交易价格走势】
${report.tradePriceTrends.length > 0
  ? report.tradePriceTrends.map(t => `${t.date}: 均价 ${t.avgPrice} 金币`).join('\n')
  : '暂无数据'}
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
          <p className="page-subtitle">魔法都市产业数据洞察 · 可导出PDF分享打印</p>
        </div>
        <div className="export-actions">
          <button className="btn-secondary" onClick={handleExportTXT}>📄 导出文本</button>
          <button className="btn-primary" onClick={handleExportPDF} disabled={exporting}>
            {exporting ? '⏳ 生成中...' : '📥 导出PDF'}
          </button>
        </div>
      </div>

      <div className="week-selector">
        {Array.from({ length: WEEKS }).map((_, i) => (
          <button
            key={i}
            className={'week-btn' + (weekOffset === i ? ' active' : '')}
            onClick={() => setWeekOffset(i)}
          >
            {formatWeekLabel(i)}
          </button>
        ))}
      </div>

      <div className="report-content" ref={reportRef}>
        <div className="stats-trio">
          <div className="trio-card trio-city">
            <div className="trio-icon">🏙️</div>
            <div className="trio-content">
              <h4>城市评分</h4>
              <div className="trio-big">{report.cityStats.maxScore.toFixed(1)}</div>
              <div className="trio-meta">
                <span>共 {report.cityStats.totalCities} 座城市</span>
                <span>平均 {report.cityStats.avgScore.toFixed(1)} 分</span>
              </div>
            </div>
          </div>
          <div className="trio-card trio-fav">
            <div className="trio-icon">⭐</div>
            <div className="trio-content">
              <h4>建筑收藏</h4>
              <div className="trio-big">{report.favoriteStats.totalFavorites}</div>
              <div className="trio-meta">
                <span>{report.favoriteStats.favoredCities} 座城市被收藏</span>
                <span>平均每城 {report.favoriteStats.avgPerCity} 收藏</span>
              </div>
            </div>
          </div>
          <div className="trio-card trio-guild">
            <div className="trio-icon">⚔️</div>
            <div className="trio-content">
              <h4>公会贡献</h4>
              <div className="trio-big">{report.guildStats.totalContribution.toLocaleString()}</div>
              <div className="trio-meta">
                <span>{report.guildStats.contributingMembers} 位成员贡献</span>
                <span>人均 {report.guildStats.contributingMembers > 0 ? Math.round(report.guildStats.totalContribution / report.guildStats.contributingMembers).toLocaleString() : 0}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="report-summary">
          <div className="summary-item">
            <span className="summary-label">本周新增城市</span>
            <span className="summary-value">{totalCities}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">大赛场次</span>
            <span className="summary-value">{report.competitionScoreCurve.length}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">大赛平均分</span>
            <span className="summary-value highlight-cyan">{avgScore}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">综合能量指数</span>
            <span className="summary-value highlight-purple">
              {Math.round((report.energyRadar.prosperity + report.energyRadar.magicEfficiency + report.energyRadar.satisfaction + report.energyRadar.creativity + report.energyRadar.connectivity) / 5)}
            </span>
          </div>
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
            <h3>🎨 各风格使用率热力图</h3>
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
    </div>
  );
}

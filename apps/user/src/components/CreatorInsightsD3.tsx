import React, { useEffect, useMemo, useRef } from 'react';
import * as d3 from 'd3';
import { BarChart2, Clock, Users } from 'lucide-react';
import { useAVYRAI18n } from '../i18n/translations';

interface WatchSlot {
  hour: string;
  viewers: number;
}

interface DemographicSegment {
  label: string;
  pct: number;
  color: string;
}

const PEAK_WATCH_DATA: WatchSlot[] = [
  { hour: '6AM', viewers: 420 },
  { hour: '9AM', viewers: 980 },
  { hour: '12PM', viewers: 1450 },
  { hour: '3PM', viewers: 1320 },
  { hour: '6PM', viewers: 2680 },
  { hour: '8PM', viewers: 4120 },
  { hour: '10PM', viewers: 3490 },
  { hour: '12AM', viewers: 1180 },
];

export const CreatorInsightsD3: React.FC<{ totalViews: number }> = ({ totalViews }) => {
  const { t } = useAVYRAI18n();
  const demographics = useMemo<DemographicSegment[]>(
    () => [
      { label: t.insightsDemo1, pct: 44, color: '#F23868' },
      { label: t.insightsDemo2, pct: 24, color: '#25F4EE' },
      { label: t.insightsDemo4, pct: 18, color: '#9B5DE5' },
      { label: t.insightsDemo5, pct: 14, color: '#FFD166' },
    ],
    [t.insightsDemo1, t.insightsDemo2, t.insightsDemo4, t.insightsDemo5]
  );

  const areaSvgRef = useRef<SVGSVGElement | null>(null);
  const demoSvgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svgEl = areaSvgRef.current;
    if (!svgEl) return;

    const width = 460;
    const height = 210;
    const margin = { top: 18, right: 16, bottom: 28, left: 42 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const scaleFactor = Math.max(1, Math.min(2.2, totalViews / 4000));
    const data = PEAK_WATCH_DATA.map((d) => ({
      ...d,
      viewers: Math.round(d.viewers * scaleFactor),
    }));

    const defs = svg.append('defs');
    const grad = defs
      .append('linearGradient')
      .attr('id', 'AVYRAPeakGrad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    grad.append('stop').attr('offset', '0%').attr('stop-color', '#25F4EE').attr('stop-opacity', 0.55);
    grad.append('stop').attr('offset', '100%').attr('stop-color', '#F23868').attr('stop-opacity', 0.04);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3
      .scalePoint<string>()
      .domain(data.map((d) => d.hour))
      .range([0, innerW])
      .padding(0.2);

    const y = d3
      .scaleLinear()
      .domain([0, (d3.max(data, (d) => d.viewers) ?? 4000) * 1.15])
      .range([innerH, 0]);

    // Grid lines
    g.append('g')
      .selectAll('line')
      .data(y.ticks(4))
      .join('line')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('y1', (d) => y(d))
      .attr('y2', (d) => y(d))
      .attr('stroke', 'rgba(255,255,255,0.08)')
      .attr('stroke-dasharray', '3,3');

    const area = d3
      .area<(typeof data)[number]>()
      .x((d) => x(d.hour) ?? 0)
      .y0(innerH)
      .y1((d) => y(d.viewers))
      .curve(d3.curveMonotoneX);

    const line = d3
      .line<(typeof data)[number]>()
      .x((d) => x(d.hour) ?? 0)
      .y((d) => y(d.viewers))
      .curve(d3.curveMonotoneX);

    g.append('path').datum(data).attr('fill', 'url(#AVYRAPeakGrad)').attr('d', area);

    g.append('path')
      .datum(data)
      .attr('fill', 'none')
      .attr('stroke', '#25F4EE')
      .attr('stroke-width', 2.5)
      .attr('d', line);

    g.selectAll('circle')
      .data(data)
      .join('circle')
      .attr('cx', (d) => x(d.hour) ?? 0)
      .attr('cy', (d) => y(d.viewers))
      .attr('r', 4)
      .attr('fill', '#F23868')
      .attr('stroke', '#FFFFFF')
      .attr('stroke-width', 1.5);

    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x).tickSize(0))
      .call((axis) => axis.select('.domain').attr('stroke', 'rgba(255,255,255,0.18)'))
      .selectAll('text')
      .attr('fill', 'currentColor')
      .attr('font-size', '10px')
      .attr('dy', '10px');

    g.append('g')
      .call(d3.axisLeft(y).ticks(4).tickFormat((d) => `${Math.round(Number(d) / 100) / 10}k`))
      .call((axis) => axis.select('.domain').remove())
      .selectAll('text')
      .attr('fill', 'currentColor')
      .attr('font-size', '10px');
  }, [totalViews]);

  useEffect(() => {
    const svgEl = demoSvgRef.current;
    if (!svgEl) return;

    const size = 180;
    const radius = size / 2 - 10;
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const g = svg.append('g').attr('transform', `translate(${size / 2},${size / 2})`);

    const pie = d3.pie<DemographicSegment>().value((d) => d.pct).sort(null);
    const arc = d3
      .arc<d3.PieArcDatum<DemographicSegment>>()
      .innerRadius(radius * 0.56)
      .outerRadius(radius)
      .cornerRadius(6)
      .padAngle(0.03);

    g.selectAll('path')
      .data(pie(demographics))
      .join('path')
      .attr('d', arc)
      .attr('fill', (d) => d.data.color)
      .attr('stroke', 'rgba(9,6,18,0.65)')
      .attr('stroke-width', 1.5);

    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '-0.15em')
      .attr('fill', 'currentColor')
      .attr('font-size', '16px')
      .attr('font-weight', '800')
      .text('86%');

    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '1.2em')
      .attr('fill', '#25F4EE')
      .attr('font-size', '10px')
      .attr('font-weight', '700')
      .text(t.insightsNepalCore);
  }, [demographics, t.insightsNepalCore]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Peak Watch Times D3 Area Chart */}
      <div className="p-5 rounded-3xl bg-[var(--bg-secondary)] glass-3d border border-[var(--border-color)] space-y-3 card-3d">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Clock size={15} className="text-[#25F4EE]" /> {t.insightsPeakWatch}
          </h3>
          <span className="px-2.5 py-0.5 rounded-full bg-[#25F4EE]/15 text-[#25F4EE] text-[10px] font-bold">
            {t.insightsPeakBadge}
          </span>
        </div>
        <div className="w-full overflow-hidden text-[var(--text-secondary)]">
          <svg
            ref={areaSvgRef}
            viewBox="0 0 460 210"
            className="w-full h-48 overflow-visible"
            role="img"
            aria-label={t.insightsPeakWatch}
          />
        </div>
      </div>

      {/* Viewer Demographics D3 Donut + Breakdown */}
      <div className="p-5 rounded-3xl bg-[var(--bg-secondary)] glass-3d border border-[var(--border-color)] space-y-3 card-3d">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Users size={15} className="text-[#F23868]" /> {t.insightsDemographics}
          </h3>
          <span className="text-[11px] font-mono-num text-[var(--text-secondary)] flex items-center gap-1">
            <BarChart2 size={12} /> {t.insightsLiveSegment}
          </span>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <svg
            ref={demoSvgRef}
            viewBox="0 0 180 180"
            className="w-36 h-36 shrink-0 text-[var(--text-primary)]"
            role="img"
            aria-label={t.insightsDemographics}
          />
          <div className="flex-1 w-full space-y-2">
            {demographics.map((seg) => (
              <div key={seg.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    {seg.label}
                  </span>
                  <span className="font-mono-num font-bold text-[var(--text-primary)]">{seg.pct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--bg-primary)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${seg.pct}%`, backgroundColor: seg.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};


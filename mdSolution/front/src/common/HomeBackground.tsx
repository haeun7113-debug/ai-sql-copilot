type CubeProps = {
  x: number;
  y: number;
  size: number;
  depth: number;
  cyan?: boolean;
  className?: string;
};

function Cube({ x, y, size, depth, cyan = false, className = "" }: CubeProps) {
  const half = size * 0.47;
  const edge = cyan ? "#91c0e5" : "#9eafe2";
  return (
    <g className={className}>
      <polygon points={`${x - size},${y} ${x},${y + half} ${x},${y + half + depth} ${x - size},${y + depth}`} fill={cyan ? "#c2e6f6" : "#c9d9ff"} stroke={edge} />
      <polygon points={`${x},${y + half} ${x + size},${y} ${x + size},${y + depth} ${x},${y + half + depth}`} fill={cyan ? "#a8d3f2" : "#b4c5f9"} stroke={edge} />
      <polygon points={`${x},${y - half} ${x + size},${y} ${x},${y + half} ${x - size},${y}`} fill={cyan ? "#e8faff" : "#edf2ff"} stroke={edge} />
      <polygon points={`${x},${y - half * 0.53} ${x + size * 0.53},${y} ${x},${y + half * 0.53} ${x - size * 0.53},${y}`} fill="none" stroke="white" strokeWidth="1.5" />
    </g>
  );
}

const satellites = [
  { x: 151, y: 254, size: 43, cyan: false },
  { x: 213, y: 117, size: 36, cyan: true },
  { x: 602, y: 194, size: 47, cyan: false },
  { x: 640, y: 383, size: 34, cyan: true },
  { x: 207, y: 420, size: 34, cyan: false },
];

export default function HomeBackground() {
  return (
    <div className="home-background" aria-hidden="true">
      <svg className="home-background__graphic" viewBox="90 20 580 480" focusable="false">
        <defs>
          <radialGradient id="home-cube-glow"><stop stopColor="#a9b8ff" stopOpacity=".35" /><stop offset="1" stopColor="#a9b8ff" stopOpacity="0" /></radialGradient>
        </defs>
        <circle cx="400" cy="265" r="265" fill="url(#home-cube-glow)" />
        <g fill="none" stroke="#9eafe2" strokeOpacity=".35">
          {[90, 138, 186, 234, 282].map(radius => <ellipse key={radius} cx="380" cy="344" rx={radius} ry={radius * 0.48} />)}
          <ellipse className="home-background__scan" cx="380" cy="344" rx="105" ry="50" stroke="#6198e8" strokeOpacity=".55" strokeWidth="2" />
        </g>
        <g className="home-background__floor" stroke="#9bb3db" strokeOpacity=".18">
          {Array.from({ length: 11 }, (_, index) => (
            <g key={index}>
              <path d={`M${110 + index * 45} 219 l540 252`} />
              <path d={`M${650 - index * 45} 219 l-540 252`} />
            </g>
          ))}
        </g>
        {satellites.map(({ x, y, size, cyan }, index) => {
          const route = `M${x} ${y + 21} L${(x + 380) / 2} ${(y + 344) / 2 + 25} L380 344`;
          return (
            <g key={`${x}-${y}`} className="home-background__satellite" style={{ animationDelay: `${index * -0.7}s` }}>
              <path d={route} fill="none" stroke="#7e9ddd" strokeOpacity=".5" strokeDasharray="3 7" />
              <path className="home-background__data-flow home-background__data-flow--out" style={{ animationDelay: `${index * -0.55}s` }} d={route} fill="none" />
              <path className="home-background__data-flow home-background__data-flow--in" style={{ animationDelay: `${index * -0.75}s` }} d={route} fill="none" />
              <Cube x={x} y={y} size={size} depth={25} cyan={cyan} />
            </g>
          );
        })}
        <g className="home-background__stack">
          {[0, 1, 2].map(layer => (
            <g key={layer}>
              <Cube x={380} y={318 - layer * 66} size={122} depth={38} cyan={layer === 2} />
              {[0, 1, 2].map(index => <circle key={index} cx={419 + index * 12} cy={318 - layer * 66 + 122 * .47 - 5 - index * 5} r="3" fill={layer === 2 ? "#6b9fc8" : "#8496d8"} />)}
            </g>
          ))}
        </g>
        <g className="home-background__label">
          <rect x="310" y="397" width="140" height="38" rx="19" fill="white" fillOpacity=".9" stroke="#c8d8f0" />
          <circle cx="327" cy="416" r="4" fill="#5388e0" />
          <text x="339" y="420" fill="#4269ae" fontFamily="ui-monospace, Consolas, monospace" fontSize="12" fontWeight="700">METADATA</text>
        </g>
        {Array.from({ length: 22 }, (_, index) => <circle key={index} cx={(index * 121.8) % 740} cy={(index * 83.3) % 490} r={index % 6 === 0 ? 2.8 : 1.4} fill="#657bd6" opacity=".28" />)}
      </svg>
    </div>
  );
}
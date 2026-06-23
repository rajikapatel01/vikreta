"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface StateData {
  name: string;
  completion: number;
  dealers: number;
}

interface IndiaMapProps {
  stateData: Record<string, StateData>;
}

function getColor(completion: number): string {
  if (completion >= 80) return "#22c55e";
  if (completion >= 60) return "#84cc16";
  if (completion >= 40) return "#eab308";
  if (completion >= 20) return "#f97316";
  if (completion > 0) return "#ef4444";
  return "#e5e7eb";
}

// Simplified India state paths (major states only for demo)
const statePaths: Record<string, { d: string; cx: number; cy: number }> = {
  "Jammu & Kashmir": { d: "M180,30 L220,25 L240,50 L220,70 L190,60 Z", cx: 210, cy: 45 },
  "Punjab": { d: "M175,70 L200,65 L210,85 L185,90 Z", cx: 192, cy: 77 },
  "Rajasthan": { d: "M140,100 L200,90 L210,140 L195,170 L140,160 L130,130 Z", cx: 168, cy: 135 },
  "Uttar Pradesh": { d: "M210,95 L280,85 L290,130 L260,145 L210,140 Z", cx: 248, cy: 115 },
  "Gujarat": { d: "M100,155 L140,155 L145,200 L115,220 L85,200 L90,175 Z", cx: 115, cy: 185 },
  "Madhya Pradesh": { d: "M150,165 L250,150 L260,190 L195,205 L155,195 Z", cx: 205, cy: 177 },
  "Maharashtra": { d: "M130,210 L210,200 L230,230 L200,265 L135,255 L120,230 Z", cx: 172, cy: 235 },
  "Bihar": { d: "M290,120 L340,115 L345,140 L295,145 Z", cx: 317, cy: 130 },
  "West Bengal": { d: "M325,130 L355,125 L360,185 L340,195 L325,170 Z", cx: 342, cy: 155 },
  "Odisha": { d: "M290,175 L340,170 L350,210 L310,225 L285,205 Z", cx: 315, cy: 195 },
  "Karnataka": { d: "M155,265 L210,260 L220,310 L175,325 L150,300 Z", cx: 185, cy: 290 },
  "Tamil Nadu": { d: "M195,310 L235,300 L245,355 L210,370 L190,350 Z", cx: 218, cy: 335 },
  "Kerala": { d: "M170,330 L190,320 L195,365 L175,375 L165,355 Z", cx: 180, cy: 350 },
  "Andhra Pradesh": { d: "M215,250 L280,230 L295,275 L250,300 L220,290 Z", cx: 252, cy: 268 },
  "Telangana": { d: "M200,225 L265,210 L275,240 L220,255 Z", cx: 238, cy: 232 },
  "Delhi": { d: "M207,90 L215,88 L217,96 L209,98 Z", cx: 212, cy: 93 },
};

export function IndiaMap({ stateData }: IndiaMapProps) {
  return (
    <div className="relative">
      <svg viewBox="60 15 330 380" className="w-full max-w-md mx-auto">
        {/* State regions */}
        {Object.entries(statePaths).map(([stateName, { d }]) => {
          const data = stateData[stateName];
          const fill = data ? getColor(data.completion) : "#e5e7eb";

          return (
            <Tooltip key={stateName}>
              <TooltipTrigger asChild>
                <path
                  d={d}
                  fill={fill}
                  stroke="white"
                  strokeWidth="1.5"
                  className="cursor-pointer transition-opacity hover:opacity-80"
                />
              </TooltipTrigger>
              <TooltipContent>
                <div className="text-xs">
                  <p className="font-semibold">{stateName}</p>
                  {data ? (
                    <>
                      <p>Completion: {data.completion}%</p>
                      <p>Dealers: {data.dealers}</p>
                    </>
                  ) : (
                    <p>No data</p>
                  )}
                </div>
              </TooltipContent>
            </Tooltip>
          );
        })}

        {/* State labels */}
        {Object.entries(statePaths).map(([stateName, { cx, cy }]) => {
          const abbr = stateName.slice(0, 2).toUpperCase();
          return (
            <text
              key={`label-${stateName}`}
              x={cx}
              y={cy}
              textAnchor="middle"
              dominantBaseline="middle"
              className="text-[7px] font-medium fill-gray-600 pointer-events-none"
            >
              {abbr}
            </text>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 mt-4 text-xs">
        <div className="flex items-center gap-1">
          <div className="h-3 w-3 rounded bg-[#ef4444]" />
          <span>&lt;20%</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="h-3 w-3 rounded bg-[#f97316]" />
          <span>20-40%</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="h-3 w-3 rounded bg-[#eab308]" />
          <span>40-60%</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="h-3 w-3 rounded bg-[#84cc16]" />
          <span>60-80%</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="h-3 w-3 rounded bg-[#22c55e]" />
          <span>80%+</span>
        </div>
      </div>
    </div>
  );
}

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { progression } from './domain';

export default function ProgressionChart({ points }: {points: ReturnType<typeof progression>}) {
  return <ResponsiveContainer width="100%" height="100%">
    <AreaChart data={points} margin={{top:10,right:18,left:-14,bottom:0}}>
      <CartesianGrid stroke="var(--scope-grid)" strokeDasharray="2 4"/>
      <XAxis dataKey="label" tick={{fill:'var(--muted)',fontSize:11,fontFamily:'var(--mono)'}} tickLine={false} axisLine={false} minTickGap={25}/>
      <YAxis tick={{fill:'var(--muted)',fontSize:11,fontFamily:'var(--mono)'}} tickLine={false} axisLine={false}/>
      <Tooltip contentStyle={{background:'var(--screen)',border:'1px solid var(--edge)',borderRadius:0}} labelStyle={{color:'var(--text)'}}/>
      <Area type="stepAfter" dataKey="power" name="Lab rating" stroke="var(--portal)" strokeWidth={2} fill="var(--portal)" fillOpacity={.11} isAnimationActive={false}/>
    </AreaChart>
  </ResponsiveContainer>;
}


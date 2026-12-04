import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, Legend } from 'recharts'
import OzelGrafikTooltip from '../../components/OzelGrafikTooltip.jsx'

export function UrunGrafigi({urunGrafikVerisi}) {
 return (<ResponsiveContainer width="100%" height="86%">
                    <BarChart data={urunGrafikVerisi} margin={{ top: 8, right: 12, left: -10, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#dcfce7" vertical={false} />
                      <XAxis dataKey="urun" tick={{ fill: '#14532d', fontSize: 11, fontWeight: 600 }} axisLine={{ stroke: '#86efac' }} tickLine={false} />
                      <YAxis tick={{ fill: '#15803d', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip content={<OzelGrafikTooltip />} cursor={{ fill: 'rgba(22, 163, 74, 0.08)' }} />
                      <Bar dataKey="toplamKg" name="Toplam Kg" radius={[8, 8, 0, 0]} maxBarSize={54}>
                        {urunGrafikVerisi.map((entry, idx) => (
                          <Cell key={`bar-cell-${idx}`} fill={entry.renk} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>)
}
export function DurumGrafigi({durumPastaVerisi}) {
 return (<ResponsiveContainer width="100%" height="88%">
                    <PieChart>
                      <Pie
                        data={durumPastaVerisi}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="48%"
                        innerRadius={52}
                        outerRadius={80}
                        paddingAngle={4}
                      >
                        {durumPastaVerisi.map((entry, idx) => (
                          <Cell key={`cell-${idx}`} fill={entry.color} stroke="none" />
                        ))}
                      </Pie>
                      <Tooltip content={<OzelGrafikTooltip />} />
                      <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 600 }} />
                    </PieChart>
                  </ResponsiveContainer>)
}

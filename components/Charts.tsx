import React, { useContext, forwardRef, useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Brush } from 'recharts';
import { useTranslation } from 'react-i18next';
import { format, parseISO } from 'date-fns';
import { SettingsContext } from '../contexts/AppContext';
import { Skeleton } from './ui';

// Common chart wrapper for handling loading state
const ChartWrapper: React.FC<{ children: React.ReactNode; isLoading?: boolean; className?: string }> = ({ children, isLoading, className = 'h-[300px]' }) => {
    if (isLoading) {
        return <Skeleton className={className} />;
    }
    return <div className={className}>{children}</div>;
};

// Custom Tooltip for Charts
const CustomTooltip = ({ active, payload, label, patientName }: any) => {
    const { t } = useTranslation();

    if (active && payload && payload.length) {
        let formattedLabel = label;
        try {
             // Check if label is a plausible ISO date string before formatting
            if (typeof label === 'string' && label.includes('-') && !isNaN(parseISO(label).getTime())) {
                formattedLabel = format(parseISO(label), 'PPp');
            } else if (typeof label === 'number') {
                formattedLabel = label.toFixed(2);
            }
        } catch (e) {
            // label is not a date, use it as is
        }
        
        const formatValue = (value: any) => {
            if (typeof value !== 'number') return value;
            if (value % 1 === 0) return value.toFixed(0); // Integer
            if (Math.abs(value) < 10) return value.toFixed(3); // Small float (e.g., ECG voltage)
            return value.toFixed(1); // Larger float (e.g., temp, avg vitals)
        };

        return (
            <div className="p-2 bg-white/80 dark:bg-[#243B67]/80 backdrop-blur-md border border-white/50 dark:border-[#6E5DCF]/30 rounded-lg shadow-lg">
                <p className="font-bold text-sm text-[#243B67] dark:text-[#EAEBED]">{formattedLabel}</p>
                {patientName && <p className="text-xs text-[#243B67]/80 dark:text-[#EAEBED]/80">{patientName}</p>}
                <div className="mt-1">
                    {payload.map((pld: any, index: number) => (
                        <p key={index} style={{ color: pld.color }} className="text-xs">
                            {`${pld.name}: ${formatValue(pld.value)} ${pld.unit || ''}`}
                        </p>
                    ))}
                </div>
            </div>
        );
    }
    return null;
};

// A common container for the "graph paper" style.
const StyledChartContainer = forwardRef<HTMLDivElement, { children: React.ReactNode; className?: string }>(({ children, className }, ref) => (
    <div ref={ref} className={`plot-background ${className}`}>
        <style>{`
            :root {
                --plot-bg-color: #ffffff;
                --plot-border-color: #d1d5db; /* gray-300 */
                --plot-grid-fine: #e5e7eb; /* gray-200 */
                --plot-grid-thick: #d1d5db; /* gray-300 */
            }
            html.dark {
                --plot-bg-color: #111827; /* gray-900 */
                --plot-border-color: #4b5563; /* gray-600 */
                --plot-grid-fine: #374151; /* gray-700 */
                --plot-grid-thick: #4b5563; /* gray-600 */
            }
            .plot-background {
              background-color: var(--plot-bg-color);
              border: 1px solid var(--plot-border-color);
              padding: 8px;
              border-radius: 8px;
              background-image:
                repeating-linear-gradient(to right, var(--plot-grid-fine) 0 1px, transparent 1px 100%),
                repeating-linear-gradient(to bottom, var(--plot-grid-fine) 0 1px, transparent 1px 100%),
                repeating-linear-gradient(to right, var(--plot-grid-thick) 0 1px, transparent 1px 100%),
                repeating-linear-gradient(to bottom, var(--plot-grid-thick) 0 1px, transparent 1px 100%);
              background-size: 10px 10px, 10px 10px, 50px 50px, 50px 50px;
              background-position: -1px -1px, -1px -1px, -1px -1px, -1px -1px;
              height: 100%;
              width: 100%;
            }
        `}</style>
        {children}
    </div>
));
StyledChartContainer.displayName = 'StyledChartContainer';

// VitalsTrendChart: Used on Dashboard for an overview of patient vitals trends.
// FIX: Make `visibleKeys` optional to match implementation with default props.
export const VitalsTrendChart: React.FC<{ data: any[]; isLoading?: boolean, visibleKeys?: string[], patientName?: string }> = ({ data, isLoading, visibleKeys = ['heartRate', 'spo2'], patientName }) => {
    const { t } = useTranslation();
    const settingsContext = useContext(SettingsContext);
    const theme = settingsContext?.settings.theme;
    const axisStrokeColor = theme === 'dark' ? '#9ca3af' : '#4b5563';

    const vitalConfig: { [key: string]: { name: string; stroke: string; unit: string; yAxisId: 'left' | 'right' } } = {
        heartRate: { name: t('heart_rate'), stroke: '#6E5DCF', unit: 'bpm', yAxisId: 'left' },
        systolic: { name: t('systolic'), stroke: '#FFB74D', unit: 'mmHg', yAxisId: 'left' },
        diastolic: { name: t('diastolic'), stroke: '#E57373', unit: 'mmHg', yAxisId: 'left' },
        spo2: { name: t('spo2'), stroke: '#C27DFC', unit: '%', yAxisId: 'right' },
        temperature: { name: t('temperature'), stroke: '#81C784', unit: '°C', yAxisId: 'right' },
    };

    return (
        <ChartWrapper isLoading={isLoading} className="h-[300px]">
            <StyledChartContainer>
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                        <CartesianGrid stroke="transparent" />
                        <XAxis 
                            dataKey="date" 
                            tickFormatter={(tick) => format(parseISO(tick), 'MMM d')}
                            stroke={axisStrokeColor}
                            fontSize={12}
                        />
                        <YAxis yAxisId="left" stroke={axisStrokeColor} fontSize={12} domain={['auto', 'auto']} />
                        <YAxis yAxisId="right" orientation="right" stroke={axisStrokeColor} fontSize={12} domain={[80, 100]} />
                        <Tooltip content={<CustomTooltip patientName={patientName} />} />
                        <Legend />
                        {visibleKeys.map(key => {
                            const config = vitalConfig[key];
                            if (!config) return null;

                            const dataKey = ['systolic', 'diastolic'].includes(key)
                                ? `bloodPressure.${key}`
                                : key;
                            
                            return (
                                <Line
                                    key={key}
                                    yAxisId={config.yAxisId}
                                    type="monotone"
                                    dataKey={dataKey}
                                    name={config.name}
                                    stroke={config.stroke}
                                    dot={false}
                                    unit={config.unit}
                                    connectNulls
                                />
                            );
                        })}
                    </LineChart>
                </ResponsiveContainer>
            </StyledChartContainer>
        </ChartWrapper>
    );
};


// PatientHistoryChart: Used for a single patient's detailed vital history or aggregated data.
export const PatientHistoryChart = forwardRef<HTMLDivElement, { data: any[]; isLoading?: boolean; patientName?: string }>(({ data, isLoading, patientName }, ref) => {
    const { t } = useTranslation();
    const settingsContext = useContext(SettingsContext);
    const theme = settingsContext?.settings.theme;
    const axisStrokeColor = theme === 'dark' ? '#9ca3af' : '#4b5563';

    // Data might be aggregated (daily average) or individual readings.
    const isAggregated = data.length > 0 && data[0].patientId === 'all';
    const xTickFormatter = (tick: string) => {
        try {
            return format(parseISO(tick), isAggregated ? 'MMM d' : 'MMM d, HH:mm');
        } catch (e) {
            return tick;
        }
    };
    
    return (
        <ChartWrapper isLoading={isLoading} className="h-[300px]">
            <StyledChartContainer ref={ref} className="h-full w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 20 }}>
                        <CartesianGrid stroke="transparent" />
                        <XAxis 
                            dataKey="date"
                            tickFormatter={xTickFormatter}
                            stroke={axisStrokeColor}
                            fontSize={12}
                            angle={-30}
                            textAnchor="end"
                            height={50}
                        />
                        <YAxis stroke={axisStrokeColor} fontSize={12} />
                        <Tooltip content={<CustomTooltip patientName={patientName} />} />
                        <Legend wrapperStyle={{ paddingTop: '20px' }}/>
                        <Line type="monotone" dataKey="heartRate" name={t('heart_rate')} stroke="#6E5DCF" dot={false} unit="bpm" connectNulls />
                        <Line type="monotone" dataKey="spo2" name={t('spo2')} stroke="#C27DFC" dot={false} unit="%" connectNulls />
                        <Line type="monotone" dataKey="temperature" name={t('temperature')} stroke="#81C784" dot={false} unit="°C" connectNulls />
                        <Line type="monotone" dataKey="bloodPressure.systolic" name={t('systolic')} stroke="#FFB74D" dot={false} unit="mmHg" connectNulls />
                        <Line type="monotone" dataKey="bloodPressure.diastolic" name={t('diastolic')} stroke="#E57373" dot={false} unit="mmHg" connectNulls />
                    </LineChart>
                </ResponsiveContainer>
            </StyledChartContainer>
        </ChartWrapper>
    );
});
PatientHistoryChart.displayName = 'PatientHistoryChart';


// SingleVitalChart: A simplified chart for showing one vital sign trend.
export const SingleVitalChart = forwardRef<HTMLDivElement, {
    data: any[];
    dataKey: string;
    name: string;
    stroke: string;
    unit: string;
    isLoading?: boolean;
    patientName?: string;
}>(({ data, dataKey, name, stroke, unit, isLoading, patientName }, ref) => {
    const settingsContext = useContext(SettingsContext);
    const theme = settingsContext?.settings.theme;
    const axisStrokeColor = theme === 'dark' ? '#9ca3af' : '#4b5563';

    return (
        <ChartWrapper isLoading={isLoading} className="h-[250px]">
             <StyledChartContainer ref={ref} className="h-full w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                        <CartesianGrid stroke="transparent" />
                        <XAxis 
                            dataKey="date" 
                            tickFormatter={(tick) => format(parseISO(tick), 'MMM d')}
                            stroke={axisStrokeColor}
                            fontSize={12}
                        />
                        <YAxis stroke={axisStrokeColor} fontSize={12} domain={['dataMin - 5', 'dataMax + 5']} />
                        <Tooltip content={<CustomTooltip patientName={patientName} />} />
                        <Line type="monotone" dataKey={dataKey} name={name} stroke={stroke} dot={false} unit={unit} connectNulls />
                    </LineChart>
                </ResponsiveContainer>
            </StyledChartContainer>
        </ChartWrapper>
    );
});
SingleVitalChart.displayName = 'SingleVitalChart';


// GenericPlot: A flexible chart for the Plotting page.
export const GenericPlot = forwardRef<HTMLDivElement, {
    data: any[];
    manualData?: any[] | null;
    clonedData?: any[] | null;
    config: {
        xKey: string;
        yKeys: { key: string; name: string; stroke: string }[];
        xAxisLabel: string;
        yAxisLabel: string;
    };
    isLoading?: boolean;
    patientName?: string;
    plotKey?: string;
}>(({ data, manualData, clonedData, config, isLoading, patientName, plotKey }, ref) => {
    const { t } = useTranslation();
    const settingsContext = useContext(SettingsContext);
    const theme = settingsContext?.settings.theme;
    
    const axisStrokeColor = theme === 'dark' ? '#9ca3af' : '#4b5563'; // gray-400 dark, gray-600 light

    const { xKey, yKeys, xAxisLabel, yAxisLabel } = config;

    const { ecgTicks, ecgDomain } = useMemo(() => {
        if (plotKey !== 'ecg' || !data || data.length === 0) {
            return { ecgTicks: undefined, ecgDomain: undefined };
        }
        
        // Find the maximum time value from the data
        const maxTime = data.reduce((max, p) => (p.time > max ? p.time : max), 0);
        
        const tickInterval = 0.2;
        
        // Calculate the number of ticks needed to cover the maxTime
        const numIntervals = Math.ceil(maxTime / tickInterval);
        
        // Generate ticks using multiplication to avoid floating point accumulation errors.
        // Format each tick to one decimal place to ensure clean values like 0.2, 0.4, etc.
        const ticks = Array.from({ length: numIntervals + 1 }, (_, i) => 
            parseFloat((i * tickInterval).toFixed(1))
        );

        // Explicitly set the domain to match the generated ticks.
        // This prevents the charting library from adding intermediate or unwanted ticks.
        const domain: [number, number] = [0, ticks[ticks.length - 1]];

        return { ecgTicks: ticks, ecgDomain: domain };
    }, [plotKey, data]);

    const combinedData = useMemo(() => {
        if (!manualData && !clonedData) {
            return data;
        }

        const merged = new Map<any, any>();
        
        data.forEach(item => {
            const itemCopy = { ...item };
            delete itemCopy.manualValue;
            delete itemCopy.clonedValue;
            merged.set(item[xKey], itemCopy);
        });

        manualData?.forEach(item => {
            const xVal = item[xKey];
            const existing = merged.get(xVal) || { [xKey]: xVal };
            merged.set(xVal, { ...existing, manualValue: item.manualValue });
        });
        
        clonedData?.forEach(item => {
            const xVal = item[xKey];
            const existing = merged.get(xVal) || { [xKey]: xVal };
            merged.set(xVal, { ...existing, clonedValue: item.clonedValue });
        });
        
        return Array.from(merged.values()).sort((a, b) => a[xKey] - b[xKey]);
    }, [data, manualData, clonedData, xKey]);

    return (
        <ChartWrapper isLoading={isLoading} className="h-[450px]">
            <StyledChartContainer ref={ref} className="h-full w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={combinedData} margin={{ top: 5, right: 20, left: 20, bottom: 25 }}>
                        <CartesianGrid stroke="transparent" />
                        <XAxis 
                            dataKey={xKey} 
                            stroke={axisStrokeColor}
                            fontSize={12}
                            label={{ value: t(xAxisLabel), position: 'insideBottom', offset: -15, fill: axisStrokeColor }}
                            {...(plotKey === 'ecg' && {
                                type: 'number',
                                domain: ecgDomain,
                                ticks: ecgTicks,
                            })}
                        />
                        <YAxis 
                            stroke={axisStrokeColor} 
                            fontSize={12}
                            label={{ value: t(yAxisLabel), angle: -90, position: 'insideLeft', fill: axisStrokeColor, offset: -10 }}
                        />
                        <Tooltip content={<CustomTooltip patientName={patientName} />} />
                        <Legend verticalAlign="top" />
                        {yKeys.map(yKey => (
                            <Line 
                                key={yKey.key}
                                type="monotone" 
                                dataKey={yKey.key} 
                                name={t(yKey.name)}
                                stroke={yKey.stroke} 
                                dot={false}
                                strokeWidth={1.5} 
                            />
                        ))}
                        {manualData && (
                            <Line 
                                type="monotone" 
                                dataKey="manualValue" 
                                name={t('manual_signal')}
                                stroke="#E57373"
                                dot={false} 
                                strokeWidth={1.5}
                            />
                        )}
                         {clonedData && (
                            <Line 
                                type="monotone" 
                                dataKey="clonedValue" 
                                name={t('cloned_signal')}
                                stroke="#4caf50"
                                dot={false} 
                                strokeWidth={1.5}
                            />
                        )}
                        <Brush dataKey={xKey} height={30} stroke={axisStrokeColor} travellerWidth={15} />
                    </LineChart>
                </ResponsiveContainer>
            </StyledChartContainer>
        </ChartWrapper>
    );
});
GenericPlot.displayName = 'GenericPlot';
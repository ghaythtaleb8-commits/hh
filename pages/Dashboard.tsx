import React, { useContext, useMemo, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { DataStateContext, SettingsContext } from '../contexts/AppContext';
import { Card, PageWrapper, Skeleton, Button, Select } from '../components/ui';
import { VitalsTrendChart, GenericPlot } from '../components/Charts';
import { Users, AlertTriangle, FileText, Siren } from 'lucide-react';
import type { VitalSign, AlertStatus, Patient } from '../types';
import { format, isWithinInterval, startOfDay, endOfDay, subDays, startOfMonth, parseISO } from 'date-fns';
import { PLOT_DEFINITIONS, generatePlotData } from '../constants';


// Memoized component for a single statistic card to prevent re-renders
// مكون محفوظ لبطاقة إحصائية واحدة لمنع إعادة العرض
const StatCard = React.memo(({ icon, title, value }: { icon: React.ReactNode; title: string; value: string | number }) => (
    <Card className="flex items-center p-4">
        <div className="p-3 rounded-full bg-[#6E5DCF]/20 text-[#6E5DCF] dark:text-[#C27DFC] mr-4">{icon}</div>
        <div>
            <p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80">{title}</p>
            <p className="text-2xl font-bold text-[#243B67] dark:text-[#EAEBED]">{value}</p>
        </div>
    </Card>
));

// Define icons outside the component to ensure stable prop references for memoization
// تعريف الأيقونات خارج المكون لضمان استقرار مراجع الخصائص للحفظ المؤقت
const icons = {
    urgent: <Siren />,
    patients: <Users />,
    alerts: <AlertTriangle />,
    reports: <FileText />,
};

// Helper function to determine color based on alert status
// دالة مساعدة لتحديد اللون بناءً على حالة التنبيه
const getStatusColor = (status: AlertStatus = 'None') => {
    switch (status) {
        case 'Critical': return 'bg-red-700';
        case 'Very Severe': return 'bg-orange-600';
        case 'Severe but Stable': return 'bg-amber-600';
        case 'Moderate': return 'bg-sky-600';
        case 'Stable': return 'bg-emerald-700';
        default: return 'bg-slate-500';
    }
};

// Defines the structure for a patient's current status, including their latest vital reading.
// يحدد هيكل الحالة الحالية للمريض، بما في ذلك آخر قراءة للعلامات الحيوية.
type PatientStatus = {
    patient: Patient;
    latestVital: VitalSign | null;
};


const Dashboard = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const dataState = useContext(DataStateContext);
    const settingsContext = useContext(SettingsContext);
    const [isDashboardLoading, setIsDashboardLoading] = useState(true);
    
    const [chartPatientId, setChartPatientId] = useState('all');
    const [datePreset, setDatePreset] = useState('last30days');
    const [visibleVitals, setVisibleVitals] = useState<string[]>(['heartRate', 'spo2']);
    const [plotKey, setPlotKey] = useState('vitals_overview'); // New state for plot selection

    const urgentCasesCount = useMemo((): number => {
        if (!dataState) return 0;
        return dataState.patients.filter(patient => 
            patient.alertStatus === 'Critical' || patient.alertStatus === 'Very Severe'
        ).length;
    }, [dataState]);

    // This calculation is memoized for performance. It now counts patients who have an
    // active alert status assigned to them, aligning with the main table's status column.
    // يتم حفظ هذا الحساب في الذاكرة المؤقتة للأداء. يقوم الآن بحساب المرضى الذين لديهم
    // حالة تنبيه نشطة مخصصة لهم، مما يتماشى مع عمود الحالة في الجدول الرئيسي.
    const activeAlertsCount = useMemo((): number => {
        if (!dataState) return 0;
        
        // An alert is considered active if the status is not 'Stable' or 'None'.
        // يعتبر التنبيه نشطًا إذا لم تكن الحالة "مستقرة" أو "لا يوجد".
        const alertStatuses: AlertStatus[] = ['Critical', 'Severe but Stable', 'Very Severe', 'Moderate'];
        
        return dataState.patients.filter(patient => 
            patient.alertStatus && alertStatuses.includes(patient.alertStatus)
        ).length;

    }, [dataState]);
    
    // Memoized calculation to get the latest status for every patient.
    // حساب محفوظ للحصول على أحدث حالة لكل مريض.
    const patientStatuses = useMemo((): PatientStatus[] => {
        if (!dataState) return [];
        
        // Group vitals by patient for efficient lookup
        // تجميع العلامات الحيوية حسب المريض للبحث الفعال
        // FIX: Add explicit type to accumulator and initial value to ensure correct type inference.
        const vitalsByPatient = dataState.vitals.reduce((acc: Record<string, VitalSign[]>, vital) => {
            if (!acc[vital.patientId]) {
                acc[vital.patientId] = [];
            }
            acc[vital.patientId].push(vital);
            return acc;
        }, {} as Record<string, VitalSign[]>);

        // Map over all patients to find their latest vital sign
        // المرور على جميع المرضى للعثور على أحدث علامة حيوية لهم
        const statuses = dataState.patients.map(patient => {
            const patientVitals = vitalsByPatient[patient.id] || [];
            const latestVital = patientVitals.length > 0
                ? [...patientVitals].sort((a, b) => parseISO(b.date).getTime() - parseISO(a.date).getTime())[0]
                : null;
            return { patient, latestVital };
        });

        // Sort by alert status severity, then by name
        // الفرز حسب شدة حالة التنبيه، ثم بالاسم
        const statusOrder: Record<AlertStatus, number> = { 'Critical': 5, 'Very Severe': 4, 'Severe but Stable': 3, 'Moderate': 2, 'Stable': 1, 'None': 0 };
        return statuses.sort((a, b) => {
            const statusA = statusOrder[a.patient.alertStatus || 'None'];
            const statusB = statusOrder[b.patient.alertStatus || 'None'];
            if (statusA !== statusB) return statusB - statusA;
            return a.patient.name.localeCompare(b.patient.name);
        });
    }, [dataState]);

    const selectedPatientForChart = useMemo(() => {
        if (chartPatientId === 'all' || !dataState) return null;
        return dataState.patients.find(p => p.id === chartPatientId);
    }, [dataState, chartPatientId]);

    // New memo for getting the selected plot's configuration from constants
    // مذكرة جديدة للحصول على تكوين الرسم البياني المحدد من الثوابت
    const plotConfig = useMemo(() => {
        if (plotKey === 'vitals_overview') return null;

        for (const stageKey in PLOT_DEFINITIONS) {
            const stageData = PLOT_DEFINITIONS[stageKey as keyof typeof PLOT_DEFINITIONS];
            if (Object.prototype.hasOwnProperty.call(stageData.plots, plotKey)) {
                const plot = (stageData.plots as any)[plotKey];
                return {
                    xKey: plot.xKey,
                    yKeys: plot.yKeys,
                    xAxisLabel: t(plot.xAxisLabel),
                    yAxisLabel: t(plot.yAxisLabel),
                    name: t(plot.name) // Add plot name for the title
                };
            }
        }
        return null;
    }, [plotKey, t]);

    // Data for the chart, now dynamic based on whether a standard vitals overview
    // or a specialized plot is selected.
    // بيانات المخطط، أصبحت الآن ديناميكية بناءً على ما إذا تم تحديد نظرة عامة قياسية على العلامات الحيوية
    // أو رسم بياني متخصص.
    const chartData = useMemo(() => {
        if (!dataState) return [];

        // If a specialized plot is selected, generate its specific data
        if (plotKey !== 'vitals_overview') {
            // Specialized plots need a single patient ID. If 'All' is selected, default to the first patient.
            const patientIdForPlot = chartPatientId === 'all' 
                ? dataState.patients[0]?.id 
                : chartPatientId;
            
            if (!patientIdForPlot) return []; // Cannot generate data without a patient
            return generatePlotData(plotKey, patientIdForPlot);
        }
        
        // Original logic for standard vitals overview
        const today = new Date();
        let start, end = endOfDay(today);

        switch (datePreset) {
            case 'last7days':
                start = startOfDay(subDays(today, 6));
                break;
            case 'thisMonth':
                start = startOfMonth(today);
                break;
            case 'last30days':
            default:
                start = startOfDay(subDays(today, 29));
                break;
        }

        const filteredVitals = dataState.vitals.filter(v => {
            const readingDate = parseISO(v.date);
            const patientMatch = chartPatientId === 'all' || v.patientId === chartPatientId;
            return patientMatch && isWithinInterval(readingDate, { start, end });
        });
        
        if (chartPatientId !== 'all') {
            return filteredVitals.sort((a, b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
        }
        
        const aggregatedByDay: Record<string, {
            hr: number[], spo2: number[], systolic: number[], diastolic: number[], temp: number[]
        }> = {};

        filteredVitals.forEach((vital: VitalSign) => {
            const day = format(parseISO(vital.date), 'yyyy-MM-dd');
            if (!aggregatedByDay[day]) {
                aggregatedByDay[day] = { hr: [], spo2: [], systolic: [], diastolic: [], temp: [] };
            }
            if (vital.heartRate > 0) aggregatedByDay[day].hr.push(vital.heartRate);
            if (vital.spo2 > 0) aggregatedByDay[day].spo2.push(vital.spo2);
            if (vital.bloodPressure.systolic > 0) aggregatedByDay[day].systolic.push(vital.bloodPressure.systolic);
            if (vital.bloodPressure.diastolic > 0) aggregatedByDay[day].diastolic.push(vital.bloodPressure.diastolic);
            if (vital.temperature > 0) aggregatedByDay[day].temp.push(vital.temperature);
        });

        const getAvg = (arr: number[]) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

        return Object.keys(aggregatedByDay).map(day => {
            const dayData = aggregatedByDay[day];
            return {
                date: day,
                heartRate: getAvg(dayData.hr),
                spo2: getAvg(dayData.spo2),
                temperature: getAvg(dayData.temp),
                bloodPressure: {
                    systolic: getAvg(dayData.systolic),
                    diastolic: getAvg(dayData.diastolic)
                }
            };
        }).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    }, [dataState, datePreset, chartPatientId, plotKey]);

    const handleVitalToggle = (vitalKey: string) => {
        setVisibleVitals(prev => 
            prev.includes(vitalKey) 
                ? prev.filter(v => v !== vitalKey)
                : [...prev, vitalKey]
        );
    };

    // Helper function to check if a vital is critical for styling
    // دالة مساعدة للتحقق مما إذا كانت العلامة الحيوية حرجة للتصميم
    const isCritical = (key: 'heartRate' | 'spo2' | 'systolic' | 'diastolic', value: number) => {
        if (!settingsContext || value === undefined || value === null) return false;
        const thresholds = settingsContext.settings.alertThresholds;
        switch (key) {
            case 'heartRate': return value < thresholds.heartRate.min || value > thresholds.heartRate.max;
            case 'spo2': return value < thresholds.spo2.min || value > thresholds.spo2.max;
            case 'systolic': return value < thresholds.bloodPressure.systolic.min || value > thresholds.bloodPressure.systolic.max;
            case 'diastolic': return value < thresholds.bloodPressure.diastolic.min || value > thresholds.bloodPressure.diastolic.max;
            default: return false;
        }
    };


    // Simulate initial dashboard loading
    useEffect(() => {
        const timer = setTimeout(() => {
            setIsDashboardLoading(false);
        }, 750); // Simulate a network request
        return () => clearTimeout(timer);
    }, []);
    
    if (!dataState) return <PageWrapper><div>Loading...</div></PageWrapper>;


    return (
        <PageWrapper>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
                 {isDashboardLoading ? (
                    <>
                        {[...Array(4)].map((_, i) => (
                            <Card key={i} className="flex items-center p-4">
                                <Skeleton className="w-12 h-12 rounded-full mr-4" />
                                <div className="flex-1">
                                    <Skeleton className="h-4 w-1/2 mb-2" />
                                    <Skeleton className="h-6 w-1/3" />
                                </div>
                            </Card>
                        ))}
                    </>
                ) : (
                    <>
                        <StatCard icon={icons.urgent} title={t('urgent_cases')} value={urgentCasesCount} />
                        <StatCard icon={icons.patients} title={t('total_patients')} value={dataState.patients.length} />
                        <StatCard icon={icons.alerts} title={t('critical_alerts')} value={activeAlertsCount} />
                        <StatCard icon={icons.reports} title={t('reports_generated')} value={12} /> {/* Mock value */}
                    </>
                )}
            </div>

            <Card className="mb-6">
                <div className="mb-4">
                    <h3 className="text-lg font-semibold text-[#243B67] dark:text-[#EAEBED]">
                        {plotKey === 'vitals_overview' ? t('vitals_overview') : plotConfig?.name}
                    </h3>
                    <p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80">
                         {chartPatientId === 'all' && plotKey === 'vitals_overview'
                            ? t('daily_averages')
                            : dataState.patients.find(p => p.id === chartPatientId)?.name || ''}
                    </p>
                </div>
                
                {/* Chart Controls */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4 p-2 rounded-lg bg-[#EAEBED]/40 dark:bg-[#243B67]/40">
                    <div className="space-y-2">
                        <label htmlFor="chart-patient-select" className="text-sm font-medium">{t('select_patient')}</label>
                        <Select id="chart-patient-select" value={chartPatientId} onChange={e => setChartPatientId(e.target.value)} className="w-full">
                            <option value="all">{t('all_patients')}</option>
                            {dataState?.patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </Select>
                    </div>
                     <div className="space-y-2">
                        <label htmlFor="chart-plot-select" className="text-sm font-medium">{t('select_plot_type')}</label>
                        <Select id="chart-plot-select" value={plotKey} onChange={e => setPlotKey(e.target.value)} className="w-full">
                            <option value="vitals_overview">{t('vitals_overview')}</option>
                            {Object.values(PLOT_DEFINITIONS).map(stageDef => (
                                <optgroup key={stageDef.stage} label={t(stageDef.stage)}>
                                    {Object.entries(stageDef.plots).map(([key, plotDef]) => (
                                        <option key={key} value={key}>{t(plotDef.name)}</option>
                                    ))}
                                </optgroup>
                            ))}
                        </Select>
                    </div>
                     {plotKey === 'vitals_overview' && (
                        <div className="md:col-span-2 flex flex-col items-start">
                            <label className="text-sm font-medium">{t('select_date_range')}</label>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                                <Button size="sm" variant={datePreset === 'last7days' ? 'primary' : 'secondary'} onClick={() => setDatePreset('last7days')}>{t('last_7_days')}</Button>
                                <Button size="sm" variant={datePreset === 'last30days' ? 'primary' : 'secondary'} onClick={() => setDatePreset('last30days')}>{t('last_30_days')}</Button>
                                <Button size="sm" variant={datePreset === 'thisMonth' ? 'primary' : 'secondary'} onClick={() => setDatePreset('thisMonth')}>{t('this_month')}</Button>
                            </div>
                        </div>
                     )}
                </div>

                {plotKey === 'vitals_overview' && (
                    <div className="flex flex-wrap gap-x-4 gap-y-2 mb-4 p-2 rounded-lg bg-[#EAEBED]/40 dark:bg-[#243B67]/40">
                        {['heartRate', 'spo2', 'temperature', 'systolic', 'diastolic'].map(vitalKey => (
                            <label key={vitalKey} className="flex items-center cursor-pointer">
                                <input 
                                    type="checkbox"
                                    className="sr-only peer"
                                    checked={visibleVitals.includes(vitalKey)}
                                    onChange={() => handleVitalToggle(vitalKey)}
                                />
                                <div className="w-4 h-4 rounded border-2 border-[#6E5DCF]/50 peer-checked:bg-[#6E5DCF] peer-checked:border-[#6E5DCF] flex items-center justify-center transition-all">
                                    <svg className="w-2.5 h-2.5 text-white fill-current opacity-0 peer-checked:opacity-100" viewBox="0 0 16 16"><path d="M13.414 4.586l-7 7L3 8.172l1.414-1.414L6.414 9.758l5.586-5.586L13.414 4.586z"/></svg>
                                </div>
                                <span className="ms-2 text-sm">{t(vitalKey)}</span>
                            </label>
                        ))}
                    </div>
                )}
                
                {plotKey === 'vitals_overview' ? (
                     <VitalsTrendChart data={chartData} visibleKeys={visibleVitals} isLoading={isDashboardLoading} patientName={selectedPatientForChart?.name} />
                ) : plotConfig ? (
                    <GenericPlot data={chartData} config={plotConfig} isLoading={isDashboardLoading} patientName={selectedPatientForChart?.name} />
                ) : (
                    <div className="flex items-center justify-center h-[300px]">
                        <p>Plot configuration could not be loaded.</p>
                    </div>
                )}
            </Card>

            <Card>
                <h3 className="text-lg font-semibold text-[#243B67] dark:text-[#EAEBED] mb-4">{t('patient_status_list')}</h3>
                <div className="overflow-x-auto">
                    {isDashboardLoading ? (
                         <div className="space-y-2">
                            {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                        </div>
                    ) : patientStatuses.length > 0 ? (
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-[#6E5DCF]/50 dark:border-[#6E5DCF]/50">
                                    <th className="p-2 whitespace-nowrap">{t('patient_name')}</th>
                                    <th className="p-2 whitespace-nowrap">{t('heart_rate')}</th>
                                    <th className="p-2 whitespace-nowrap">{t('spo2')}</th>
                                    <th className="p-2 whitespace-nowrap">{t('blood_pressure')}</th>
                                    <th className="p-2 whitespace-nowrap">{t('alert_status')}</th>
                                    <th className="p-2 whitespace-nowrap">{t('last_reading_date')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {patientStatuses.map(({ patient, latestVital }) => (
                                    <tr 
                                        key={patient.id} 
                                        className="border-b border-[#EAEBED]/50 dark:border-[#6E5DCF]/20 hover:bg-[#6E5DCF]/5 dark:hover:bg-[#6E5DCF]/10 cursor-pointer"
                                        onClick={() => navigate(`/patient/${patient.id}`)}
                                        aria-label={`View details for ${patient.name}`}
                                    >
                                        <td className="p-2 font-medium whitespace-nowrap">
                                            <div>{`${patient.name} (${patient.age}, ${t(patient.gender.toLowerCase())})`}</div>
                                            <div className="text-xs text-[#243B67]/70 dark:text-[#EAEBED]/70">{patient.hospitalName} &middot; <span className="font-mono text-slate-500 dark:text-slate-400">ID: {patient.id}</span></div>
                                        </td>
                                        <td className={`p-2 font-mono font-semibold whitespace-nowrap ${latestVital && isCritical('heartRate', latestVital.heartRate) ? 'text-red-500' : ''}`}>
                                            {latestVital ? `${latestVital.heartRate} bpm` : 'N/A'}
                                        </td>
                                        <td className={`p-2 font-mono font-semibold whitespace-nowrap ${latestVital && isCritical('spo2', latestVital.spo2) ? 'text-red-500' : ''}`}>
                                            {latestVital ? `${latestVital.spo2}%` : 'N/A'}
                                        </td>
                                        <td className="p-2 font-mono font-semibold whitespace-nowrap">
                                            {latestVital ? (
                                                <>
                                                    <span className={isCritical('systolic', latestVital.bloodPressure.systolic) ? 'text-red-500' : ''}>{latestVital.bloodPressure.systolic}</span>
                                                    /
                                                    <span className={isCritical('diastolic', latestVital.bloodPressure.diastolic) ? 'text-red-500' : ''}>{latestVital.bloodPressure.diastolic}</span>
                                                </>
                                            ) : 'N/A'}
                                        </td>
                                        <td className="p-2 whitespace-nowrap">
                                            <span className={`px-2 py-1 text-xs text-white rounded-full ${getStatusColor(patient.alertStatus)}`}>
                                                {t((patient.alertStatus || 'None').toLowerCase().replace(/ /g, '_'))}
                                            </span>
                                        </td>
                                        <td className="p-2 whitespace-nowrap">{latestVital ? new Date(latestVital.date).toLocaleDateString() : 'N/A'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <p className="text-center text-[#6E5DCF] dark:text-[#C27DFC] py-4">{t('no_patients_found')}</p>
                    )}
                </div>
            </Card>
        </PageWrapper>
    );
};

export default Dashboard;
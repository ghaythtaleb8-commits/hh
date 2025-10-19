import React, { useState, useContext, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { DataStateContext, SettingsContext, DataDispatchContext, ToastContext } from '../contexts/AppContext';
import { Card, Button, Select, Input, PageWrapper, Tooltip, Skeleton, DropdownMenu, DropdownMenuItem } from '../components/ui';
import { PatientHistoryChart, SingleVitalChart } from '../components/Charts';
import { exportToPdf, exportToXlsx, exportToCsv, exportChartAsImage, exportAllToCsv, exportAggregatedDataToCsv, exportAggregatedDataToXlsx } from '../utils/reportUtils';
import { importFromCsv } from '../utils/importUtils';
import { isWithinInterval, startOfDay, endOfDay, subDays, startOfMonth, endOfMonth, format, startOfToday, subMonths } from 'date-fns';
import type { Patient, VitalSign } from '../types';
import { Download, FileUp, FileDown } from 'lucide-react';

const Analytics = () => {
    const { t, i18n } = useTranslation();
    const dataState = useContext(DataStateContext);
    const dispatch = useContext(DataDispatchContext);
    const settingsContext = useContext(SettingsContext);
    const toastContext = useContext(ToastContext);

    const today = new Date();
    const [selectedPatientId, setSelectedPatientId] = useState<string>('all');
    const [dateRange, setDateRange] = useState({ start: format(today, 'yyyy-MM-dd'), end: format(today, 'yyyy-MM-dd') });
    const [reportData, setReportData] = useState<VitalSign[] | null>(null);
    const [reportPatient, setReportPatient] = useState<Patient | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);

    const mainChartRef = useRef<HTMLDivElement>(null);
    const hrChartRef = useRef<HTMLDivElement>(null);
    const spo2ChartRef = useRef<HTMLDivElement>(null);
    const importFileRef = useRef<HTMLInputElement>(null);

    if (!dataState || !dispatch || !settingsContext || !toastContext) {
        return <PageWrapper><p>Loading...</p></PageWrapper>;
    }
    const { showToast } = toastContext;

    const setPresetDateRange = (preset: '7days' | '30days' | 'thisMonth' | 'lastMonth') => {
        const end = endOfDay(today);
        let start;

        switch (preset) {
            case '7days':
                start = startOfDay(subDays(today, 6));
                break;
            case '30days':
                start = startOfDay(subDays(today, 29));
                break;
            case 'thisMonth':
                start = startOfMonth(today);
                break;
            case 'lastMonth':
                const lastMonthStart = startOfMonth(subMonths(today, 1));
                start = lastMonthStart;
                setDateRange({
                    start: format(lastMonthStart, 'yyyy-MM-dd'),
                    end: format(endOfMonth(lastMonthStart), 'yyyy-MM-dd')
                });
                return;
        }

        setDateRange({ start: format(start, 'yyyy-MM-dd'), end: format(end, 'yyyy-MM-dd') });
    };

    const handleGenerateReport = () => {
        setIsGenerating(true);
        setReportData(null); // Clear previous report
        
        // Simulate processing time
        setTimeout(() => {
            const start = startOfDay(new Date(dateRange.start));
            const end = endOfDay(new Date(dateRange.end));

            const filteredVitals = dataState.vitals.filter(v => {
                const readingDate = new Date(v.date);
                const patientMatch = selectedPatientId === 'all' || v.patientId === selectedPatientId;
                const dateMatch = isWithinInterval(readingDate, { start, end });
                return patientMatch && dateMatch;
            });

            const patient = selectedPatientId !== 'all' 
                ? dataState.patients.find(p => p.id === selectedPatientId) || null
                : null;

            setReportPatient(patient);
            setReportData(filteredVitals);
            setIsGenerating(false);
        }, 750);
    };
    
    // This derived state prepares data for the chart. It aggregates data if "All Patients" is selected.
    // هذه الحالة المشتقة تعد البيانات للمخطط. تقوم بتجميع البيانات إذا تم تحديد "كل المرضى".
    const chartData = useMemo(() => {
        if (!reportData) return [];

        // If a single patient is selected, enrich data with the patient's name for the tooltip
        if (reportPatient && selectedPatientId !== 'all') {
            return reportData.map(vital => ({
                ...vital,
                patientName: reportPatient.name,
            }));
        }
        
        // If 'All Patients' is selected, aggregate the data by day
        const aggregatedByDay: Record<string, {
            hr: number[],
            spo2: number[],
            systolic: number[],
            diastolic: number[],
            temp: number[]
        }> = {};

        reportData.forEach((vital: VitalSign) => {
            const day = format(new Date(vital.date), 'yyyy-MM-dd');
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
                id: day,
                patientId: 'all',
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

    }, [reportData, selectedPatientId, reportPatient]);


    const stats = useMemo(() => {
        if (!reportData || reportData.length === 0) return null;
        const getAvg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
        
        // Filter out zero or invalid values to ensure accurate statistics
        const heartRates = reportData.map(d => d.heartRate).filter(hr => hr > 0);
        const spo2s = reportData.map(d => d.spo2).filter(s => s > 0);
        
        if (heartRates.length === 0 && spo2s.length === 0) {
            return null;
        }

        return {
            avgHr: heartRates.length > 0 ? getAvg(heartRates).toFixed(1) : 'N/A',
            maxHr: heartRates.length > 0 ? Math.max(...heartRates) : 'N/A',
            minHr: heartRates.length > 0 ? Math.min(...heartRates) : 'N/A',
            avgSpo2: spo2s.length > 0 ? getAvg(spo2s).toFixed(1) : 'N/A',
            maxSpo2: spo2s.length > 0 ? Math.max(...spo2s) : 'N/A',
            minSpo2: spo2s.length > 0 ? Math.min(...spo2s) : 'N/A',
        };
    }, [reportData]);
    
    const handleExportPdf = () => {
        if (!reportPatient) {
            showToast(t('export_patient_required'), 'error');
            return;
        }
        if (reportData && reportData.length > 0) {
            const getEnTranslation = (key: string, options?: object) => i18n.t(key, { ...options, lng: 'en' });

            const translations = {
                reportTitle: getEnTranslation('report_title'),
                patientDetails: getEnTranslation('report_patient_details'),
                patientId: getEnTranslation('report_patient_id'),
                age: getEnTranslation('age'),
                gender: getEnTranslation('gender'),
                phone: getEnTranslation('report_phone_number'),
                bloodType: getEnTranslation('report_blood_type'),
                medicalHistory: getEnTranslation('medical_history'),
                alertStatus: getEnTranslation('alert_status'),
                organNeeded: getEnTranslation('organ_needed'),
                generatedOn: getEnTranslation('report_generated_on'),
                pageOf: (currentPage: number, totalPages: number) => getEnTranslation('report_page_of', { currentPage, totalPages }),
                tableHeaders: {
                    date: getEnTranslation('report_table_header_date'),
                    hr: getEnTranslation('report_table_header_hr'),
                    bp: getEnTranslation('report_table_header_bp'),
                    temp: getEnTranslation('report_table_header_temp'),
                    spo2: getEnTranslation('report_table_header_spo2')
                }
            };
            exportToPdf(reportPatient, reportData, settingsContext.settings, 'en', translations);
            showToast(t('exporting'), 'info');
        }
    };

    const handleExportXlsx = () => {
       if (!reportData || reportData.length === 0) return;
       if (reportPatient) {
            exportToXlsx(reportPatient, reportData);
       } else {
            exportAggregatedDataToXlsx(chartData, { start: dateRange.start, end: dateRange.end });
       }
       showToast(t('exporting'), 'info');
    };
    
    const handleExportCsv = () => {
       if (!reportData || reportData.length === 0) return;
       if (reportPatient) {
            exportToCsv(reportPatient, reportData);
       } else {
            exportAggregatedDataToCsv(chartData, { start: dateRange.start, end: dateRange.end });
       }
       showToast(t('exporting'), 'info');
    };
    
    const handleExportChart = (chartRef: React.RefObject<HTMLDivElement>, chartName: string, exportFormat: 'png' | 'jpeg') => {
        const theme = settingsContext.settings.theme;
        const backgroundColor = theme === 'dark' ? '#243B67' : '#FCFDFE';
        const patientName = reportPatient?.name || 'all_patients';
        const fileName = `${patientName.replace(/\s/g, '_')}_${chartName}_${format(new Date(), 'yyyyMMdd')}`;
        
        showToast(`${t('exporting')} ${chartName}...`, 'info');

        exportChartAsImage(chartRef.current, fileName, backgroundColor, exportFormat)
            .catch(error => {
                console.error("Chart export failed:", error);
                showToast('Export failed. See console for details.', 'error');
            });
    };

    const handleExportAll = () => {
        exportAllToCsv(dataState.patients, dataState.vitals);
        showToast(t('exporting'), 'info');
    };

    const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const result = await importFromCsv(file, dispatch, dataState, t);
        showToast(result.text, result.type);
        
        if (importFileRef.current) {
            importFileRef.current.value = "";
        }
    };

    return (
        <PageWrapper>
            <input type="file" ref={importFileRef} onChange={handleImportFile} accept=".csv" className="hidden" />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Controls */}
                <div className="lg:col-span-1">
                    <Card>
                        <h3 className="text-lg font-semibold mb-4">{t('generate_report')}</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="text-sm text-[#243B67]/90 dark:text-[#EAEBED]/90">{t('select_patient')}</label>
                                <Select value={selectedPatientId} onChange={(e) => setSelectedPatientId(e.target.value)}>
                                    <option value="all">{t('all_patients')}</option>
                                    {dataState?.patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                 </Select>
                            </div>
                             <div>
                                <label className="text-sm text-[#243B67]/90 dark:text-[#EAEBED]/90 mb-2">{t('select_date_range')}</label>
                                <div className="flex gap-2 mb-2">
                                    <Input type="date" value={dateRange.start} onChange={e => setDateRange({...dateRange, start: e.target.value})}/>
                                    <Input type="date" value={dateRange.end} onChange={e => setDateRange({...dateRange, end: e.target.value})}/>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <Button type="button" variant="secondary" size="sm" onClick={() => setPresetDateRange('7days')}>{t('last_7_days')}</Button>
                                    <Button type="button" variant="secondary" size="sm" onClick={() => setPresetDateRange('30days')}>{t('last_30_days')}</Button>
                                    <Button type="button" variant="secondary" size="sm" onClick={() => setPresetDateRange('thisMonth')}>{t('this_month')}</Button>
                                    <Button type="button" variant="secondary" size="sm" onClick={() => setPresetDateRange('lastMonth')}>{t('last_month')}</Button>
                                </div>
                            </div>
                            <Button onClick={handleGenerateReport} className="w-full" disabled={isGenerating}>{isGenerating ? 'Generating...' : t('generate_report')}</Button>
                            <div className="mt-4 pt-4 border-t border-[#6E5DCF]/20 flex gap-2">
                                <Button variant="secondary" onClick={() => importFileRef.current?.click()} className="flex-1">
                                    <FileUp size={16} className="me-2" /> {t('import_csv')}
                                </Button>
                                <Button variant="secondary" onClick={handleExportAll} className="flex-1">
                                    <FileDown size={16} className="me-2" /> {t('export_all_csv')}
                                </Button>
                            </div>
                        </div>
                    </Card>
                </div>
                
                {/* Report Display */}
                <div className="lg:col-span-2">
                    {!reportData && !isGenerating ? (
                         <Card className="flex items-center justify-center h-[500px]">
                            <p className="text-lg text-[#6E5DCF] dark:text-[#C27DFC]">{t('generate_report_to_see_data')}</p>
                        </Card>
                    ) : (
                        <Card>
                             <div className="flex justify-between items-start">
                                <div>
                                {isGenerating ? (
                                    <>
                                        <Skeleton className="h-6 w-3/4 mb-2" />
                                        <Skeleton className="h-4 w-1/2 mb-4" />
                                    </>
                                ) : (
                                    <>
                                        <h3 className="text-lg font-semibold mb-2">
                                            {t('report_for')}: {reportPatient?.name || t('all_patients')}
                                            {selectedPatientId === 'all' && <span className="text-base font-normal text-[#243B67]/80 dark:text-[#EAEBED]/80"> ({t('daily_averages')})</span>}
                                        </h3>
                                        <p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80 mb-4">{new Date(dateRange.start).toLocaleDateString()} - {new Date(dateRange.end).toLocaleDateString()}</p>
                                    </>
                                )}
                                </div>
                                {!isGenerating && chartData.length > 0 && (
                                    <DropdownMenu
                                        trigger={
                                            <Tooltip text="Export Chart">
                                                <Button variant="secondary" size="sm">
                                                    <Download size={16} />
                                                </Button>
                                            </Tooltip>
                                        }
                                    >
                                        <DropdownMenuItem onClick={() => handleExportChart(mainChartRef, 'vitals_overview', 'png')}>
                                            Export as PNG
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => handleExportChart(mainChartRef, 'vitals_overview', 'jpeg')}>
                                            Export as JPEG
                                        </DropdownMenuItem>
                                    </DropdownMenu>
                                )}
                             </div>
                            
                            {isGenerating ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-4 text-center">
                                    {[...Array(6)].map((_, i) => (
                                        <div key={i}>
                                            <Skeleton className="h-7 w-3/4 mx-auto mb-1" />
                                            <Skeleton className="h-4 w-1/2 mx-auto" />
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                stats && (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-4 text-center">
                                    <div><p className="font-bold text-xl">{stats.avgHr}</p><p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80">Avg HR</p></div>
                                    <div><p className="font-bold text-xl">{stats.maxHr}</p><p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80">Max HR</p></div>
                                    <div><p className="font-bold text-xl">{stats.minHr}</p><p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80">Min HR</p></div>
                                    <div><p className="font-bold text-xl">{stats.avgSpo2}{stats.avgSpo2 !== 'N/A' && '%'}</p><p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80">Avg SpO2</p></div>
                                    <div><p className="font-bold text-xl">{stats.maxSpo2}{stats.maxSpo2 !== 'N/A' && '%'}</p><p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80">Max SpO2</p></div>
                                    <div><p className="font-bold text-xl">{stats.minSpo2}{stats.minSpo2 !== 'N/A' && '%'}</p><p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80">Min SpO2</p></div>
                                </div>
                            ))}

                            {(chartData.length > 0 || isGenerating) ? (
                                <>
                                    <PatientHistoryChart ref={mainChartRef} data={chartData} isLoading={isGenerating} patientName={reportPatient?.name} />
                                    {selectedPatientId === 'all' && (
                                        <div className="mt-8 pt-6 border-t border-[#6E5DCF]/30 dark:border-[#6E5DCF]/50">
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div>
                                                    <div className="flex justify-between items-center mb-2">
                                                        <h4 className="text-md font-semibold">{t('daily_averages')} - {t('heart_rate')}</h4>
                                                         {!isGenerating && (
                                                            <DropdownMenu
                                                                trigger={
                                                                    <Tooltip text="Export Heart Rate Chart">
                                                                        <Button variant="secondary" size="sm">
                                                                            <Download size={16} />
                                                                        </Button>
                                                                    </Tooltip>
                                                                }
                                                            >
                                                                <DropdownMenuItem onClick={() => handleExportChart(hrChartRef, 'heart_rate_avg', 'png')}>
                                                                    Export as PNG
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem onClick={() => handleExportChart(hrChartRef, 'heart_rate_avg', 'jpeg')}>
                                                                    Export as JPEG
                                                                </DropdownMenuItem>
                                                            </DropdownMenu>
                                                         )}
                                                    </div>
                                                    <SingleVitalChart
                                                        ref={hrChartRef}
                                                        data={chartData}
                                                        dataKey="heartRate"
                                                        name={t('heart_rate')}
                                                        stroke="#6E5DCF"
                                                        unit="bpm"
                                                        isLoading={isGenerating}
                                                        patientName={reportPatient?.name}
                                                    />
                                                </div>
                                                <div>
                                                     <div className="flex justify-between items-center mb-2">
                                                        <h4 className="text-md font-semibold">{t('daily_averages')} - {t('spo2')}</h4>
                                                        {!isGenerating && (
                                                            <DropdownMenu
                                                                trigger={
                                                                    <Tooltip text="Export SpO2 Chart">
                                                                        <Button variant="secondary" size="sm">
                                                                            <Download size={16} />
                                                                        </Button>
                                                                    </Tooltip>
                                                                }
                                                            >
                                                                <DropdownMenuItem onClick={() => handleExportChart(spo2ChartRef, 'spo2_avg', 'png')}>
                                                                    Export as PNG
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem onClick={() => handleExportChart(spo2ChartRef, 'spo2_avg', 'jpeg')}>
                                                                    Export as JPEG
                                                                </DropdownMenuItem>
                                                            </DropdownMenu>
                                                        )}
                                                    </div>
                                                    <SingleVitalChart
                                                        ref={spo2ChartRef}
                                                        data={chartData}
                                                        dataKey="spo2"
                                                        name={t('spo2')}
                                                        stroke="#C27DFC"
                                                        unit="%"
                                                        isLoading={isGenerating}
                                                        patientName={reportPatient?.name}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="flex items-center justify-center h-[350px]">
                                    <p className="text-[#6E5DCF] dark:text-[#C27DFC]">{t('no_vitals_data')}</p>
                                </div>
                            )}
                            
                            <div className="mt-6">
                                <h4 className="font-semibold mb-2">{t('export_options')}</h4>
                                <div className="flex gap-2 flex-wrap">
                                    <Tooltip text={t('tooltip_export_pdf')}>
                                        <Button variant="secondary" onClick={handleExportPdf} disabled={isGenerating || !reportPatient}>{t('export_pdf')}</Button>

                                    </Tooltip>
                                    <Tooltip text={t('tooltip_export_excel')}>
                                        <Button variant="secondary" onClick={handleExportXlsx} disabled={isGenerating || !reportData || reportData.length === 0}>{t('export_excel')}</Button>
                                    </Tooltip>
                                    <Tooltip text={t('tooltip_export_csv')}>
                                        <Button variant="secondary" onClick={handleExportCsv} disabled={isGenerating || !reportData || reportData.length === 0}>{t('export_csv')}</Button>
                                    </Tooltip>
                                </div>
                            </div>
                        </Card>
                    )}
                </div>
            </div>
        </PageWrapper>
    );
};

export default Analytics;
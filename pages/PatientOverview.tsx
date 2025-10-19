import React, { useContext, useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DataStateContext, SettingsContext } from '../contexts/AppContext';
import { Card, PageWrapper, Skeleton, Button, MarkdownRenderer } from '../components/ui';
import { PatientHistoryChart } from '../components/Charts';
import { Heart, Droplet, Thermometer, ArrowLeft, HeartPulse, CheckCircle2, AlertCircle, Sparkles, Loader2 } from 'lucide-react';
import type { Patient, VitalSign } from '../types';
import { format } from 'date-fns';
import { GoogleGenAI } from '@google/genai';

// Skeleton for loading state
const PatientOverviewSkeleton = () => (
    <PageWrapper>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1">
                <Card><Skeleton className="h-64 w-full" /></Card>
            </div>
            <div className="lg:col-span-2">
                <Card><Skeleton className="h-16 w-full mb-6" /></Card>
                <Card><Skeleton className="h-80 w-full" /></Card>
            </div>
        </div>
    </PageWrapper>
);

const PatientOverview = () => {
    const { t, i18n } = useTranslation();
    const { patientId } = useParams<{ patientId: string }>();
    const dataState = useContext(DataStateContext);
    const settingsContext = useContext(SettingsContext);

    const [patient, setPatient] = useState<Patient | null>(null);
    const [vitals, setVitals] = useState<VitalSign[]>([]);
    const [latestVital, setLatestVital] = useState<VitalSign | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    
    // State for AI Analysis feature
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [analysisResult, setAnalysisResult] = useState<string | null>(null);
    const [analysisError, setAnalysisError] = useState<string | null>(null);


    useEffect(() => {
        setIsLoading(true);
        if (dataState && patientId) {
            const foundPatient = dataState.patients.find(p => p.id === patientId);
            if (foundPatient) {
                setPatient(foundPatient);
                const patientVitals = dataState.vitals
                    .filter(v => v.patientId === patientId)
                    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
                setVitals(patientVitals);
                setLatestVital(patientVitals.length > 0 ? patientVitals[0] : null);
            }
        }
        // Simulate loading
        const timer = setTimeout(() => setIsLoading(false), 500);
        return () => clearTimeout(timer);
    }, [dataState, patientId]);

    const handleAiAnalysis = async () => {
        if (!patient || !latestVital) return;

        setIsAnalyzing(true);
        setAnalysisResult(null);
        setAnalysisError(null);

        const currentLanguage = i18n.language === 'ar' ? 'Arabic' : 'English';

        const prompt = `
            As a medical analysis AI, provide a potential health risk analysis based on the following patient data.
            IMPORTANT: This is not a diagnosis. Your analysis is for informational purposes to assist a medical professional.

            Patient Data:
            - Age: ${patient.age}
            - Gender: ${patient.gender}
            - Medical History: ${patient.medicalHistory}
            - Latest Vital Signs:
                - Heart Rate: ${latestVital.heartRate} bpm
                - Blood Pressure: ${latestVital.bloodPressure.systolic}/${latestVital.bloodPressure.diastolic} mmHg
                - SpO2: ${latestVital.spo2}%
                - Temperature: ${latestVital.temperature.toFixed(1)}°C

            Instructions:
            1. Start with a summary of the key indicators from the data provided.
            2. List potential health risks or conditions to monitor based on the combination of history and vitals.
            3. Conclude with recommendations for what a medical professional might consider looking into next (e.g., specific tests, monitoring frequency).
            4. Structure the response with clear headings for each section. Use markdown for lists.
            5. The entire response must be in ${currentLanguage}. Use the following headings, exactly as provided:
                - For the summary: "${t('prompt_summary_title')}"
                - For the risks: "${t('prompt_risks_title')}"
                - For the recommendations: "${t('prompt_recommendations_title')}"
        `;

        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: prompt,
            });
            
            setAnalysisResult(response.text);

        } catch (error) {
            console.error("Gemini API Error:", error);
            setAnalysisError(t('analysis_error'));
        } finally {
            setIsAnalyzing(false);
        }
    };

    
    const isCritical = (key: 'heartRate' | 'spo2' | 'systolic' | 'diastolic' | 'temperature', value: number): boolean => {
        const thresholds = settingsContext?.settings.alertThresholds;
        if (!thresholds || value === null || value === undefined) return false;
        switch (key) {
            case 'heartRate': return value < thresholds.heartRate.min || value > thresholds.heartRate.max;
            case 'spo2': return value < thresholds.spo2.min || value > thresholds.spo2.max;
            case 'systolic': return value < thresholds.bloodPressure.systolic.min || value > thresholds.bloodPressure.systolic.max;
            case 'diastolic': return value < thresholds.bloodPressure.diastolic.min || value > thresholds.bloodPressure.diastolic.max;
            // Temperature doesn't have configured thresholds, so it's never critical by this logic.
            case 'temperature': return false; 
            default: return false;
        }
    };

    const DetailedVitalStat: React.FC<{
        icon: React.ReactNode;
        label: string;
        value: number | string | undefined;
        unit: string;
        range: string;
        isCritical: boolean;
    }> = ({ icon, label, value, unit, range, isCritical }) => {
        const StatusIcon = isCritical ? AlertCircle : CheckCircle2;
        const statusColor = isCritical ? 'text-red-500' : 'text-green-500';

        return (
            <div className={`p-3 rounded-lg flex items-center gap-4 ${isCritical ? 'bg-red-500/10 dark:bg-red-900/20' : 'bg-[#EAEBED]/50 dark:bg-[#243B67]/50'}`}>
                <div className={`flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-full ${isCritical ? 'bg-red-500/10 text-red-500' : 'bg-[#6E5DCF]/10 text-[#6E5DCF] dark:text-[#C27DFC]'}`}>
                    {icon}
                </div>
                <div className="flex-grow">
                    <p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80">{label}</p>
                    <p className={`text-xl font-bold font-mono ${isCritical ? 'text-red-500' : ''}`}>
                        {value ?? 'N/A'} <span className="text-sm font-sans font-normal">{unit}</span>
                    </p>
                    <p className="text-xs text-[#243B67]/70 dark:text-[#EAEBED]/70">
                        {t('normal')}: {range}
                    </p>
                </div>
                <div className="flex-shrink-0">
                    <StatusIcon size={24} className={statusColor} />
                </div>
            </div>
        );
    };
    
    if (isLoading) {
        return <PatientOverviewSkeleton />;
    }

    if (!patient) {
        return (
            <PageWrapper>
                <div className="text-center">
                    <h2 className="text-2xl font-bold mb-4">{t('patient_not_found')}</h2>
                    <Link to="/patients" className="text-[#6E5DCF] dark:text-[#C27DFC] hover:underline">
                        &larr; {t('back_to_patients')}
                    </Link>
                </div>
            </PageWrapper>
        );
    }
    
    const thresholds = settingsContext?.settings.alertThresholds;

    return (
        <PageWrapper>
            <div className="mb-4">
                <Link to="/patients" className="flex items-center text-[#6E5DCF] dark:text-[#C27DFC] hover:underline">
                    <ArrowLeft size={18} className="me-2" /> {t('back_to_patients')}
                </Link>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Patient Details Column */}
                <div className="lg:col-span-1 space-y-6">
                    <Card>
                        <div className="flex flex-col items-center text-center">
                            <img
                                src={patient.profilePicture || `https://api.dicebear.com/7.x/initials/svg?seed=${patient.name}&backgroundColor=243B67&textColor=EAEBED`}
                                alt={patient.name}
                                className="w-24 h-24 rounded-full mb-4 object-cover border-4 border-white dark:border-slate-800"
                            />
                            <h2 className="text-2xl font-bold">{patient.name}</h2>
                            <p className="text-md text-[#243B67]/80 dark:text-[#EAEBED]/80">{t('age')}: {patient.age} &middot; {t(patient.gender.toLowerCase())}</p>
                            <span className={`mt-2 px-3 py-1 text-sm text-white rounded-full bg-slate-500`}>
                                {t((patient.alertStatus || 'None').toLowerCase().replace(/ /g, '_'))}
                            </span>
                        </div>
                        <div className="mt-6 text-sm">
                            <div className="space-y-4">
                                <div>
                                    <p className="text-xs font-semibold uppercase text-[#243B67]/70 dark:text-[#EAEBED]/70">Patient ID</p>
                                    <p className="font-mono">{patient.id}</p>
                                </div>
                                <div>
                                    <p className="text-xs font-semibold uppercase text-[#243B67]/70 dark:text-[#EAEBED]/70">{t('hospital_name')}</p>
                                    <p>{patient.hospitalName}</p>
                                </div>
                                <div>
                                    <p className="text-xs font-semibold uppercase text-[#243B67]/70 dark:text-[#EAEBED]/70">{t('phone_number')}</p>
                                    <p>{patient.phoneNumber}</p>
                                </div>
                                <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#6E5DCF]/20">
                                    <div>
                                        <p className="text-xs font-semibold uppercase text-[#243B67]/70 dark:text-[#EAEBED]/70">{t('blood_type')}</p>
                                        <p>{patient.bloodType}{patient.bloodRh}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs font-semibold uppercase text-[#243B67]/70 dark:text-[#EAEBED]/70">{t('organ_needed')}</p>
                                        <p>{t((patient.organNeeded || 'None').toLowerCase())}</p>
                                    </div>
                                </div>
                                <div className="pt-3 border-t border-[#6E5DCF]/20">
                                    <p className="text-xs font-semibold uppercase text-[#243B67]/70 dark:text-[#EAEBED]/70">{t('medical_history')}</p>
                                    <p className="mt-1 whitespace-pre-wrap">{patient.medicalHistory}</p>
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>
                
                {/* Vitals Column */}
                <div className="lg:col-span-2 space-y-6">
                    <Card>
                        <h3 className="text-lg font-semibold mb-2">{t('latest_vitals')}</h3>
                         {latestVital ? (
                            <>
                                <p className="text-xs text-[#243B67]/70 dark:text-[#EAEBED]/70 text-center mb-4">{t('last_reading_date')}: {format(new Date(latestVital.date), 'PPpp')}</p>
                                <div className="space-y-3">
                                    <DetailedVitalStat 
                                        icon={<Heart size={20}/>}
                                        label={t('heart_rate')}
                                        value={latestVital.heartRate}
                                        unit="bpm"
                                        range={`${thresholds?.heartRate.min}-${thresholds?.heartRate.max}`}
                                        isCritical={isCritical('heartRate', latestVital.heartRate)}
                                    />
                                     <DetailedVitalStat 
                                        icon={<HeartPulse size={20}/>}
                                        label={t('spo2')}
                                        value={latestVital.spo2}
                                        unit="%"
                                        range={`${thresholds?.spo2.min}-${thresholds?.spo2.max}`}
                                        isCritical={isCritical('spo2', latestVital.spo2)}
                                    />
                                    <DetailedVitalStat 
                                        icon={<Droplet size={20}/>}
                                        label={t('systolic')}
                                        value={latestVital.bloodPressure.systolic}
                                        unit="mmHg"
                                        range={`${thresholds?.bloodPressure.systolic.min}-${thresholds?.bloodPressure.systolic.max}`}
                                        isCritical={isCritical('systolic', latestVital.bloodPressure.systolic)}
                                    />
                                     <DetailedVitalStat 
                                        icon={<Droplet size={20}/>}
                                        label={t('diastolic')}
                                        value={latestVital.bloodPressure.diastolic}
                                        unit="mmHg"
                                        range={`${thresholds?.bloodPressure.diastolic.min}-${thresholds?.bloodPressure.diastolic.max}`}
                                        isCritical={isCritical('diastolic', latestVital.bloodPressure.diastolic)}
                                    />
                                     <DetailedVitalStat 
                                        icon={<Thermometer size={20}/>}
                                        label={t('temperature')}
                                        value={latestVital.temperature.toFixed(1)}
                                        unit="°C"
                                        range="36.1-37.2"
                                        isCritical={false} // No thresholds for temp
                                    />
                                </div>
                            </>
                         ) : (
                            <p className="text-center text-[#6E5DCF] dark:text-[#C27DFC] py-4">{t('no_vitals_data')}</p>
                        )}
                    </Card>

                    <Card>
                        <div className="flex items-center gap-2 mb-4">
                             <Sparkles className="text-[#6E5DCF] dark:text-[#C27DFC]" />
                             <h3 className="text-lg font-semibold">{t('ai_prediction_title')}</h3>
                        </div>

                        {isAnalyzing && (
                             <div className="flex flex-col items-center justify-center p-6 text-center">
                                <Loader2 className="animate-spin h-8 w-8 text-[#6E5DCF] dark:text-[#C27DFC] mb-4" />
                                <p className="text-md font-semibold">{t('analyzing_button')}</p>
                                <p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80">Please wait while AI analyzes the data...</p>
                            </div>
                        )}
                        
                        {!isAnalyzing && analysisResult && (
                            <div className="mt-4 space-y-4">
                                <div>
                                    <h4 className="font-semibold text-md text-center mb-2">{t('analysis_results_title')}</h4>
                                    <div className="p-4 bg-slate-100 dark:bg-slate-800 rounded-lg text-[#243B67] dark:text-[#EAEBED]">
                                        <MarkdownRenderer content={analysisResult} />
                                    </div>
                                </div>
                                <p className="text-xs text-center text-[#243B67]/70 dark:text-[#EAEBED]/70 p-2 bg-slate-200/50 dark:bg-slate-800/30 rounded-lg">
                                    {t('ai_disclaimer')}
                                </p>
                                <div className="text-center">
                                    <Button onClick={handleAiAnalysis} disabled={isAnalyzing || !latestVital}>
                                        {t('reanalyze_button')}
                                    </Button>
                                </div>
                            </div>
                        )}

                        {!isAnalyzing && !analysisResult && (
                            <div className="space-y-3 text-center">
                                {analysisError && (
                                     <div className="p-3 text-red-600 bg-red-100 dark:bg-red-900/30 rounded-lg text-center">
                                        {analysisError}
                                    </div>
                                )}
                                <p className="text-sm text-[#243B67]/90 dark:text-[#EAEBED]/90">{t('ai_prediction_description')}</p>
                                <p className="text-xs text-[#243B67]/70 dark:text-[#EAEBED]/70 p-2 bg-slate-200/50 dark:bg-slate-800/30 rounded-lg">{t('ai_disclaimer')}</p>
                                <Button onClick={handleAiAnalysis} disabled={isAnalyzing || !latestVital} className="mt-2">
                                    {isAnalyzing ? (
                                        <>
                                            <Loader2 className="animate-spin h-5 w-5 me-2" />
                                            {t('analyzing_button')}
                                        </>
                                    ) : t('analyze_button')}
                                </Button>
                                {!latestVital && <p className="text-xs text-amber-600 dark:text-amber-400 mt-2">Analysis requires at least one vital sign reading.</p>}
                            </div>
                        )}
                    </Card>

                    <Card>
                        <h3 className="text-lg font-semibold mb-4">{t('vitals_history')}</h3>
                        {vitals.length > 0 
                            ? <PatientHistoryChart data={vitals} patientName={patient.name} />
                            : <p className="text-center text-[#6E5DCF] dark:text-[#C27DFC] py-4">{t('no_vitals_data')}</p>
                        }
                    </Card>
                     <Card>
                        <details className="group">
                            <summary className="cursor-pointer text-lg font-semibold list-none group-open:mb-4">
                                {t('recent_readings')}
                            </summary>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-[#6E5DCF]/50 dark:border-[#6E5DCF]/50">
                                            <th className="p-2">{t('date')}</th>
                                            <th className="p-2 text-center">{t('heart_rate')}</th>
                                            <th className="p-2 text-center">{t('spo2')}</th>
                                            <th className="p-2 text-center">{t('blood_pressure')}</th>
                                            <th className="p-2 text-center">{t('temperature')}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {vitals.slice(0, 5).map(v => (
                                            <tr key={v.id} className="border-b border-[#EAEBED]/50 dark:border-[#6E5DCF]/20">
                                                <td className="p-2 whitespace-nowrap">{format(new Date(v.date), 'MMM d, h:mm a')}</td>
                                                <td className={`p-2 text-center font-mono ${isCritical('heartRate', v.heartRate) ? 'text-red-500 font-bold' : ''}`}>{v.heartRate}</td>
                                                <td className={`p-2 text-center font-mono ${isCritical('spo2', v.spo2) ? 'text-red-500 font-bold' : ''}`}>{v.spo2}</td>
                                                <td className="p-2 text-center font-mono">
                                                    <span className={isCritical('systolic', v.bloodPressure.systolic) ? 'text-red-500 font-bold' : ''}>{v.bloodPressure.systolic}</span>
                                                    /
                                                    <span className={isCritical('diastolic', v.bloodPressure.diastolic) ? 'text-red-500 font-bold' : ''}>{v.bloodPressure.diastolic}</span>
                                                </td>
                                                <td className="p-2 text-center font-mono">{v.temperature.toFixed(1)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </details>
                    </Card>
                </div>
            </div>
        </PageWrapper>
    );
};

export default PatientOverview;
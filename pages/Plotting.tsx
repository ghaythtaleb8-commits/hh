import React, { useState, useContext, useMemo, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { DataStateContext, SettingsContext, ToastContext } from '../contexts/AppContext';
import { Card, PageWrapper, Select, Skeleton, DropdownMenu, DropdownMenuItem, Tooltip, Button, DropdownMenuDivider, MarkdownRenderer } from '../components/ui';
import { GenericPlot } from '../components/Charts';
import { PLOT_DEFINITIONS, generatePlotData, EcgCondition } from '../constants';
import { exportGenericDataToCsv, exportChartAsImage, exportGenericDataToXlsx, exportChartAsPdf } from '../utils/reportUtils';
import { parseCsvLine } from '../utils/importUtils';
import { Download, Settings as SettingsIcon, User, UploadCloud, Trash2, Info, Loader2, Sparkles, ChevronRight, Database, Edit2, Image as ImageIcon } from 'lucide-react';
import { format } from 'date-fns';
import { GoogleGenAI, Type } from '@google/genai';

// Reusable AccordionItem component for the control panel
const AccordionItem: React.FC<{ title: string; children: React.ReactNode; icon: React.ReactNode, defaultOpen?: boolean }> = ({ title, children, icon, defaultOpen=false }) => {
    return (
        <details className="group border-t border-[#6E5DCF]/20 py-3 first:border-t-0" open={defaultOpen}>
            <summary className="flex cursor-pointer list-none items-center justify-between font-medium">
                <div className="flex items-center gap-3">
                    {React.cloneElement(icon as React.ReactElement, { size: 18, className: "text-[#6E5DCF] dark:text-[#C27DFC]" })}
                    <span className="text-md text-[#243B67] dark:text-[#EAEBED]">{title}</span>
                </div>
                <ChevronRight size={16} className="transition-transform duration-200 group-open:rotate-90 text-slate-500" />
            </summary>
            <div className="mt-4 text-sm text-[#243B67]/90 dark:text-[#EAEBED]/90 pl-1">
                {children}
            </div>
        </details>
    );
};


const Plotting = () => {
  const { t, i18n } = useTranslation();
  const dataState = useContext(DataStateContext);
  const settingsContext = useContext(SettingsContext);
  const toastContext = useContext(ToastContext);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  
  // This page is now dedicated to ECG plotting.
  const selectedPlotKey = 'ecg';

  const [importedData, setImportedData] = useState<any[] | null>(null);
  const [manualEcgData, setManualEcgData] = useState<any[] | null>(null);
  const [clonedEcgData, setClonedEcgData] = useState<any[] | null>(null);
  const [uploadedEcgImage, setUploadedEcgImage] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);


  // State for AI Analysis feature
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  
  // State for AI Image Analysis feature
  const [isImageAnalyzing, setIsImageAnalyzing] = useState(false);
  const [imageAnalysisResult, setImageAnalysisResult] = useState<string | null>(null);
  const [imageAnalysisError, setImageAnalysisError] = useState<string | null>(null);


  const plotRef = useRef<HTMLDivElement>(null);
  const importFileRef = useRef<HTMLInputElement>(null);
  const importImageFileRef = useRef<HTMLInputElement>(null);

  // Set initial patient ID when data becomes available
  useEffect(() => {
    if (dataState?.patients.length && !selectedPatientId) {
        setSelectedPatientId(dataState.patients[0].id);
    }
  }, [dataState?.patients, selectedPatientId]);

  // Reset AI analysis and manual data when patient changes
  useEffect(() => {
    setAnalysisResult(null);
    setAnalysisError(null);
    setManualEcgData(null);
    setImportedData(null);
    setClonedEcgData(null);
    setUploadedEcgImage(null);
    setImageAnalysisError(null);
    setImageAnalysisResult(null);
    setCurrentTime(0);
  }, [selectedPatientId]);

  const selectedPatient = useMemo(() => {
    if (!dataState || !selectedPatientId) return null;
    return dataState.patients.find(p => p.id === selectedPatientId);
  }, [dataState, selectedPatientId]);
  
  if (!dataState || !settingsContext || !toastContext) {
    return (
      <PageWrapper>
        <Card><Skeleton className="h-96 w-full" /></Card>
      </PageWrapper>
    );
  }
  const { showToast } = toastContext;

  // Memoize finding the plot configuration and description from constants
  const { plotConfig, plotDescription, stage, plotName } = useMemo(() => {
    const stageData = PLOT_DEFINITIONS['biomedical'];
    const plot = stageData.plots.ecg;
    return {
      plotConfig: {
        xKey: plot.xKey,
        yKeys: plot.yKeys,
        xAxisLabel: plot.xAxisLabel,
        yAxisLabel: plot.yAxisLabel,
      },
      plotDescription: t(plot.description),
      stage: t(stageData.stage),
      plotName: t(plot.name),
    };
  }, [t]);

  // Memoize chart data generation
  const patientGeneratedData = useMemo(() => {
    if (!selectedPatientId) return [];
    return generatePlotData(selectedPlotKey, selectedPatientId);
  }, [selectedPatientId, selectedPlotKey]);
  
  // Display imported data if available, otherwise fall back to patient's generated data
  const displayData = importedData || patientGeneratedData;

  const ecgConditionDescription = useMemo(() => {
    if (!selectedPatientId) return '';

    // Replicate the condition determination logic from constants.ts to find out the condition
    const patientNumber = parseInt(selectedPatientId.replace('p', ''), 10);
    let condition: EcgCondition;
    
    if (selectedPatientId === 'p1') {
        condition = EcgCondition.STDepression;
    } else if (selectedPatientId === 'p23') {
        condition = EcgCondition.AtrialFibrillation;
    } else {
        condition = isNaN(patientNumber) ? EcgCondition.NormalSinus : (patientNumber - 1) % 6;
    }
    
    switch (condition) {
        case EcgCondition.Tachycardia:
            return t('ecg_condition_tachycardia');
        case EcgCondition.Bradycardia:
            return t('ecg_condition_bradycardia');
        case EcgCondition.AtrialFibrillation:
            return t('ecg_condition_afib');
        case EcgCondition.MyocardialInfarction:
            return t('ecg_condition_mi');
        case EcgCondition.STDepression:
            return t('ecg_condition_st_depression');
        case EcgCondition.NormalSinus:
        default:
            return t('ecg_condition_normal');
    }

  }, [selectedPatientId, t]);
  
  // Simulate loading when selections change
  useEffect(() => {
      setIsLoading(true);
      const timer = setTimeout(() => setIsLoading(false), 500);
      return () => clearTimeout(timer);
  }, [selectedPatientId]);

  // Helper functions for generating ECG wave segments
    const createWave = (
        startTime: number, 
        duration: number, 
        pointsPerSecond: number, 
        waveFn: (t: number) => number
    ): { time: number; voltage: number }[] => {
        const points = [];
        const step = 1 / pointsPerSecond;
        for (let t = 0; t < duration; t += step) {
            points.push({ time: parseFloat((startTime + t).toFixed(3)), voltage: parseFloat(waveFn(t).toFixed(3)) });
        }
        return points;
    };

    const pWaveGenerator = (startTime: number) => {
        const duration = 0.2;
        const points = createWave(startTime, duration, 250, 
            (t) => 0.12 * Math.exp(-Math.pow((t - 0.1) / 0.03, 2))
        );
        return { points, duration };
    };

    const qrsComplexGenerator = (startTime: number) => {
        const duration = 0.15;
        const points = createWave(startTime, duration, 250, (t) =>
            1.0 * Math.exp(-Math.pow((t - 0.075) / 0.02, 2)) -
            0.15 * Math.exp(-Math.pow((t - 0.06) / 0.015, 2)) -
            0.25 * Math.exp(-Math.pow((t - 0.09) / 0.018, 2))
        );
        return { points, duration };
    };

    const tWaveGenerator = (startTime: number) => {
        const duration = 0.3;
        const points = createWave(startTime, duration, 250,
            (t) => 0.28 * Math.exp(-Math.pow((t - 0.15) / 0.06, 2))
        );
        return { points, duration };
    };

    const baselineGenerator = (startTime: number) => {
        const duration = 0.2;
        const points = createWave(startTime, duration, 250, 
            () => (Math.random() - 0.5) * 0.025
        );
        return { points, duration };
    };

  const addWaveSegment = (waveGenerator: (startTime: number) => { points: { time: number; voltage: number }[], duration: number }) => {
      const { points, duration } = waveGenerator(currentTime);
      const transformedPoints = points.map(p => ({ time: p.time, manualValue: p.voltage }));
      setManualEcgData(prev => [...(prev || []), ...transformedPoints]);
      setCurrentTime(prev => prev + duration);
  };

  const handleAiAnalysis = async () => {
    if (!selectedPatientId) return;
    
    const patient = dataState.patients.find(p => p.id === selectedPatientId);
    if (!patient) return;

    setIsAnalyzing(true);
    setAnalysisResult(null);
    setAnalysisError(null);
    
    const currentLanguage = i18n.language === 'ar' ? 'Arabic' : 'English';
    
    const prompt = `
        As a medical analysis AI, provide a potential health risk analysis based on the following patient and ECG data.
        IMPORTANT: This is not a diagnosis. Your analysis is for informational purposes to assist a medical professional.

        Patient Data:
        - Age: ${patient.age}
        - Gender: ${patient.gender}
        - Medical History: ${patient.medicalHistory}
        - ECG Analysis: ${ecgConditionDescription}

        Instructions:
        1. Start with a summary of the key indicators from the data provided.
        2. List potential cardiac conditions or risks to monitor based on the combination of history and the ECG analysis.
        3. Conclude with recommendations for what a medical professional might consider looking into next (e.g., further tests, specific monitoring).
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
  
  const handleImageAnalysis = async () => {
    if (!uploadedEcgImage) return;

    setIsImageAnalyzing(true);
    setImageAnalysisResult(null);
    setImageAnalysisError(null);
    setClonedEcgData(null);
    
    const currentLanguage = i18n.language === 'ar' ? 'Arabic' : 'English';
    const [header, base64Data] = uploadedEcgImage.split(',');
    const mimeType = header.match(/:(.*?);/)?.[1];
    
    if (!base64Data || !mimeType) {
        setImageAnalysisError("Invalid image format.");
        setIsImageAnalyzing(false);
        return;
    }

    const imagePart = {
        inlineData: { mimeType, data: base64Data },
    };
    
    const textPart = {
        text: `You are an expert ECG analysis assistant. Analyze the provided ECG image.
1. Provide a brief, professional interpretation of the ECG in ${currentLanguage}, noting rhythm, rate, and any potential abnormalities.
2. Extract the waveform data points from the most prominent lead in the image. The time axis should start at 0. Estimate the voltage in millivolts (mV).
3. Return the result as a single JSON object matching the provided schema. The 'waveform' array should contain at least 50 data points for a smooth plot.`
    };
    
    const schema = {
        type: Type.OBJECT,
        properties: {
            analysis: {
                type: Type.STRING,
                description: `A professional analysis of the ECG image in ${currentLanguage}.`
            },
            waveform: {
                type: Type.ARRAY,
                description: 'An array of time and voltage data points extracted from the ECG waveform.',
                items: {
                    type: Type.OBJECT,
                    properties: {
                        time: { type: Type.NUMBER, description: 'Time in seconds, starting from 0.' },
                        voltage: { type: Type.NUMBER, description: 'Voltage in millivolts (mV).' }
                    },
                    required: ['time', 'voltage']
                }
            }
        }
    };

    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: [imagePart, textPart] },
            config: {
                responseMimeType: 'application/json',
                responseSchema: schema
            }
        });
        
        const jsonString = response.text;
        const result = JSON.parse(jsonString);
        
        setImageAnalysisResult(result.analysis);

        if (result.waveform && result.waveform.length > 0) {
            const clonedData = result.waveform.map((point: {time: number, voltage: number}) => ({
                time: point.time,
                clonedValue: point.voltage
            }));
            setClonedEcgData(clonedData);
        }

    } catch (error) {
        console.error("Gemini Image Analysis Error:", error);
        setImageAnalysisError(t('image_analysis_error'));
    } finally {
        setIsImageAnalyzing(false);
    }
  };


  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !plotConfig) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const text = e.target?.result as string;
            const lines = text.split(/\r?\n/).filter(line => line.trim());
            if (lines.length < 2) throw new Error("CSV needs at least a header and one data row.");
            
            const importedDataForPlot = lines.slice(1).map(line => {
                const values = parseCsvLine(line);
                const timeVal = parseFloat(values[0]);
                const voltageVal = parseFloat(values[1]);
                if (isNaN(timeVal) || isNaN(voltageVal)) return null;
                // Ensure keys match what GenericPlot expects for ECG ('time', 'voltage')
                return { time: timeVal, voltage: voltageVal };
            }).filter(item => item !== null);

            setImportedData(importedDataForPlot as any[]);
            showToast(t('import_success'), 'success');
        } catch (error: any) {
            showToast(`${t('import_error')}: ${error.message}`, 'error');
            console.error("Import failed:", error);
        } finally {
            if (importFileRef.current) {
                importFileRef.current.value = "";
            }
        }
    };
    reader.readAsText(file);
  };
  
  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
        const reader = new FileReader();
        reader.onloadend = () => {
            setUploadedEcgImage(reader.result as string);
            // Clear previous results when a new image is uploaded
            setImageAnalysisResult(null);
            setImageAnalysisError(null);
            setClonedEcgData(null);
        };
        reader.readAsDataURL(file);
    }
  };

  const clearImage = () => {
    setUploadedEcgImage(null);
    setImageAnalysisResult(null);
    setImageAnalysisError(null);
    setClonedEcgData(null);
    if(importImageFileRef.current) {
        importImageFileRef.current.value = "";
    }
  }
  
  // Prepares a unified dataset for export by merging patient, reference, and manual data.
    const prepareDataForExport = () => {
        const mergedData = new Map<number, { main_signal?: number; manual?: number; cloned?: number }>();

        // Process main display data (either patient or imported)
        displayData.forEach(point => {
            mergedData.set(point.time, { main_signal: point.voltage });
        });

        // Process manual data if it exists
        manualEcgData?.forEach(point => {
            const time = point.time;
            const existing = mergedData.get(time) || {};
            mergedData.set(time, { ...existing, manual: point.manualValue });
        });
        
        // Process cloned data if it exists
        clonedEcgData?.forEach(point => {
            const time = point.time;
            const existing = mergedData.get(time) || {};
            mergedData.set(time, { ...existing, cloned: point.clonedValue });
        });
        
        // The key for the main signal's voltage column
        const mainSignalKey = importedData ? 'imported_voltage_mV' : 'patient_voltage_mV';

        // Convert map to a sorted array and format for export
        const exportableData = Array.from(mergedData.entries())
            .map(([time, values]) => ({
                'time_s': time,
                [mainSignalKey]: values.main_signal,
                'manual_voltage_mV': values.manual,
                'cloned_voltage_mV': values.cloned
            }))
            .sort((a, b) => a.time_s - b.time_s);

        return exportableData;
    };


  const handleExportDataCsv = () => {
    if (isExporting) return;
    setIsExporting(true);
    showToast(t('exporting'), 'info');
    try {
        const dataToExport = prepareDataForExport();
        const patientName = selectedPatient?.name || 'UnknownPatient';
        const fileName = `${patientName.replace(/\s/g, '_')}_${selectedPlotKey}_data_${format(new Date(), 'yyyyMMdd')}`;
        exportGenericDataToCsv(dataToExport, fileName);
    } catch (error) {
        console.error("Data CSV export failed:", error);
        showToast('Export failed. See console for details.', 'error');
    } finally {
        setIsExporting(false);
    }
  };

  const handleExportDataXlsx = () => {
      if (isExporting) return;
      setIsExporting(true);
      showToast(t('exporting'), 'info');
      try {
          const dataToExport = prepareDataForExport();
          const patientName = selectedPatient?.name || 'UnknownPatient';
          const fileName = `${patientName.replace(/\s/g, '_')}_${selectedPlotKey}_data_${format(new Date(), 'yyyyMMdd')}`;
          exportGenericDataToXlsx(dataToExport, fileName);
      } catch (error) {
          console.error("Data XLSX export failed:", error);
          showToast('Export failed. See console for details.', 'error');
      } finally {
          setIsExporting(false);
      }
  };

  const handleExportImagePng = async () => {
      if (isExporting) return;
      setIsExporting(true);
      showToast(t('exporting'), 'info');
      try {
          const theme = settingsContext.settings.theme;
          const backgroundColor = theme === 'dark' ? '#243B67' : '#FCFDFE';
          const patientName = dataState.patients.find(p => p.id === selectedPatientId)?.name || 'UnknownPatient';
          const fileName = `${patientName.replace(/\s/g, '_')}_${selectedPlotKey}_chart_${format(new Date(), 'yyyyMMdd')}`;
          await exportChartAsImage(plotRef.current, fileName, backgroundColor, 'png');
      } catch (error) {
          console.error("Chart PNG export failed:", error);
          showToast('Export failed. See console for details.', 'error');
      } finally {
          setIsExporting(false);
      }
  };

  const handleExportImageJpeg = async () => {
      if (isExporting) return;
      setIsExporting(true);
      showToast(t('exporting'), 'info');
      try {
          const theme = settingsContext.settings.theme;
          const backgroundColor = theme === 'dark' ? '#243B67' : '#FCFDFE';
          const patientName = dataState.patients.find(p => p.id === selectedPatientId)?.name || 'UnknownPatient';
          const fileName = `${patientName.replace(/\s/g, '_')}_${selectedPlotKey}_chart_${format(new Date(), 'yyyyMMdd')}`;
          await exportChartAsImage(plotRef.current, fileName, backgroundColor, 'jpeg');
      } catch (error) {
          console.error("Chart JPEG export failed:", error);
          showToast('Export failed. See console for details.', 'error');
      } finally {
          setIsExporting(false);
      }
  };

  const handleExportImagePdf = async () => {
      if (isExporting) return;
      setIsExporting(true);
      showToast(t('exporting'), 'info');
      try {
          const patientName = dataState.patients.find(p => p.id === selectedPatientId)?.name || 'Unknown Patient';
          const fileName = `${patientName.replace(/\s/g, '_')}_${selectedPlotKey}_chart_${format(new Date(), 'yyyyMMdd')}`;
          await exportChartAsPdf(plotRef.current, fileName, plotName, patientName, settingsContext.settings);
      } catch (error) {
          console.error("Chart PDF export failed:", error);
          showToast('Export failed. See console for details.', 'error');
      } finally {
          setIsExporting(false);
      }
  };

  return (
    <PageWrapper>
      <input type="file" ref={importFileRef} onChange={handleFileImport} accept=".csv" className="hidden" />
      <input type="file" ref={importImageFileRef} onChange={handleImageUpload} accept="image/png, image/jpeg, image/webp" className="hidden" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Controls and Info */}
        <div className="lg:col-span-1">
          <Card>
            <div className="flex items-center gap-3 mb-4">
                <SettingsIcon size={24} className="text-[#6E5DCF] dark:text-[#C27DFC]" />
                <h3 className="text-xl font-bold">{t('plot_configuration')}</h3>
            </div>
            
            {/* Patient Selector */}
            <div className="space-y-2 border-t border-b border-[#6E5DCF]/20 py-4">
                <label htmlFor="patient-selector" className="flex items-center gap-2 text-sm font-medium text-[#243B67]/90 dark:text-[#EAEBED]/90">
                    <User size={16} /> {t('select_patient')}
                </label>
                <Select id="patient-selector" value={selectedPatientId} onChange={(e) => setSelectedPatientId(e.target.value)}>
                  {dataState.patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
            </div>

            {/* Accordions */}
            <AccordionItem title={t('plot_information')} icon={<Info />} defaultOpen={true}>
                 <div className="space-y-3">
                    <div>
                        <h5 className="font-semibold">{t('plot_stage')}</h5>
                        <p className="text-[#6E5DCF] dark:text-[#C27DFC] font-medium">{stage}</p>
                    </div>
                    <div>
                        <h5 className="font-semibold">{t('plot_purpose')}</h5>
                        <p>{plotDescription}</p>
                    </div>
                    <div>
                        <h5 className="font-semibold">{t('condition_analysis')}</h5>
                        <p>{ecgConditionDescription}</p>
                    </div>
                 </div>
            </AccordionItem>
            
             <AccordionItem title={t('ecg_image_analysis')} icon={<ImageIcon />}>
                <div className="space-y-4">
                    {!uploadedEcgImage && (
                        <Tooltip text={t('tooltip_upload_ecg')}>
                            <button onClick={() => importImageFileRef.current?.click()} className="w-full border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg p-6 flex flex-col items-center justify-center text-center hover:border-[#6E5DCF] hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                <UploadCloud size={24} className="text-slate-500 mb-2" />
                                <span className="text-sm font-semibold">{t('upload_ecg_image')}</span>
                                <span className="text-xs text-slate-500">{t('upload_prompt')}</span>
                            </button>
                        </Tooltip>
                    )}
                    
                    {uploadedEcgImage && (
                        <div className="space-y-3">
                            <img src={uploadedEcgImage} alt="ECG Preview" className="rounded-lg w-full object-contain max-h-48 bg-slate-100 dark:bg-slate-800" />
                             <div className="flex gap-2">
                                <Tooltip text={t('tooltip_analyze_image')}>
                                    <Button onClick={handleImageAnalysis} disabled={isImageAnalyzing} className="flex-grow">
                                        {isImageAnalyzing ? <Loader2 size={16} className="me-2 animate-spin" /> : <Sparkles size={16} className="me-2" />}
                                        {isImageAnalyzing ? t('analyzing_image') : t('analyze_image')}
                                    </Button>
                                </Tooltip>
                                <Tooltip text={t('tooltip_clear_image')}>
                                    <Button variant="secondary" onClick={clearImage} className="text-red-500 hover:bg-red-100 dark:hover:bg-red-900/50">
                                        <Trash2 size={16} />
                                    </Button>
                                </Tooltip>
                            </div>
                        </div>
                    )}
                    
                    {isImageAnalyzing && (
                        <div className="flex flex-col items-center justify-center p-4 text-center">
                            <Loader2 className="animate-spin h-8 w-8 text-[#6E5DCF] dark:text-[#C27DFC] mb-3" />
                            <p className="font-semibold">{t('analyzing_image')}</p>
                        </div>
                    )}

                    {imageAnalysisError && !isImageAnalyzing && (
                         <div className="p-2 text-red-600 bg-red-100 dark:bg-red-900/30 rounded-lg text-sm">
                            {imageAnalysisError}
                        </div>
                    )}

                    {imageAnalysisResult && !isImageAnalyzing && (
                         <div>
                            <h4 className="font-semibold text-center mb-2">{t('image_analysis_results')}</h4>
                            <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-lg text-sm">
                                <p>{imageAnalysisResult}</p>
                            </div>
                        </div>
                    )}
                </div>
            </AccordionItem>
            
            <AccordionItem title={t('data_tools')} icon={<Database />}>
                <div className="grid grid-cols-2 gap-2">
                    <Tooltip text={t('tooltip_import_ecg_signal')}>
                        <Button variant="secondary" onClick={() => importFileRef.current?.click()}>
                            <UploadCloud size={16} className="me-2"/>{t('import_csv_signal')}
                        </Button>
                    </Tooltip>
                    {importedData && (
                        <Tooltip text={t('tooltip_clear_imported_signal')}>
                            <Button variant="secondary" className="text-red-500 hover:bg-red-100 dark:hover:bg-red-900/50" onClick={() => { setImportedData(null); showToast(t('imported_signal_cleared'), 'info'); }}>
                                <Trash2 size={16} className="me-2"/>{t('clear')}
                            </Button>
                        </Tooltip>
                    )}
                </div>
            </AccordionItem>

            <AccordionItem title={t('manual_ecg_editor')} icon={<Edit2 />}>
                <div className="flex justify-between items-center mb-4">
                    <p className="text-xs">{t('manual_signal')}: {currentTime.toFixed(2)}s</p>
                     {manualEcgData && (
                        <Tooltip text={t('tooltip_clear_manual_signal')}>
                            <Button variant="secondary" size="sm" className="text-red-500 hover:bg-red-100 dark:hover:bg-red-900/50" onClick={() => { setManualEcgData(null); setCurrentTime(0); }}>
                                {t('clear')}
                            </Button>
                        </Tooltip>
                    )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" size="sm" onClick={() => addWaveSegment(pWaveGenerator)}>{t('add_p_wave')}</Button>
                    <Button variant="secondary" size="sm" onClick={() => addWaveSegment(qrsComplexGenerator)}>{t('add_qrs_complex')}</Button>
                    <Button variant="secondary" size="sm" onClick={() => addWaveSegment(tWaveGenerator)}>{t('add_t_wave')}</Button>
                    <Button variant="secondary" size="sm" onClick={() => addWaveSegment(baselineGenerator)}>{t('add_baseline')}</Button>
                </div>
            </AccordionItem>

            <AccordionItem title={t('ai_prediction_title')} icon={<Sparkles />}>
                 {isAnalyzing && (
                    <div className="flex flex-col items-center justify-center p-4 text-center">
                        <Loader2 className="animate-spin h-8 w-8 text-[#6E5DCF] dark:text-[#C27DFC] mb-3" />
                        <p className="font-semibold">{t('analyzing_button')}</p>
                        <p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80">Please wait...</p>
                    </div>
                )}
                {!isAnalyzing && analysisResult && (
                    <div className="space-y-3">
                        <div>
                            <h4 className="font-semibold text-center mb-2">{t('analysis_results_title')}</h4>
                            <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-lg text-sm">
                                <MarkdownRenderer content={analysisResult} />
                            </div>
                        </div>
                        <p className="text-xs text-center text-[#243B67]/70 dark:text-[#EAEBED]/70 p-2 bg-slate-200/50 dark:bg-slate-800/30 rounded-lg">
                            {t('ai_disclaimer')}
                        </p>
                        <div className="text-center">
                            <Button onClick={handleAiAnalysis} disabled={isAnalyzing}>
                                {t('reanalyze_button')}
                            </Button>
                        </div>
                    </div>
                )}
                {!isAnalyzing && !analysisResult && (
                    <div className="space-y-3 text-center">
                        {analysisError && (
                            <div className="p-2 text-red-600 bg-red-100 dark:bg-red-900/30 rounded-lg text-sm">
                                {analysisError}
                            </div>
                        )}
                        <p className="text-sm">{t('ai_prediction_description')}</p>
                        <p className="text-xs text-center text-[#243B67]/70 dark:text-[#EAEBED]/70 p-2 bg-slate-200/50 dark:bg-slate-800/30 rounded-lg">
                            {t('ai_disclaimer')}
                        </p>
                        <Tooltip text={t('tooltip_analyze_ecg')}>
                            <Button onClick={handleAiAnalysis} disabled={isAnalyzing || !selectedPatientId}>
                                {t('analyze_button')}
                            </Button>
                        </Tooltip>
                    </div>
                )}
            </AccordionItem>
          </Card>
        </div>

        {/* Chart Display */}
        <div className="lg:col-span-2">
          <Card>
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-[#243B67] dark:text-[#EAEBED]">
                    {plotName}
                </h3>
                 {plotConfig && !isLoading && (
                    <DropdownMenu
                        trigger={
                            <Tooltip text={isExporting ? t('exporting') : t('export_options')}>
                                <Button disabled={isExporting}>
                                    {isExporting ? (
                                        <Loader2 size={16} className="me-2 animate-spin" />
                                    ) : (
                                        <Download size={16} className="me-2" />
                                    )}
                                    {isExporting ? t('exporting') : t('export')}
                                </Button>
                            </Tooltip>
                        }
                    >
                        <DropdownMenuItem onClick={handleExportDataCsv}>
                            {t('export_data_csv')}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={handleExportDataXlsx}>
                            {t('export_data_excel')}
                        </DropdownMenuItem>
                        <DropdownMenuDivider />
                        <DropdownMenuItem onClick={handleExportImagePng}>
                            {t('export_chart_png')}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={handleExportImageJpeg}>
                            {t('export_chart_jpeg')}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={handleExportImagePdf}>
                            {t('export_chart_pdf')}
                        </DropdownMenuItem>
                    </DropdownMenu>
                )}
            </div>
             <AnimatePresence mode="wait">
                <motion.div
                    key={selectedPatientId} // Key change triggers animation
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                >
                {plotConfig ? (
                  <GenericPlot 
                    ref={plotRef} 
                    data={displayData} 
                    manualData={manualEcgData}
                    clonedData={clonedEcgData}
                    config={plotConfig} 
                    isLoading={isLoading} 
                    patientName={selectedPatient?.name} 
                    plotKey={selectedPlotKey}
                  />
                ) : (
                    <div className="flex items-center justify-center h-[450px]">
                        <p className="text-red-500">Error: Plot configuration not found.</p>
                    </div>
                )}
              </motion.div>
            </AnimatePresence>
          </Card>
        </div>
      </div>
    </PageWrapper>
  );
};

export default Plotting;
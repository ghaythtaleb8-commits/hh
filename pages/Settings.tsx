import React, { useContext, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { SettingsContext, ToastContext } from '../contexts/AppContext';
import { Card, Button, Input, Select, PageWrapper, Tooltip } from '../components/ui';
import { Info } from 'lucide-react';
// FIX: Use the renamed AppSettings type to avoid a name collision with the component.
import type { AppSettings } from '../types';

const Settings = () => {
    const { t } = useTranslation();
    const settingsContext = useContext(SettingsContext);
    const toastContext = useContext(ToastContext);
    // FIX: Use AppSettings for the component's state.
    const [formState, setFormState] = useState<AppSettings>(settingsContext?.settings || {} as AppSettings);
    const [errors, setErrors] = useState<any>({});

    // Sync local state with context changes (e.g., theme toggled from header)
    // مزامنة الحالة المحلية مع تغييرات السياق (مثل تبديل السمة من الرأس)
    useEffect(() => {
        if (settingsContext?.settings) {
            setFormState(settingsContext.settings);
        }
    }, [settingsContext?.settings]);

    if (!settingsContext || !toastContext) return null;

    const { settings, updateSettings } = settingsContext;
    const { showToast } = toastContext;
    
    // Pure validation function that returns an errors object without side effects
    const validate = (stateToValidate: AppSettings): any => {
        const newErrors: any = {};
        if (!stateToValidate.alertThresholds) return newErrors;

        const thresholds = stateToValidate.alertThresholds;
        const checks = {
            heartRate: { min: 30, max: 220, message: t('validation_hr_range') },
            spo2: { min: 70, max: 100, message: t('validation_spo2_range') },
        };
        const bpChecks = {
            systolic: { min: 50, max: 250, message: t('validation_systolic_range') },
            diastolic: { min: 30, max: 150, message: t('validation_diastolic_range') },
        };

        for (const key of ['heartRate', 'spo2'] as const) {
            const setting = thresholds[key];
            if (setting.min >= setting.max) {
                newErrors[key] = t('validation_min_less_than_max');
            } else if (setting.min < checks[key].min || setting.max > checks[key].max) {
                newErrors[key] = checks[key].message;
            }
        }

        for (const key of ['systolic', 'diastolic'] as const) {
            const setting = thresholds.bloodPressure[key];
            if (setting.min >= setting.max) {
                newErrors[`bloodPressure.${key}`] = t('validation_min_less_than_max');
            } else if (setting.min < bpChecks[key].min || setting.max > bpChecks[key].max) {
                newErrors[`bloodPressure.${key}`] = bpChecks[key].message;
            }
        }
        
        return newErrors;
    };
    
    // Effect to run validation whenever form state changes
    useEffect(() => {
        setErrors(validate(formState));
    }, [formState, t]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormState(prev => ({ ...prev, [name]: value }));
    };
    
    const handleFontChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        const [key, subkey] = name.split('.'); // e.g., "font.size"
        
        setFormState(prev => ({
            ...prev,
            font: {
                ...prev.font,
                [subkey]: Number(value)
            }
        }));
    };

    const handleThresholdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        const [category, key, type] = name.split('.');
        const numericValue = Number(value);

        setFormState(prev => ({
            ...prev,
            alertThresholds: {
                ...prev.alertThresholds,
                // FIX: Correctly type the key for alertThresholds.
                [key]: {
                    ...prev.alertThresholds[key as keyof Omit<AppSettings['alertThresholds'], 'bloodPressure'>],
                    [type]: numericValue
                }
            }
        }));
    };
    
    const handleBloodPressureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        const [category, bpType, type] = name.split('.');
        const numericValue = Number(value);

        setFormState(prev => ({
            ...prev,
            alertThresholds: {
                ...prev.alertThresholds,
                bloodPressure: {
                    ...prev.alertThresholds.bloodPressure,
                    // FIX: Correctly type the key for bloodPressure thresholds.
                    [bpType]: {
                       ...prev.alertThresholds.bloodPressure[bpType as keyof AppSettings['alertThresholds']['bloodPressure']],
                       [type]: numericValue
                    }
                }
            }
        }));
    };

    const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setFormState(prev => ({ ...prev, hospitalLogo: reader.result as string}));
            }
            reader.readAsDataURL(file);
        }
    };
    
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        // Re-validate on submit to ensure we have the latest error status
        const currentErrors = validate(formState);
        setErrors(currentErrors);

        if (Object.keys(currentErrors).length === 0) {
            updateSettings(formState);
            showToast(t('settings_updated'), 'success');
        }
    };
    
    const fontWeightOptions = [
        { value: 300, label: t('font_light') },
        { value: 400, label: t('font_normal') },
        { value: 500, label: t('font_medium') },
        { value: 600, label: t('font_semibold') },
        { value: 700, label: t('font_bold') },
    ];

    const systolicError = errors['bloodPressure.systolic'];
    const diastolicError = errors['bloodPressure.diastolic'];

    return (
        <PageWrapper>
            <form onSubmit={handleSubmit}>
                <div className="space-y-6">
                    <Card>
                        <h3 className="text-lg font-semibold mb-4">{t('language')}</h3>
                        <Select name="language" value={formState.language} onChange={handleChange}>
                            <option value="en">English</option>
                            <option value="ar">العربية</option>
                        </Select>
                    </Card>

                    <Card>
                        <h3 className="text-lg font-semibold mb-4">{t('appearance')}</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="text-sm text-[#243B67]/90 dark:text-[#EAEBED]/90">{t('theme')}</label>
                                <Select name="theme" value={formState.theme} onChange={handleChange}>
                                    <option value="light">{t('light')}</option>
                                    <option value="dark">{t('dark')}</option>
                                </Select>
                            </div>
                        </div>
                    </Card>

                    <Card>
                        <h3 className="text-lg font-semibold mb-4">{t('font_settings')}</h3>
                        <div className="space-y-4">
                            <div>
                                <label htmlFor="font-size" className="flex justify-between text-sm text-[#243B67]/90 dark:text-[#EAEBED]/90 mb-1">
                                    <span>{t('font_size')}</span>
                                    <span className="font-mono font-semibold">{formState.font?.size || 16}px</span>
                                </label>
                                <input
                                    id="font-size"
                                    type="range"
                                    name="font.size"
                                    min="12"
                                    max="20"
                                    step="1"
                                    value={formState.font?.size || 16}
                                    onChange={handleFontChange}
                                    className="w-full h-2 bg-[#243B67]/50 dark:bg-[#C27DFC]/30 rounded-lg appearance-none cursor-pointer"
                                />
                            </div>
                            <div>
                                <label htmlFor="font-weight" className="text-sm text-[#243B67]/90 dark:text-[#EAEBED]/90 mb-1">{t('font_weight')}</label>
                                <Select id="font-weight" name="font.weight" value={formState.font?.weight || 400} onChange={handleFontChange}>
                                    {fontWeightOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </Select>
                            </div>
                        </div>
                    </Card>

                    <Card>
                        <h3 className="text-lg font-semibold mb-4">{t('alert_thresholds')}</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <div>
                                <label className="text-sm text-[#243B67]/90 dark:text-[#EAEBED]/90 mb-1">
                                    {t('heart_rate')} (bpm)
                                </label>
                                <div className="flex items-center gap-2 mt-1">
                                    <Input name="alertThresholds.heartRate.min" type="number" value={formState.alertThresholds?.heartRate.min} onChange={handleThresholdChange} placeholder={t('min')} />
                                    <Input name="alertThresholds.heartRate.max" type="number" value={formState.alertThresholds?.heartRate.max} onChange={handleThresholdChange} placeholder={t('max')} />
                                    <Tooltip text={t('tooltip_hr')}>
                                        <Info size={14} className="text-slate-500 dark:text-slate-400 cursor-help flex-shrink-0" />
                                    </Tooltip>
                                </div>
                                {errors.heartRate && <p className="text-red-500 text-xs mt-1">{errors.heartRate}</p>}
                            </div>
                             <div>
                                <label className="text-sm text-[#243B67]/90 dark:text-[#EAEBED]/90 mb-1">
                                    {t('spo2')} (%)
                                </label>
                                <div className="flex items-center gap-2 mt-1">
                                    <Input name="alertThresholds.spo2.min" type="number" value={formState.alertThresholds?.spo2.min} onChange={handleThresholdChange} placeholder={t('min')} />
                                    <Input name="alertThresholds.spo2.max" type="number" value={formState.alertThresholds?.spo2.max} onChange={handleThresholdChange} placeholder={t('max')} />
                                    <Tooltip text={t('tooltip_spo2')}>
                                        <Info size={14} className="text-slate-500 dark:text-slate-400 cursor-help flex-shrink-0" />
                                    </Tooltip>
                                </div>
                                {errors.spo2 && <p className="text-red-500 text-xs mt-1">{errors.spo2}</p>}
                            </div>
                           <div>
                                <label className="text-sm text-[#243B67]/90 dark:text-[#EAEBED]/90 mb-1">
                                    {t('blood_pressure')} ({t('systolic')})
                                </label>
                                <div className="flex items-center gap-2 mt-1">
                                    <Input name="alertThresholds.bloodPressure.systolic.min" type="number" value={formState.alertThresholds?.bloodPressure.systolic.min} onChange={handleBloodPressureChange} placeholder={t('min')} />
                                    <Input name="alertThresholds.bloodPressure.systolic.max" type="number" value={formState.alertThresholds?.bloodPressure.systolic.max} onChange={handleBloodPressureChange} placeholder={t('max')} />
                                    <Tooltip text={t('tooltip_systolic')}>
                                        <Info size={14} className="text-slate-500 dark:text-slate-400 cursor-help flex-shrink-0" />
                                    </Tooltip>
                                </div>
                                {systolicError && <p className="text-red-500 text-xs mt-1">{systolicError}</p>}
                            </div>
                           <div>
                                <label className="text-sm text-[#243B67]/90 dark:text-[#EAEBED]/90 mb-1">
                                    {t('blood_pressure')} ({t('diastolic')})
                                </label>
                                <div className="flex items-center gap-2 mt-1">
                                    <Input name="alertThresholds.bloodPressure.diastolic.min" type="number" value={formState.alertThresholds?.bloodPressure.diastolic.min} onChange={handleBloodPressureChange} placeholder={t('min')} />
                                    <Input name="alertThresholds.bloodPressure.diastolic.max" type="number" value={formState.alertThresholds?.bloodPressure.diastolic.max} onChange={handleBloodPressureChange} placeholder={t('max')} />
                                    <Tooltip text={t('tooltip_diastolic')}>
                                        <Info size={14} className="text-slate-500 dark:text-slate-400 cursor-help flex-shrink-0" />
                                    </Tooltip>
                                </div>
                                {diastolicError && <p className="text-red-500 text-xs mt-1">{diastolicError}</p>}
                            </div>
                        </div>
                    </Card>

                    <Card>
                        <h3 className="text-lg font-semibold mb-4">{t('hospital_details')}</h3>
                        <div className="space-y-4">
                            <div>
                               <label className="text-sm text-[#243B67]/90 dark:text-[#EAEBED]/90">{t('hospital_name')}</label>
                               <Input name="hospitalName" value={formState.hospitalName} onChange={handleChange} />
                            </div>
                             <div>
                               <label className="text-sm text-[#243B67]/90 dark:text-[#EAEBED]/90">{t('hospital_logo')}</label>
                               <div className="flex items-center gap-4">
                                   {formState.hospitalLogo && <img src={formState.hospitalLogo} alt="Logo" className="h-12 w-12 rounded-full object-cover bg-white p-1" />}
                                   <Input type="file" accept="image/*" onChange={handleLogoUpload} />
                               </div>
                            </div>
                        </div>
                    </Card>

                    <div className="flex justify-end items-center gap-4">
                        <Button type="submit" disabled={Object.keys(errors).length > 0}>{t('update_settings')}</Button>
                    </div>
                </div>
            </form>
        </PageWrapper>
    );
};

export default Settings;
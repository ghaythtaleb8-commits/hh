import React, { useState, useContext, useMemo, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { DataStateContext, DataDispatchContext, SettingsContext, ToastContext } from '../contexts/AppContext';
import { Card, Button, Input, Modal, PageWrapper, Select, Textarea, Tooltip, DropdownMenu, DropdownMenuItem, DropdownMenuDivider } from '../components/ui';
import { PatientHistoryChart } from '../components/Charts';
import { UserPlus, Edit, Trash2, Eye, Droplet, XCircle, FileUp, FileDown, FileText, FileSpreadsheet, Sheet, X } from 'lucide-react';
import { exportAllToCsv, exportToPdf, exportToXlsx, exportToCsv, exportGenericDataToCsv, exportGenericDataToXlsx } from '../utils/reportUtils';
import { importFromCsv } from '../utils/importUtils';
import type { Patient, AlertStatus, Organ, BloodType, BloodRh, Gender, VitalSign } from '../types';
import { format } from 'date-fns';

// A simple UUID generator for new patients.
function generateUUID() {
    let d = new Date().getTime();
    let d2 = ((typeof performance !== 'undefined') && performance.now && (performance.now() * 1000)) || 0;
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        let r = Math.random() * 16;
        if (d > 0) {
            r = (d + r) % 16 | 0;
            d = Math.floor(d / 16);
        } else {
            r = (d2 + r) % 16 | 0;
            d2 = Math.floor(d2 / 16);
        }
        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
}

// Type definition for a saved search query
// تعريف نوع لطلب بحث محفوظ
type SearchQuery = {
    id: string;
    searchTerm: string;
    organFilter: Organ | 'All';
    statusFilter: AlertStatus | 'All';
    genderFilter: Gender | 'All';
    bloodTypeFilter: BloodType | 'All';
    rhFilter: BloodRh | 'All';
};

const organOptions: Organ[] = ['None', 'Heart', 'Kidney', 'Liver', 'Lung', 'Eye', 'Nerve', 'Tissue'];
const statusOptions: AlertStatus[] = ['None', 'Stable', 'Moderate', 'Severe but Stable', 'Very Severe', 'Critical'];
const bloodTypeOptions: BloodType[] = ['A', 'B', 'AB', 'O'];
const bloodRhOptions: BloodRh[] = ['+', '-'];
const genderOptions: Gender[] = ['Male', 'Female', 'Other'];

// A single patient card component
const PatientCard: React.FC<{
    patient: Patient;
    onView: (patient: Patient) => void;
    onEdit: (patient: Patient) => void;
    onDelete: (patient: Patient) => void;
    onExportPdf: (patient: Patient) => void;
    onExportXlsx: (patient: Patient) => void;
    onExportCsv: (patient: Patient) => void;
}> = ({ patient, onView, onEdit, onDelete, onExportPdf, onExportXlsx, onExportCsv }) => {
    const { t } = useTranslation();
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

    const getStatusBorderColor = (status: AlertStatus = 'None') => {
        switch (status) {
            case 'Critical': return 'border-red-500';
            case 'Very Severe': return 'border-orange-500';
            case 'Severe but Stable': return 'border-amber-500';
            case 'Moderate': return 'border-sky-500';
            case 'Stable': return 'border-emerald-500';
            default: return 'border-transparent';
        }
    };

    return (
        <Card className={`flex flex-col relative transition-all duration-200 border-l-4 ${getStatusBorderColor(patient.alertStatus)}`}>
            <div className="flex items-start mb-4">
                <img
                    src={patient.profilePicture || `https://api.dicebear.com/7.x/initials/svg?seed=${patient.name}&backgroundColor=243B67&textColor=EAEBED`}
                    alt={patient.name}
                    className="w-16 h-16 rounded-full me-4 object-cover"
                />
                <div>
                    <h3 className="text-lg font-bold">{patient.name}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">ID: {patient.id}</p>
                    <p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80">{t('age')}: {patient.age} | {t(patient.gender.toLowerCase())}</p>
                    <p className="text-xs text-[#243B67]/70 dark:text-[#EAEBED]/70 mt-1">{patient.hospitalName}</p>
                    <div className="flex items-center text-[#6E5DCF] dark:text-[#C27DFC] font-semibold mt-1">
                        <Droplet size={14} className="me-1"/>
                        <span>{patient.bloodType}{patient.bloodRh}</span>
                    </div>
                </div>
                <div className={`ms-auto px-2 py-1 text-xs text-white rounded-full ${getStatusColor(patient.alertStatus)}`}>
                    {t((patient.alertStatus || 'None').toLowerCase().replace(/ /g, '_'))}
                </div>
            </div>
            <div className="text-sm text-[#243B67] dark:text-[#EAEBED] space-y-1 mb-4 flex-grow">
                <p><strong>{t('medical_history')}:</strong> {patient.medicalHistory}</p>
                <p><strong>{t('organ_needed')}:</strong> {t((patient.organNeeded || 'None').toLowerCase())}</p>
            </div>
            <div className="flex justify-end gap-2 mt-auto">
                <Button variant="secondary" size="sm" onClick={() => onView(patient)}><Eye size={16} className="me-1"/> {t('view')}</Button>
                <Button variant="secondary" size="sm" onClick={() => onEdit(patient)}><Edit size={16} className="me-1"/> {t('edit')}</Button>
                <Tooltip text={t('export_pdf')}>
                    <Button variant="secondary" size="sm" onClick={() => onExportPdf(patient)}><FileText size={16} /></Button>
                </Tooltip>
                <Tooltip text={t('export_excel')}>
                    <Button variant="secondary" size="sm" onClick={() => onExportXlsx(patient)}><FileSpreadsheet size={16} /></Button>
                </Tooltip>
                <Tooltip text={t('export_csv')}>
                    <Button variant="secondary" size="sm" onClick={() => onExportCsv(patient)}><Sheet size={16} /></Button>
                </Tooltip>
                <Button variant="secondary" size="sm" onClick={() => onDelete(patient)} className="text-red-500 hover:bg-red-100 dark:hover:bg-red-900/50"><Trash2 size={16} /> </Button>
            </div>
        </Card>
    );
};


// The form for adding/editing a patient
const PatientForm: React.FC<{
    patient?: Patient | null;
    vitalsHistory?: VitalSign[];
    onSave: (data: any) => void;
    onCancel: () => void;
}> = ({ patient, vitalsHistory = [], onSave, onCancel }) => {
    const { t, i18n } = useTranslation();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [formData, setFormData] = useState({
        name: patient?.name || '',
        age: patient?.age || 0,
        gender: patient?.gender || 'Other',
        medicalHistory: patient?.medicalHistory || '',
        profilePicture: patient?.profilePicture || null,
        phoneNumber: patient?.phoneNumber || '',
        hospitalName: patient?.hospitalName || '',
        organNeeded: patient?.organNeeded || 'None',
        alertStatus: patient?.alertStatus || 'None',
        bloodType: patient?.bloodType || 'A',
        bloodRh: patient?.bloodRh || '+',
        // Fields for initial vitals
        heartRate: '',
        spo2: '',
        temperature: '',
        systolic: '',
        diastolic: '',
    });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [submitted, setSubmitted] = useState(false); // New state for tracking submission attempt


    const validateField = (name: string, value: any): string => {
        const strValue = String(value ?? '').trim();
        const numValue = parseFloat(strValue);

        switch (name) {
            case 'name':
                if (!strValue) return t('validation_required', { field: t('patient_name') });
                if (strValue.length > 50) return t('validation_name_length');
                return '';
            case 'age':
                const ageNum = parseInt(strValue, 10);
                if (!strValue || isNaN(ageNum) || ageNum <= 0 || ageNum > 120) return t('validation_age_range');
                return '';
            case 'phoneNumber':
                if (!strValue) return t('validation_required', { field: t('phone_number') });
                if (!/^\+?\d{10,15}$/.test(strValue)) return t('validation_phone_format');
                return '';
            case 'hospitalName':
                if (!strValue) return t('validation_required', { field: t('hospital_name') });
                if (strValue.length > 100) return t('validation_hospital_name_length');
                return '';
            case 'medicalHistory':
                if (!strValue) return t('validation_required', { field: t('medical_history') });
                if (strValue.length < 10 || strValue.length > 500) return t('validation_medical_history_length');
                return '';
            case 'heartRate':
                if (strValue && (isNaN(numValue) || numValue < 30 || numValue > 220)) return t('validation_hr_range');
                return '';
            case 'spo2':
                if (strValue && (isNaN(numValue) || numValue < 70 || numValue > 100)) return t('validation_spo2_range');
                return '';
            case 'temperature':
                if (strValue && (isNaN(numValue) || numValue < 35.0 || numValue > 43.0)) return t('validation_temp_range');
                return '';
            case 'systolic':
                if (strValue && (isNaN(numValue) || numValue < 50 || numValue > 250)) return t('validation_systolic_range');
                return '';
            case 'diastolic':
                if (strValue && (isNaN(numValue) || numValue < 30 || numValue > 150)) return t('validation_diastolic_range');
                return '';
            default:
                return '';
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: name === 'age' ? parseInt(value) || 0 : value }));
        
        // Real-time validation
        const error = validateField(name, value);
        setErrors(prev => ({ ...prev, [name]: error }));
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setFormData(prev => ({ ...prev, profilePicture: reader.result as string }));
            };
            reader.readAsDataURL(file);
        }
    };
    
    const removeProfilePicture = () => {
        setFormData(prev => ({ ...prev, profilePicture: null }));
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const validate = (): Record<string, string> => {
        const newErrors: Record<string, string> = {};
        const fieldsToValidate: (keyof typeof formData)[] = [
            'name', 'age', 'phoneNumber', 'hospitalName', 'medicalHistory',
            'heartRate', 'spo2', 'temperature', 'systolic', 'diastolic'
        ];

        for (const field of fieldsToValidate) {
            const value = formData[field];
            const error = validateField(String(field), value);
            if (error) {
                newErrors[String(field)] = error;
            }
        }
        
        return newErrors;
    };


    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitted(true); // Mark form as submitted to show summary
        const validationErrors = validate();
        setErrors(validationErrors);
        if (Object.keys(validationErrors).length === 0) {
            onSave(formData);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4 max-h-[70vh] overflow-y-auto p-2">
            {/* Consolidated error list display */}
            {submitted && Object.keys(errors).length > 0 && (
                <div className="p-3 mb-4 bg-red-100/50 dark:bg-red-900/20 border border-red-500/50 rounded-lg text-red-700 dark:text-red-400" role="alert">
                    <h4 className="font-bold mb-2">{t('validation_summary_header')}</h4>
                    <ul className="list-disc list-inside text-sm">
                        {Object.values(errors).filter(e => e).map((error, index) => (
                            <li key={index}>{error}</li>
                        ))}
                    </ul>
                </div>
            )}
            
            {patient && (
                <div>
                    <label htmlFor="patient-id" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">Patient ID</label>
                    <Input id="patient-id" name="id" value={patient.id} disabled className="bg-slate-200/50 dark:bg-slate-800/50 cursor-not-allowed font-mono" />
                </div>
            )}

            <div className="flex items-center gap-4 p-2 rounded-lg bg-[#EAEBED]/50 dark:bg-slate-700/20">
                 <img 
                    src={formData.profilePicture || `https://api.dicebear.com/7.x/initials/svg?seed=${formData.name || 'un'}&backgroundColor=243B67&textColor=EAEBED`}
                    alt="Profile Preview"
                    className="w-20 h-20 rounded-full object-cover bg-slate-200 dark:bg-slate-700"
                />
                <div>
                    <p className="font-semibold text-[#243B67] dark:text-[#EAEBED]">Profile Picture</p>
                     <div className="flex items-center gap-2 mt-1">
                        <Button type="button" variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
                           Upload
                        </Button>
                        <input 
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleFileChange}
                            className="hidden"
                            aria-label="Upload profile picture"
                        />
                        {formData.profilePicture && (
                            <Button 
                                type="button" 
                                variant="secondary"
                                size="sm"
                                onClick={removeProfilePicture}
                                className="text-red-500 hover:bg-red-100 dark:hover:bg-red-900/50"
                            >
                                Remove
                            </Button>
                        )}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <div className="flex justify-between items-baseline">
                        <label htmlFor="patient-name" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('name')}</label>
                        <span className={`text-xs font-mono ${formData.name.length > 50 ? 'text-red-500' : 'text-[#243B67]/70 dark:text-[#EAEBED]/70'}`}>
                            {formData.name.length}/50
                        </span>
                    </div>
                    <Input id="patient-name" name="name" value={formData.name} onChange={handleChange} required hasError={!!errors.name} />
                </div>
                <div>
                    <label htmlFor="patient-age" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('age')}</label>
                    <Input id="patient-age" name="age" type="number" min="1" max="120" value={formData.age} onChange={handleChange} required hasError={!!errors.age} />
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label htmlFor="patient-phone" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('phone_number')}</label>
                    <Input id="patient-phone" name="phoneNumber" type="tel" title={t('validation_phone_format')} value={formData.phoneNumber} onChange={handleChange} required hasError={!!errors.phoneNumber} />
                </div>
                <div>
                    <div className="flex justify-between items-baseline">
                        <label htmlFor="patient-hospital" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('hospital_name')}</label>
                         <span className={`text-xs font-mono ${formData.hospitalName.length > 100 ? 'text-red-500' : 'text-[#243B67]/70 dark:text-[#EAEBED]/70'}`}>
                            {formData.hospitalName.length}/100
                        </span>
                    </div>
                    <Input id="patient-hospital" name="hospitalName" value={formData.hospitalName} onChange={handleChange} required hasError={!!errors.hospitalName} />
                </div>
            </div>
             <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                    <label htmlFor="patient-gender" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('gender')}</label>
                    <Select id="patient-gender" name="gender" value={formData.gender} onChange={handleChange}>
                        {genderOptions.map(g => <option key={g} value={g}>{t(g.toLowerCase())}</option>)}
                    </Select>
                </div>
                <div>
                    <label htmlFor="patient-blood-type" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('blood_type')}</label>
                    <Select id="patient-blood-type" name="bloodType" value={formData.bloodType} onChange={handleChange}>
                        {bloodTypeOptions.map(bt => <option key={bt} value={bt}>{t(bt.toLowerCase())}</option>)}
                    </Select>
                </div>
                <div>
                    <label htmlFor="patient-rh" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('rh_factor')}</label>
                    <Select id="patient-rh" name="bloodRh" value={formData.bloodRh} onChange={handleChange}>
                        {bloodRhOptions.map(rh => <option key={rh} value={rh}>{rh === '+' ? t('plus') : t('minus')}</option>)}
                    </Select>
                </div>
            </div>
            <div>
                 <div className="flex justify-between items-baseline">
                    <label htmlFor="patient-history" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('medical_history')}</label>
                    <span className={`text-xs font-mono ${(formData.medicalHistory.length > 0 && formData.medicalHistory.length < 10) || formData.medicalHistory.length > 500 ? 'text-red-500' : 'text-[#243B67]/70 dark:text-[#EAEBED]/70'}`}>
                        {formData.medicalHistory.length}/500
                    </span>
                 </div>
                 <Textarea id="patient-history" name="medicalHistory" value={formData.medicalHistory} onChange={handleChange} required hasError={!!errors.medicalHistory} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label htmlFor="patient-organ" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('organ_needed')}</label>
                    <Select id="patient-organ" name="organNeeded" value={formData.organNeeded} onChange={handleChange}>
                        {organOptions.map(o => <option key={o} value={o}>{t(o.toLowerCase())}</option>)}
                    </Select>
                </div>
                <div>
                    <label htmlFor="patient-status" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('alert_status')}</label>
                    <Select id="patient-status" name="alertStatus" value={formData.alertStatus} onChange={handleChange}>
                        {statusOptions.map(s => <option key={s} value={s}>{t(s.toLowerCase().replace(/ /g, '_'))}</option>)}
                    </Select>
                </div>
            </div>
            
            <fieldset className="p-4 border border-[#6E5DCF]/30 dark:border-[#6E5DCF]/50 rounded-lg mt-4 bg-[#EAEBED]/30 dark:bg-slate-700/30">
                <legend className="px-2 text-md font-semibold text-[#243B67] dark:text-[#EAEBED]">{patient ? t('add_vitals_reading') : t('initial_vitals')}</legend>
                <div className="space-y-4">
                    <div>
                        <label htmlFor="vitals-hr" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('heart_rate')}</label>
                         <div className="flex items-center gap-4">
                            <Input id="vitals-hr" name="heartRate" type="number" min="30" max="220" placeholder="e.g., 75" value={formData.heartRate} onChange={handleChange} className="w-24" hasError={!!errors.heartRate} />
                            <input type="range" name="heartRate" min="30" max="220" value={formData.heartRate || 75} onChange={handleChange} className="w-full h-2 bg-[#243B67]/50 dark:bg-slate-600 rounded-lg appearance-none cursor-pointer" />
                        </div>
                    </div>
                    <div>
                        <label htmlFor="vitals-spo2" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('spo2')}</label>
                         <div className="flex items-center gap-4">
                            <Input id="vitals-spo2" name="spo2" type="number" min="70" max="100" placeholder="e.g., 98" value={formData.spo2} onChange={handleChange} className="w-24" hasError={!!errors.spo2} />
                             <input type="range" name="spo2" min="70" max="100" value={formData.spo2 || 98} onChange={handleChange} className="w-full h-2 bg-[#243B67]/50 dark:bg-slate-600 rounded-lg appearance-none cursor-pointer" />
                        </div>
                    </div>
                    <div>
                        <label htmlFor="vitals-temp" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('temperature')}</label>
                        <div className="flex items-center gap-4">
                            <Input id="vitals-temp" name="temperature" type="number" step="0.1" min="35.0" max="43.0" placeholder="e.g., 36.6" value={formData.temperature} onChange={handleChange} className="w-24" hasError={!!errors.temperature} />
                            <input type="range" name="temperature" min="35.0" max="43.0" step="0.1" value={formData.temperature || 36.6} onChange={handleChange} className="w-full h-2 bg-[#243B67]/50 dark:bg-slate-600 rounded-lg appearance-none cursor-pointer" />
                        </div>
                    </div>
                    <div>
                        <label htmlFor="vitals-sys" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('systolic')}</label>
                        <div className="flex items-center gap-4">
                            <Input id="vitals-sys" name="systolic" type="number" min="50" max="250" placeholder="e.g., 120" value={formData.systolic} onChange={handleChange} className="w-24" hasError={!!errors.systolic} />
                            <input type="range" name="systolic" min="50" max="250" value={formData.systolic || 120} onChange={handleChange} className="w-full h-2 bg-[#243B67]/50 dark:bg-slate-600 rounded-lg appearance-none cursor-pointer" />
                        </div>
                    </div>
                    <div>
                        <label htmlFor="vitals-dia" className="block text-sm font-medium text-[#243B67] dark:text-[#EAEBED] mb-1">{t('diastolic')}</label>
                        <div className="flex items-center gap-4">
                            <Input id="vitals-dia" name="diastolic" type="number" min="30" max="150" placeholder="e.g., 80" value={formData.diastolic} onChange={handleChange} className="w-24" hasError={!!errors.diastolic} />
                            <input type="range" name="diastolic" min="30" max="150" value={formData.diastolic || 80} onChange={handleChange} className="w-full h-2 bg-[#243B67]/50 dark:bg-slate-600 rounded-lg appearance-none cursor-pointer" />
                        </div>
                    </div>
                </div>
            </fieldset>

            <div className="flex justify-end gap-2 pt-4 border-t border-[#6E5DCF]/30 dark:border-[#6E5DCF]/50">
                <Button type="button" variant="secondary" onClick={onCancel}>{t('cancel')}</Button>
                <Button type="submit">{t('save')}</Button>
            </div>
        </form>
    );
};

const DetailItem: React.FC<{ label: string; value: React.ReactNode; className?: string }> = ({ label, value, className }) => (
    <div className={className}>
        <p className="text-xs font-semibold uppercase text-[#243B67]/70 dark:text-[#EAEBED]/70">{label}</p>
        <p className="text-md">{value || 'N/A'}</p>
    </div>
);


// Main Patients Page Component
const PATIENTS_FILTERS_KEY = 'biomed_patient_filters';

const Patients = () => {
    const { t, i18n } = useTranslation();
    const dataState = useContext(DataStateContext);
    const dispatch = useContext(DataDispatchContext);
    const settingsContext = useContext(SettingsContext);
    const toastContext = useContext(ToastContext);

    const [isModalOpen, setModalOpen] = useState(false);
    const [isViewModalOpen, setViewModalOpen] = useState(false);
    const [isDeleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

    const [filters, setFilters] = useState(() => {
        try {
            const savedFilters = localStorage.getItem(PATIENTS_FILTERS_KEY);
            return savedFilters ? JSON.parse(savedFilters) : {
                searchTerm: '',
                organ: 'All',
                status: 'All',
                gender: 'All',
                bloodType: 'All',
                rh: 'All'
            };
        } catch (error) {
            console.error("Failed to parse filters from localStorage", error);
            return { searchTerm: '', organ: 'All', status: 'All', gender: 'All', bloodType: 'All', rh: 'All' };
        }
    });

    const importFileRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        localStorage.setItem(PATIENTS_FILTERS_KEY, JSON.stringify(filters));
    }, [filters]);

    if (!dataState || !dispatch || !settingsContext || !toastContext) {
        return <PageWrapper><p>Loading...</p></PageWrapper>;
    }
    const { showToast } = toastContext;

    const handleFilterChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFilters(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const resetFilters = () => {
        setFilters({
            searchTerm: '',
            organ: 'All',
            status: 'All',
            gender: 'All',
            bloodType: 'All',
            rh: 'All'
        });
    };

    const getLatestVitalForPatient = (patientId: string): VitalSign | null => {
        const patientVitals = dataState.vitals
            .filter(v => v.patientId === patientId)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        return patientVitals.length > 0 ? patientVitals[0] : null;
    };


    const filteredPatients = useMemo(() => {
        return dataState.patients.filter(p =>
            (p.name.toLowerCase().includes(filters.searchTerm.toLowerCase())) &&
            (filters.organ === 'All' || p.organNeeded === filters.organ) &&
            (filters.status === 'All' || p.alertStatus === filters.status) &&
            (filters.gender === 'All' || p.gender === filters.gender) &&
            (filters.bloodType === 'All' || p.bloodType === filters.bloodType) &&
            (filters.rh === 'All' || p.bloodRh === filters.rh)
        );
    }, [dataState.patients, filters]);

    const handleAddPatient = () => { setSelectedPatient(null); setModalOpen(true); };
    const handleEditPatient = (patient: Patient) => { setSelectedPatient(patient); setModalOpen(true); };
    const handleViewPatient = (patient: Patient) => { setSelectedPatient(patient); setViewModalOpen(true); };
    const handleDeletePatient = (patient: Patient) => { setSelectedPatient(patient); setDeleteConfirmOpen(true); };

    const confirmDelete = () => {
        if (selectedPatient) {
            dispatch({ type: 'DELETE_PATIENT', payload: selectedPatient.id });
            showToast(t('patient_deleted_message', { name: selectedPatient.name }), 'success');
            setDeleteConfirmOpen(false);
            setSelectedPatient(null);
        }
    };
    
    const onExportPdf = (patient: Patient) => {
        const patientVitals = dataState.vitals
            .filter(v => v.patientId === patient.id)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        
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

        exportToPdf(patient, patientVitals, settingsContext.settings, 'en', translations);
        showToast(t('exporting'), 'info');
    };

    const onExportXlsx = (patient: Patient) => {
        const patientVitals = dataState.vitals.filter(v => v.patientId === patient.id);
        exportToXlsx(patient, patientVitals);
        showToast(t('exporting'), 'info');
    };

    const onExportCsv = (patient: Patient) => {
        const patientVitals = dataState.vitals.filter(v => v.patientId === patient.id);
        exportToCsv(patient, patientVitals);
        showToast(t('exporting'), 'info');
    };

    const handleSavePatient = (data: any) => {
        const patientId = selectedPatient?.id || generateUUID();
        const patientData: Patient = {
            id: patientId,
            name: data.name,
            age: data.age,
            gender: data.gender,
            medicalHistory: data.medicalHistory,
            profilePicture: data.profilePicture,
            phoneNumber: data.phoneNumber,
            hospitalName: data.hospitalName,
            organNeeded: data.organNeeded,
            alertStatus: data.alertStatus,
            bloodType: data.bloodType,
            bloodRh: data.bloodRh,
        };

        dispatch({
            type: selectedPatient ? 'UPDATE_PATIENT' : 'ADD_PATIENT',
            payload: patientData,
        });

        const hasVitals = data.heartRate || data.spo2 || data.temperature || data.systolic || data.diastolic;
        if (hasVitals) {
            const vitalData: VitalSign = {
                id: `v${Date.now()}`,
                patientId: patientId,
                date: new Date().toISOString(),
                heartRate: Number(data.heartRate) || 0,
                spo2: Number(data.spo2) || 0,
                temperature: Number(data.temperature) || 0,
                bloodPressure: {
                    systolic: Number(data.systolic) || 0,
                    diastolic: Number(data.diastolic) || 0,
                },
            };
            dispatch({ type: 'ADD_VITALS', payload: vitalData });
        }
        
        showToast(selectedPatient ? t('patient_updated_message') : t('patient_added_message'), 'success');
        setModalOpen(false);
        setSelectedPatient(null);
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

    const exportFilteredToCsv = () => {
        const dataToExport = filteredPatients.map(p => {
            const latestVital = getLatestVitalForPatient(p.id);
            return {
                ID: p.id,
                Name: p.name,
                Age: p.age,
                Gender: p.gender,
                "Phone Number": p.phoneNumber,
                Hospital: p.hospitalName,
                "Blood Type": `${p.bloodType}${p.bloodRh}`,
                "Alert Status": p.alertStatus,
                "Organ Needed": p.organNeeded,
                "Heart Rate": latestVital?.heartRate ?? 'N/A',
                "SpO2": latestVital?.spo2 ?? 'N/A',
                "Blood Pressure": latestVital ? `${latestVital.bloodPressure.systolic}/${latestVital.bloodPressure.diastolic}` : 'N/A',
                "Temperature": latestVital?.temperature ?? 'N/A',
                "Last Reading Date": latestVital ? format(new Date(latestVital.date), 'yyyy-MM-dd') : 'N/A',
            };
        });
        exportGenericDataToCsv(dataToExport, `filtered_patients_${format(new Date(), 'yyyyMMdd')}`);
        showToast(t('exporting'), 'info');
    };

    const exportFilteredToXlsx = () => {
        const dataToExport = filteredPatients.map(p => {
            const latestVital = getLatestVitalForPatient(p.id);
            return {
                ID: p.id,
                Name: p.name,
                Age: p.age,
                Gender: p.gender,
                "Phone Number": p.phoneNumber,
                Hospital: p.hospitalName,
                "Blood Type": `${p.bloodType}${p.bloodRh}`,
                "Alert Status": p.alertStatus,
                "Organ Needed": p.organNeeded,
                "Heart Rate": latestVital?.heartRate ?? 'N/A',
                "SpO2": latestVital?.spo2 ?? 'N/A',
                "Blood Pressure": latestVital ? `${latestVital.bloodPressure.systolic}/${latestVital.bloodPressure.diastolic}` : 'N/A',
                "Temperature": latestVital?.temperature ?? 'N/A',
                "Last Reading Date": latestVital ? format(new Date(latestVital.date), 'yyyy-MM-dd') : 'N/A',
            };
        });
        exportGenericDataToXlsx(dataToExport, `filtered_patients_${format(new Date(), 'yyyyMMdd')}`);
        showToast(t('exporting'), 'info');
    };

    const exportFilteredWithVitalsToCsv = () => {
        const patientIds = new Set(filteredPatients.map(p => p.id));
        const relevantVitals = dataState.vitals.filter(v => patientIds.has(v.patientId));
        exportAllToCsv(filteredPatients, relevantVitals);
        showToast(t('exporting'), 'info');
    };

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


    return (
        <PageWrapper>
            <input type="file" ref={importFileRef} onChange={handleImportFile} accept=".csv" className="hidden" />
            <Card className="mb-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                     <Tooltip text={t('tooltip_search_patients')}>
                        <Input name="searchTerm" placeholder={t('search_patients')} value={filters.searchTerm} onChange={handleFilterChange} />
                     </Tooltip>
                    <Tooltip text={t('tooltip_filter_organ')}>
                        <Select name="organ" value={filters.organ} onChange={handleFilterChange}>
                            <option value="All">{t('filter_by_organ')}</option>
                            {organOptions.map(o => <option key={o} value={o}>{t(o.toLowerCase())}</option>)}
                        </Select>
                    </Tooltip>
                    <Tooltip text={t('tooltip_filter_status')}>
                        <Select name="status" value={filters.status} onChange={handleFilterChange}>
                             <option value="All">{t('filter_by_status')}</option>
                             {statusOptions.map(s => <option key={s} value={s}>{t(s.toLowerCase().replace(/ /g, '_'))}</option>)}
                        </Select>
                    </Tooltip>
                    <Tooltip text={t('tooltip_filter_gender')}>
                        <Select name="gender" value={filters.gender} onChange={handleFilterChange}>
                             <option value="All">{t('filter_by_gender')}</option>
                             {genderOptions.map(g => <option key={g} value={g}>{t(g.toLowerCase())}</option>)}
                        </Select>
                    </Tooltip>
                    <Tooltip text={t('tooltip_filter_blood_type')}>
                         <Select name="bloodType" value={filters.bloodType} onChange={handleFilterChange}>
                             <option value="All">{t('filter_by_blood_type')}</option>
                             {bloodTypeOptions.map(bt => <option key={bt} value={bt}>{t(bt.toLowerCase())}</option>)}
                        </Select>
                    </Tooltip>
                    <Tooltip text={t('tooltip_filter_rh')}>
                         <Select name="rh" value={filters.rh} onChange={handleFilterChange}>
                             <option value="All">{t('filter_by_rh')}</option>
                             {bloodRhOptions.map(rh => <option key={rh} value={rh}>{rh === '+' ? t('plus') : t('minus')}</option>)}
                        </Select>
                    </Tooltip>
                    <div className="col-span-1 sm:col-span-2 flex justify-end items-center gap-2">
                        <Button variant="secondary" onClick={resetFilters}><XCircle size={16} className="me-1"/> {t('cancel')}</Button>
                        <Button onClick={() => importFileRef.current?.click()}><FileUp size={16} className="me-2"/>{t('import_csv')}</Button>
                        <DropdownMenu
                            trigger={<Button><FileDown size={16} className="me-2"/>{t('export_list')}</Button>}
                        >
                           <DropdownMenuItem onClick={exportFilteredToCsv}>{t('export_csv')}</DropdownMenuItem>
                           <DropdownMenuItem onClick={exportFilteredToXlsx}>{t('export_excel')}</DropdownMenuItem>
                           <DropdownMenuDivider />
                           <DropdownMenuItem onClick={exportFilteredWithVitalsToCsv}>{t('export_filtered_with_vitals_csv')}</DropdownMenuItem>
                        </DropdownMenu>
                    </div>
                </div>
            </Card>

            <div className="flex justify-end mb-6">
                <Button onClick={handleAddPatient}><UserPlus size={20} className="me-2"/>{t('add_patient')}</Button>
            </div>
            
            {filteredPatients.length > 0 ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6">
                    {filteredPatients.map(p => (
                        <PatientCard
                            key={p.id}
                            patient={p}
                            onView={handleViewPatient}
                            onEdit={handleEditPatient}
                            onDelete={handleDeletePatient}
                            onExportPdf={onExportPdf}
                            onExportXlsx={onExportXlsx}
                            onExportCsv={onExportCsv}
                        />
                    ))}
                </div>
            ) : (
                <div className="text-center py-10">
                    <p className="text-[#6E5DCF] dark:text-[#C27DFC]">{t('no_patients_found')}</p>
                </div>
            )}
            
            <Modal isOpen={isModalOpen} onClose={() => setModalOpen(false)} title={selectedPatient ? t('edit_patient') : t('add_patient')}>
                <PatientForm
                    patient={selectedPatient}
                    onSave={handleSavePatient}
                    onCancel={() => setModalOpen(false)}
                />
            </Modal>
            
             <Modal isOpen={isViewModalOpen} onClose={() => setViewModalOpen(false)} title={t('patient_overview')}>
                {selectedPatient && (
                    <div className="max-h-[80vh] overflow-y-auto p-1 space-y-6">
                        {/* Header */}
                        <div className="flex items-start gap-4">
                             <img
                                src={selectedPatient.profilePicture || `https://api.dicebear.com/7.x/initials/svg?seed=${selectedPatient.name}&backgroundColor=243B67&textColor=EAEBED`}
                                alt={selectedPatient.name}
                                className="w-20 h-20 rounded-full object-cover border-2 border-white dark:border-slate-700"
                            />
                            <div className="flex-grow">
                                <h2 className="text-2xl font-bold">{selectedPatient.name}</h2>
                                <p className="text-md text-[#243B67]/80 dark:text-[#EAEBED]/80">{t('age')}: {selectedPatient.age} &middot; {t(selectedPatient.gender.toLowerCase())}</p>
                            </div>
                             <span className={`px-3 py-1 text-sm text-white rounded-full ${getStatusColor(selectedPatient.alertStatus)}`}>
                                {t((selectedPatient.alertStatus || 'None').toLowerCase().replace(/ /g, '_'))}
                            </span>
                        </div>

                        {/* Details Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 text-sm border-t border-b border-[#6E5DCF]/20 py-4">
                            <DetailItem label={t('report_patient_id')} value={selectedPatient.id} className="font-mono" />
                            <DetailItem label={t('hospital_name')} value={selectedPatient.hospitalName} />
                            <DetailItem label={t('phone_number')} value={selectedPatient.phoneNumber} />
                            <DetailItem label={t('blood_type')} value={`${selectedPatient.bloodType}${selectedPatient.bloodRh}`} />
                            <DetailItem label={t('organ_needed')} value={t((selectedPatient.organNeeded || 'None').toLowerCase())} />
                            <DetailItem label={t('medical_history')} value={selectedPatient.medicalHistory} className="md:col-span-2 whitespace-pre-wrap" />
                        </div>
                        
                        {/* Vitals Chart */}
                        <div>
                            <h3 className="font-semibold mb-2">{t('vitals_history')}</h3>
                            <div className="h-[250px] bg-[#EAEBED]/40 dark:bg-slate-700/30 rounded-lg p-2">
                                <PatientHistoryChart data={dataState.vitals.filter(v => v.patientId === selectedPatient.id) || []} />
                            </div>
                        </div>

                        {/* Modal Actions */}
                        <div className="flex justify-end gap-2 pt-4">
                             <Button variant="secondary" onClick={() => {
                                setViewModalOpen(false);
                                // A slight delay ensures the modals don't overlap awkwardly
                                setTimeout(() => handleEditPatient(selectedPatient), 150);
                            }}><Edit size={16} className="me-1"/> {t('edit')}</Button>
                            
                             <Button variant="secondary" className="text-red-500 hover:bg-red-100 dark:hover:bg-red-900/50" onClick={() => {
                                setViewModalOpen(false);
                                setTimeout(() => handleDeletePatient(selectedPatient), 150);
                            }}><Trash2 size={16} className="me-1"/> {t('delete')}</Button>
                             <Button onClick={() => setViewModalOpen(false)}>
                                <X size={18} className="me-1"/> Close
                            </Button>
                        </div>
                    </div>
                )}
            </Modal>
            
            <Modal isOpen={isDeleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)} title={t('confirm_deletion')}>
                <p>{t('confirm_delete_message', { name: selectedPatient?.name })}</p>
                <div className="flex justify-end gap-2 mt-4">
                    <Button variant="secondary" onClick={() => setDeleteConfirmOpen(false)}>{t('cancel')}</Button>
                    <Button onClick={confirmDelete} className="bg-red-600 hover:bg-red-700 focus:ring-red-500">{t('delete')}</Button>
                </div>
            </Modal>

        </PageWrapper>
    );
};

export default Patients;
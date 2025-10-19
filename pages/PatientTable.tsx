import React, { useState, useMemo, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { DataStateContext, ToastContext } from '../contexts/AppContext';
import { Card, PageWrapper, Input, Select, Button, DropdownMenu, DropdownMenuItem } from '../components/ui';
import type { Patient, AlertStatus, Organ, Gender, VitalSign } from '../types';
import { format, parseISO } from 'date-fns';
import { ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, FileDown } from 'lucide-react';
import { exportGenericDataToCsv, exportGenericDataToXlsx } from '../utils/reportUtils';

const organOptions: Organ[] = ['None', 'Heart', 'Kidney', 'Liver', 'Lung', 'Eye', 'Nerve', 'Tissue'];
const statusOptions: AlertStatus[] = ['None', 'Stable', 'Moderate', 'Severe but Stable', 'Very Severe', 'Critical'];
const genderOptions: Gender[] = ['Male', 'Female', 'Other'];

type SortConfig = {
    key: keyof Patient | 'latestReadingDate';
    direction: 'asc' | 'desc';
} | null;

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

const SortableHeader: React.FC<{
    columnKey: SortConfig['key'];
    label: string;
    sortConfig: SortConfig;
    onSort: (key: SortConfig['key']) => void;
}> = ({ columnKey, label, sortConfig, onSort }) => {
    const isSorted = sortConfig?.key === columnKey;
    const Icon = isSorted ? (sortConfig.direction === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
    return (
        <th className="p-3 cursor-pointer select-none" onClick={() => onSort(columnKey)}>
            <div className="flex items-center gap-2">
                {label}
                <Icon size={14} className="text-gray-400" />
            </div>
        </th>
    );
};

const PatientTable = () => {
    const { t } = useTranslation();
    const dataState = useContext(DataStateContext);
    const toastContext = useContext(ToastContext);

    const [filters, setFilters] = useState({
        search: '',
        status: 'All',
        gender: 'All',
        organ: 'All'
    });
    const [sortConfig, setSortConfig] = useState<SortConfig>({ key: 'name', direction: 'asc' });
    const [currentPage, setCurrentPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(10);

    const handleFilterChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFilters(prev => ({ ...prev, [e.target.name]: e.target.value }));
        setCurrentPage(1); // Reset to first page on filter change
    };

    const handleSort = (key: SortConfig['key']) => {
        let direction: 'asc' | 'desc' = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const latestVitalsMap = useMemo(() => {
        if (!dataState) return new Map<string, VitalSign>();
        const map = new Map<string, VitalSign>();
        const sortedVitals = [...dataState.vitals].sort((a, b) => parseISO(b.date).getTime() - parseISO(a.date).getTime());
        sortedVitals.forEach(vital => {
            if (!map.has(vital.patientId)) {
                map.set(vital.patientId, vital);
            }
        });
        return map;
    }, [dataState]);

    const patientWithLatestReading = useMemo(() => {
        if (!dataState) return [];
        return dataState.patients.map(patient => ({
            ...patient,
            latestReadingDate: latestVitalsMap.get(patient.id)?.date || null
        }));
    }, [dataState, latestVitalsMap]);

    const sortedAndFilteredPatients = useMemo(() => {
        let filtered = patientWithLatestReading.filter(p =>
            (p.name.toLowerCase().includes(filters.search.toLowerCase())) &&
            (filters.status === 'All' || p.alertStatus === filters.status) &&
            (filters.gender === 'All' || p.gender === filters.gender) &&
            (filters.organ === 'All' || p.organNeeded === filters.organ)
        );

        if (sortConfig !== null) {
            filtered.sort((a, b) => {
                const aVal = a[sortConfig.key];
                const bVal = b[sortConfig.key];

                if (aVal === null || aVal === undefined) return 1;
                if (bVal === null || bVal === undefined) return -1;
                
                if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
                if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
                
                return 0;
            });
        }
        
        return filtered;
    }, [patientWithLatestReading, filters, sortConfig]);

    const totalPages = Math.ceil(sortedAndFilteredPatients.length / rowsPerPage);
    const paginatedPatients = sortedAndFilteredPatients.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

    if (!dataState || !toastContext) return <PageWrapper><p>Loading...</p></PageWrapper>;
    const { showToast } = toastContext;

    const prepareExportData = () => {
        return sortedAndFilteredPatients.map(p => {
            const latestVital = latestVitalsMap.get(p.id);
            return {
                'Patient ID': p.id,
                'Name': p.name,
                'Age': p.age,
                'Gender': p.gender,
                'Blood Type': `${p.bloodType}${p.bloodRh}`,
                'Alert Status': p.alertStatus || 'None',
                'Organ Needed': p.organNeeded || 'None',
                'Heart Rate (bpm)': latestVital?.heartRate ?? 'N/A',
                'SpO2 (%)': latestVital?.spo2 ?? 'N/A',
                'Blood Pressure (mmHg)': latestVital ? `${latestVital.bloodPressure.systolic}/${latestVital.bloodPressure.diastolic}` : 'N/A',
                'Temperature (°C)': latestVital?.temperature ?? 'N/A',
                'Last Reading Date': p.latestReadingDate ? format(parseISO(p.latestReadingDate), 'yyyy-MM-dd HH:mm') : 'N/A'
            };
        });
    };

    const handleExportCsv = () => {
        const data = prepareExportData();
        const fileName = `patient_table_export_${format(new Date(), 'yyyyMMdd')}`;
        exportGenericDataToCsv(data, fileName);
        showToast(t('exporting'), 'info');
    };

    const handleExportXlsx = () => {
        const data = prepareExportData();
        const fileName = `patient_table_export_${format(new Date(), 'yyyyMMdd')}`;
        exportGenericDataToXlsx(data, fileName);
        showToast(t('exporting'), 'info');
    };


    return (
        <PageWrapper>
            <Card className="mb-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    <Input name="search" placeholder={t('search_patients')} value={filters.search} onChange={handleFilterChange} />
                    <Select name="status" value={filters.status} onChange={handleFilterChange}>
                        <option value="All">{t('filter_by_status')}</option>
                        {statusOptions.map(s => <option key={s} value={s}>{t(s.toLowerCase().replace(/ /g, '_'))}</option>)}
                    </Select>
                    <Select name="gender" value={filters.gender} onChange={handleFilterChange}>
                        <option value="All">{t('filter_by_gender')}</option>
                        {genderOptions.map(g => <option key={g} value={g}>{t(g.toLowerCase())}</option>)}
                    </Select>
                    <Select name="organ" value={filters.organ} onChange={handleFilterChange}>
                        <option value="All">{t('filter_by_organ')}</option>
                        {organOptions.map(o => <option key={o} value={o}>{t(o.toLowerCase())}</option>)}
                    </Select>
                </div>
                <div className="flex justify-end mt-4">
                    <DropdownMenu
                        trigger={<Button><FileDown size={16} className="me-2"/>{t('export')}</Button>}
                    >
                        <DropdownMenuItem onClick={handleExportCsv}>{t('export_csv')}</DropdownMenuItem>
                        <DropdownMenuItem onClick={handleExportXlsx}>{t('export_excel')}</DropdownMenuItem>
                    </DropdownMenu>
                </div>
            </Card>

            <Card>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
                                <SortableHeader columnKey="name" label={t('name')} sortConfig={sortConfig} onSort={handleSort} />
                                <SortableHeader columnKey="age" label={t('age')} sortConfig={sortConfig} onSort={handleSort} />
                                <SortableHeader columnKey="gender" label={t('gender')} sortConfig={sortConfig} onSort={handleSort} />
                                <SortableHeader columnKey="alertStatus" label={t('alert_status')} sortConfig={sortConfig} onSort={handleSort} />
                                <SortableHeader columnKey="organNeeded" label={t('organ_needed')} sortConfig={sortConfig} onSort={handleSort} />
                                <SortableHeader columnKey="latestReadingDate" label={t('last_reading_date')} sortConfig={sortConfig} onSort={handleSort} />
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedPatients.map(p => (
                                <tr key={p.id} className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                                    <td className="p-3 font-medium">
                                        <Link to={`/patient/${p.id}`} className="text-[#6E5DCF] dark:text-[#C27DFC] hover:underline">
                                            {p.name}
                                        </Link>
                                    </td>
                                    <td className="p-3">{p.age}</td>
                                    <td className="p-3">{t(p.gender.toLowerCase())}</td>
                                    <td className="p-3">
                                        <span className={`px-2 py-1 text-xs text-white rounded-full ${getStatusColor(p.alertStatus)}`}>
                                            {t((p.alertStatus || 'None').toLowerCase().replace(/ /g, '_'))}
                                        </span>
                                    </td>
                                    <td className="p-3">{t((p.organNeeded || 'None').toLowerCase())}</td>
                                    <td className="p-3 font-mono text-sm">{p.latestReadingDate ? format(parseISO(p.latestReadingDate), 'PP') : 'N/A'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {paginatedPatients.length === 0 && (
                     <div className="text-center py-10">
                        <p className="text-[#6E5DCF] dark:text-[#C27DFC]">{t('no_patients_found')}</p>
                    </div>
                )}

                <div className="flex items-center justify-between pt-4">
                    <div className="text-sm text-gray-600 dark:text-gray-400">
                        Page {currentPage} of {totalPages}
                    </div>
                    <div className="flex items-center gap-2">
                         <Select value={rowsPerPage} onChange={e => { setRowsPerPage(Number(e.target.value)); setCurrentPage(1); }} className="w-24">
                            <option value={10}>10 / page</option>
                            <option value={20}>20 / page</option>
                            <option value={50}>50 / page</option>
                        </Select>
                        <Button variant="secondary" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>
                            <ChevronLeft size={16} />
                        </Button>
                        <Button variant="secondary" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>
                             <ChevronRight size={16} />
                        </Button>
                    </div>
                </div>
            </Card>
        </PageWrapper>
    );
};

export default PatientTable;
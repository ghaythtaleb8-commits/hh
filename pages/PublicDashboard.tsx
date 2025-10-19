import React, { useState, useEffect, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { DataStateContext } from '../contexts/AppContext';
import { Card, PageWrapper, Skeleton } from '../components/ui';
import { VitalsTrendChart } from '../components/Charts';
import { Users, HeartPulse, Building } from 'lucide-react';
import type { Patient, VitalSign } from '../types';
import { subDays, isAfter, format, startOfDay } from 'date-fns';

// Skeleton loader for the public dashboard page
const PublicDashboardSkeleton = () => (
    <PageWrapper>
        <div className="p-4 md:p-6 lg:p-8">
            <Skeleton className="h-8 w-1/3 mx-auto mb-6" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
                {[...Array(3)].map((_, i) => (
                    <Card key={i} className="flex items-center p-4">
                        <Skeleton className="w-12 h-12 rounded-full mr-4" />
                        <div className="flex-1">
                            <Skeleton className="h-4 w-1/2 mb-2" />
                            <Skeleton className="h-6 w-1/3" />
                        </div>
                    </Card>
                ))}
            </div>
            <Card className="mb-6">
                <Skeleton className="h-6 w-1/4 mb-4" />
                <Skeleton className="h-[300px] w-full" />
            </Card>
            <Card>
                <Skeleton className="h-6 w-1/4 mb-4" />
                <div className="space-y-2">
                    {[...Array(4)].map((_, i) => (
                        <Skeleton key={i} className="h-8 w-full" />
                    ))}
                </div>
            </Card>
        </div>
    </PageWrapper>
);

// Memoized StatCard component to prevent unnecessary re-renders
const StatCard = React.memo(({ icon, title, value }: { icon: React.ReactNode; title: string; value: string | number }) => (
    <Card className="flex items-center p-4">
        <div className="p-3 rounded-full bg-[#6E5DCF]/20 text-[#6E5DCF] dark:text-[#C27DFC] mr-4">{icon}</div>
        <div>
            <p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80">{title}</p>
            <p className="text-2xl font-bold text-[#243B67] dark:text-[#EAEBED]">{value}</p>
        </div>
    </Card>
));

const PublicDashboard = () => {
    const { t } = useTranslation();
    const dataState = useContext(DataStateContext);
    const [isLoading, setIsLoading] = useState(true);
    const [publicData, setPublicData] = useState<{
        totalPatients: number;
        organsNeeded: number;
        hospitalsCount: number;
        aggregatedVitals: { date: string, heartRate: number, spo2: number }[];
        patientsByHospital: { name: string, count: number }[];
    } | null>(null);

    useEffect(() => {
        // Simulate fetching initial public data
        const timer = setTimeout(() => {
            if (dataState) {
                const totalPatients = dataState.patients.length;
                const organsNeeded = dataState.patients.filter(p => p.organNeeded && p.organNeeded !== 'None').length;
                
                const hospitals = dataState.patients.reduce((acc: Record<string, number>, patient: Patient) => {
                    acc[patient.hospitalName] = (acc[patient.hospitalName] || 0) + 1;
                    return acc;
                }, {} as Record<string, number>);

                const patientsByHospital = Object.entries(hospitals)
                    // FIX: Explicitly type the arguments of the map callback function to resolve a type inference issue with Object.entries. This ensures that 'count' is correctly identified as a number for the subsequent sort operation, fixing the arithmetic operation error.
                    .map(([name, count]: [string, number]) => ({ name, count }))
                    .sort((a, b) => b.count - a.count);

                const hospitalsCount = Object.keys(hospitals).length;

                // Aggregate vitals for the last 30 days to show a trend
                const endDate = new Date();
                const startDate = startOfDay(subDays(endDate, 29));

                const recentVitals = dataState.vitals.filter(v => {
                    const readingDate = new Date(v.date);
                    return isAfter(readingDate, startDate);
                });

                const aggregatedByDay: Record<string, { hr: number[], spo2: number[] }> = {};

                recentVitals.forEach((vital: VitalSign) => {
                    const day = format(startOfDay(new Date(vital.date)), 'yyyy-MM-dd');
                    if (!aggregatedByDay[day]) {
                        aggregatedByDay[day] = { hr: [], spo2: [] };
                    }
                    if (vital.heartRate > 0) aggregatedByDay[day].hr.push(vital.heartRate);
                    if (vital.spo2 > 0) aggregatedByDay[day].spo2.push(vital.spo2);
                });

                const getAvg = (arr: number[]) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

                const chartData = Object.keys(aggregatedByDay).map(day => {
                    const dayData = aggregatedByDay[day];
                    return {
                        date: day,
                        heartRate: getAvg(dayData.hr),
                        spo2: getAvg(dayData.spo2),
                    };
                }).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

                setPublicData({
                    totalPatients,
                    organsNeeded,
                    hospitalsCount,
                    aggregatedVitals: chartData,
                    patientsByHospital,
                });
            }
            setIsLoading(false);
        }, 1200); // Simulate network delay

        return () => clearTimeout(timer);
    }, [dataState]);

    if (isLoading) {
        return <PublicDashboardSkeleton />;
    }

    if (!publicData) {
        return (
            <PageWrapper>
                <div className="flex items-center justify-center h-screen">
                    <p className="text-lg text-red-500">Failed to load public dashboard data.</p>
                </div>
            </PageWrapper>
        );
    }
    
    return (
        <PageWrapper>
            <div className="p-4 md:p-6 lg:p-8">
                <h1 className="text-3xl font-bold mb-6 text-center text-[#243B67] dark:text-[#EAEBED]">
                    {t('dashboard')}
                </h1>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
                    <StatCard icon={<Users />} title={t('total_patients')} value={publicData.totalPatients} />
                    <StatCard icon={<HeartPulse />} title={t('organ_needed')} value={publicData.organsNeeded} />
                    <StatCard icon={<Building />} title={t('hospital_name')} value={publicData.hospitalsCount} />
                </div>

                <Card className="mb-6">
                    <h3 className="text-lg font-semibold text-[#243B67] dark:text-[#EAEBED] mb-4">{t('daily_average_vitals_30_days')}</h3>
                    <VitalsTrendChart data={publicData.aggregatedVitals} />
                </Card>
                
                <Card>
                    <h3 className="text-lg font-semibold text-[#243B67] dark:text-[#EAEBED] mb-4">{t('patients')}</h3>
                    <div className="overflow-x-auto max-h-80">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-[#6E5DCF]/50 dark:border-[#6E5DCF]/50 sticky top-0 bg-[#EAEBED]/80 dark:bg-[#243B67]/80 backdrop-blur-sm">
                                    <th className="p-2">{t('hospital_name')}</th>
                                    <th className="p-2 text-right">{t('total_patients')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {publicData.patientsByHospital.map((hospital) => (
                                    <tr key={hospital.name} className="border-b border-[#EAEBED]/50 dark:border-[#6E5DCF]/20 hover:bg-[#6E5DCF]/5 dark:hover:bg-[#6E5DCF]/10">
                                        <td className="p-2 font-medium">{hospital.name}</td>
                                        <td className="p-2 text-right font-mono font-semibold">{hospital.count}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
        </PageWrapper>
    );
};

export default PublicDashboard;

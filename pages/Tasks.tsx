import React, { useState, useContext, useMemo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { DataStateContext, DataDispatchContext, ToastContext } from '../contexts/AppContext';
import { Card, Button, Input, Modal, PageWrapper, Select, Textarea } from '../components/ui';
import { Plus, Edit, Trash2 } from 'lucide-react';
import type { Task, TaskStatus, Priority } from '../types';
import { format, parseISO, isBefore, isToday, isTomorrow, startOfToday, addDays, isWithinInterval } from 'date-fns';

const priorityOptions: Priority[] = ['Low', 'Medium', 'High'];
const statusOptions: TaskStatus[] = ['To Do', 'In Progress', 'Done'];

const getPriorityColor = (priority: Priority) => {
    switch (priority) {
        case 'High': return 'border-red-500';
        case 'Medium': return 'border-amber-500';
        case 'Low': return 'border-sky-500';
        default: return 'border-slate-400';
    }
};

const getStatusColor = (status: TaskStatus) => {
    switch (status) {
        case 'To Do': return 'bg-slate-400/80';
        case 'In Progress': return 'bg-sky-500/80';
        case 'Done': return 'bg-emerald-500/80';
        default: return 'bg-slate-400/80';
    }
};

// New component to show a badge indicating the status of the selected due date.
// مكون جديد لعرض شارة تشير إلى حالة تاريخ الاستحقاق المحدد.
const DateStatusIndicator = ({ dueDateString }: { dueDateString: string }) => {
    const { t } = useTranslation();
    if (!dueDateString) return null;

    const dueDate = parseISO(dueDateString);
    const today = startOfToday();

    let statusText = '';
    let statusColor = '';

    if (isBefore(dueDate, today)) {
        statusText = t('overdue');
        statusColor = 'bg-red-200 text-red-800 dark:bg-red-900/50 dark:text-red-300';
    } else if (isToday(dueDate)) {
        statusText = t('due_today');
        statusColor = 'bg-amber-200 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300';
    } else if (isWithinInterval(dueDate, { start: addDays(today, 1), end: addDays(today, 2) })) {
        statusText = t('due_soon');
        statusColor = 'bg-sky-200 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300';
    }

    if (!statusText) return null;

    return (
        <span className={`ms-2 px-2 py-1 text-xs font-semibold rounded-full whitespace-nowrap ${statusColor}`}>
            {statusText}
        </span>
    );
};

const TaskForm: React.FC<{
    task?: Task | null;
    onSave: (data: any) => void;
    onCancel: () => void;
}> = ({ task, onSave, onCancel }) => {
    const { t } = useTranslation();
    const [formData, setFormData] = useState({
        title: task?.title || '',
        description: task?.description || '',
        dueDate: task ? format(parseISO(task.dueDate), 'yyyy-MM-dd') : '',
        priority: task?.priority || 'Medium',
        status: task?.status || 'To Do',
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave(formData);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label htmlFor="task-title" className="block text-sm font-medium mb-1">{t('title')}</label>
                <Input id="task-title" name="title" value={formData.title} onChange={handleChange} required />
            </div>
            <div>
                <label htmlFor="task-description" className="block text-sm font-medium mb-1">{t('description')}</label>
                <Textarea id="task-description" name="description" value={formData.description} onChange={handleChange} required />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label htmlFor="task-dueDate" className="block text-sm font-medium mb-1">{t('due_date')}</label>
                    <div className="flex items-center">
                        <Input id="task-dueDate" name="dueDate" type="date" value={formData.dueDate} onChange={handleChange} required className="flex-grow" />
                        <DateStatusIndicator dueDateString={formData.dueDate} />
                    </div>
                </div>
                <div>
                    <label htmlFor="task-priority" className="block text-sm font-medium mb-1">{t('priority')}</label>
                    <Select id="task-priority" name="priority" value={formData.priority} onChange={handleChange}>
                        {priorityOptions.map(p => <option key={p} value={p}>{t(p.toLowerCase())}</option>)}
                    </Select>
                </div>
            </div>
             <div>
                <label htmlFor="task-status" className="block text-sm font-medium mb-1">{t('status')}</label>
                <Select id="task-status" name="status" value={formData.status} onChange={handleChange}>
                    {statusOptions.map(s => <option key={s} value={s}>{t(s.toLowerCase().replace(/ /g, '_'))}</option>)}
                </Select>
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t border-[#6E5DCF]/30 dark:border-[#6E5DCF]/50">
                <Button type="button" variant="secondary" onClick={onCancel}>{t('cancel')}</Button>
                <Button type="submit">{t('save')}</Button>
            </div>
        </form>
    );
};

const TASKS_FILTERS_KEY = 'biomed_tasks_filters';
const TASKS_SORT_KEY = 'biomed_tasks_sort';


const Tasks = () => {
    const { t } = useTranslation();
    const dataState = useContext(DataStateContext);
    const dispatch = useContext(DataDispatchContext);
    const toastContext = useContext(ToastContext);

    const [filters, setFilters] = useState(() => {
        try {
            const savedFilters = localStorage.getItem(TASKS_FILTERS_KEY);
            return savedFilters ? JSON.parse(savedFilters) : {
                status: 'All',
                priority: 'All',
                searchTerm: '',
            };
        } catch (error) {
            console.error("Failed to parse filters from localStorage", error);
            return { status: 'All', priority: 'All', searchTerm: '' };
        }
    });

    const [sort, setSort] = useState(() => {
        return localStorage.getItem(TASKS_SORT_KEY) || 'dueDate_asc';
    });
    
    const [isModalOpen, setModalOpen] = useState(false);
    const [isDeleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    if (!dataState || !dispatch || !toastContext) {
        return <PageWrapper><p>Loading...</p></PageWrapper>;
    }
    const { showToast } = toastContext;
    
    useEffect(() => {
        localStorage.setItem(TASKS_FILTERS_KEY, JSON.stringify(filters));
    }, [filters]);

    useEffect(() => {
        localStorage.setItem(TASKS_SORT_KEY, sort);
    }, [sort]);


    const handleFilterChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFilters(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const filteredAndSortedTasks = useMemo(() => {
        if (!dataState?.tasks) return [];
        let tasks = dataState.tasks.filter(task =>
            (filters.status === 'All' || task.status === filters.status) &&
            (filters.priority === 'All' || task.priority === filters.priority) &&
            (task.title.toLowerCase().includes(filters.searchTerm.toLowerCase()) ||
             task.description.toLowerCase().includes(filters.searchTerm.toLowerCase()))
        );

        const [key, direction] = sort.split('_');
        tasks.sort((a, b) => {
            let valA, valB;
            if (key === 'dueDate') {
                valA = parseISO(a.dueDate).getTime();
                valB = parseISO(b.dueDate).getTime();
            } else if (key === 'priority') {
                const priorityOrder = { 'High': 3, 'Medium': 2, 'Low': 1 };
                valA = priorityOrder[a.priority];
                valB = priorityOrder[b.priority];
            } else { // title
                valA = a.title.toLowerCase();
                valB = b.title.toLowerCase();
            }

            if (valA < valB) return direction === 'asc' ? -1 : 1;
            if (valA > valB) return direction === 'asc' ? 1 : -1;
            return 0;
        });

        return tasks;
    }, [dataState?.tasks, filters, sort]);

    const handleAddTask = () => { setSelectedTask(null); setModalOpen(true); };
    const handleEditTask = (task: Task) => { setSelectedTask(task); setModalOpen(true); };
    const handleDeleteTask = (task: Task) => { setSelectedTask(task); setDeleteConfirmOpen(true); };

    const confirmDelete = () => {
        if (selectedTask) {
            dispatch({ type: 'DELETE_TASK', payload: selectedTask.id });
            showToast(t('task_deleted_message'), 'success');
            setDeleteConfirmOpen(false);
            setSelectedTask(null);
        }
    };

    const handleSaveTask = (data: any) => {
        const taskId = selectedTask?.id || `t${Date.now()}`;
        const taskData: Task = {
            ...data,
            id: taskId,
            dueDate: new Date(data.dueDate).toISOString(),
        };

        dispatch({
            type: selectedTask ? 'UPDATE_TASK' : 'ADD_TASK',
            payload: taskData,
        });
        showToast(selectedTask ? t('task_updated_message') : t('task_added_message'), 'success');
        setModalOpen(false);
        setSelectedTask(null);
    };

    return (
        <PageWrapper>
            <Card className="mb-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                        <label htmlFor="task-search" className="block text-sm font-medium text-[#243B67]/90 dark:text-[#EAEBED]/90 mb-1">{t('search_tasks_label')}</label>
                        <Input id="task-search" name="searchTerm" placeholder={t('search_tasks')} value={filters.searchTerm} onChange={handleFilterChange} />
                    </div>
                    <div>
                        <label htmlFor="task-status-filter" className="block text-sm font-medium text-[#243B67]/90 dark:text-[#EAEBED]/90 mb-1">{t('status')}</label>
                        <Select id="task-status-filter" name="status" value={filters.status} onChange={handleFilterChange}>
                            <option value="All">{t('all_statuses')}</option>
                            {statusOptions.map(s => <option key={s} value={s}>{t(s.toLowerCase().replace(/ /g, '_'))}</option>)}
                        </Select>
                    </div>
                    <div>
                        <label htmlFor="task-priority-filter" className="block text-sm font-medium text-[#243B67]/90 dark:text-[#EAEBED]/90 mb-1">{t('priority')}</label>
                        <Select id="task-priority-filter" name="priority" value={filters.priority} onChange={handleFilterChange}>
                            <option value="All">{t('all_priorities')}</option>
                            {priorityOptions.map(p => <option key={p} value={p}>{t(p.toLowerCase())}</option>)}
                        </Select>
                    </div>
                    <div>
                        <label htmlFor="task-sort" className="block text-sm font-medium text-[#243B67]/90 dark:text-[#EAEBED]/90 mb-1">{t('sort_by')}</label>
                        <Select id="task-sort" value={sort} onChange={e => setSort(e.target.value)}>
                            <optgroup label={t('sort_by_due_date')}>
                                <option value="dueDate_asc">{t('sort_due_date_asc')}</option>
                                <option value="dueDate_desc">{t('sort_due_date_desc')}</option>
                            </optgroup>
                            <optgroup label={t('sort_by_priority')}>
                                <option value="priority_desc">{t('sort_priority_desc')}</option>
                                <option value="priority_asc">{t('sort_priority_asc')}</option>
                            </optgroup>
                            <optgroup label={t('sort_by_title')}>
                                <option value="title_asc">{t('sort_title_asc')}</option>
                            </optgroup>
                        </Select>
                    </div>
                </div>
            </Card>

            <div className="flex justify-end items-center mb-6">
                <Button onClick={handleAddTask}><Plus size={20} className="me-2" />{t('add_task')}</Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredAndSortedTasks.map(task => {
                    const dueDate = parseISO(task.dueDate);
                    const today = startOfToday();
                    const isOverdue = isBefore(dueDate, today);
                    const isDueToday = isToday(dueDate);
                    const isDueSoon = isTomorrow(dueDate);

                    return (
                        <Card key={task.id} className={`flex flex-col border-l-4 ${getPriorityColor(task.priority)}`}>
                            <div className="flex justify-between items-start mb-2">
                                <h3 className="text-lg font-bold">{task.title}</h3>
                                <span className={`px-2 py-1 text-xs text-white rounded-full ${getStatusColor(task.status)}`}>
                                    {t(task.status.toLowerCase().replace(/ /g, '_'))}
                                </span>
                            </div>
                            <p className="text-sm text-[#243B67]/80 dark:text-[#EAEBED]/80 flex-grow mb-4">{task.description}</p>
                            <div className={`flex items-center text-xs mb-4 ${isOverdue ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-[#243B67]/70 dark:text-[#EAEBED]/70'}`}>
                                <span className="me-2">{t('due_date')}: {format(dueDate, 'PPP')}</span>
                                {isOverdue && (
                                    <span className="px-2 py-0.5 text-xs font-semibold text-red-800 bg-red-200 dark:bg-red-900/50 dark:text-red-300 rounded-full">{t('overdue')}</span>
                                )}
                                {isDueToday && (
                                    <span className="px-2 py-0.5 text-xs font-semibold text-amber-800 bg-amber-200 dark:bg-amber-900/50 dark:text-amber-300 rounded-full">{t('due_today')}</span>
                                )}
                                {isDueSoon && (
                                    <span className="px-2 py-0.5 text-xs font-semibold text-sky-800 bg-sky-200 dark:bg-sky-900/50 dark:text-sky-300 rounded-full">{t('due_soon')}</span>
                                )}
                            </div>
                            <div className="flex justify-end gap-2 mt-auto">
                                <Button variant="secondary" size="sm" onClick={() => handleEditTask(task)}><Edit size={16} /></Button>
                                <Button variant="secondary" size="sm" onClick={() => handleDeleteTask(task)} className="text-red-500 hover:bg-red-100 dark:hover:bg-red-900/50"><Trash2 size={16} /></Button>
                            </div>
                        </Card>
                    );
                })}
            </div>

            {filteredAndSortedTasks.length === 0 && (
                <div className="text-center py-10">
                    <p className="text-[#6E5DCF] dark:text-[#C27DFC]">{t('no_tasks_found')}</p>
                </div>
            )}

            <Modal isOpen={isModalOpen} onClose={() => setModalOpen(false)} title={selectedTask ? t('edit_task') : t('add_task')}>
                <TaskForm task={selectedTask} onSave={handleSaveTask} onCancel={() => setModalOpen(false)} />
            </Modal>
            
            <Modal isOpen={isDeleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)} title={t('confirm_deletion')}>
                <p>{t('confirm_delete_task_message', { title: selectedTask?.title })}</p>
                <div className="flex justify-end gap-2 mt-4">
                    <Button variant="secondary" onClick={() => setDeleteConfirmOpen(false)}>{t('cancel')}</Button>
                    <Button onClick={confirmDelete} className="bg-red-600 hover:bg-red-700 focus:ring-red-500">{t('delete')}</Button>
                </div>
            </Modal>
        </PageWrapper>
    );
};

export default Tasks;
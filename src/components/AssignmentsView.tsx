import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  StudyTask,
  Subject,
  TaskPriority,
  getColorTheme,
} from '../types/timetable';

interface AssignmentsViewProps {
  subjects: Subject[];
  tasks: StudyTask[];
  selectedSubjectFilter: string;
  onAddTask: () => void;
  onEditTask: (task: StudyTask) => void;
  onToggleTask: (task: StudyTask) => void;
  onDeleteTask: (task: StudyTask) => void;
}

const PRIORITY_STYLE: Record<TaskPriority, string> = {
  High: 'text-rose-700 dark:text-rose-400 font-semibold',
  Normal: 'text-slate-700 dark:text-slate-300 font-medium',
  Low: 'text-slate-500 dark:text-slate-400 font-normal',
};

export const AssignmentsView: React.FC<AssignmentsViewProps> = ({
  subjects,
  tasks,
  selectedSubjectFilter,
  onAddTask,
  onEditTask,
  onToggleTask,
  onDeleteTask,
}) => {
  const [statusFilter, setStatusFilter] = useState<'pending' | 'completed' | 'all'>('pending');
  const [search, setSearch] = useState('');

  const subjectMap = useMemo(
    () => new Map(subjects.map((sub) => [sub.id, sub])),
    [subjects],
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...tasks]
      .filter((t) => {
        if (selectedSubjectFilter !== 'all' && t.subjectId !== selectedSubjectFilter) {
          return false;
        }
        if (statusFilter === 'pending' && t.completed) return false;
        if (statusFilter === 'completed' && !t.completed) return false;
        if (q) {
          const sub = subjectMap.get(t.subjectId);
          const match =
            t.title.toLowerCase().includes(q) ||
            (sub?.name.toLowerCase().includes(q) ?? false) ||
            (sub?.code.toLowerCase().includes(q) ?? false);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [tasks, selectedSubjectFilter, statusFilter, search, subjectMap]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
            Assignments & Exam Deadlines
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Track problem sets, essays, and exam preparation checkpoints across your courses.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddTask}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Assignment</span>
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg self-start">
          {(
            [
              { id: 'pending', label: 'Pending' },
              { id: 'completed', label: 'Completed' },
              { id: 'all', label: 'All' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === item.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search deadlines..."
            aria-label="Search assignments"
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {tasks.length === 0
                ? 'No assignments logged yet.'
                : 'No assignments match the active filter.'}
            </p>
            <button
              type="button"
              onClick={onAddTask}
              className="px-4 py-2 text-xs font-medium btn-accent rounded-lg transition-colors"
            >
              Add Assignment
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <th className="py-3 pl-5 pr-2 w-10">Done</th>
                  <th className="py-3 px-4">Assignment</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4 text-right">Due Date</th>
                  <th className="py-3 pl-2 pr-5 text-right w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filteredTasks.map((task) => {
                  const sub = subjectMap.get(task.subjectId);
                  const theme = getColorTheme(sub?.color);
                  return (
                    <tr
                      key={task.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-2">
                        <button
                          type="button"
                          aria-label={
                            task.completed
                              ? `Mark ${task.title} incomplete`
                              : `Mark ${task.title} completed`
                          }
                          onClick={() => onToggleTask(task)}
                          className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${
                            task.completed
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-transparent hover:border-slate-500'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-medium ${
                            task.completed
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-xs shrink-0 ${theme.swatch}`}
                            aria-hidden="true"
                          />
                          <span>{sub?.code || sub?.name || 'Course'}</span>
                        </span>
                      </td>
                      <td className={`py-3 px-4 text-xs ${PRIORITY_STYLE[task.priority]}`}>
                        {task.priority}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {task.dueDate}
                      </td>
                      <td className="py-3 pl-2 pr-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Edit ${task.title}`}
                            onClick={() => onEditTask(task)}
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${task.title}`}
                            onClick={() => onDeleteTask(task)}
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

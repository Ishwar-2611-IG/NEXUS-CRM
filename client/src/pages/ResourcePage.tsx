import { useEffect, useRef, useState, type FormEvent, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Check, Pencil, Plus, Search, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

type Resource = 'leads' | 'contacts' | 'companies' | 'deals' | 'tasks';
type Field = { name: string; label: string; type?: string; required?: boolean; options?: string[] };

const config: Record<
  Resource,
  { title: string; singular: string; description: string; fields: Field[]; columns: string[] }
> = {
  leads: {
    title: 'Leads',
    singular: 'lead',
    description: 'Capture, qualify, and prioritize potential customers.',
    fields: [
      { name: 'firstName', label: 'First name', required: true },
      { name: 'lastName', label: 'Last name', required: true },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'phone', label: 'Phone' },
      { name: 'companyName', label: 'Company' },
      {
        name: 'source',
        label: 'Source',
        options: ['WEBSITE', 'REFERRAL', 'LINKEDIN', 'CAMPAIGN', 'OTHER'],
      },
      {
        name: 'status',
        label: 'Status',
        options: ['NEW', 'CONTACTED', 'QUALIFIED', 'UNQUALIFIED', 'CONVERTED'],
      },
      { name: 'estimatedValue', label: 'Estimated value (INR)', type: 'number' },
      { name: 'notes', label: 'Notes' },
    ],
    columns: ['firstName', 'lastName', 'email', 'companyName', 'status', 'source'],
  },
  contacts: {
    title: 'Contacts',
    singular: 'contact',
    description: 'Build a complete view of the people behind every relationship.',
    fields: [
      { name: 'firstName', label: 'First name', required: true },
      { name: 'lastName', label: 'Last name', required: true },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'phone', label: 'Phone' },
      { name: 'title', label: 'Job title' },
      { name: 'companyId', label: 'Company ID (optional)' },
    ],
    columns: ['firstName', 'lastName', 'email', 'phone', 'title'],
  },
  companies: {
    title: 'Companies',
    singular: 'company',
    description: 'Keep company profiles and customer organizations in one place.',
    fields: [
      { name: 'name', label: 'Company name', required: true },
      { name: 'website', label: 'Website' },
      { name: 'industry', label: 'Industry' },
      {
        name: 'size',
        label: 'Company size',
        options: [
          'SIZE_1_10',
          'SIZE_11_50',
          'SIZE_51_200',
          'SIZE_201_500',
          'SIZE_501_PLUS',
          'UNKNOWN',
        ],
      },
    ],
    columns: ['name', 'website', 'industry', 'size'],
  },
  deals: {
    title: 'Deals',
    singular: 'deal',
    description: 'Track opportunities from first conversation to close.',
    fields: [
      { name: 'title', label: 'Deal name', required: true },
      { name: 'amount', label: 'Amount', type: 'number', required: true },
      { name: 'currency', label: 'Currency code (default INR)' },
      {
        name: 'stage',
        label: 'Stage',
        options: ['QUALIFICATION', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'],
      },
      { name: 'probability', label: 'Probability %', type: 'number' },
      { name: 'expectedCloseDate', label: 'Expected close date', type: 'datetime-local' },
      { name: 'companyId', label: 'Company ID (optional)' },
      { name: 'contactId', label: 'Contact ID (optional)' },
    ],
    columns: ['title', 'amount', 'stage', 'probability', 'createdAt'],
  },
  tasks: {
    title: 'Tasks',
    singular: 'task',
    description: 'Keep follow-ups, calls, and important next steps moving.',
    fields: [
      { name: 'title', label: 'Task title', required: true },
      { name: 'description', label: 'Description' },
      { name: 'priority', label: 'Priority', options: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] },
      { name: 'status', label: 'Status', options: ['TODO', 'IN_PROGRESS', 'DONE', 'CANCELLED'] },
      { name: 'dueAt', label: 'Due date', type: 'datetime-local' },
    ],
    columns: ['title', 'status', 'priority', 'dueAt'],
  },
};

const statusTone = (column: string, value: unknown) => {
  if (!['status', 'stage', 'priority'].includes(column)) return 'bg-sage-50 text-sage-700';
  const key = String(value ?? '').toUpperCase();
  if (['WON', 'DONE', 'QUALIFIED', 'CONVERTED'].includes(key)) return 'bg-[#DCFCE7] text-[#166534]';
  if (['LOST', 'URGENT', 'UNQUALIFIED'].includes(key)) return 'bg-[#FEE2E2] text-[#991B1B]';
  if (['CONTACTED', 'QUALIFICATION', 'PROPOSAL', 'NEGOTIATION', 'IN_PROGRESS', 'HIGH', 'MEDIUM'].includes(key)) return 'bg-[#FEF3C7] text-[#92400E]';
  if (['NEW', 'TODO'].includes(key)) return 'bg-[#DBEAFE] text-[#1E40AF]';
  return 'bg-sage-50 text-sage-700';
};
const displayValue = (value: string) => value.replaceAll('_', ' ').toLowerCase();

export function ResourcePage({ resource }: { resource: Resource }) {
  const meta = config[resource];
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (modalOpen) dialog.current?.showModal();
  }, [modalOpen]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});

  const {
    data: result,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: [resource, user?.orgId, user?.id, search, page],
    queryFn: async ({ signal }) =>
      (await api.get(`/${resource}`, { signal, params: { search, page, limit: 50 } })).data as {
        data: Array<Record<string, any>>;
        meta: { pages: number; total: number };
      },
  });

  useEffect(() => {
    if (result && page > Math.max(1, result.meta.pages)) {
      setPage(Math.max(1, result.meta.pages));
    }
  }, [result, page]);

  const data = result?.data;
  const saveMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string | null; payload: Record<string, unknown> }) =>
      id ? api.patch(`/${resource}/${id}`, payload) : api.post(`/${resource}`, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [resource] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setModalOpen(false);
      setEditingId(null);
      setForm({});
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/${resource}/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [resource] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const initialForm = useRef<Record<string, string>>({});
  function openCreate() {
    saveMutation.reset();
    setEditingId(null);
    setForm({});
    setModalOpen(true);
  }
  function openEdit(row: Record<string, any>) {
    saveMutation.reset();
    const values: Record<string, string> = {};
    for (const field of meta.fields) {
      const value = row[field.name];
      if (value !== undefined && value !== null) {
        values[field.name] =
          field.type === 'datetime-local'
            ? new Date(new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60_000)
                .toISOString()
                .slice(0, 16)
            : String(value);
      }
    }
    setEditingId(row.id);
    initialForm.current = values;
    setForm(values);
    setModalOpen(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const payload: Record<string, unknown> = Object.fromEntries(
      Object.entries(form).filter(
        ([key, value]) => !editingId || value !== initialForm.current[key],
      ),
    );
    for (const key of ['estimatedValue', 'amount', 'probability']) {
      if (payload[key] !== undefined && payload[key] !== '') payload[key] = Number(payload[key]);
      if (payload[key] === '') delete payload[key];
    }
    for (const key of ['expectedCloseDate', 'dueAt']) {
      if (typeof payload[key] === 'string' && payload[key])
        payload[key] = new Date(payload[key]).toISOString();
      if (payload[key] === '') payload[key] = null;
    }
    for (const key of Object.keys(payload)) {
      if (payload[key] !== '') continue;
      if (!editingId || meta.fields.find((field) => field.name === key)?.options)
        delete payload[key];
      else if (key === 'companyId' || key === 'contactId') payload[key] = null;
    }
    if (editingId && Object.keys(payload).length === 0) {
      setModalOpen(false);
      return;
    }
    saveMutation.mutate({ id: editingId, payload });
  }

  function archiveRecord(id: string) {
    if (window.confirm(`Archive this ${meta.singular}? It will no longer appear in active lists.`))
      archiveMutation.mutate(id);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-[.14em] text-sage-700">
            Customer workspace
          </div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight">{meta.title}</h2>
          <p className="mt-2 text-sm text-muted">{meta.description}</p>
        </div>
        <button
          onClick={openCreate}
          className="flex w-fit items-center justify-center gap-2 rounded-xl bg-sage-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#234742]"
        >
          <Plus size={16} /> Add {meta.singular}
        </button>
      </div>

      <div className="overflow-hidden rounded-[20px] border border-line bg-white shadow-soft">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={search}
              aria-label={'Search ' + meta.title.toLowerCase()}
              maxLength={80}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder={`Search ${meta.title.toLowerCase()}…`}
              className="w-full rounded-xl border border-line bg-canvas py-2.5 pl-9 pr-3 text-xs outline-none focus:border-sage-500"
            />
          </div>
          <div className="flex items-center gap-3 text-xs">
            <button
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
              className="disabled:opacity-40"
            >
              Previous
            </button>
            <span aria-live="polite">
              Page {page}
              {result ? ` · ${result.meta.total} records` : ''}
            </span>
            <button
              disabled={!result || page >= result.meta.pages}
              onClick={() => setPage(page + 1)}
              className="disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>

        {isError ? (
          <div role="alert" className="p-10 text-center text-sm text-red-600">
            Unable to load {meta.title.toLowerCase()}.
            <button type="button" onClick={() => void refetch()} className="ml-2 font-bold underline">Retry</button>
          </div>
        ) : isLoading ? (
          <div className="p-10 text-center text-sm text-muted">
            Loading {meta.title.toLowerCase()}…
          </div>
        ) : !data?.length ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-sage-50 text-sage-700">
              <Plus size={20} />
            </div>
            <div className="font-display text-base font-bold">
              {search || page > 1 ? 'No matching records' : 'Nothing here yet'}
            </div>
            <p className="mt-1 text-xs text-muted">
              Create your first {meta.singular} to get started.
            </p>
            <button
              onClick={openCreate}
              className="mt-4 text-xs font-bold text-sage-700 hover:underline"
            >
              Add {meta.singular}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead className="bg-[#EBF0EC]">
                <tr>
                  {meta.columns.map((column) => (
                    <th
                      key={column}
                      className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-[.10em] text-sage-700"
                    >
                      {column
                        .replace(/[A-Z]/g, (match) => ` ${match}`)
                        .replace(/([a-z])([A-Z])/g, '$1 $2')}
                    </th>
                  ))}
                  <th className="px-5 py-3 text-right text-[10px] font-bold uppercase tracking-[.12em] text-muted">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F5F8F6]">
                    {meta.columns.map((column) => (
                      <td key={column} className="max-w-[220px] truncate px-5 py-4 text-[13px]">
                        {column === 'createdAt' ? (
                          new Date(row[column]).toLocaleDateString()
                        ) : column === 'dueAt' ? (
                          row[column] ? (
                            new Date(row[column]).toLocaleDateString()
                          ) : (
                            '—'
                          )
                        ) : column === 'amount' || column === 'estimatedValue' ? (
                          new Intl.NumberFormat('en-IN', {
                            style: 'currency',
                            currency: /^[A-Za-z]{3}$/.test(row.currency) ? row.currency : 'INR',
                            minimumFractionDigits: 0,
                            maximumFractionDigits: 2,
                          }).format(Number(row[column] || 0))
                        ) : ['status', 'stage', 'priority', 'source', 'size'].includes(column) ? (
                          <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${statusTone(column, row[column])}`}>
                            {displayValue(String(row[column] ?? '—'))}
                          </span>
                        ) : (
                          String(row[column] ?? '—')
                        )}
                      </td>
                    ))}
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <button
                          aria-label={`Edit ${meta.singular}`}
                          onClick={() => openEdit(row)}
                          className="rounded-lg p-2 text-muted hover:bg-sage-50 hover:text-sage-700"
                        >
                          <Pencil size={15} />
                        </button>
                        {user?.role !== 'SALES_REP' && (
                          <button
                            aria-label={`Archive ${meta.singular}`}
                            onClick={() => archiveRecord(row.id)}
                            disabled={archiveMutation.isPending}
                            className="rounded-lg p-2 text-muted hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                          >
                            <Archive size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(saveMutation.isError || archiveMutation.isError) && (
          <div
            role="alert"
            className="border-t border-red-100 bg-red-50 px-4 py-3 text-xs text-red-700"
          >
            {(saveMutation.error as any)?.response?.data?.error?.message ??
              (archiveMutation.error as any)?.response?.data?.error?.message ??
              'The operation could not be completed.'}
          </div>
        )}
      </div>

      {modalOpen && (
        <dialog
          ref={dialog}
          onCancel={(event) => {
            if (saveMutation.isPending) { event.preventDefault(); return; }
            setModalOpen(false);
            setEditingId(null);
          }}
          aria-labelledby="create-title"
          aria-describedby="record-dialog-description"
          className="record-dialog"
        >
          <header className="record-dialog-header">
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="record-dialog-icon" aria-hidden="true">
                {editingId ? <Pencil size={21} strokeWidth={1.8} /> : <Plus size={23} strokeWidth={1.8} />}
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[.17em] text-[#55776E]">Workspace / {meta.title}</p>
                <h3 id="create-title" className="mt-1 font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
                  {editingId ? 'Edit' : 'Add'} {meta.singular}
                </h3>
                <p id="record-dialog-description" className="mt-1.5 text-xs leading-relaxed text-muted sm:text-sm">
                  {editingId ? 'Update the information for this record.' : 'Add a new record to your customer workspace.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close"
              disabled={saveMutation.isPending}
              onClick={() => {
                setModalOpen(false);
                setEditingId(null);
              }}
              className="record-dialog-close"
            >
              <X size={18} strokeWidth={1.9} />
            </button>
          </header>
          <form onSubmit={submit} className="record-dialog-form">
            <div className="record-dialog-body">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[.14em] text-[#45685E]">Record details</p>
                <p className="text-[11px] text-muted"><span className="font-bold text-[#55776E]">*</span> Required fields</p>
              </div>
              <div className="record-dialog-grid">
                {meta.fields.map((field, index) => {
                  const wide = ['notes', 'description', 'website', 'title'].includes(field.name);
                  const multiline = ['notes', 'description'].includes(field.name);
                  const id = `record-${field.name}`;
                  const value = form[field.name] ?? '';
                  const onChange = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
                    setForm((current) => ({ ...current, [field.name]: event.target.value }));
                  return (
                    <div key={field.name} className={wide ? 'record-field record-field-wide' : 'record-field'}>
                      <label htmlFor={id} className="record-field-label">
                        {field.label}
                        {field.required && <span className="ml-1 text-[#3C7766]" aria-hidden="true">*</span>}
                      </label>
                      {field.options ? (
                        <select id={id} required={field.required} value={value} onChange={onChange} className="record-field-control">
                          <option value="">Select {field.label.toLowerCase()}</option>
                          {field.options.map((option) => (
                            <option key={option} value={option}>{displayValue(option)}</option>
                          ))}
                        </select>
                      ) : multiline ? (
                        <textarea id={id} rows={3} required={field.required} value={value} onChange={onChange} className="record-field-control record-field-textarea" placeholder={`Enter ${field.label.toLowerCase()}`} />
                      ) : (
                        <input
                          id={id}
                          autoFocus={index === 0}
                          required={field.required}
                          step={field.type === 'number' && field.name !== 'probability' ? '0.01' : undefined}
                          type={field.type ?? 'text'}
                          value={value}
                          onChange={onChange}
                          placeholder={field.type === 'datetime-local' ? undefined : `Enter ${field.label.toLowerCase()}`}
                          className="record-field-control"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
              {saveMutation.isError && (
                <div role="alert" className="mt-5 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {(saveMutation.error as any)?.response?.data?.error?.message ?? 'Unable to save record'}
                </div>
              )}
            </div>
            <footer className="record-dialog-footer">
              <p className="hidden text-xs text-muted sm:block">Changes apply to this workspace.</p>
              <div className="record-dialog-actions">
                <button
                  type="button"
                  disabled={saveMutation.isPending}
                  onClick={() => {
                    setModalOpen(false);
                    setEditingId(null);
                  }}
                  className="record-dialog-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="record-dialog-primary"
                >
                  {!saveMutation.isPending && <Check size={15} strokeWidth={2.1} aria-hidden="true" />}
                  {saveMutation.isPending ? 'Saving…' : editingId ? 'Save changes' : `Create ${meta.singular}`}
                </button>
              </div>
            </footer>
          </form>
        </dialog>
      )}
    </div>
  );
}

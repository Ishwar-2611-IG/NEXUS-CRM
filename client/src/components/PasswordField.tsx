import { useId, useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'id'> & { label: string };

export function PasswordField({ label, className = '', ...props }: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-xs font-bold text-ink">{label}</label>
      <div className="relative">
        <input {...props} id={id} type={visible ? 'text' : 'password'}
          className={`w-full rounded-xl border border-line bg-white px-4 py-3 pr-14 text-sm outline-none transition placeholder:text-[#858E83] focus:border-sage-500 focus:ring-4 focus:ring-sage-50 ${className}`} />
        <button type="button" aria-label={visible ? 'Hide password' : 'Show password'}
          aria-controls={id} onClick={() => setVisible((shown) => !shown)}
          className="absolute inset-y-1 right-1 grid w-11 place-items-center rounded-lg text-sage-700 transition hover:bg-sage-50 focus-visible:ring-2 focus-visible:ring-sage-500">
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}

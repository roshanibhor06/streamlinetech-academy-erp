import { useMemo, useState } from 'react';
import { Eye, EyeOff, GraduationCap, KeyRound, Plus, Trash2, Upload, X } from 'lucide-react';

const inputClass =
  'w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]';

const emptyEducation = () => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  level: '',
  institution: '',
  board: '',
  field: '',
  year: '',
  score: '',
});

const emptyForm = (branchName) => ({
  firstName: '',
  lastName: '',
  gender: '',
  dob: '',
  nationality: 'Indian',
  photoUrl: '',
  email: '',
  phone: '',
  alternatePhone: '',
  address: '',
  city: '',
  state: 'Maharashtra',
  pincode: '',
  guardianName: '',
  guardianPhone: '',
  github: '',
  linkedin: '',
  branchName,
  course: '',
  batch: '',
  enrollmentDate: new Date().toISOString().slice(0, 10),
  education: [emptyEducation()],
  username: '',
  password: '',
});

const generatePassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#';
  let password = 'St!';
  for (let i = 0; i < 7; i += 1) password += chars[Math.floor(Math.random() * chars.length)];
  return password;
};

export default function BranchOwnerAdmissionForm({ branchName, courses, batches, onSubmit, onClose }) {
  const [form, setForm] = useState(() => emptyForm(branchName));
  const [step, setStep] = useState(0);
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const STEPS = [
    '1. Personal',
    '2. Contact',
    '3. Course & Batch',
    '4. Education',
    '5. Login',
  ];

  const availableBatches = useMemo(
    () => batches.filter((batch) => batch.course === form.course),
    [batches, form.course],
  );

  const updateField = (field, value) => {
    setForm((current) => {
      const next = { ...current, [field]: value };
      if ((field === 'firstName' || field === 'lastName') && !usernameEdited) {
        const first = field === 'firstName' ? value : current.firstName;
        const last = field === 'lastName' ? value : current.lastName;
        next.username = `${first}.${last}`.trim().toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '');
      }
      if (field === 'course') next.batch = '';
      return next;
    });
    setErrors((current) => ({ ...current, [field]: '' }));
  };

  const updateEducation = (index, field, value) => {
    setForm((current) => ({
      ...current,
      education: current.education.map((row, rowIndex) => rowIndex === index ? { ...row, [field]: value } : row),
    }));
  };

  const handlePhoto = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => updateField('photoUrl', String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const submit = async (event) => {
    event.preventDefault();
    const required = [
      'firstName', 'lastName', 'gender', 'dob', 'nationality', 'photoUrl', 'email', 'phone',
      'alternatePhone', 'address', 'city', 'state', 'pincode', 'guardianName', 'guardianPhone',
      'github', 'linkedin', 'course', 'batch', 'enrollmentDate', 'username', 'password',
    ];
    const nextErrors = {};
    required.forEach((field) => {
      if (!String(form[field] || '').trim()) nextErrors[field] = 'This field is required.';
    });
    form.education.forEach((row, index) => {
      ['level', 'institution', 'board', 'field', 'year', 'score'].forEach((field) => {
        if (!String(row[field] || '').trim()) nextErrors[`edu_${index}_${field}`] = 'This field is required.';
      });
    });
    if (form.password && form.password.length < 6) nextErrors.password = 'Password must be at least 6 characters.';
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      setFormError('Please complete all required fields.');
      const stepFields = [
        ['firstName', 'lastName', 'gender', 'dob', 'nationality', 'photoUrl'],
        ['email', 'phone', 'alternatePhone', 'address', 'city', 'state', 'pincode', 'guardianName', 'guardianPhone', 'github', 'linkedin'],
        ['course', 'batch', 'enrollmentDate'],
        ['edu_'],
        ['username', 'password'],
      ];
      const errKeys = Object.keys(nextErrors);
      const firstErrStep = stepFields.findIndex((keys) =>
        errKeys.some((ek) => keys.some((k) => ek === k || ek.startsWith(k))),
      );
      if (firstErrStep >= 0) setStep(firstErrStep);
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await onSubmit(form);
      onClose();
    } catch (error) {
      setFormError(error.message || 'Could not complete admission.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#142B4A]/50 p-4">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-[#142B4A]">Register Student</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-[#F3F6FB]" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-[#E2E8F0] bg-[#F3F6FB]/70 px-6 py-2.5">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                step === idx ? 'bg-[#142B4A] text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form
          onSubmit={submit}
          className="flex-1 space-y-5 overflow-y-auto p-6"
        >
          {formError && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">{formError}</div>}

          {step === 0 && (
          <section className="space-y-3">
            <h4 className="text-sm font-bold text-[#142B4A]">Personal Information *</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="First Name *" error={errors.firstName}><input className={inputClass} value={form.firstName} onChange={(e) => updateField('firstName', e.target.value)} /></Field>
              <Field label="Last Name *" error={errors.lastName}><input className={inputClass} value={form.lastName} onChange={(e) => updateField('lastName', e.target.value)} /></Field>
              <Field label="Gender *" error={errors.gender}>
                <select className={inputClass} value={form.gender} onChange={(e) => updateField('gender', e.target.value)}>
                  <option value="">Select gender</option><option>Male</option><option>Female</option><option>Other</option>
                </select>
              </Field>
              <Field label="Date of Birth *" error={errors.dob}><input type="date" className={inputClass} value={form.dob} onChange={(e) => updateField('dob', e.target.value)} /></Field>
              <Field label="Nationality *" error={errors.nationality}><input className={inputClass} value={form.nationality} onChange={(e) => updateField('nationality', e.target.value)} /></Field>
              <Field label="Student Photo *" error={errors.photoUrl}>
                <div className="flex items-center gap-3">
                  {form.photoUrl && <img src={form.photoUrl} alt="Preview" className="h-10 w-10 rounded-full border border-slate-200 object-cover" />}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]">
                    <Upload className="h-3.5 w-3.5 text-[#3478C8]" />{form.photoUrl ? 'Change photo' : 'Upload photo'}
                    <input type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
                  </label>
                </div>
              </Field>
            </div>
          </section>
          )}

          {step === 1 && (
          <section className="space-y-3">
            <h4 className="text-sm font-bold text-[#142B4A]">Contact, Address &amp; Guardian *</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Email *" error={errors.email}><input type="email" className={inputClass} value={form.email} onChange={(e) => updateField('email', e.target.value)} /></Field>
              <Field label="Phone *" error={errors.phone}><input className={inputClass} placeholder="+91 98765 43210" value={form.phone} onChange={(e) => updateField('phone', e.target.value)} /></Field>
              <Field label="Alternate Phone *" error={errors.alternatePhone}><input className={inputClass} value={form.alternatePhone} onChange={(e) => updateField('alternatePhone', e.target.value)} /></Field>
              <div className="sm:col-span-2 lg:col-span-3"><Field label="Address *" error={errors.address}><input className={inputClass} value={form.address} onChange={(e) => updateField('address', e.target.value)} /></Field></div>
              <Field label="City *" error={errors.city}><input className={inputClass} value={form.city} onChange={(e) => updateField('city', e.target.value)} /></Field>
              <Field label="State *" error={errors.state}><input className={inputClass} value={form.state} onChange={(e) => updateField('state', e.target.value)} /></Field>
              <Field label="Pincode *" error={errors.pincode}><input className={inputClass} value={form.pincode} onChange={(e) => updateField('pincode', e.target.value)} /></Field>
              <Field label="Guardian Name *" error={errors.guardianName}><input className={inputClass} value={form.guardianName} onChange={(e) => updateField('guardianName', e.target.value)} /></Field>
              <Field label="Guardian Phone *" error={errors.guardianPhone}><input className={inputClass} value={form.guardianPhone} onChange={(e) => updateField('guardianPhone', e.target.value)} /></Field>
              <Field label="GitHub Profile *" error={errors.github}><input className={inputClass} value={form.github} onChange={(e) => updateField('github', e.target.value)} /></Field>
              <Field label="LinkedIn Profile *" error={errors.linkedin}><input className={inputClass} value={form.linkedin} onChange={(e) => updateField('linkedin', e.target.value)} /></Field>
            </div>
          </section>
          )}

          {step === 2 && (
          <section className="space-y-3">
            <h4 className="text-sm font-bold text-[#142B4A]">Course, Branch &amp; Admission *</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Branch *"><input disabled className={`${inputClass} bg-slate-100`} value={branchName} /></Field>
              <Field label="Course *" error={errors.course}>
                <select className={inputClass} value={form.course} onChange={(e) => updateField('course', e.target.value)}>
                  <option value="">Select course</option>{courses.map((course) => <option key={course.id} value={course.name}>{course.name}</option>)}
                </select>
              </Field>
              <Field label="Batch Code *" error={errors.batch}>
                <select className={inputClass} value={form.batch} onChange={(e) => updateField('batch', e.target.value)}>
                  <option value="">Select batch</option>{availableBatches.map((batch) => <option key={batch.id} value={batch.name}>{batch.name}</option>)}
                </select>
              </Field>
              <Field label="Admission Date *" error={errors.enrollmentDate}><input type="date" className={inputClass} value={form.enrollmentDate} onChange={(e) => updateField('enrollmentDate', e.target.value)} /></Field>
            </div>
          </section>
          )}

          {step === 3 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#142B4A]"><GraduationCap className="h-4 w-4 text-[#3478C8]" />Educational Qualifications *</h4>
              <button type="button" onClick={() => setForm((current) => ({ ...current, education: [...current.education, emptyEducation()] }))} className="inline-flex items-center gap-1 text-xs font-semibold text-[#3478C8]"><Plus className="h-3.5 w-3.5" />Add qualification</button>
            </div>
            {form.education.map((row, index) => (
              <div key={row.id} className="grid gap-2.5 rounded-xl bg-[#F3F6FB] p-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ['level', 'Level *', 'e.g. Bachelor of Computer Applications'],
                  ['institution', 'Institution *', 'College / School name'],
                  ['board', 'Board / University *', 'e.g. SPPU / State Board'],
                  ['field', 'Field / Stream *', 'e.g. Computer Science'],
                  ['year', 'Passing Year *', 'e.g. 2025'],
                  ['score', 'Score *', 'e.g. 82% or 8.4 CGPA'],
                ].map(([key, label, placeholder]) => (
                  <div key={key}>
                    <label className="text-[11px] font-semibold text-slate-600">{label}</label>
                    <input className={`${inputClass} mt-1`} placeholder={placeholder} value={row[key]} onChange={(e) => updateEducation(index, key, e.target.value)} />
                    {errors[`edu_${index}_${key}`] && <p className="mt-0.5 text-[10px] text-rose-600">{errors[`edu_${index}_${key}`]}</p>}
                  </div>
                ))}
                {form.education.length > 1 && (
                  <button type="button" onClick={() => setForm((current) => ({ ...current, education: current.education.filter((_, rowIndex) => rowIndex !== index) }))} className="w-fit rounded-lg border border-rose-200 bg-white p-2 text-rose-600" aria-label="Remove qualification"><Trash2 className="h-4 w-4" /></button>
                )}
              </div>
            ))}
          </section>
          )}

          {step === 4 && (
          <section className="space-y-3">
            <h4 className="text-sm font-bold text-[#142B4A]">Student Portal Credentials *</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Username *" error={errors.username}><input className={inputClass} value={form.username} onChange={(e) => { setUsernameEdited(true); updateField('username', e.target.value); }} /></Field>
              <Field label="Password *" error={errors.password}>
                <div className="mb-1 flex justify-end">
                  <button type="button" onClick={() => { updateField('password', generatePassword()); setShowPassword(true); }} className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3478C8]"><KeyRound className="h-3 w-3" />Generate password</button>
                </div>
                <div className="relative">
                  <input type={showPassword ? 'text' : 'password'} className={`${inputClass} pr-10`} value={form.password} onChange={(e) => updateField('password', e.target.value)} />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                </div>
              </Field>
            </div>
          </section>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4">
            <button type="button" onClick={onClose} className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-semibold text-[#142B4A]">Cancel</button>
            <div className="flex items-center gap-2">
              {step > 0 && (
                <button type="button" onClick={() => setStep((s) => s - 1)} className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-semibold text-[#142B4A]">
                  Back
                </button>
              )}
              {step < STEPS.length - 1 ? (
                <button type="button" onClick={() => setStep((s) => s + 1)} className="rounded-xl bg-[#142B4A] px-5 py-2 text-sm font-semibold text-white">
                  Next
                </button>
              ) : (
                <button type="submit" disabled={saving} className="rounded-xl bg-[#3478C8] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">
                  {saving ? 'Saving...' : 'Complete Registration'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, error, children }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-slate-600">{label}</label>
      {children}
      {error && <p className="mt-1 text-[11px] text-rose-600">{error}</p>}
    </div>
  );
}

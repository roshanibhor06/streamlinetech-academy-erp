import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { getAcademics } from '../api/academicsApi';
import { createUser, getBranches } from '../api/superAdminApi';

export const ADMISSIONS_STORAGE_KEY = 'erp_super_admin_admissions_v1';
const ENQUIRIES_STORAGE_KEY = 'erp_super_admin_enquiries_v1';

const AVATAR_SVG = (initials) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#3478C8"/><text x="100" y="128" font-size="76" font-family="Arial, sans-serif" font-weight="700" text-anchor="middle" fill="#ffffff">${initials}</text></svg>`,
  )}`;

export const INITIAL_ADMISSIONS = [
  {
    id: 'APP-1048',
    studentId: 'STL-2026-0143',
    firstName: 'Aarav',
    lastName: 'Patil',
    fullName: 'Aarav Patil',
    gender: 'Male',
    dob: '2003-05-12',
    nationality: 'Indian',
    email: 'aarav.patil@mail.com',
    phone: '+91 98230 44112',
    alternatePhone: '+91 98230 44113',
    address: 'Plot 18, Kothrud',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411038',
    guardianName: 'Vikas Patil',
    guardianPhone: '+91 98230 44001',
    github: 'aarav-patil-dev',
    linkedin: 'linkedin.com/in/aarav-patil-dev',
    branch_id: 1,
    branchName: 'Pune',
    course: 'Full Stack Java',
    batch: 'JAVA-PUN-03',
    enrollmentDate: '2026-12-16',
    status: 'Admitted',
    username: 'aarav.patil',
    photoUrl: AVATAR_SVG('AP'),
    education: [
      {
        id: 1,
        level: 'Bachelor of Engineering',
        institution: 'Pune Institute of Computer Tech',
        board: 'Savitribai Phule Pune University',
        field: 'Computer Engineering',
        year: '2025',
        score: '8.4 CGPA',
      },
    ],
  },
  {
    id: 'APP-1047',
    studentId: 'STL-2026-0144',
    firstName: 'Saanvi',
    lastName: 'Kulkarni',
    fullName: 'Saanvi Kulkarni',
    gender: 'Female',
    dob: '2004-02-20',
    nationality: 'Indian',
    email: 'saanvi.kulkarni@mail.com',
    phone: '+91 97654 22109',
    alternatePhone: '+91 97654 22100',
    address: '14, College Road',
    city: 'Nashik',
    state: 'Maharashtra',
    pincode: '422005',
    guardianName: 'Milind Kulkarni',
    guardianPhone: '+91 97654 11002',
    github: 'saanvi-k-data',
    linkedin: 'linkedin.com/in/saanvi-kulkarni',
    branch_id: 2,
    branchName: 'Nashik',
    course: 'Data Analytics',
    batch: 'DATA-NSK-02',
    enrollmentDate: '2026-12-15',
    status: 'Admitted',
    username: 'saanvi.kulkarni',
    photoUrl: AVATAR_SVG('SK'),
    education: [
      {
        id: 1,
        level: 'Bachelor of Science',
        institution: 'KTHM College, Nashik',
        board: 'Savitribai Phule Pune University',
        field: 'Statistics',
        year: '2025',
        score: '86%',
      },
    ],
  },
  {
    id: 'APP-1046',
    studentId: 'STL-2026-0142',
    firstName: 'Rohan',
    lastName: 'Deshmukh',
    fullName: 'Rohan Deshmukh',
    gender: 'Male',
    dob: '2003-08-14',
    nationality: 'Indian',
    email: 'rohan.deshmukh@example.com',
    phone: '+91 98765 43210',
    alternatePhone: '+91 98220 11223',
    address: 'Flat 12, Shivaji Nagar',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411005',
    guardianName: 'Sanjay Deshmukh',
    guardianPhone: '+91 98220 55667',
    github: 'rohan-deshmukh-demo',
    linkedin: 'linkedin.com/in/rohan-deshmukh-demo',
    branch_id: 1,
    branchName: 'Pune',
    course: 'Python Programming',
    batch: 'FSP-2026-A',
    enrollmentDate: '2026-06-15',
    status: 'Admitted',
    username: 'rohan.deshmukh',
    photoUrl: AVATAR_SVG('RD'),
    education: [
      {
        id: 1,
        level: 'Bachelor of Computer Applications',
        institution: 'Demo College of Science, Pune',
        board: 'Savitribai Phule Pune University',
        field: 'Computer Applications',
        year: '2025',
        score: '8.2 CGPA',
      },
    ],
  },
];

const INITIAL_ENQUIRIES = [
  { id: 'ENQ-502', name: 'Kabir Joshi', source: 'Phone', branch_id: 1, branchName: 'Pune', course: 'React Fundamentals', stage: 'Interested', date: '2026-12-16' },
  { id: 'ENQ-501', name: 'Meera Rao', source: 'Website', branch_id: 2, branchName: 'Nashik', course: 'Data Analytics', stage: 'Follow-up', date: '2026-12-15' },
  { id: 'ENQ-500', name: 'Dev Singh', source: 'Walk-in', branch_id: 3, branchName: 'Bangalore', course: 'Python Programming', stage: 'Counselling', date: '2026-12-12' },
];

const EMPTY_EDU = () => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  level: '',
  institution: '',
  board: '',
  field: '',
  year: '',
  score: '',
});

const EMPTY_FORM = (defaultBranchId = 1, defaultBranchName = 'Pune') => ({
  firstName: '',
  lastName: '',
  gender: '',
  dob: '',
  nationality: 'Indian',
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
  branch_id: defaultBranchId,
  branchName: defaultBranchName,
  course: '',
  batch: '',
  enrollmentDate: new Date().toISOString().slice(0, 10),
  status: 'Admitted',
  photoUrl: '',
  username: '',
  password: '',
  education: [EMPTY_EDU()],
});

function generatePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#';
  let out = 'St!';
  for (let i = 0; i < 7; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function loadList(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

const inputClass =
  'w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]';

export default function AdmissionsPage({ branchId, branchName }) {
  const [tab, setTab] = useState('admissions');
  const [admissions, setAdmissions] = useState(() =>
    loadList(ADMISSIONS_STORAGE_KEY, INITIAL_ADMISSIONS),
  );
  const [enquiries, setEnquiries] = useState(() =>
    loadList(ENQUIRIES_STORAGE_KEY, INITIAL_ENQUIRIES),
  );
  const [courses, setCourses] = useState([]);
  const [branches, setBranches] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(() => EMPTY_FORM(branchId || 1, branchName && branchName !== 'All Branches' ? branchName : 'Pune'));
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [viewing, setViewing] = useState(null);
  const [convertingEnquiryId, setConvertingEnquiryId] = useState(null);

  useEffect(() => {
    Promise.all([getAcademics(), getBranches()])
      .then(([acad, br]) => {
        setCourses((acad.courses || []).filter((c) => c.status === 'Active'));
        setBranches(br || []);
      })
      .catch(() => {});
  }, []);

  const scopedAdmissions = useMemo(
    () =>
      admissions.filter(
        (a) =>
          branchId == null || Number(a.branch_id) === Number(branchId),
      ),
    [admissions, branchId],
  );

  const scopedEnquiries = useMemo(
    () =>
      enquiries.filter(
        (e) =>
          branchId == null || Number(e.branch_id) === Number(branchId),
      ),
    [enquiries, branchId],
  );

  const filteredAdmissions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedAdmissions.filter((a) => {
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.studentId.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.course.toLowerCase().includes(q)
      );
    });
  }, [scopedAdmissions, search, statusFilter]);

  const openAdmissionForm = (prefill = null) => {
    const defaultBId = prefill?.branch_id || branchId || branches[0]?.id || 1;
    const defaultBName =
      prefill?.branchName ||
      branches.find((b) => Number(b.id) === Number(defaultBId))?.name ||
      (branchName && branchName !== 'All Branches' ? branchName : 'Pune');

    const base = EMPTY_FORM(defaultBId, defaultBName);
    if (prefill?.name) {
      const parts = String(prefill.name).trim().split(/\s+/);
      base.firstName = parts[0] || '';
      base.lastName = parts.slice(1).join(' ');
      base.username = `${base.firstName}.${base.lastName || 'student'}`
        .toLowerCase()
        .replace(/[^a-z0-9.]/g, '');
    }
    if (prefill?.course) base.course = prefill.course;

    setForm(base);
    setUsernameEdited(false);
    setErrors({});
    setFormError('');
    setShowPassword(false);
    setConvertingEnquiryId(prefill?.id || null);
    setShowForm(true);
  };

  const updateField = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'branch_id') {
        const b = branches.find((item) => Number(item.id) === Number(value));
        next.branchName = b?.name || prev.branchName;
      }
      if ((field === 'firstName' || field === 'lastName') && !usernameEdited) {
        const f = field === 'firstName' ? value : prev.firstName;
        const l = field === 'lastName' ? value : prev.lastName;
        next.username = `${f}.${l}`
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '.')
          .replace(/^\.+|\.+$/g, '');
      }
      return next;
    });
    if (errors[field]) setErrors((e) => ({ ...e, [field]: '' }));
  };

  const updateEduRow = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      education: prev.education.map((row, i) =>
        i === idx ? { ...row, [field]: value } : row,
      ),
    }));
    const errKey = `edu_${idx}_${field}`;
    if (errors[errKey]) setErrors((e) => ({ ...e, [errKey]: '' }));
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((prev) => ({ ...prev, photoUrl: 'Please select a valid image file.' }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateField('photoUrl', String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const validateAllDetails = () => {
    const errs = {};
    const req = [
      ['firstName', 'First name'],
      ['lastName', 'Last name'],
      ['gender', 'Gender'],
      ['dob', 'Date of birth'],
      ['nationality', 'Nationality'],
      ['photoUrl', 'Student photo'],
      ['email', 'Email address'],
      ['phone', 'Phone number'],
      ['alternatePhone', 'Alternate phone'],
      ['address', 'Street address'],
      ['city', 'City'],
      ['state', 'State'],
      ['pincode', 'Pincode'],
      ['guardianName', 'Guardian name'],
      ['guardianPhone', 'Guardian phone'],
      ['github', 'GitHub profile'],
      ['linkedin', 'LinkedIn profile'],
      ['branch_id', 'Branch'],
      ['course', 'Course'],
      ['batch', 'Batch'],
      ['enrollmentDate', 'Admission date'],
    ];

    req.forEach(([key, label]) => {
      if (!String(form[key] ?? '').trim()) {
        errs[key] = `${label} is required.`;
      }
    });

    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      errs.email = 'Enter a valid email address.';
    }
    if (form.phone && form.phone.replace(/\D/g, '').length < 10) {
      errs.phone = 'Enter at least 10 digits.';
    }
    if (form.alternatePhone && form.alternatePhone.replace(/\D/g, '').length < 10) {
      errs.alternatePhone = 'Enter at least 10 digits.';
    }
    if (form.guardianPhone && form.guardianPhone.replace(/\D/g, '').length < 10) {
      errs.guardianPhone = 'Enter at least 10 digits.';
    }
    if (form.pincode && !/^\d{6}$/.test(form.pincode.trim())) {
      errs.pincode = 'Enter a valid 6-digit pincode.';
    }

    const cleanUsername = String(form.username || '').trim().replace(/^@+/, '').toLowerCase();
    if (!cleanUsername || cleanUsername.length < 3 || !/^[a-z0-9._-]+$/.test(cleanUsername)) {
      errs.username = 'Username (min 3 chars: letters, numbers, ., _, -) is required.';
    }
    if (!form.password || form.password.length < 6) {
      errs.password = 'Student login password (min 6 chars) is required.';
    }

    if (!form.education.length) {
      errs.education = 'Add at least one educational qualification.';
    } else {
      form.education.forEach((row, idx) => {
        ['level', 'institution', 'board', 'field', 'year', 'score'].forEach((k) => {
          if (!String(row[k] || '').trim()) {
            errs[`edu_${idx}_${k}`] = 'Required';
          }
        });
      });
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmitAdmission = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validateAllDetails()) {
      setFormError('Please fill in all required student details across every section before saving admission.');
      return;
    }

    setSaving(true);
    try {
      const fullName = `${form.firstName.trim()} ${form.lastName.trim()}`;
      const cleanUsername = form.username.trim().replace(/^@+/, '').toLowerCase();
      const studentCode = `STL-2026-${String(145 + admissions.length).padStart(4, '0')}`;
      const appCode = `APP-${String(1049 + admissions.length)}`;

      await createUser({
        name: fullName,
        username: cleanUsername,
        email: form.email.trim().toLowerCase(),
        password: form.password,
        role: 'Student',
        branch_id: Number(form.branch_id),
        status: 'Active',
        twoFactorEnabled: false,
      });

      const newRecord = {
        id: appCode,
        studentId: studentCode,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        fullName,
        gender: form.gender,
        dob: form.dob,
        nationality: form.nationality.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        alternatePhone: form.alternatePhone.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
        guardianName: form.guardianName.trim(),
        guardianPhone: form.guardianPhone.trim(),
        github: form.github.trim(),
        linkedin: form.linkedin.trim(),
        branch_id: Number(form.branch_id),
        branchName: form.branchName,
        course: form.course,
        batch: form.batch.trim(),
        enrollmentDate: form.enrollmentDate,
        status: form.status,
        photoUrl: form.photoUrl,
        username: cleanUsername,
        recordedBy: 'Admissions Office',
        education: form.education.map((edu, idx) => ({
          ...edu,
          id: idx + 1,
        })),
      };

      const nextAdmissions = [newRecord, ...admissions];
      localStorage.setItem(ADMISSIONS_STORAGE_KEY, JSON.stringify(nextAdmissions));
      setAdmissions(nextAdmissions);

      if (convertingEnquiryId) {
        const nextEnq = enquiries.filter((item) => item.id !== convertingEnquiryId);
        localStorage.setItem(ENQUIRIES_STORAGE_KEY, JSON.stringify(nextEnq));
        setEnquiries(nextEnq);
      }

      setShowForm(false);
      setToast(
        `Admission completed for ${fullName} (${studentCode}). Student portal login created (@${cleanUsername}).`,
      );
    } catch (err) {
      setFormError(err.message || 'Could not complete admission.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">
            Complete every student profile, education, guardian, and portal credential detail at admission.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openAdmissionForm()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#142B4A]"
        >
          <Plus className="h-4 w-4" />
          New Admission
        </button>
      </div>

      {toast && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Admissions</p>
          <p className="mt-1 text-2xl font-bold text-[#142B4A]">{scopedAdmissions.length}</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Admitted</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">
            {scopedAdmissions.filter((a) => a.status === 'Admitted').length}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Pending Review</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">
            {scopedAdmissions.filter((a) => a.status === 'Pending Review').length}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Open Enquiries</p>
          <p className="mt-1 text-2xl font-bold text-[#3478C8]">{scopedEnquiries.length}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('admissions')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === 'admissions'
                ? 'bg-[#142B4A] text-white'
                : 'border border-[#E2E8F0] bg-white text-[#142B4A]'
            }`}
          >
            Admissions ({scopedAdmissions.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('enquiries')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === 'enquiries'
                ? 'bg-[#142B4A] text-white'
                : 'border border-[#E2E8F0] bg-white text-[#142B4A]'
            }`}
          >
            Enquiries ({scopedEnquiries.length})
          </button>
        </div>

        {tab === 'admissions' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student, ID, course..."
                className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-8 pr-3 text-xs text-[#142B4A] outline-none focus:border-[#3478C8]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#142B4A] outline-none focus:border-[#3478C8]"
            >
              <option value="All">All status</option>
              <option value="Admitted">Admitted</option>
              <option value="Pending Review">Pending Review</option>
            </select>
          </div>
        )}
      </div>

      {/* Table */}
      {tab === 'admissions' ? (
        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead className="bg-[#F3F6FB] text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Course &amp; Batch</th>
                <th className="px-5 py-3">Branch</th>
                <th className="px-5 py-3">Admission Date</th>
                <th className="px-5 py-3">Profile</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredAdmissions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-sm text-slate-400">
                    No student admissions match your filter.
                  </td>
                </tr>
              ) : (
                filteredAdmissions.map((a) => (
                  <tr key={a.id} className="hover:bg-[#F3F6FB]/60">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={a.photoUrl}
                          alt={a.fullName}
                          className="h-9 w-9 rounded-full object-cover border border-slate-200"
                        />
                        <div>
                          <p className="font-semibold text-[#142B4A]">{a.fullName}</p>
                          <p className="text-xs text-slate-400">
                            {a.studentId} · @{a.username}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-[#142B4A]">{a.course}</p>
                      <p className="text-xs text-slate-400">{a.batch}</p>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{a.branchName}</td>
                    <td className="px-5 py-3 text-slate-600">{a.enrollmentDate}</td>
                    <td className="px-5 py-3">
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        100% Complete
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          a.status === 'Admitted'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setViewing(a)}
                        className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#3478C8] hover:bg-[#F3F6FB]"
                      >
                        View Record
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-[#F3F6FB] text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Enquiry</th>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Interested Course</th>
                <th className="px-5 py-3">Branch</th>
                <th className="px-5 py-3">Stage</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {scopedEnquiries.map((enq) => (
                <tr key={enq.id} className="hover:bg-[#F3F6FB]/60">
                  <td className="px-5 py-3 font-semibold text-[#142B4A]">{enq.id}</td>
                  <td className="px-5 py-3 font-medium text-[#142B4A]">{enq.name}</td>
                  <td className="px-5 py-3 text-slate-600">{enq.course}</td>
                  <td className="px-5 py-3 text-slate-600">{enq.branchName}</td>
                  <td className="px-5 py-3">
                    <span className="rounded-full bg-[#F3F6FB] px-2.5 py-0.5 text-xs font-semibold text-[#3478C8]">
                      {enq.stage}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openAdmissionForm(enq)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#3478C8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#142B4A]"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Take Admission
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Full Mandatory Student Admission Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/50 p-4">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-[#142B4A]">Student Admission Form</h3>
                <p className="text-xs text-slate-500">
                  All sections marked * are mandatory so the student profile is 100% complete at admission.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-[#F3F6FB]"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAdmission} className="flex-1 space-y-6 overflow-y-auto p-6">
              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                  {formError}
                </div>
              )}

              {/* Section 1: Personal Details & Photo */}
              <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-4">
                <h4 className="text-sm font-bold text-[#142B4A]">1. Personal Information *</h4>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">First Name *</label>
                    <input
                      className={inputClass}
                      value={form.firstName}
                      onChange={(e) => updateField('firstName', e.target.value)}
                    />
                    {errors.firstName && <p className="mt-1 text-[11px] text-rose-600">{errors.firstName}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Last Name *</label>
                    <input
                      className={inputClass}
                      value={form.lastName}
                      onChange={(e) => updateField('lastName', e.target.value)}
                    />
                    {errors.lastName && <p className="mt-1 text-[11px] text-rose-600">{errors.lastName}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Gender *</label>
                    <select
                      className={inputClass}
                      value={form.gender}
                      onChange={(e) => updateField('gender', e.target.value)}
                    >
                      <option value="">Select gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                    {errors.gender && <p className="mt-1 text-[11px] text-rose-600">{errors.gender}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Date of Birth *</label>
                    <input
                      type="date"
                      className={inputClass}
                      value={form.dob}
                      onChange={(e) => updateField('dob', e.target.value)}
                    />
                    {errors.dob && <p className="mt-1 text-[11px] text-rose-600">{errors.dob}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Nationality *</label>
                    <input
                      className={inputClass}
                      value={form.nationality}
                      onChange={(e) => updateField('nationality', e.target.value)}
                    />
                    {errors.nationality && <p className="mt-1 text-[11px] text-rose-600">{errors.nationality}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Student Photo *</label>
                    <div className="flex items-center gap-3">
                      {form.photoUrl ? (
                        <img
                          src={form.photoUrl}
                          alt="Preview"
                          className="h-10 w-10 rounded-full object-cover border border-slate-200"
                        />
                      ) : null}
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A] hover:bg-slate-200">
                        <Upload className="h-3.5 w-3.5 text-[#3478C8]" />
                        {form.photoUrl ? 'Change photo' : 'Upload photo'}
                        <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                      </label>
                    </div>
                    {errors.photoUrl && <p className="mt-1 text-[11px] text-rose-600">{errors.photoUrl}</p>}
                  </div>
                </div>
              </div>

              {/* Section 2: Contact, Address & Guardian */}
              <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-4">
                <h4 className="text-sm font-bold text-[#142B4A]">2. Contact, Address &amp; Guardian Details *</h4>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Email *</label>
                    <input
                      type="email"
                      className={inputClass}
                      value={form.email}
                      onChange={(e) => updateField('email', e.target.value)}
                    />
                    {errors.email && <p className="mt-1 text-[11px] text-rose-600">{errors.email}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Phone *</label>
                    <input
                      className={inputClass}
                      placeholder="+91 98765 43210"
                      value={form.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                    />
                    {errors.phone && <p className="mt-1 text-[11px] text-rose-600">{errors.phone}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Alternate Phone *</label>
                    <input
                      className={inputClass}
                      placeholder="+91 98220 11223"
                      value={form.alternatePhone}
                      onChange={(e) => updateField('alternatePhone', e.target.value)}
                    />
                    {errors.alternatePhone && <p className="mt-1 text-[11px] text-rose-600">{errors.alternatePhone}</p>}
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Address *</label>
                    <input
                      className={inputClass}
                      placeholder="House / Flat, Street, Locality"
                      value={form.address}
                      onChange={(e) => updateField('address', e.target.value)}
                    />
                    {errors.address && <p className="mt-1 text-[11px] text-rose-600">{errors.address}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">City *</label>
                    <input
                      className={inputClass}
                      value={form.city}
                      onChange={(e) => updateField('city', e.target.value)}
                    />
                    {errors.city && <p className="mt-1 text-[11px] text-rose-600">{errors.city}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">State *</label>
                    <input
                      className={inputClass}
                      value={form.state}
                      onChange={(e) => updateField('state', e.target.value)}
                    />
                    {errors.state && <p className="mt-1 text-[11px] text-rose-600">{errors.state}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Pincode *</label>
                    <input
                      className={inputClass}
                      placeholder="411005"
                      value={form.pincode}
                      onChange={(e) => updateField('pincode', e.target.value)}
                    />
                    {errors.pincode && <p className="mt-1 text-[11px] text-rose-600">{errors.pincode}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Guardian Name *</label>
                    <input
                      className={inputClass}
                      value={form.guardianName}
                      onChange={(e) => updateField('guardianName', e.target.value)}
                    />
                    {errors.guardianName && <p className="mt-1 text-[11px] text-rose-600">{errors.guardianName}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Guardian Phone *</label>
                    <input
                      className={inputClass}
                      value={form.guardianPhone}
                      onChange={(e) => updateField('guardianPhone', e.target.value)}
                    />
                    {errors.guardianPhone && <p className="mt-1 text-[11px] text-rose-600">{errors.guardianPhone}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">GitHub Profile *</label>
                    <input
                      className={inputClass}
                      placeholder="username"
                      value={form.github}
                      onChange={(e) => updateField('github', e.target.value)}
                    />
                    {errors.github && <p className="mt-1 text-[11px] text-rose-600">{errors.github}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">LinkedIn Profile *</label>
                    <input
                      className={inputClass}
                      placeholder="linkedin.com/in/username"
                      value={form.linkedin}
                      onChange={(e) => updateField('linkedin', e.target.value)}
                    />
                    {errors.linkedin && <p className="mt-1 text-[11px] text-rose-600">{errors.linkedin}</p>}
                  </div>
                </div>
              </div>

              {/* Section 3: Course & Batch */}
              <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-4">
                <h4 className="text-sm font-bold text-[#142B4A]">3. Course, Branch &amp; Admission *</h4>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Branch *</label>
                    <select
                      className={inputClass}
                      disabled={branchId != null}
                      value={form.branch_id}
                      onChange={(e) => updateField('branch_id', Number(e.target.value))}
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Course *</label>
                    <select
                      className={inputClass}
                      value={form.course}
                      onChange={(e) => updateField('course', e.target.value)}
                    >
                      <option value="">Select course</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                    {errors.course && <p className="mt-1 text-[11px] text-rose-600">{errors.course}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Batch Code *</label>
                    <input
                      className={inputClass}
                      placeholder="e.g. FSP-2026-A"
                      value={form.batch}
                      onChange={(e) => updateField('batch', e.target.value)}
                    />
                    {errors.batch && <p className="mt-1 text-[11px] text-rose-600">{errors.batch}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Admission Date *</label>
                    <input
                      type="date"
                      className={inputClass}
                      value={form.enrollmentDate}
                      onChange={(e) => updateField('enrollmentDate', e.target.value)}
                    />
                    {errors.enrollmentDate && <p className="mt-1 text-[11px] text-rose-600">{errors.enrollmentDate}</p>}
                  </div>
                </div>
              </div>

              {/* Section 4: Educational Details */}
              <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-4">
                <div className="flex items-center justify-between">
                  <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#142B4A]">
                    <GraduationCap className="h-4 w-4 text-[#3478C8]" />
                    4. Educational Qualifications *
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        education: [...prev.education, EMPTY_EDU()],
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#3478C8] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add qualification
                  </button>
                </div>

                {form.education.map((row, idx) => (
                  <div
                    key={row.id}
                    className="grid gap-2.5 rounded-xl bg-[#F3F6FB] p-3 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Level *</label>
                      <input
                        className={inputClass}
                        placeholder="e.g. Bachelor of Computer Applications"
                        value={row.level}
                        onChange={(e) => updateEduRow(idx, 'level', e.target.value)}
                      />
                      {errors[`edu_${idx}_level`] && <p className="mt-0.5 text-[10px] text-rose-600">{errors[`edu_${idx}_level`]}</p>}
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Institution *</label>
                      <input
                        className={inputClass}
                        placeholder="College / School name"
                        value={row.institution}
                        onChange={(e) => updateEduRow(idx, 'institution', e.target.value)}
                      />
                      {errors[`edu_${idx}_institution`] && <p className="mt-0.5 text-[10px] text-rose-600">{errors[`edu_${idx}_institution`]}</p>}
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Board / University *</label>
                      <input
                        className={inputClass}
                        placeholder="e.g. SPPU / State Board"
                        value={row.board}
                        onChange={(e) => updateEduRow(idx, 'board', e.target.value)}
                      />
                      {errors[`edu_${idx}_board`] && <p className="mt-0.5 text-[10px] text-rose-600">{errors[`edu_${idx}_board`]}</p>}
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Field / Stream *</label>
                      <input
                        className={inputClass}
                        placeholder="e.g. Computer Science"
                        value={row.field}
                        onChange={(e) => updateEduRow(idx, 'field', e.target.value)}
                      />
                      {errors[`edu_${idx}_field`] && <p className="mt-0.5 text-[10px] text-rose-600">{errors[`edu_${idx}_field`]}</p>}
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Passing Year *</label>
                      <input
                        className={inputClass}
                        placeholder="e.g. 2025"
                        value={row.year}
                        onChange={(e) => updateEduRow(idx, 'year', e.target.value)}
                      />
                      {errors[`edu_${idx}_year`] && <p className="mt-0.5 text-[10px] text-rose-600">{errors[`edu_${idx}_year`]}</p>}
                    </div>
                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">Score *</label>
                        <input
                          className={inputClass}
                          placeholder="e.g. 82% or 8.4 CGPA"
                          value={row.score}
                          onChange={(e) => updateEduRow(idx, 'score', e.target.value)}
                        />
                        {errors[`edu_${idx}_score`] && <p className="mt-0.5 text-[10px] text-rose-600">{errors[`edu_${idx}_score`]}</p>}
                      </div>
                      {form.education.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              education: prev.education.filter((_, i) => i !== idx),
                            }))
                          }
                          className="rounded-lg border border-rose-200 bg-white p-2 text-rose-600 hover:bg-rose-50"
                          aria-label="Remove qualification"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Section 5: Student Login Credentials */}
              <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-4">
                <h4 className="text-sm font-bold text-[#142B4A]">5. Student Portal Login Credentials *</h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Username *</label>
                    <input
                      className={inputClass}
                      placeholder="e.g. aarav.patil"
                      value={form.username}
                      onChange={(e) => {
                        setUsernameEdited(true);
                        updateField('username', e.target.value);
                      }}
                    />
                    {errors.username && <p className="mt-1 text-[11px] text-rose-600">{errors.username}</p>}
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-600">Password *</label>
                      <button
                        type="button"
                        onClick={() => {
                          updateField('password', generatePassword());
                          setShowPassword(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3478C8] hover:underline"
                      >
                        <KeyRound className="h-3 w-3" /> Generate password
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className={`${inputClass} pr-10`}
                        placeholder="Minimum 6 characters"
                        value={form.password}
                        onChange={(e) => updateField('password', e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#142B4A]"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {errors.password && <p className="mt-1 text-[11px] text-rose-600">{errors.password}</p>}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-semibold text-[#142B4A] hover:bg-[#F3F6FB]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#3478C8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#142B4A] disabled:opacity-60"
                >
                  {saving ? 'Completing admission...' : 'Complete Admission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Full Student Admission Record Modal */}
      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
              <div className="flex items-center gap-3">
                <img
                  src={viewing.photoUrl}
                  alt={viewing.fullName}
                  className="h-12 w-12 rounded-full object-cover border border-slate-200"
                />
                <div>
                  <h3 className="text-lg font-bold text-[#142B4A]">{viewing.fullName}</h3>
                  <p className="text-xs text-slate-500">
                    {viewing.studentId} · @{viewing.username} · {viewing.course} ({viewing.batch})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewing(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-[#F3F6FB]"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-6 text-sm">
              <div className="grid gap-3 rounded-xl bg-[#F3F6FB] p-4 sm:grid-cols-3">
                <div><span className="text-xs text-slate-500 block">Gender</span><strong className="text-[#142B4A]">{viewing.gender}</strong></div>
                <div><span className="text-xs text-slate-500 block">Date of Birth</span><strong className="text-[#142B4A]">{viewing.dob}</strong></div>
                <div><span className="text-xs text-slate-500 block">Nationality</span><strong className="text-[#142B4A]">{viewing.nationality}</strong></div>
                <div><span className="text-xs text-slate-500 block">Email</span><strong className="text-[#142B4A]">{viewing.email}</strong></div>
                <div><span className="text-xs text-slate-500 block">Phone</span><strong className="text-[#142B4A]">{viewing.phone}</strong></div>
                <div><span className="text-xs text-slate-500 block">Alternate Phone</span><strong className="text-[#142B4A]">{viewing.alternatePhone}</strong></div>
                <div className="sm:col-span-2"><span className="text-xs text-slate-500 block">Address</span><strong className="text-[#142B4A]">{viewing.address}, {viewing.city}, {viewing.state} - {viewing.pincode}</strong></div>
                <div><span className="text-xs text-slate-500 block">Branch</span><strong className="text-[#142B4A]">{viewing.branchName}</strong></div>
                <div><span className="text-xs text-slate-500 block">Guardian</span><strong className="text-[#142B4A]">{viewing.guardianName} ({viewing.guardianPhone})</strong></div>
                <div><span className="text-xs text-slate-500 block">GitHub</span><strong className="text-[#142B4A]">{viewing.github}</strong></div>
                <div><span className="text-xs text-slate-500 block">LinkedIn</span><strong className="text-[#142B4A]">{viewing.linkedin}</strong></div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Educational Qualifications</h4>
                <div className="space-y-2">
                  {(viewing.education || []).map((ed) => (
                    <div key={ed.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] px-4 py-2.5 text-xs">
                      <div>
                        <p className="font-bold text-[#142B4A]">{ed.level} — {ed.field}</p>
                        <p className="text-slate-500">{ed.institution} · {ed.board}</p>
                      </div>
                      <span className="rounded-full bg-[#F3F6FB] px-2.5 py-1 font-semibold text-[#3478C8]">
                        {ed.year} · {ed.score}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

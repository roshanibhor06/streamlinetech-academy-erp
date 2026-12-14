// DEMONSTRATION DATA ONLY. Not real student information.
// These details are recorded by the admissions office at admission.
// Students can view them but cannot change them.

// Sample photo for the demonstration (a generated avatar, not a real person).
const SAMPLE_PHOTO = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">' +
    '<rect width="200" height="200" fill="#3478c8"/>' +
    '<text x="100" y="128" font-size="80" font-family="Arial, sans-serif" font-weight="700" ' +
    'text-anchor="middle" fill="#ffffff">RD</text></svg>',
)}`;

export const currentStudent = {
  id: "STL-2026-0142",
  firstName: "Rohan",
  lastName: "Deshmukh",
  fullName: "Rohan Deshmukh",
  gender: "Male",
  dob: "2003-08-14",
  nationality: "Indian",
  email: "rohan.deshmukh@example.com",
  phone: "+91 98765 43210",
  alternatePhone: "+91 98220 11223",
  address: "Flat 12, Shivaji Nagar",
  city: "Pune",
  state: "Maharashtra",
  pincode: "411005",
  guardianName: "Sanjay Deshmukh",
  guardianPhone: "+91 98220 55667",
  course: "Full Stack Development with Python",
  batch: "FSP-2026-A",
  enrollmentDate: "2026-06-15",
  recordedBy: "Admissions Office",
  github: "rohan-deshmukh-demo",
  linkedin: "linkedin.com/in/rohan-deshmukh-demo",
  photoUrl: SAMPLE_PHOTO,
};

export const educationDetails = [
  {
    id: 1,
    level: "Bachelor of Computer Applications",
    institution: "Demo College of Science, Pune",
    board: "Savitribai Phule Pune University",
    field: "Computer Applications",
    year: 2025,
    score: "8.2 CGPA",
  },
  {
    id: 2,
    level: "Higher Secondary (12th)",
    institution: "Demo Junior College, Pune",
    board: "Maharashtra State Board",
    field: "Science",
    year: 2022,
    score: "84%",
  },
  {
    id: 3,
    level: "Secondary (10th)",
    institution: "Demo High School, Pune",
    board: "Maharashtra State Board",
    field: "General",
    year: 2020,
    score: "89%",
  },
];

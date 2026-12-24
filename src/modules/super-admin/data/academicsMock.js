export const STUDENTS_SEED = [
  { id: 1, name: 'Ananya Sharma', email: 'ananya.sharma@mail.com', course: 'React Fundamentals', batch: 'REACT-PUN-01', branch_id: 1, attendance: 92, status: 'Active' },
  { id: 2, name: 'Karan Patil', email: 'karan.patil@mail.com', course: 'React Fundamentals', batch: 'REACT-PUN-01', branch_id: 1, attendance: 68, status: 'Active' },
  { id: 3, name: 'Meera Iyer', email: 'meera.iyer@mail.com', course: 'UI/UX Design', batch: 'UIUX-PUN-01', branch_id: 1, attendance: 88, status: 'Active' },
  { id: 4, name: 'Rohan Desai', email: 'rohan.desai@mail.com', course: 'Full Stack Java', batch: 'JAVA-NSK-01', branch_id: 2, attendance: 81, status: 'Active' },
  { id: 5, name: 'Sakshi More', email: 'sakshi.more@mail.com', course: 'Data Analytics', batch: 'DATA-NSK-01', branch_id: 2, attendance: 95, status: 'Active' },
  { id: 6, name: 'Aditya Joshi', email: 'aditya.joshi@mail.com', course: 'Python Programming', batch: 'PY-BAN-01', branch_id: 3, attendance: 73, status: 'Active' },
  { id: 7, name: 'Pooja Shinde', email: 'pooja.shinde@mail.com', course: 'Digital Marketing', batch: 'DM-BAN-01', branch_id: 3, attendance: 84, status: 'Active' },
  { id: 8, name: 'Nikhil Bhosale', email: 'nikhil.bhosale@mail.com', course: 'React Fundamentals', batch: 'REACT-BAN-01', branch_id: 3, attendance: 90, status: 'Completed' },
  { id: 9, name: 'Divya Rane', email: 'divya.rane@mail.com', course: 'Data Analytics', batch: 'DATA-BAN-01', branch_id: 3, attendance: 77, status: 'Active' },
  { id: 10, name: 'Harsh Gupta', email: 'harsh.gupta@mail.com', course: 'Full Stack Java', batch: 'JAVA-PUN-02', branch_id: 1, attendance: 59, status: 'Dropped' },
  { id: 11, name: 'Isha Kulkarni', email: 'isha.kulkarni@mail.com', course: 'UI/UX Design', batch: 'UIUX-PUN-01', branch_id: 1, attendance: 96, status: 'Active' },
  { id: 12, name: 'Tanmay Pawar', email: 'tanmay.pawar@mail.com', course: 'Python Programming', batch: 'PY-BAN-01', branch_id: 3, attendance: 64, status: 'Active' },
  { id: 13, name: 'Riya Mehta', email: 'riya.mehta@mail.com', course: 'Digital Marketing', batch: 'DM-PUN-01', branch_id: 1, attendance: 87, status: 'Active' },
  { id: 14, name: 'Sahil Khan', email: 'sahil.khan@mail.com', course: 'Data Analytics', batch: 'DATA-NSK-01', branch_id: 2, attendance: 79, status: 'Active' },
];

export const TRAINERS_SEED = [
  { id: 1, name: 'Siddharth Gokhale', email: 'siddharth.g@streamline.edu', branch_id: 2, specialization: 'Java & Backend', batches: 4, students: 120, rating: 4.7, status: 'Active' },
  { id: 2, name: 'Priya Joshi', email: 'priya.j@streamline.edu', branch_id: 1, specialization: 'React & Frontend', batches: 5, students: 150, rating: 4.8, status: 'Active' },
  { id: 3, name: 'Amit Kale', email: 'amit.k@streamline.edu', branch_id: 3, specialization: 'Python & Data', batches: 3, students: 85, rating: 4.5, status: 'Active' },
  { id: 4, name: 'Sneha Pawar', email: 'sneha.p@streamline.edu', branch_id: 3, specialization: 'Data Analytics', batches: 2, students: 60, rating: 4.2, status: 'Inactive' },
  { id: 5, name: 'Vikram Rane', email: 'vikram.r@streamline.edu', branch_id: 1, specialization: 'UI/UX Design', batches: 3, students: 90, rating: 4.6, status: 'Active' },
  { id: 6, name: 'Kavya Nair', email: 'kavya.n@streamline.edu', branch_id: 2, specialization: 'Digital Marketing', batches: 2, students: 55, rating: 4.4, status: 'Active' },
];

export const COURSES_SEED = [
  { id: 1, name: 'React Fundamentals', duration_weeks: 12, fee: 18500, students: 420, batches: 12, branch_ids: [1, 2, 3], assignedTrainers: ['Siddharth Gokhale', 'Priya Joshi'], status: 'Active' },
  { id: 2, name: 'UI/UX Design', duration_weeks: 10, fee: 16000, students: 310, batches: 9, branch_ids: [1, 2], assignedTrainers: ['Vikram Rane'], status: 'Active' },
  { id: 3, name: 'Full Stack Java', duration_weeks: 24, fee: 42000, students: 280, batches: 8, branch_ids: [1, 2], assignedTrainers: ['Siddharth Gokhale'], status: 'Active' },
  { id: 4, name: 'Data Analytics', duration_weeks: 16, fee: 28000, students: 360, batches: 10, branch_ids: [2, 3], assignedTrainers: ['Amit Kale', 'Sneha Pawar'], status: 'Active' },
  { id: 5, name: 'Python Programming', duration_weeks: 12, fee: 19500, students: 390, batches: 11, branch_ids: [1, 3], assignedTrainers: ['Siddharth Gokhale', 'Amit Kale'], status: 'Active' },
  { id: 6, name: 'Digital Marketing', duration_weeks: 8, fee: 12000, students: 190, batches: 6, branch_ids: [1, 3], assignedTrainers: ['Kavya Nair'], status: 'Active' },
  { id: 7, name: 'Cloud Basics', duration_weeks: 6, fee: 9000, students: 0, batches: 0, branch_ids: [1], assignedTrainers: ['Amit Kale'], status: 'Inactive' },
];